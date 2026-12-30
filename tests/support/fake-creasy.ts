// A stand-in for creasy.club: login with OpenID Connect, PKCE and signed ID tokens, and Creasy File.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { buffer, text } from 'node:stream/consumers';
import { exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose';

export type Profile = { sub: string; email: string; email_verified: boolean; name: string };

export const client = { id: 'test-client', secret: 'test-client-secret' };

export const people = {
	ploy: { sub: 'creasy-1', email: 'ploy@example.com', email_verified: true, name: 'พลอย' },
	/** The first super admin, by SUPER_ADMIN_EMAIL in playwright.config.ts. */
	boss: { sub: 'creasy-3', email: 'boss@example.com', email_verified: true, name: 'บอส' },
	/** Changes her profile, so other tests must not count on it. */
	mali: { sub: 'creasy-4', email: 'mali@example.com', email_verified: true, name: 'มะลิ' },
	/** These two are for the tests of the admin pages. The second one deletes her account. */
	nid: { sub: 'creasy-5', email: 'nid@example.com', email_verified: true, name: 'นิด' },
	fah: { sub: 'creasy-6', email: 'fah@example.com', email_verified: true, name: 'ฟ้า' },
	/** Asks to make albums, which only people of KMITL can. */
	mai: { sub: 'creasy-7', email: 'mai@kmitl.ac.th', email_verified: true, name: 'ไม้' },
	unverified: {
		sub: 'creasy-2',
		email: 'someone@ezdn.invalid',
		email_verified: false,
		name: 'EasyDonate'
	}
} satisfies Record<string, Profile>;

/** The page a person lands on after agreeing. The code carries all that the token step needs. */
export function approve(authorizationUrl: URL, issuer: string, profile: Profile) {
	const query = authorizationUrl.searchParams;
	const back = new URL(query.get('redirect_uri')!);
	const grant = {
		profile,
		nonce: query.get('nonce'),
		challenge: query.get('code_challenge'),
		redirectUri: back.href,
		scope: query.get('scope') ?? ''
	};
	back.searchParams.set('code', JSON.stringify(grant));
	back.searchParams.set('state', query.get('state')!);
	back.searchParams.set('iss', issuer);
	return back;
}

export function cancel(authorizationUrl: URL, issuer: string) {
	const back = approve(authorizationUrl, issuer, people.ploy);
	back.searchParams.delete('code');
	back.searchParams.set('error', 'access_denied');
	return back;
}

export async function startFakeCreasy(port = 0) {
	const { publicKey, privateKey } = await generateKeyPair('EdDSA');
	const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'EdDSA' };
	let issuer = '';

	/** Tests change these. */
	const files = {
		/** By person, app folder and name. */
		stored: new Map<string, { type: string; bytes: Uint8Array }>(),
		limit: 5 * 1024 ** 3,
		/** Creasy File says that an upload went well, but does not list it. */
		unlisted: false,
		/** How long a token works, in seconds. */
		tokenLife: 900,
		renewals: 0,
		revoked: 0,
		downloads: 0
	};
	/** What can be renewed, by token. Using one twice cuts the connection, like the real one does. */
	const renewable = new Map<string, { profile: Profile; scope: string; used: boolean }>();

	const tokensFor = async (profile: Profile, scope: string, resource: string | null) => {
		if (!resource) return { access_token: 'fake', expires_in: 300 };
		const access_token = await new SignJWT({ scope, azp: client.id })
			.setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
			.setSubject(profile.sub)
			.setIssuer(issuer)
			.setAudience([resource, `${issuer}/userinfo`])
			.setJti(crypto.randomUUID())
			.setIssuedAt()
			.setExpirationTime(`${files.tokenLife}s`)
			.sign(privateKey);
		const refresh_token = crypto.randomUUID();
		if (scope.includes('offline_access'))
			renewable.set(refresh_token, { profile, scope, used: false });
		return {
			access_token,
			expires_in: files.tokenLife,
			...(scope.includes('offline_access') && { refresh_token })
		};
	};

	const server = createServer((request, response) => {
		const url = new URL(request.url!, issuer);
		const json = (body: unknown, status = 200) =>
			response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

		const token = async () => {
			const form = new URLSearchParams(await text(request));
			const basic = btoa(`${client.id}:${client.secret}`);
			const authenticated =
				request.headers.authorization === `Basic ${basic}` ||
				(form.get('client_id') === client.id && form.get('client_secret') === client.secret);
			if (form.get('grant_type') === 'refresh_token') {
				const found = renewable.get(form.get('refresh_token') ?? '');
				if (!authenticated || !found || found.used) {
					for (const [token, { profile }] of renewable)
						if (profile.sub === found?.profile.sub) renewable.delete(token);
					return json({ error: 'invalid_grant' }, 400);
				}
				found.used = true;
				files.renewals++;
				const tokens = await tokensFor(found.profile, found.scope, form.get('resource'));
				return json({ ...tokens, token_type: 'Bearer', scope: found.scope });
			}
			const grant = JSON.parse(form.get('code')!) as {
				profile: Profile;
				nonce: string | null;
				challenge: string;
				redirectUri: string;
				scope: string;
			};
			const challenge = createHash('sha256')
				.update(form.get('code_verifier') ?? '')
				.digest('base64url');
			if (
				!authenticated ||
				challenge !== grant.challenge ||
				form.get('redirect_uri') !== grant.redirectUri
			) {
				return json({ error: 'invalid_grant' }, 400);
			}
			const { sub, ...claims } = grant.profile;
			const idToken = await new SignJWT({ ...claims, nonce: grant.nonce })
				.setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
				.setSubject(sub)
				.setIssuer(issuer)
				.setAudience(client.id)
				.setIssuedAt()
				.setExpirationTime('5m')
				.sign(privateKey);
			json({
				...(await tokensFor(grant.profile, grant.scope, form.get('resource'))),
				token_type: 'Bearer',
				scope: grant.scope,
				id_token: idToken
			});
		};

		const creasyFile = async () => {
			const body = request.method === 'PUT' ? await buffer(request) : undefined;
			const [, token] = (request.headers.authorization ?? '').split(' ');
			const { payload } = await jwtVerify(token ?? '', publicKey, {
				issuer,
				audience: issuer
			}).catch(() => ({ payload: undefined }));
			const refuse = (status: number, code: string, message = code) =>
				json({ error: { code, message } }, status);
			if (!payload) return refuse(401, 'Unauthorized');
			const own = `${payload.sub}/`;
			const mine = [...files.stored].filter(([key]) => key.startsWith(own)).reverse();
			const used = mine.reduce((sum, [, { bytes }]) => sum + bytes.length, 0);
			if (url.pathname === '/api/apps/usage') return json({ used, limit: files.limit });
			if (url.pathname === '/api/apps/files')
				return json({
					items: files.unlisted ? [] : mine.map(([key]) => ({ name: key.split('/').at(-1) })),
					nextCursor: null
				});
			if (request.method === 'POST') {
				const { op, key } = JSON.parse(await text(request)) as { op: string; key: string };
				if (op !== 'delete') return refuse(422, 'Validation');
				files.stored.delete(own + key);
				return json({ ok: true });
			}
			const key = url.searchParams.get('key')!;
			if (body) {
				if (used + body.length > files.limit)
					return refuse(
						409,
						'Conflict',
						'Your storage has hit its limit. Please contact us if you need more storage.'
					);
				files.stored.set(own + key, { type: request.headers['content-type']!, bytes: body });
				return json({ ok: true, file: { key, size: body.length } });
			}
			const found = files.stored.get(own + key);
			if (!found) return refuse(404, 'NotFound');
			files.downloads++;
			return response.writeHead(200, { 'content-type': found.type }).end(found.bytes);
		};

		if (url.pathname.startsWith('/api/')) return void creasyFile().catch(() => response.destroy());
		switch (url.pathname) {
			case '/.well-known/openid-configuration':
				return json({
					issuer,
					authorization_endpoint: `${issuer}/authorize`,
					token_endpoint: `${issuer}/token`,
					revocation_endpoint: `${issuer}/revoke`,
					jwks_uri: `${issuer}/jwks`,
					id_token_signing_alg_values_supported: ['EdDSA'],
					code_challenge_methods_supported: ['S256'],
					authorization_response_iss_parameter_supported: true
				});
			case '/jwks':
				return json({ keys: [jwk] });
			case '/token':
				return void token();
			case '/revoke':
				return void text(request).then((body) => {
					renewable.delete(new URLSearchParams(body).get('token') ?? '');
					files.revoked++;
					json({});
				});
			case '/authorize': {
				const link = (label: string, to: URL) =>
					`<p><a href="${to.href.replaceAll('&', '&amp;')}">${label}</a></p>`;
				return response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(
					`<h1>Fake Creasy</h1>${Object.entries(people)
						.map(([name, profile]) => link(name, approve(url, issuer, profile)))
						.join('')}${link('cancel', cancel(url, issuer))}`
				);
			}
			default:
				return json({ error: 'not_found' }, 404);
		}
	});

	await new Promise<void>((resolve) => server.listen(port, 'localhost', resolve));
	const address = server.address();
	if (!address || typeof address === 'string') throw new Error('No port.');
	issuer = `http://localhost:${address.port}`;
	return { issuer, files, close: () => server.close() };
}
