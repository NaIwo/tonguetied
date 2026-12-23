<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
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
	const sendEarly = (input: HTMLInputElement) => untrack(() => void send(input));
</script>

<svelte:head>
	<title>New text – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.ideasJob} url="/reading/events" />

<Page
	title={data.isFirst ? 'Reading' : 'New text'}
	back={data.isFirst ? undefined : { href: '/reading', name: 'Reading' }}
>
	<div class="ways">
		<section class="panel" aria-labelledby="write-title">
			<h2 id="write-title">Written for you</h2>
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
					{#if data.unit}
						<label class="check">
							<input
								type="checkbox"
								name="unit"
								value={data.unit.id}
								checked={form?.about === undefined || Boolean(form.unit)}
							/>
							On your path: {data.unit.title}
						</label>
					{/if}
					<Segments
						name="length"
						label="Length"
						hideLabel
						options={LENGTHS}
						value={form?.length ?? 'medium'}
					/>
					<button class="button go">{pending ? 'Starting…' : 'Write it'}</button>
					{#if data.ideas?.length}
						<Ideas ideas={data.ideas} name="idea" lang={data.explainedIn} />
					{:else if data.ideasJob}
						<p class="muted">Thinking of ideas…</p>
					{/if}
				{/snippet}
			</Form>
		</section>

		<section class="panel" aria-labelledby="own-title">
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
					<Field name="text" label="Or paste it" rows={6} value={form?.pasted} />
					{#if form?.importError}
						<p class="error" id="import-error" role="alert">{form.importError}</p>
					{/if}
					<button class="button go">Open</button>
				{/snippet}
			</Form>
		</section>
	</div>
</Page>

<style>
	.ways {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 1rem;
	}

	.go {
		justify-self: start;
	}

	.files {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}
</style>
