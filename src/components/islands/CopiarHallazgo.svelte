<script lang="ts">
	let estado = $state('');
	async function copiar() {
		try {
			await navigator.clipboard.writeText(location.origin + location.pathname);
			estado = 'Enlace copiado';
		} catch {
			estado = 'Copia el enlace desde la barra del navegador.';
		}
	}
</script>

<div class="flex flex-wrap items-center gap-3">
	<button class="action" type="button" onclick={copiar}>Copiar enlace</button>
	<span role="status">{estado}</span>
</div>
