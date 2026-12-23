<script lang="ts">
	import type { PageProps } from './$types';
	import Recording from './Recording.svelte';

	let { data, form }: PageProps = $props();
</script>

<!-- One leads to another, which starts anew. -->
{#key data.id}
	<Recording {data} {form} />
{/key}
