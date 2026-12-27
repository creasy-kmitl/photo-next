// A stand-in for creasy.club login: OpenID Connect with PKCE and signed ID tokens.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

export type Profile = { sub: string; email: string; email_verified: boolean; name: string };

export const client = { id: 'test-client', secret: 'test-client-secret' };

export const people = {
	ploy: { sub: 'creasy-1', email: 'ploy@example.com', email_verified: true, name: 'พลอย' },
	/** The first super admin, by SUPER_ADMIN_EMAIL in playwright.config.ts. */
	boss: { sub: 'creasy-3', email: 'boss@example.com', email_verified: true, name: 'บอส' },
	/** Changes her profile, so other tests must not count on it. */
	mali: { sub: 'creasy-4', email: 'mali@example.com', email_verified: true, name: 'มะลิ' },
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
		redirectUri: back.href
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
			const grant = JSON.parse(form.get('code')!) as {
				profile: Profile;
				nonce: string | null;
				challenge: string;
				redirectUri: string;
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
				access_token: 'fake',
				token_type: 'Bearer',
				expires_in: 300,
				scope: 'openid profile email',
				id_token: idToken
			});
		};

		switch (url.pathname) {
			case '/.well-known/openid-configuration':
				return json({
					issuer,
					authorization_endpoint: `${issuer}/authorize`,
					token_endpoint: `${issuer}/token`,
					jwks_uri: `${issuer}/jwks`,
					id_token_signing_alg_values_supported: ['EdDSA'],
					code_challenge_methods_supported: ['S256'],
					authorization_response_iss_parameter_supported: true
				});
			case '/jwks':
				return json({ keys: [jwk] });
			case '/token':
				return void token();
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
	return { issuer, close: () => server.close() };
}
