<script lang="ts">
	import { tick } from 'svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import { shrinkPhoto } from '#lib/photos.ts';
	import { ABOUT_MAX, LENGTH_NAMES, type Length } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const LENGTHS = Object.entries(LENGTH_NAMES) as [Length, string][];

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
	const sendEarly = (input: HTMLInputElement) => void send(input);
</script>

<svelte:head>
	<title>New text – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.ideasJob} url="/reading/events" />

<Page
	title={data.isFirst ? 'Reading' : 'New text'}
	back={data.isFirst ? undefined : { href: '/reading', name: 'Reading' }}
>
	<Form action="?/write">
		{#snippet children(pending)}
			<Field
				name="about"
				label="What about?"
				hint="Leave it empty for a surprise."
				value={form?.about ?? ''}
				error={form?.aboutError}
				autocomplete="off"
				maxlength={ABOUT_MAX}
				required={false}
			/>
			<fieldset>
				<legend class="visually-hidden">Length</legend>
				{#each LENGTHS as [value, name] (value)}
					<label>
						<input type="radio" name="length" {value} checked={value === (form?.length ?? 'medium')} />
						<span>{name}</span>
					</label>
				{/each}
			</fieldset>
			<button class="button go">{pending ? 'Starting…' : 'Write it'}</button>

			{#if data.ideas?.length}
				<ul class="ideas" aria-label="Ideas" lang={data.explainedIn}>
					{#each data.ideas as idea (idea)}
						<li><button name="idea" value={idea}>{idea}</button></li>
					{/each}
				</ul>
			{:else if data.ideasJob}
				<p class="muted">Thinking of ideas…</p>
			{/if}
		{/snippet}
	</Form>

	<section aria-labelledby="own-title">
		<h2 id="own-title">Your own</h2>
		<Form action="?/import" files>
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
				<Field
					name="text"
					label="Or paste it"
					rows={5}
					value={form?.pasted ?? ''}
				/>
				{#if form?.importError}
					<p class="error" id="import-error" role="alert">{form.importError}</p>
				{/if}
				<button class="button go">Open</button>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	.muted,
	.error {
		margin: 0;
		color: var(--muted);
	}

	.error {
		color: var(--error);
		font-weight: 550;
	}

	.go {
		justify-self: start;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		margin: 0;
		padding: 0;
		border: 0;
	}

	label {
		position: relative;
		cursor: pointer;
	}

	input[type='radio'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	label > span {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		padding-inline: 1.1rem;
		background: var(--surface);
		color: var(--muted);
		font-weight: 600;
	}

	label:first-of-type > span {
		border-radius: 1.2rem 0 0 0.3rem;
	}

	label:last-of-type > span {
		border-radius: 0 1.2rem 1.2rem 0;
	}

	label:hover > span {
		color: var(--text);
	}

	input:checked + span {
		background: var(--text) !important;
		color: var(--ground) !important;
	}

	input:focus-visible + span {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	.ideas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.ideas button {
		min-height: 2.75rem;
		padding: 0.5rem 1.1rem;
		border: 0;
		border-radius: 1.4rem 1.4rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 550 1rem / 1.35 var(--body);
		text-align: start;
		cursor: pointer;
	}

	.ideas button:hover {
		background: var(--accent);
		color: var(--on-accent);
	}

	section {
		margin-top: 1rem;
		padding-top: 1.75rem;
		border-top: 1px solid var(--separator);
	}

	h2 {
		margin: 0 0 1rem;
		font: 650 1.25rem / 1.3 var(--display);
	}

	.files {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}

	input[type='file'] {
		max-width: 100%;
		color: var(--muted);
		font: inherit;
	}

	input[type='file']::file-selector-button {
		min-height: 3rem;
		margin-right: 1rem;
		padding: 0.6rem 1.4rem;
		border: 0;
		border-radius: 1.5rem 1.5rem 1.5rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 650 1.0625rem var(--body);
		cursor: pointer;
	}
</style>
