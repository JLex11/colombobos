import { macroPara, type Datos, type Presupuesto } from '../src/lib/cifras';

// Corte fijo para comprobar textos y redondeos cuando cambien los respaldos semanales.
export function macroNoviembre2026() {
	const macro = macroPara(noviembre2026);
	const dian = macro.recaudoDIAN;
	dian.metaBillones = 316.2;
	dian.cumplimientoPct = dian.valor / dian.metaBillones * 100;
	dian.faltanteBillones = dian.metaBillones - dian.valor;
	return macro;
}

const pgn: Presupuesto = {
	fecha: '2026-11-30', anterior: 526715402805370, inicial: 546975198920436,
	vigente: 543234076759909, compromisos: 473172379243035, pagos: 425276929303897,
	obligaciones: 426253757728530, propios: 27240760399376,
	sectores: [93191505905792, 88222747858476, 78822261242286, 68911268276600,
		56469811047585, 27301897139599, 17707184473233],
	educacionAnterior: 81643604329295, educacionPagos: 78893274380404, educacionCompromisos: 82458186039415,
};

export const noviembre2026: Datos = {
	pgn, comparable: pgn,
	dian: { fecha: '2026-10-31', pesos: 261819387627816 },
	referencia: {
		fecha: pgn.fecha, ipc: 6.62, poblacion: 53399171, anterior: 53057212,
		urlIpc: 'https://www.dane.gov.co/files/operaciones/IPC/nov2026/anex-IPC-nov2026.xlsx',
	},
};
