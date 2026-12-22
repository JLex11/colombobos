import { construirHeadersSoda, DATASET_SECOP_CONTRATOS, SODA_BASE_URL } from '../src/lib/fuentes';
import { filtroContratos, type Entidad } from '../src/lib/directa';

const limite = 50000;
const directa = 'Contratación directa';
const ofertas = 'Contratación Directa (con ofertas)';

export function ultimoMesCompleto(ahora: Date) {
	const colombia = new Date(ahora.getTime() - 5 * 3600000);
	return new Date(Date.UTC(colombia.getUTCFullYear(), colombia.getUTCMonth(), 0)).toISOString().slice(0, 10);
}

function identificador(valor: unknown) {
	if (typeof valor !== 'string' || !/^[1-9]\d*$/.test(valor)) throw Error('Identificador SECOP inválido');
	return valor;
}

// SECOP publica hasta cuatro decimales. Conciliar antes de redondear a pesos.
function monto(valor: unknown) {
	if (typeof valor !== 'string' || !/^\d+(\.\d{1,4})?$/.test(valor)) throw Error('Monto SECOP inválido');
	const [entero, fraccion = ''] = valor.split('.');
	const n = BigInt(entero + fraccion.padEnd(4, '0'));
	if (n <= 0n) throw Error('Monto SECOP sin valor positivo');
	return n;
}

function pesos(n: bigint) {
	const valor = Number((n + 5000n) / 10000n);
	if (!Number.isSafeInteger(valor)) throw Error('Monto SECOP fuera de rango');
	return valor;
}

function grupo(f: Record<string, unknown>) {
	const modalidad = f.modalidad_de_contratacion;
	const n = Number(identificador(f.n));
	if (!Number.isSafeInteger(n) || typeof modalidad !== 'string' || !modalidad.trim()
		|| (/directa/i.test(modalidad) && modalidad !== directa && modalidad !== ofertas))
		throw Error('Revisar modalidad o cantidad SECOP');
	return { modalidad, n, valor: monto(f.valor) };
}

export function consolidar(fechaCorte: string, filas: unknown, control: unknown) {
	if (!Array.isArray(filas) || !filas.length || filas.length >= limite || !Array.isArray(control) || !control.length)
		throw Error('Respuesta SECOP incompleta');
	const pendientes = new Map<string, ReturnType<typeof grupo>>();
	for (const f of control) {
		const g = grupo(f);
		if (pendientes.has(g.modalidad)) throw Error('Modalidad duplicada');
		pendientes.set(g.modalidad, g);
	}
	if (!pendientes.has(directa) || pendientes.size < 2) throw Error('Cobertura SECOP incompleta');
	const porCodigo = new Map<string, {
		nit: string; nombres: Map<string, number>; contratos: number; directos: number; conOfertas: number;
		valor: bigint; valorDirecto: bigint; mayor: bigint;
	}>();
	for (const f of filas) {
		const { modalidad, n, valor } = grupo(f);
		const mayor = monto(f.mayor);
		const codigo = identificador(f.codigo_entidad);
		const nit = identificador(f.nit_entidad);
		const nombre = typeof f.nombre_entidad === 'string' ? f.nombre_entidad.trim().replace(/\s+/g, ' ') : '';
		const saldo = pendientes.get(modalidad);
		if (!nombre || !saldo || mayor > valor || mayor * BigInt(n) < valor) throw Error('Grupo SECOP inválido');
		saldo.n -= n;
		saldo.valor -= valor;
		const e = porCodigo.get(codigo) ?? { nit, nombres: new Map<string, number>(), contratos: 0,
			directos: 0, conOfertas: 0, valor: 0n, valorDirecto: 0n, mayor: 0n };
		if (nit !== e.nit) throw Error('Código SECOP con varios NIT');
		e.nombres.set(nombre, (e.nombres.get(nombre) ?? 0) + n);
		e.contratos += n;
		e.valor += valor;
		if (mayor > e.mayor) e.mayor = mayor;
		if (modalidad === directa || modalidad === ofertas) {
			e.directos += n;
			e.valorDirecto += valor;
			if (modalidad === ofertas) e.conOfertas += n;
		}
		porCodigo.set(codigo, e);
	}
	if ([...pendientes.values()].some(g => g.n !== 0 || g.valor !== 0n)) throw Error('No concilian los totales SECOP por modalidad');
	const entidades: Entidad[] = Array.from(porCodigo, ([codigo, e]) => {
		const [nombre, ...otrosNombres] = [...e.nombres.keys()].sort((a,b) =>
			e.nombres.get(b)! - e.nombres.get(a)! || a.localeCompare(b, 'es'));
		return { codigo, nit: e.nit, nombre, otrosNombres, contratos: e.contratos, directos: e.directos,
			conOfertas: e.conOfertas, pesos: pesos(e.valor), pesosDirectos: pesos(e.valorDirecto), mayor: pesos(e.mayor) };
	}).sort((a, b) => a.codigo.localeCompare(b.codigo));
	return { fechaCorte, entidades };
}

export async function consultarDirecta(fechaCorte: string, solicitar = fetch) {
	async function consultar(detalle: boolean) {
		const campos = (detalle ? 'codigo_entidad,nit_entidad,nombre_entidad,' : '') + 'modalidad_de_contratacion';
		const params = new URLSearchParams({
			$select: campos + ',count(*) as n,sum(valor_del_contrato) as valor' + (detalle ? ',max(valor_del_contrato) as mayor' : ''),
			$where: filtroContratos(fechaCorte), $group: campos, $limit: String(limite),
		});
		const r = await solicitar(SODA_BASE_URL + '/' + DATASET_SECOP_CONTRATOS + '.json?' + params, {
			headers: construirHeadersSoda(process.env.SOCRATA_APP_TOKEN), signal: AbortSignal.timeout(150000),
		});
		if (!r.ok) throw Error('SECOP II HTTP ' + r.status);
		return r.json();
	}
	const [filas, control] = await Promise.all([consultar(true), consultar(false)]);
	return consolidar(fechaCorte, filas, control);
}

if (import.meta.main) {
	const archivo = Bun.file('src/data/directa.json');
	const fecha = ultimoMesCompleto(new Date());
	if (await archivo.exists() && (await archivo.json()).fechaCorte > fecha) throw Error('El corte SECOP retrocedió');
	const corte = await consultarDirecta(fecha);
	const lineas = corte.entidades.map(e => JSON.stringify(e)).join(',\n');
	await Bun.write(archivo, `{"fechaCorte":"${fecha}","entidades":[\n${lineas}\n]}\n`);
	console.log('SECOP II hasta', fecha, '· Entidades', corte.entidades.length);
}
