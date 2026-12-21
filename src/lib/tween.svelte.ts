import { interpolarNumero } from './countup';

/**
 * Helper reactivo Svelte 5 (runes) para interpolar suavemente una cifra
 * cada vez que cambia su valor objetivo en el cliente.
 * SSR-safe: inicia siempre en el valor real sin saltar a 0.
 *
 * Si `claveReinicio` cambia (ej. al alternar Modo Casa ↔ Cifras país),
 * anima desde 0 hasta el valor objetivo.
 */
export function crearNumeroAnimado(
	getter: () => number,
	duracionMs = 360,
	claveReinicio?: () => unknown,
) {
	const valorInicial = getter();
	let actual = $state(valorInicial);
	// Variable plana no reactiva para no volver a suscribir el `$effect` en cada frame.
	let actualPlano = valorInicial;
	let previo = valorInicial;
	let clavePrevia: unknown = claveReinicio ? claveReinicio() : undefined;
	let rafId = 0;

	$effect(() => {
		const objetivo = getter();
		const claveActual = claveReinicio ? claveReinicio() : undefined;
		const cambioClave = claveReinicio !== undefined && claveActual !== clavePrevia;

		if (typeof window === 'undefined') {
			actual = objetivo;
			actualPlano = objetivo;
			previo = objetivo;
			clavePrevia = claveActual;
			return;
		}

		if (objetivo === previo && !cambioClave) {
			return;
		}

		const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		if (reduceMotion || !Number.isFinite(objetivo) || !Number.isFinite(actualPlano)) {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			actual = objetivo;
			actualPlano = objetivo;
			previo = objetivo;
			clavePrevia = claveActual;
			return;
		}

		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}

		const desde = cambioClave ? 0 : actualPlano;
		previo = objetivo;
		clavePrevia = claveActual;

		if (desde === objetivo) {
			actual = objetivo;
			actualPlano = objetivo;
			return;
		}

		actualPlano = desde;
		actual = desde;
		const inicio = performance.now();

		const tick = (ahora: number) => {
			const progreso = Math.min(1, (ahora - inicio) / duracionMs);
			const siguiente = progreso < 1 ? interpolarNumero(desde, objetivo, progreso) : objetivo;
			actualPlano = siguiente;
			actual = siguiente;
			if (progreso < 1) {
				rafId = requestAnimationFrame(tick);
			} else {
				rafId = 0;
			}
		};

		rafId = requestAnimationFrame(tick);

		return () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};
	});

	return {
		get valor() {
			return actual;
		},
	};
}
