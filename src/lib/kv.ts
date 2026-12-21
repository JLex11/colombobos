/**
 * Wrapper seguro sobre el binding `DATA_KV` de Cloudflare Workers.
 *
 * Compatible con:
 * - Un `KVNamespace` inyectado explícitamente (útil para tests y Cron Triggers).
 * - `locals.env?.DATA_KV` o `locals.runtime?.env?.DATA_KV` (sin lanzar error
 *   cuando `@astrojs/cloudflare` v15 expone el getter deprecado que arroja).
 * - `import('cloudflare:workers')` en runtime de Workers.
 */

export interface KvStoreLike {
	get(key: string, type: 'json'): Promise<unknown>;
	put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface PutKvOptions {
	expirationTtl?: number;
	kv?: unknown;
	locals?: unknown;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
	return typeof valor === 'object' && valor !== null;
}

function esKvStore(valor: unknown): valor is KvStoreLike {
	return (
		esObjeto(valor) &&
		typeof valor.get === 'function' &&
		typeof valor.put === 'function'
	);
}

function extraerKvDesdeLocals(locals: unknown): KvStoreLike | null {
	if (!esObjeto(locals)) return null;

	try {
		const env = locals.env;
		if (esObjeto(env) && esKvStore(env.DATA_KV)) {
			return env.DATA_KV;
		}
	} catch {
		// Ignorar acceso no soportado.
	}

	try {
		// En Astro 6/7 + @astrojs/cloudflare v15 `locals.runtime.env` lanza un error.
		const runtime = locals.runtime;
		if (esObjeto(runtime)) {
			const env = runtime.env;
			if (esObjeto(env) && esKvStore(env.DATA_KV)) {
				return env.DATA_KV;
			}
		}
	} catch {
		// Fallback al módulo `cloudflare:workers`.
	}

	return null;
}

export async function resolverDataKv(kvOrLocals?: unknown): Promise<KvStoreLike | null> {
	if (esKvStore(kvOrLocals)) {
		return kvOrLocals;
	}

	const desdeLocals = extraerKvDesdeLocals(kvOrLocals);
	if (desdeLocals) {
		return desdeLocals;
	}

	try {
		const mod = await import('cloudflare:workers');
		const env = (mod as unknown as { env?: unknown }).env;
		if (esObjeto(env) && esKvStore(env.DATA_KV)) {
			return env.DATA_KV;
		}
	} catch {
		// En dev local sin workerd o en `bun test` no existe `cloudflare:workers`.
	}

	return null;
}

export async function getKvJson<T>(key: string, kvOrLocals?: unknown): Promise<T | null> {
	const kv = await resolverDataKv(kvOrLocals);
	if (!kv) return null;

	try {
		const valor = await kv.get(key, 'json');
		if (valor === null || valor === undefined) return null;
		return valor as T;
	} catch {
		return null;
	}
}

export async function putKvJson<T>(
	key: string,
	value: T,
	options?: PutKvOptions | number,
	kvOrLocals?: unknown,
): Promise<boolean> {
	const opts: PutKvOptions =
		typeof options === 'number' ? { expirationTtl: options } : (options ?? {});
	const fuenteKv = opts.kv ?? opts.locals ?? kvOrLocals;
	const kv = await resolverDataKv(fuenteKv);
	if (!kv) return false;

	try {
		const serialized = JSON.stringify(value);
		const putOpts =
			typeof opts.expirationTtl === 'number' && Number.isFinite(opts.expirationTtl) && opts.expirationTtl > 0
				? { expirationTtl: Math.round(opts.expirationTtl) }
				: undefined;
		await kv.put(key, serialized, putOpts);
		return true;
	} catch {
		return false;
	}
}
