<script lang="ts">
	// What the words of the page mean, in the order of the text. Pointing at one shows where it is.
	import { tick } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Level from '#lib/components/Level.svelte';
	import type { Gloss } from '#lib/reading.ts';
	import type { WordLevel } from '#lib/words.ts';
	import Beside from './Beside.svelte';

	type Props = {
		to: (action: string) => string;
		page: number;
		words: Gloss[];
		/** Which word of the vocabulary a base form is, and how well it is known. */
		savedAs: (base: string) => { id: string; level: WordLevel } | null;
		saveError: string | undefined;
		/** They are being explained. */
		isComing: boolean;
		/** Nobody has asked for them yet. */
		isMissing: boolean;
		error: string | null | undefined;
		/** The base form that is pointed at, here or in the text. */
		pointed: string | null;
		onpoint: (base: string | null) => void;
		onpick: (word: Gloss) => void;
		isOpen: boolean;
		/** Something else is in its place. */
		hidden: boolean;
		onclose: () => void;
		lang: string;
		native: string;
		hasScript: boolean;
	};
	let {
		to,
		page,
		words,
		savedAs,
		saveError,
		isComing,
		isMissing,
		error,
		pointed,
		onpoint,
		onpick,
		isOpen,
		hidden,
		onclose,
		lang,
		native,
		hasScript
	}: Props = $props();

	let list = $state<HTMLElement>();
	let heading = $state<HTMLElement>();
	/** Whether the pointer is in the list, which must not move under it then. */
	let isHere = false;
	$effect(() => {
		if (!pointed || isHere || !list) return;
		const row = [...list.querySelectorAll<HTMLElement>('li')].find(({ dataset }) => dataset.base === pointed);
		if (!row) return;
		const [{ top, bottom }, box] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
		// Only the list itself: the text stays where it is.
		if (top < box.top + 60 || bottom > box.bottom) list.scrollTop += top - box.top - box.height / 3;
	});
	$effect(() => {
		if (isOpen) void tick().then(() => heading?.focus({ preventScroll: true }));
	});
</script>

<div class="place" {hidden}>
	<Beside id="words" label="Words" quiet {isOpen} {onclose} bind:element={list}>
		<div class="top">
			<h2 tabindex="-1" bind:this={heading}>Words on this page</h2>
			<button type="button" class="round" aria-label="Close" onclick={onclose}><Icon name="close" /></button>
		</div>
		{#if saveError}<p class="error" role="alert">{saveError}</p>{/if}
		{#if isComing && !words.length}
			<p class="muted" role="status">Looking them up…</p>
			<noscript><a class="link" href="?page={page}">Show the words</a></noscript>
		{:else if !words.length && !isMissing}
			<p class="muted">There is nothing to explain.</p>
		{:else if !words.length && hasScript}
			<p class="muted">What you tap in the text is kept here.</p>
		{/if}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<ul onpointerenter={() => (isHere = true)} onpointerleave={() => ((isHere = false), onpoint(null))}>
			{#each words as word (word.base)}
				{const { base, meaning, start } = $derived(word)}
				{const saved = $derived(savedAs(base))}
				{const key = $derived(base.toLowerCase())}
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
				<li
					class={{ pointed: pointed === key }}
					data-base={key}
					onpointerover={({ pointerType }) => pointerType === 'mouse' && onpoint(key)}
					onfocusin={() => onpoint(key)}
				>
					{#snippet about()}
						<b {lang} dir="auto">{base}</b>
						<span lang={native} dir="auto">{meaning}</span>
					{/snippet}
					{#if hasScript}
						<button type="button" class="about" onclick={() => onpick(word)}>{@render about()}</button>
					{:else}
						<div class="about">{@render about()}</div>
					{/if}
					{#if saved}
						<a class="round" href="/words/{saved.id}"><Level level={saved.level} /></a>
					{:else}
						<Form action={to('save')}>
							{#snippet children(pending)}
								<input type="hidden" name="page" value={page} />
								<input type="hidden" name="start" value={start} />
								<input type="hidden" name="meaning" value={meaning} />
								<button class="round" name="term" value={base} aria-label="Save: {base}" aria-busy={pending}>
									<Icon name={pending ? 'check' : 'plus'} />
								</button>
							{/snippet}
						</Form>
					{/if}
				</li>
			{/each}
		</ul>
		{#if isMissing}
			<Form action={to('words')}>
				{#snippet children(pending)}
					<input type="hidden" name="page" value={page} />
					<button class="button quiet">{pending ? 'Starting…' : 'Explain all words'}</button>
				{/snippet}
			</Form>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		{:else if isComing && words.length}
			<p class="muted" role="status">Looking up the others…</p>
		{/if}
	</Beside>
</div>

<style>
	/* It is the column itself that sticks. */
	.place:not([hidden]) {
		display: contents;
	}

	.top {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 3.5rem;
		margin-inline: -0.75rem;
		padding-inline: 0.75rem;
		background: var(--surface);
	}

	h2 {
		margin: 0;
		font-size: 1.15rem;
	}

	h2:focus-visible {
		outline: none;
	}

	.top .round {
		margin-inline-end: -0.6rem;
	}

	.button {
		justify-self: start;
	}

	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.25rem;
		margin-inline: -0.75rem;
		padding-inline-start: 0.75rem;
		border-radius: var(--bubble);
	}

	.about {
		flex: 1;
		min-width: 0;
		align-content: center;
		min-height: 2.75rem;
		padding: 0.35rem 0;
		border: 0;
		background: none;
		color: inherit;
		font: 400 1rem / 1.35 var(--body);
		text-align: start;
		overflow-wrap: anywhere;
	}

	button.about {
		cursor: pointer;
	}

	b {
		margin-inline-end: 0.4rem;
		font-weight: 600;
	}

	.about span {
		color: var(--muted);
	}

	.pointed {
		background: var(--raised);
	}

	li .round {
		text-decoration: none;
	}

	@media (min-width: 72rem) {
		.top {
			background: var(--ground);
		}

		.top .round {
			display: none;
		}
	}

	@media (scripting: none) {
		.top {
			background: none;
		}

		.top .round {
			display: none;
		}
	}
</style>
