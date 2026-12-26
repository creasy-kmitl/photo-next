// Runs before `bun run dev`. Alchemy would keep running without a site when the port is taken.
// It is `predev` and not `&&` in `dev`, which would leave Alchemy running when `dev` is stopped.
import { connect } from 'node:net';

/** The one that Google and Creasy know. `DEV_PORT=5181 bun run dev` starts a second one beside it. */
export const devPort = Number(process.env.DEV_PORT ?? 5173);

const answers = (host: string) =>
	new Promise<boolean>((resolve) => {
		const socket = connect(devPort, host);
		socket.once('error', () => resolve(false));
		socket.once('connect', () => {
			socket.destroy();
			resolve(true);
		});
	});

if (import.meta.main && ((await answers('127.0.0.1')) || (await answers('::1')))) {
	console.error(`Port ${devPort} is taken. Open http://localhost:${devPort} to see what runs there.

  Which program it is:      lsof -nP -iTCP:${devPort} -sTCP:LISTEN
  Start a second one:       DEV_PORT=${devPort + 8} bun run dev`);
	process.exit(1);
}
