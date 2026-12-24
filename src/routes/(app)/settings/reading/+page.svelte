<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import TextSize from '#lib/components/TextSize.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Texts – Tonguetied</title>
</svelte:head>

<Page title="Texts written for you" back={{ href: '/reading', name: 'Read' }} narrow>
	<div class="panel">
		<Form saves saved={form?.saved}>
			{#snippet children()}
				<TextSize level={data.level} grown={data.grown} usual={data.usual} />
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			{/snippet}
		</Form>
	</div>
</Page>
