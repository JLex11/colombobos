import { handle } from '@astrojs/cloudflare/handler';
import { type CronEnv, ejecutarSincronizacionCron } from './lib/cron';
import { sincronizarMunicipios } from './lib/sincronizarMunicipios';

interface ExecutionContextLike {
	waitUntil(promise: Promise<unknown>): void;
}

export default {
	fetch: handle,
	scheduled(_controller: unknown, env: CronEnv, ctx: ExecutionContextLike) {
		if (env.DATA_KV) ctx.waitUntil(
			sincronizarMunicipios(env.DATA_KV,env.SOCRATA_APP_TOKEN).catch(error => {
				console.error('[colombobos:municipios]',String(error));
				throw error;
			}),
		);
		ctx.waitUntil(
			ejecutarSincronizacionCron(env).then((res) => {
				if (res.errores.length > 0) {
					console.warn('[colombobos:cron]', JSON.stringify(res));
				}
			}),
		);
	},
};
