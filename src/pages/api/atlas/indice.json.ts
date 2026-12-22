import { municipios } from '../../../lib/territorios';

export const prerender = true;
export const GET = () => Response.json(municipios.map(({id,nombre}) => ({id,nombre})));
