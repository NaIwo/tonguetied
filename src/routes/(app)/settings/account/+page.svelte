<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Delete account – Tonguetied</title>
</svelte:head>

<Page title="Delete account" back={{ href: '/settings', name: data.hasCourse ? 'Settings' : 'Back' }} narrow>
	<section class="panel" aria-label="Delete account">
		{#if data.canDelete}
			<Form>
				{#snippet children(pending)}
					<p>
						All your lessons, words and progress are deleted for good{data.signsOut
							? ', and Claude is signed out'
							: ''}.
					</p>
					<input
						type="text"
						name="username"
						defaultValue={data.username}
						autocomplete="username"
						readonly
						hidden
					/>
					<Field
						name="password"
						type="password"
						label="Password"
						error={form?.problem}
						autocomplete="current-password"
					/>
					<button class="button danger">{pending ? 'Deleting…' : 'Delete for good'}</button>
				{/snippet}
			</Form>
		{:else}
			<p>This is the first account. It can only be deleted once there are no others.</p>
		{/if}
	</section>
</Page>

<style>
	button {
		justify-self: start;
	}
</style>
