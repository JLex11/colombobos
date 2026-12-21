import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const articuloReformaSchema = z.object({
	id: z.string(),
	numero: z.string(),
	titulo: z.string(),
	impacto: z.enum(['te-sube', 'te-alivia', 'en-debate', 'se-cayo']),
	perfil: z.array(z.enum(['empleado', 'independiente', 'familia', 'pyme', 'comprador-online'])),
	resumenCabecera: z.string(),
	explicacion: z.string(),
	textoOficial: z.string(),
	efectoBaseMensual: z.number(),
	tasaDesdeUvt: z.number().optional(),
	tasaPct: z.number().optional(),
});

const reformas = defineCollection({
	loader: glob({ base: './src/content/reformas', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		titulo: z.string(),
		subtitulo: z.string(),
		badgeEstado: z.string(),
		estadoLegislativo: z.enum(['en-tramite', 'aprobada', 'archivada']),
		pasoActual: z.number().int().min(1),
		pasos: z.array(z.string()).min(2),
		resumen: z.string(),
		fechaCorte: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
		fuente: z.string(),
		urlOficial: z.string().url(),
		uvtReferencia: z.number().optional(),
		ingresoEjemploMensual: z.number().optional(),
		loQueDefienden: z.array(z.string()).min(1),
		loQueCritican: z.array(z.string()).min(1),
		articulos: z.array(articuloReformaSchema).min(1),
	}),
});

export const collections = { reformas };
