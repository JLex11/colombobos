import encuadres from '../data/encuadres.json';

export type Encuadre = { x:number; y:number; escala:number };
type Punto = { x:number; y:number };

export function proyectar({ x,y,escala }:Encuadre, punto:Punto) {
	return { x:x+(punto.x-240)*escala, y:y+(punto.y-215)*escala };
}

// Todas las capas se expresan en el plano del primer departamento para conservar el zoom al salir.
export function capa(base:string, region?:string):Encuadre {
	const datos:Record<string,number[]> = encuadres;
	const [cx,cy,k] = datos[base];
	const [x,y,escala] = region ? datos[region] : [240,215,1];
	return { x:240+(x-cx)/k, y:215+(y-cy)/k, escala:escala/k };
}

export function encuadrar(a:Punto, b:Punto, foco:number, segunda:Encuadre):Encuadre {
	const centro = { x:(a.x+b.x)/2, y:(a.y+b.y)/2 };
	const conjunta = Math.min(320/Math.abs(a.x-b.x), 250/Math.abs(a.y-b.y), 10, 10/segunda.escala);
	const punto = foco === 0 ? a : foco === 1 ? b : centro;
	const escala = foco < 0 ? conjunta : Math.max(conjunta*1.65, foco === 0 ? 1 : 1/segunda.escala);
	return { x:240+(240-punto.x)*escala, y:215+(215-punto.y)*escala, escala };
}
