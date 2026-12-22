import { SITE_HOST } from '../consts';
import nacional from '../data/colombia.json';
import { capa, encuadrar, proyectar, type Encuadre } from './encuadreMunicipal';
import type { ComparacionMunicipal } from './comparacionMunicipal';
import { departamentos, indicadores, indicador, mostrar, type Zona } from './territorios';
import { escaparXml } from './tarjeta-svg';

export type Limites = Record<string,[string,number,number]>;
const azul = '#244be8', ambar = '#a84f08';
const pais:Limites = Object.fromEntries(Object.entries(nacional).map(([id,[d,x,y]]) =>
	[id,[String(d),Number(x),Number(y)] as [string,number,number]]));

function matriz({x,y,escala}:Encuadre) {
	return `translate(${x} ${y}) scale(${escala}) translate(-240 -215)`;
}

function mapa({primero:a,segundo:b}:ComparacionMunicipal, primera:Limites, segunda:Limites) {
	const uno = primera[a.id], dos = segunda[b.id];
	if (!uno || !dos) {
		// Nuevo Belén de Bajirá aún no tiene geometría. Mostrar solo los departamentos.
		return `<g transform="translate(60 16) scale(1.36)" stroke="white">${Object.entries(pais).map(([id,[d]]) =>
			`<path d="${d}" fill="${id===a.depto ? azul : id===b.depto ? ambar : '#dbeafe'}"/>`).join('')}</g>
			<text x="312" y="614" font-size="20" text-anchor="middle">Ubicación departamental</text>`;
	}
	const region = capa(a.depto,b.depto);
	const p = {x:uno[1],y:uno[2]}, q = proyectar(region,{x:dos[1],y:dos[2]});
	const camara = encuadrar(p,q,-1,region);
	const fondo = capa(a.depto);
	function limites(datos:Limites, tono:string, plano?:Encuadre) {
		const ancho = 1.1/(camara.escala*(plano?.escala ?? 1));
		return `<g transform="${plano ? matriz(plano) : ''}" stroke="#fff" stroke-width="${ancho}" fill-rule="evenodd">${Object.entries(datos).map(([id,[d]]) => {
			if (datos === pais && (id===a.depto || id===b.depto)) return '';
			return `<path d="${d}" fill="${id===a.id ? azul : id===b.id ? ambar : tono}"/>`;
		}).join('')}</g>`;
	}
	return `<g transform="translate(312 315) scale(1.35) translate(-240 -215)">
		<g transform="${matriz(camara)}">
			${limites(pais,'#e4ebf5',fondo)}
			${limites(primera,'#bed3fa')}
			${a.depto===b.depto ? '' : limites(segunda,'#f9dfbd',region)}
		</g>
		${[p,q].map((punto,i)=>{
			const {x,y} = proyectar(camara,punto);
			return `<circle cx="${x}" cy="${y}" r="12" fill="${i ? ambar : azul}" stroke="white" stroke-width="4"/>`;
		}).join('')}
	</g>`;
}

export function imagenComparacion(par:ComparacionMunicipal, primera:Limites, segunda:Limites) {
	const fuente = par.tipo==='poblacion' ? 'DANE' : par.tipo==='inversion' ? 'DNP y DANE' : 'DNP';
	return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Geist" font-weight="700" fill="#0f172a">
		<rect width="1200" height="630" fill="white"/>
		<svg x="576" width="624" height="630" overflow="hidden">${mapa(par,primera,segunda)}</svg>
		<rect width="576" height="630" fill="white"/>
		<text x="48" y="65" font-size="30" fill="${azul}">Colombobos</text>
		<text x="48" y="145" font-size="42" letter-spacing="-1">${indicadores[par.tipo]}</text>
		<path d="M49 163 Q145 154 245 162" stroke="${azul}" fill="none" stroke-width="5" stroke-linecap="round"/>
		${[par.primero,par.segundo].map((m,i)=>{
			const color = i ? ambar : azul;
			return `<g transform="translate(48 ${i ? 398 : 230})">
				<circle cx="11" cy="-10" r="11" fill="${color}"/>
				<text x="36" font-size="${Math.min(32,Math.floor(765/m.nombre.length))}">${escaparXml(m.nombre)}</text>
				<text x="36" y="31" font-size="22" fill="#526480">${escaparXml(departamentos[m.depto])}</text>
				<text x="34" y="99" font-size="60" letter-spacing="-1" fill="${color}">${escaparXml(m.cifra)}</text>
			</g>`;
		}).join('')}
		<text x="48" y="557" font-size="18" fill="${azul}">${escaparXml(SITE_HOST)}/tu-ciudad</text>
		<text x="48" y="590" font-size="19" fill="#526480">2025 · ${fuente} · Mapa DANE vía OCHA</text>
	</svg>`;
}

export function imagenFicha(m: Zona) {
	const pago = indicador([m], 'pago').valor;
	const inversion = indicador([m], 'inversion').valor;
	return imagenTerritorial(m.nombre, departamentos[m.depto], inversion, pago);
}

export function imagenTerritorial(nombre: string, region: string, inversion: number | null, pago: number | null) {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Geist" font-weight="700" fill="#0f172a">
		<rect width="1200" height="630" fill="white"/>
		<text x="60" y="80" font-size="32" fill="${azul}">Colombobos</text>
		<text x="1140" y="80" font-size="30" text-anchor="end">${escaparXml(region)} · 2025</text>
		<text x="60" y="200" font-size="${Math.min(86, Math.floor(1370 / nombre.length))}">${escaparXml(nombre)}</text>
		<path d="M60 225 Q212 210 348 223" stroke="${azul}" fill="none" stroke-width="7"/>
		<text x="60" y="320" font-size="32">Inversión por habitante</text>
		<text x="740" y="320" font-size="32">Porcentaje pagado</text>
		<text x="60" y="410" font-size="72" fill="${azul}">${inversion === null ? 'En revisión' : mostrar(inversion, 'inversion')}</text>
		<text x="740" y="410" font-size="72">${mostrar(pago, 'pago')}</text>
		${pago === null ? '' : `<rect x="60" y="464" width="1080" height="22" fill="#dbeafe"/>
		<rect x="60" y="464" width="${10.8 * pago}" height="22" fill="${azul}"/>`}
		<text x="60" y="570" font-size="24" fill="#526480">DNP · MapaInversiones y DANE</text>
		<text x="1140" y="570" font-size="24" text-anchor="end" fill="${azul}">${escaparXml(SITE_HOST)}</text>
	</svg>`;
}
