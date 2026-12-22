import { writable } from 'svelte/store';

// El mapa puede recibir una selección antes de que se hidrate el comparador.
export const seleccionMunicipal = writable({ a: 'medellin', b: 'bogota' });
