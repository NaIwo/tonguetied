<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const title = $derived(`Delete ${data.name}`);
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<Page {title} back={{ href: '/settings/language', name: 'I am learning' }} narrow>
	<section class="panel" aria-label={title}>
		<Form>
			{#snippet children(pending)}
				<p>All your lessons, words and progress in {data.name} are deleted for good.</p>
				<button class="button danger" name="language" value={data.code}>
					{pending ? 'Deleting…' : 'Delete for good'}
				</button>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	button {
		justify-self: start;
	}
</style>
