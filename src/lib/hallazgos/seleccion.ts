import { temas, type Hallazgo } from './modelo';

const diaMs = 86_400_000;
const bogota = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' });
const claves = Object.keys(temas) as (keyof typeof temas)[];
type Entrada = Hallazgo & { publicada?: string; revision?: number; cambio?: string };

export function estado(h: Entrada, dia: number) {
	const edad = dia - Date.parse(h.fuentes[0].fechaCorte) / diaMs;
	const dias = h.publicada ? dia - Date.parse(h.publicada) / diaMs : Infinity;
	if (h.tema === 'regiones' || h.id === 'deuda-historica') return 'Contexto histórico';
	const limite = h.tema === 'impuestos' ? 75 : h.id === 'deficit' ? 120 : 90;
	if (edad > limite) return 'Corte antiguo';
	if (dias >= 0 && dias < 3) return (h.revision ?? 1) > 1 ? 'Actualizado' : 'Nuevo corte';
	return 'En seguimiento';
}

export function seleccionar<T extends Entrada>(lista: T[], filtro: string | null, fecha = new Date()) {
	const dia = Date.parse(bogota.format(fecha)) / diaMs;
	const tema = claves.find(t => t === filtro && lista.some(h => h.tema === t));
	const candidatos = lista.filter(h => !tema || h.tema === tema);
	const disponibles = claves.filter(t => candidatos.some(h => h.tema === t));
	const seleccion: (T & { titular: string; etiqueta: string })[] = [];
	const etiquetas = new Map(candidatos.map(h => [h, estado(h,dia)]));
	const novedades = candidatos.filter(h => ['Nuevo corte','Actualizado'].includes(etiquetas.get(h)!));
	const vistos = new Set<string>();
	if (!disponibles.length) return { tema, seleccion };
	const rotables = novedades.length ? novedades : candidatos;
	const turnos = disponibles.filter(t => rotables.some(h => h.tema === t));
	const turno = turnos[dia % turnos.length];
	const relevancia = (h: T) => {
		const edad = dia - Date.parse(h.fuentes[0].fechaCorte) / diaMs;
		return 30 * Math.max(0, 1 - edad / 120) + 25 * h.magnitud +
			(novedades.includes(h) ? 60 + (h.cambio ? 10 : 0) : etiquetas.get(h) === 'Corte antiguo' ? -25 : 0);
	};
	// En cada vuelta por los temas, darle portada a otra historia del mismo tema.
	const portadas = rotables.filter(h => h.tema === turno).sort((a,b) => relevancia(b) - relevancia(a));
	const vuelta = Math.floor(dia / turnos.length);
	const destacada = portadas[vuelta % portadas.length];

	while (candidatos.length) {
		const anterior = seleccion.at(-1);
		const nuevaRonda = candidatos.every(h => vistos.has(h.tema));
		if (nuevaRonda) vistos.clear();
		const puntaje = (h: T) => {
			if (!anterior && h === destacada) return Infinity;
			const variedad = anterior?.grafico.tipo !== h.grafico.tipo ? 10 : 0;
			const rotacion = (dia + lista.indexOf(h)) % 3;
			return relevancia(h) + variedad + rotacion * 8;
		};
		const ganador = candidatos.filter(h => !vistos.has(h.tema)).sort((a,b) => puntaje(b) - puntaje(a))[0];
		const ciclo = ganador === destacada ? Math.floor(vuelta / portadas.length) : dia;
		seleccion.push({ ...ganador, etiqueta: etiquetas.get(ganador)!, titular: ganador.titulos[(ciclo + lista.indexOf(ganador)) % 2] });
		vistos.add(ganador.tema);
		candidatos.splice(candidatos.indexOf(ganador), 1);
	}
	return { tema, seleccion };
}
