<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const options = [
		{ value: 'on', title: 'On', note: 'Everything starts from the topic you are on' },
		{ value: 'off', title: 'Off', note: 'Ideas come from your interests and mistakes' }
	];
</script>

<svelte:head>
	<title>Follow the path – Tonguetied</title>
</svelte:head>

<Page title="Follow the path" back={{ href: '/settings', name: 'Settings' }} narrow>
	<Form keepLatest>
		{#snippet children(_pending, choice)}
			{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
			<Choices name="follow" {options} chosen={choice ?? (data.isFollowed ? 'on' : 'off')} />
		{/snippet}
	</Form>
</Page>
