<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Password – Tonguetied</title>
</svelte:head>

<Page title="Password" back={{ href: '/settings', name: 'Settings' }} narrow>
	<section class="panel" aria-label="Password">
	<Form reset>
		{#snippet children(pending)}
			<input
				type="text"
				name="username"
				defaultValue={data.username}
				autocomplete="username"
				readonly
				hidden
			/>
			<Field
				name="current"
				type="password"
				label="Current password"
				error={form?.currentError}
				autocomplete="current-password"
			/>
			<Field
				name="next"
				type="password"
				label="New password"
				hint="At least 8 characters. Logs out your other devices."
				error={form?.nextError}
				autocomplete="new-password"
			/>
			<Save label="Change password" {pending} saved={form?.saved} />
		{/snippet}
	</Form>
	</section>
</Page>
