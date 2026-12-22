<script lang="ts">
	import { tick } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Field from '#lib/components/Field.svelte';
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
		<section aria-labelledby="waiting-title">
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
						<button class="link" formaction="?/discard">Cancel</button>
					</div>
				{/snippet}
			</Form>
		</section>
	{:else}
		<section aria-labelledby="import-title">
			<h2 id="import-title">From Anki</h2>
			<p class="muted">
				In Anki: File, Export, an .apkg file, with “Include scheduling information”.
			</p>
			<Form action="?/upload" files>
				{#snippet children(pending)}
					<div class="upload">
						<input
							type="file"
							name="file"
							accept=".apkg,.colpkg"
							aria-label="A deck from Anki"
							aria-invalid={form?.error ? 'true' : undefined}
							aria-describedby={form?.error ? 'file-error' : undefined}
							required
							onchange={({ currentTarget }) => currentTarget.form?.requestSubmit()}
							{@attach sendEarly}
						/>
						<noscript><button class="link">Open</button></noscript>
						{#if pending}<span class="muted" role="status">Reading…</span>{/if}
					</div>
					{#if form?.error}<p class="error" id="file-error">{form.error}</p>{/if}
				{/snippet}
			</Form>
		</section>
	{/if}

	<section aria-labelledby="export-title">
		<h2 id="export-title">To Anki</h2>
		{#if data.counts.all}
			<form method="POST" action="/words/anki/export" onsubmit={refresh}>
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
					<button class="button">Download</button>
					<a class="link" href="/settings/words">Card design</a>
				</div>
			</form>
		{:else}
			<p class="muted">Only words with flashcards can go to Anki. <a href="/words">Words</a></p>
		{/if}
	</section>

	{#if data.decks.length}
		<section aria-labelledby="decks-title">
			<h2 id="decks-title">In Anki</h2>
			<ul>
				{#each data.decks as { name, words: count, exportedAt } (name)}
					<li>
						<a href="/words?show=anki&deck={encodeURIComponent(name)}">
							{name.replaceAll('::', ' › ')}
						</a>
						<small>{words(count)}{exportedAt ? `, exported ${when(exportedAt)}` : ''}</small>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</Page>

<style>
	h2 {
		margin: 0 0 0.75rem;
		font: 650 1.35rem / 1.3 var(--display);
		overflow-wrap: anywhere;
	}

	section + section {
		padding-top: 1.75rem;
		border-top: 1px solid var(--separator);
	}

	p {
		margin: 0;
	}

	.muted {
		margin-bottom: 1rem;
		color: var(--muted);
	}

	form .muted {
		margin: 0;
	}

	small {
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 400;
	}

	.error {
		color: var(--error);
		font-weight: 550;
	}

	.done {
		padding: 1rem 1.25rem;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--raised);
	}

	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	fieldset {
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		padding: 0;
		margin-bottom: 0.4rem;
		font-weight: 650;
		overflow-wrap: anywhere;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		min-height: 2.75rem;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.check input {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		margin: 0;
	}

	.off {
		color: var(--muted);
		cursor: default;
	}

	.roles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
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

	select {
		width: 100%;
		min-width: 0;
		min-height: 2.9rem;
		padding: 0.5rem 0.75rem;
		border: 2px solid var(--line);
		border-radius: 0.9rem;
		background: var(--ground);
		color: inherit;
		font: inherit;
		text-overflow: ellipsis;
	}

	.upload {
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

	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.75rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1.5rem;
		min-height: 3rem;
		border-top: 1px solid var(--separator);
		overflow-wrap: anywhere;
	}
</style>
