<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Field from '#lib/components/Field.svelte';
	import FilePicker from '#lib/components/FilePicker.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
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
	<section class="panel" aria-label="A link or a text">
		<Form files>
			{#snippet children(pending)}
				<Field
					name="link"
					label="Link to an article"
					inputmode="url"
					autocapitalize="off"
					autocomplete="off"
					spellcheck="false"
					placeholder="https://"
					required={false}
					value={form?.given}
					error={form?.given && form.importError}
				/>
				<Field name="text" label="Or paste the text" rows={6} value={form?.pasted} />
				{#if form?.importError && !form.given && !form.areFiles}
					<p class="error" role="alert">{form.importError}</p>
				{/if}
				<Save label="Open" busy="Opening…" {pending} />
			{/snippet}
		</Form>
	</section>
	<section class="panel" aria-label="Files">
		<Form files>
			{#snippet children(pending)}
				<FilePicker
					name="file"
					multiple
					accept="image/*,.pdf,.txt,.md"
					aria-label="A PDF, photos or a text file"
					aria-describedby={form?.areFiles ? 'file-error' : undefined}
					onchange={({ currentTarget }) => send(currentTarget)}
					bind:input={chosen}
					early={sendEarly}
				>
					A PDF, photos or a text file
				</FilePicker>
				<p class="muted" role="status">{pending || preparing ? 'Opening…' : ''}</p>
				{#if form?.areFiles}<p class="error" id="file-error" role="alert">{form.importError}</p>{/if}
				<noscript><button class="button">Open</button></noscript>
			{/snippet}
		</Form>
	</section>
</Page>
