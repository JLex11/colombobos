<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as directorio from '../../lib/territorios';
	import AtlasMunicipal from './AtlasMunicipal.svelte';

	// Un enlace compartido necesita el municipio y su puesto nacional ya en el HTML.
	const props: ComponentProps<typeof AtlasMunicipal> = $props();
</script>

<AtlasMunicipal {...props} {directorio} />
