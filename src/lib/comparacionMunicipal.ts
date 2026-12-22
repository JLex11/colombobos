import { indicador, indicadores, mostrar, type Indicador, type Zona } from './territorios';

export function indicadorCompartido(params:URLSearchParams):Indicador {
	const id = params.get('indicador');
	return id && Object.hasOwn(indicadores,id) ? id as Indicador : 'inversion';
}

export function comparacionMunicipal(params:URLSearchParams, zonas:Zona[]) {
	const id = params.get('municipio'), con = params.get('con');
	if (!id || !con || id === con) return;
	const a = zonas.find(m => m.id === id), b = zonas.find(m => m.id === con);
	if (!a || !b) return;
	const tipo = indicadorCompartido(params);
	const [primero,segundo] = [a,b].map(m => ({
		...m, cifra:mostrar(indicador([m],tipo).valor,tipo)
	}));
	const consulta = new URLSearchParams({municipio:id,con,indicador:tipo}).toString();
	return {
		primero, segundo, tipo, consulta,
		titulo:`${a.nombre} y ${b.nombre} · ${indicadores[tipo]} — Colombobos`,
		descripcion:`${indicadores[tipo]} en 2025. ${a.nombre} registra ${primero.cifra} y ${b.nombre}, ${segundo.cifra}. Explora la comparación en el mapa.`,
	};
}

export type ComparacionMunicipal = NonNullable<ReturnType<typeof comparacionMunicipal>>;
