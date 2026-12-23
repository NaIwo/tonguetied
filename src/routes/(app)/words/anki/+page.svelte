<script lang="ts">
	import { tick } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Field from '#lib/components/Field.svelte';
	import FilePicker from '#lib/components/FilePicker.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const ROLE_NAMES = {
		term: 'Word',
		meaning: 'Meaning',
		example: 'Example',
		exampleMeaning: 'Meaning of the example',
		note: 'Note'
	};
	const roles = Object.keys(ROLE_NAMES) as (keyof typeof ROLE_NAMES)[];
	const words = (count: number) => `${count.toLocaleString('en')} ${count === 1 ? 'word' : 'words'}`;

	let which = $state<string>();
	const chosen = $derived(which ?? (data.counts.changed ? 'changed' : data.counts.mine ? 'mine' : 'all'));
	const choices = $derived([
		{ value: 'changed', name: 'New and changed', count: data.counts.changed },
		{ value: 'mine', name: 'All that did not come from Anki', count: data.counts.mine },
		{ value: 'all', name: 'Everything', count: data.counts.all }
	]);

	/** For a file that was chosen before this script had loaded. */
	const sendEarly = (input: HTMLInputElement) => {
		if (input.files?.length) void tick().then(() => input.form?.requestSubmit());
	};

	/** The browser does not say when a download has started. */
	const refresh = () => setTimeout(() => void invalidateAll(), 2000);
	const when = (date: Date) =>
		date.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
</script>

<svelte:head>
	<title>Anki – Tonguetied</title>
</svelte:head>

