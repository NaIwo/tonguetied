<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const settings = $derived(data.settings);
</script>

<svelte:head>
	<title>About you – Tonguetied</title>
</svelte:head>

<Page title="About you" back={{ href: '/settings', name: 'Settings' }} narrow>
	<section class="panel" aria-label="About you">
	<Form>
		{#snippet children(pending)}
			<Field
				name="name"
				label="Name"
				hint="You still log in as {settings.username}."
				value={form?.name ?? settings.name}
				error={form?.nameProblem}
				autocomplete="given-name"
			/>
			<Field
				name="interests"
				label="Interests"
				hint="One per line. The teacher adds what you mention in lessons."
				rows={6}
				value={form?.interests ?? settings.interests}
				error={form?.interestsProblem}
			/>
			<Save label="Save" {pending} saved={form?.saved} />
		{/snippet}
	</Form>
	</section>
</Page>
