import { handle } from '@astrojs/cloudflare/handler';
import { type CronEnv, ejecutarSincronizacionCron } from './lib/cron';

interface ExecutionContextLike {
	waitUntil(promise: Promise<unknown>): void;
}

export default {
	fetch: handle,
	scheduled(_controller: unknown, env: CronEnv, ctx: ExecutionContextLike) {
		ctx.waitUntil(
			ejecutarSincronizacionCron(env).then((res) => {
				if (res.errores.length > 0) {
					console.warn('[colombobos:cron]', JSON.stringify(res));
				}
			}),
		);
	},
};