<Page title="Anki" back={{ href: '/words', name: 'Words' }}>
	<div class="ways">
	{#if data.done}
		<p class="done" role="status" tabindex="-1" data-next>
			{words(data.done.added)} added{data.done.merged
				? `, ${data.done.merged} joined with ones you had`
				: ''}{data.done.skipped ? `, ${data.done.skipped} left out: too long or empty` : ''}.
			<a href="/words?group=added">See them</a>
		</p>
	{/if}
	{#if data.busy}<p class="error" role="alert">{data.busy}</p>{/if}

	{#if data.waiting}
		{const waiting = $derived(data.waiting)}
		<section class="panel" aria-labelledby="waiting-title">
			<h2 id="waiting-title" tabindex="-1" data-next>{waiting.name.replace(/\.\w+$/, '').replaceAll('_', ' ')}</h2>
			<Form action="?/import">
				{#snippet children(pending)}
					{#if waiting.decks.length > 1}
						<fieldset>
							<legend>Decks</legend>
							{#each waiting.decks as { name, notes } (name)}
								<label class="check">
									<input type="checkbox" name="deck" value={name} checked />
									<span>{name.replaceAll('::', ' › ')} <small>{notes}</small></span>
								</label>
							{/each}
						</fieldset>
					{:else}
						<input type="hidden" name="deck" value={waiting.decks[0]?.name ?? ''} />
					{/if}

					{#each waiting.noteTypes as { id, name, notes, cloze, fields, mapping }, index (id)}
						<fieldset>
							<legend>{name} <small>{notes}</small></legend>
							{#if cloze}
								<p class="muted">Sentences with gaps are not words, so these stay in Anki.</p>
							{:else}
								<div class="roles">
									{#each roles as role (role)}
										<label>
											<span>{ROLE_NAMES[role]}</span>
											<select name="{role}{index}" value={String(mapping[role])}>
												<option value="-1">{role === 'term' ? 'Leave these out' : 'None'}</option>
												{#each fields as field, number (number)}
													<option value={String(number)}>
														{field.name}{field.sample ? `: ${field.sample.slice(0, 40)}` : ''}
													</option>
												{/each}
											</select>
										</label>
									{/each}
								</div>
							{/if}
						</fieldset>
					{/each}

					{#if waiting.reviewed}
						<label class="check">
							<input type="checkbox" name="progress" checked />
							<span>With progress <small>{waiting.reviewed} reviewed before</small></span>
						</label>
					{/if}
					{#if form?.importError}<p class="error" role="alert">{form.importError}</p>{/if}
					<div class="buttons">
						<button class="button">{pending ? 'Adding…' : 'Add words'}</button>
						<button class="button quiet" formaction="?/discard">Cancel</button>
					</div>
				{/snippet}
			</Form>
		</section>
	{:else}
		<section class="panel" aria-labelledby="import-title">
			<h2 id="import-title">From Anki</h2>
			<p class="muted">
				In Anki: File, Export, an .apkg file, with “Include scheduling information”.
			</p>
			<Form action="?/upload" files>
				{#snippet children(pending)}
					<div class="upload">
						<FilePicker
							name="file"
							accept=".apkg,.colpkg"
							aria-label="A deck from Anki"
							aria-invalid={form?.error ? 'true' : undefined}
							aria-describedby={form?.error ? 'file-error' : undefined}
							required
							onchange={({ currentTarget }) => currentTarget.form?.requestSubmit()}
							early={sendEarly}
						/>
						<noscript><button class="link">Open</button></noscript>
						{#if pending}<span class="muted" role="status">Reading…</span>{/if}
					</div>
					{#if form?.error}<p class="error" id="file-error">{form.error}</p>{/if}
				{/snippet}
			</Form>
		</section>
	{/if}

	<section class="panel" aria-labelledby="export-title">
		<h2 id="export-title">To Anki</h2>
		{#if data.counts.all}
			<form method="POST" action="/words/anki/export" novalidate onsubmit={refresh}>
				<fieldset>
					<legend class="visually-hidden">Which words</legend>
					{#each choices as { value, name, count } (value)}
						<label class={['check', { off: !count }]}>
							<input
								type="radio"
								name="which"
								{value}
								checked={chosen === value}
								disabled={!count}
								onchange={() => (which = value)}
							/>
							<span>{name} <small>{count}</small></span>
						</label>
					{/each}
				</fieldset>
				<Field name="deck" label="Deck" value={data.deck} list="decks" autocomplete="off" maxlength={200} />
				<datalist id="decks">
					{#each data.decks as { name } (name)}<option value={name}></option>{/each}
				</datalist>
				<label class="check">
					<input type="checkbox" name="progress" checked />
					<span>With progress</span>
				</label>
				<p class="muted">
					When you open the file in Anki, tick “Import any learning progress”. Cards that are already
					there get the new text and look, but keep the progress they have in Anki.
				</p>
				{#if data.nothing}<p class="error" role="alert">There was nothing to export.</p>{/if}
				<div class="buttons">
					<button class={['button', { quiet: data.waiting }]}>Download</button>
					<a class="button quiet" href="/settings/words">Settings</a>
				</div>
			</form>
		{:else}
			<p class="muted">No words to learn yet. <a href="/words/new">New words</a></p>
		{/if}
	</section>

	{#if data.decks.length}
		<section class="wide" aria-labelledby="decks-title">
			<h2 id="decks-title">In Anki</h2>
			<ul class="rows">
				{#each data.decks as { name, words: count, exportedAt } (name)}
					<li>
						<a href="/words?show=anki&deck={encodeURIComponent(name)}">
							<span>{name.replaceAll('::', ' › ')}</span>
							<small>{words(count)}{exportedAt ? `, exported ${when(exportedAt)}` : ''}</small>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	</div>
</Page>

<style>
	.ways {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 1rem;
	}

	.wide,
	.done,
	.ways > .error {
		grid-column: 1 / -1;
	}

	.wide h2 {
		margin: 0.75rem 0 0.75rem;
	}

	.done {
		padding: 1rem 1.25rem;
		border-radius: var(--bubble);
		background: var(--raised);
	}

	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.off {
		color: var(--muted);
		cursor: default;
	}

	.roles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		gap: 0.75rem 1.25rem;
	}

	.roles label {
		display: grid;
		gap: 0.25rem;
		min-width: 0;
	}

	.roles span {
		color: var(--muted);
	}

	.upload {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}

	.rows span {
		flex: 1 1 12rem;
	}

	.rows a {
		flex-wrap: wrap;
	}
</style>
