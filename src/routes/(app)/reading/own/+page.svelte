<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Field from '#lib/components/Field.svelte';
	import FilePicker from '#lib/components/FilePicker.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import { shrinkPhoto } from '#lib/photos.ts';
	import { linkIn } from '#lib/reading.ts';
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
	/** The button says what will happen. */
	let isLink = $state(false);
	$effect(() => void (isLink = linkIn(form?.pasted ?? '') !== null));
	const siteOf = (address: string) => new URL(address).hostname.replace(/^www\./, '');
</script>

<svelte:head>
	<title>Bring your own text – Tonguetied</title>
</svelte:head>

<Page title="Bring your own text" back={{ href: '/reading', name: 'Reading' }} narrow>
	<section
		class="panel"
		aria-label="A text or a link"
		oninput={({ target }) => (isLink = target instanceof HTMLTextAreaElement && linkIn(target.value) !== null)}
	>
		<Form files>
			{#snippet children(pending)}
				{#if form?.from}
					<div role="alert">
						<p class="error">{form.importError}</p>
						<p>
							Open <a href={form.from} target="_blank" rel="noopener noreferrer" data-next>{siteOf(form.from)}</a>, copy
							the text and paste it here.
						</p>
					</div>
					<input type="hidden" name="from" value={form.from} />
				{/if}
				<Field
					name="text"
					label={form?.from ? 'The text' : 'Paste a text or a link'}
					rows={8}
					value={form?.pasted}
					error={form && !form.areFiles && !form.from ? form.importError : undefined}
				/>
				{#key form?.from}
					<Save
						label={isLink ? 'Fetch the text' : 'Open it'}
						busy={isLink ? 'Fetching…' : 'Opening…'}
						{pending}
					/>
				{/key}
			{/snippet}
		</Form>
	</section>
	<section class="panel" aria-label="A file">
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
					{pending || preparing ? 'Opening…' : 'A PDF, photos or a text file'}
				</FilePicker>
				<span class="visually-hidden" role="status">{pending || preparing ? 'Opening…' : ''}</span>
				{#if form?.areFiles}<p class="error" id="file-error" role="alert">{form.importError}</p>{/if}
				<noscript><button class="button">Open it</button></noscript>
			{/snippet}
		</Form>
	</section>
</Page>
