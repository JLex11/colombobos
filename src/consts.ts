import { origenPublico } from './site.mjs';

export const SITE_ORIGIN = origenPublico(import.meta.env.SITE);
export const SITE_HOST = new URL(SITE_ORIGIN).host;
export const SITE_TITLE = 'Colombobos';
export const SITE_DESCRIPTION =
	'Las cuentas públicas de Colombia explicadas en español claro, con cifras oficiales verificables y sin sesgo partidista.';
