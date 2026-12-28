// Brings photo.creasy.club, and the address of the old site's API, from the old site to this one:
// bun scripts/move-address.ts <take|open>
//
// `take` runs before the production deploy, because Alchemy refuses an address that belongs to
// another Worker. Visitors see no change: a page that says the site is closed stands in front of both
// addresses, and still shows the photos that people shared. `open` runs after the deploy and takes
// that page away. The Workers, the database and the files of the old site stay as they are.
//
// Both do their work once. After that there is nothing to do, and the script can go.
import { earlierHost, oldApiHost } from '../src/lib/server/old-links';

type Domain = { hostname: string; service: string; zone_id: string };
type Route = { id: string; pattern: string; script?: string };

const closedPage = 'creasy-photo-maintenance';
const moving = ['photo.creasy.club', oldApiHost];

const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;

async function api<T>(path: string, method = 'GET', body?: object) {
	const answer = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
		method,
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		body: body && JSON.stringify(body),
		signal: AbortSignal.timeout(60_000)
	});
	type Answer = { success: boolean; errors: { code: number; message: string }[]; result: T };
	const { success, errors, result }: Answer = await answer.json();
	if (!success) throw new Error(`${method} ${path}: ${answer.status} ${JSON.stringify(errors)}`);
	return result;
}

const domains = `/accounts/${account}/workers/domains`;
async function domainOf(hostname: string) {
	const found = await api<Domain[]>(`${domains}?hostname=${hostname}`);
	return found.find((domain) => domain.hostname === hostname);
}

async function thisSite() {
	const site = await domainOf(earlierHost);
	if (!site) throw new Error(`No Worker has ${earlierHost}`);
	return site;
}

async function take() {
	const { service, zone_id } = await thisSite();
	for (const hostname of moving) {
		const now = await domainOf(hostname);
		if (now?.service === service) {
			console.log(`${hostname} is here already`);
			continue;
		}
		await api(domains, 'PUT', { hostname, service, zone_id, override_existing_origin: true });
		console.log(`${hostname} went from ${now?.service ?? 'nowhere'} to ${service}`);
	}
}

async function open() {
	const { zone_id } = await thisSite();
	const routes = `/zones/${zone_id}/workers/routes`;
	const closed = (await api<Route[]>(routes)).filter(({ script }) => script === closedPage);
	for (const { id, pattern } of closed) {
		await api(`${routes}/${id}`, 'DELETE');
		console.log(`${pattern} is open`);
	}
	if (!closed.length) console.log('Nothing is closed');
}

const steps = { take, open };
const [step] = process.argv.slice(2);
if (step !== 'take' && step !== 'open')
	throw new Error('Use: bun scripts/move-address.ts <take|open>');
if (!account || !token)
	throw new Error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are missing');
await steps[step]();
