import { validarCorte, type CorteMunicipal, type Detalle } from '../src/lib/corteMunicipal';
import { municipios, departamentos, porDepartamento } from '../src/lib/territorios';
import fechas from '../src/data/fechas-fichas.json';

export async function archivosFichas(corte: CorteMunicipal) {
	validarCorte(corte);
	const zonas = new Map(corte.zonas.map(m => [m.id, m]));
	const cambios: Record<string, string> = { ...fechas.cambios };
	const archivos = new Map<string, string>();
	let directorio = false;
	for (const { id, ciudades } of porDepartamento) {
		const ruta = 'src/data/territorios/serie-' + id + '.json';
		const detalles: Record<string, Detalle> = await Bun.file(ruta).json();
		let serie = false;
		for (const m of ciudades) {
			const nuevo = corte.detalles[m.id];
			const cambioZona = !Bun.deepEquals(m, zonas.get(m.id));
			const cambioDetalle = !Bun.deepEquals(detalles[m.id], nuevo);
			if (!cambioZona && !cambioDetalle) continue;
			cambios[m.id] = new Date().toISOString().slice(0, 10);
			directorio ||= cambioZona;
			if (cambioDetalle) {
				detalles[m.id] = { serie: nuevo.serie, proyectos: nuevo.proyectos };
				serie = true;
			}
		}
		if (serie) archivos.set(ruta, JSON.stringify(detalles));
	}
	if (directorio) {
		const filas = municipios.map(m => {
			const z = zonas.get(m.id)!;
			return [z.id, z.nombre, z.habitantes, z.capital, z.propios, z.ingresos, z.inversion, z.pagos, z.contratos];
		});
		archivos.set('src/data/territorios.json', JSON.stringify({ departamentos, municipios: filas }));
	}
	if (archivos.size) {
		archivos.set('src/data/fechas-fichas.json', JSON.stringify({ ...fechas, cambios }, null, '\t') + '\n');
	}
	return archivos;
}
