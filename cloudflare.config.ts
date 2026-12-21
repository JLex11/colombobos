import { bindings, defineConfig, triggers } from 'cf/config';
import * as entrypoint from './src/worker.ts' with { type: 'cf-worker' };

export default defineConfig({
	worker: {
		name: 'colombobos',
		compatibilityDate: '2026-12-17',
		compatibilityFlags: ['global_fetch_strictly_public'],
		entrypoint,
		env: {
			ASSETS: bindings.assets(),
			DATA_KV: bindings.kv(),
			AI: bindings.ai(),
		},
		triggers: [triggers.scheduled({ schedule: '0 */6 * * *' })],
		observability: {
			enabled: true,
		},
	},
});
