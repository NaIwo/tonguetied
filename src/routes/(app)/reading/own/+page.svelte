<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import { shrinkPhoto } from '#lib/photos.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let preparing = $state(false);
	/** Sends the files right away, as there is nothing else to say about them. */
	async function send(input: HTMLInputElement) {
		if (!input.files?.length || preparing) return;
		preparing = true;
		const files = new DataTransfer();
		for (const file of input.files) files.items.add(await shrinkPhoto(file));
		input.files = files.files;
		await tick();
		preparing = false;
		input.form?.requestSubmit();
	}
	let chosen = $state<HTMLInputElement>();
	/** What was refused must not be sent again along with a text. */
	$effect(() => {
		if (form?.importError && chosen) chosen.value = '';
	});
	/** For files that were chosen before this script had loaded. */
	const sendEarly = (input: HTMLInputElement) => untrack(() => void send(input));
</script>

<svelte:head>
	<title>Your own text – Tonguetied</title>
</svelte:head>

<Page title="Your own text" back={{ href: '/reading', name: 'Reading' }} narrow>
	<section class="panel" aria-label="Your own text">
		<Form files>
			{#snippet children(pending)}
				<div class="files">
					<input
						type="file"
						name="file"
						multiple
						accept="image/*,.pdf,.txt,.md"
						aria-label="A PDF, photos or a text file"
						aria-describedby={form?.importError ? 'import-error' : undefined}
						onchange={({ currentTarget }) => send(currentTarget)}
						bind:this={chosen}
						{@attach sendEarly}
					/>
					<span class="muted">{pending || preparing ? '' : 'PDF, photos or a text file'}</span>
					{#if pending || preparing}<span class="muted" role="status">Opening…</span>{/if}
				</div>
				<Field name="text" label="Or paste it" rows={6} value={form?.pasted} />
				{#if form?.importError}
					<p class="error" id="import-error" role="alert">{form.importError}</p>
				{/if}
				<button class="button">Open</button>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	.button {
		justify-self: start;
	}

	.files {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}
</style>
