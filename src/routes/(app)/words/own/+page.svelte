<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Your own words – Tonguetied</title>
</svelte:head>

<Page title="Your own words" back={{ href: '/words', name: 'Words' }} narrow>
	<section class="panel" aria-label="Your own words">
		<Form>
			{#snippet children(pending)}
				<Field
					name="own"
					label="Your own words"
					hideLabel
					hint="One on each line. With the meaning, if you like: word = meaning"
					rows={6}
					value={form?.own}
					error={form?.ownError}
				/>
				<button class="button">{pending ? 'Saving…' : 'Save'}</button>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	.button {
		justify-self: start;
	}
</style>
