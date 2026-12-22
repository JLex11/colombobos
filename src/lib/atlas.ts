import { indicador, indicadores, mediana, similares, type Indicador, type Zona } from './territorios';

export async function versionAtlas(build: string, raw: ArrayBuffer | null) {
	if (!raw) return build + '-local';
	const digest = await crypto.subtle.digest('SHA-256', raw);
	return build + '-' + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
}

export function datosDepartamento(id: string, zonas: Zona[]) {
	// Solo los diez vecinos por cada lado pueden entrar en la muestra.
	// Incluimos empates y conservamos el orden del corte como desempate.
	const orden = new Map(zonas.map((m,i) => [m,i]));
	const poblacion = zonas.filter(m => m.habitantes).sort((a,b) => a.habitantes! - b.habitantes!);
	function vecinos(m:Zona) {
		const i = poblacion.indexOf(m);
		if (i < 0) return [];
		let a = Math.max(0,i-10), b = Math.min(poblacion.length,i+11);
		while (a && poblacion[a-1].habitantes === poblacion[a].habitantes) a--;
		while (b < poblacion.length && poblacion[b].habitantes === poblacion[b-1].habitantes) b++;
		return similares(m, poblacion.slice(a,b).sort((x,y) => orden.get(x)! - orden.get(y)!));
	}
	const tipos = Object.keys(indicadores) as Indicador[];
	const nacionales = tipos.map(tipo => {
		const valores = zonas.map(m => indicador([m], tipo).valor)
			.filter(n => n !== null).sort((a,b) => b-a);
		// Los empates comparten el primer puesto del grupo.
		const puestos = new Map<number, number>();
		valores.forEach((n,i) => { if (!puestos.has(n)) puestos.set(n, i+1); });
		return { tipo, puestos, total: valores.length, centro: mediana(valores) };
	});
	const ciudades = zonas.filter(m => m.depto === id).map(m => {
		const cerca = vecinos(m);
		const referencias = Object.fromEntries(nacionales.map(({ tipo, puestos, total, centro }) => {
			const valor = indicador([m], tipo).valor;
			return [tipo, {
				puesto: valor === null ? null : puestos.get(valor), total, centro,
				similar: mediana(cerca.map(o => indicador([o], tipo).valor)),
			}];
		}));
		return { ...m, referencias, vecino: cerca[0] && { id:cerca[0].id, nombre:cerca[0].nombre } };
	});
	return { id, ciudades };
}

export type DatosDepartamento = ReturnType<typeof datosDepartamento>;
