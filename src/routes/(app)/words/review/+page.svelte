<script lang="ts">
	import { tick } from 'svelte';
	import CardFace from '#lib/components/CardFace.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** The card whose answer is shown. */
	let shown = $state('');
	/** When the card appeared. */
	let since = 0;
	const id = $derived(data.card ? `${data.card.id} ${data.card.reps}` : '');
	const revealed = $derived(data.revealed || (id !== '' && shown === id));
	const query = $derived(data.query && `${data.query}&`);
	const at = $derived(`${query}/`);

	$effect(() => {
		void id;
		// A card that comes back is asked again.
		shown = '';
		since = performance.now();
	});

	let answers = $state<HTMLElement>();
	async function reveal(event?: Event) {
		event?.preventDefault();
		shown = id;
		await tick();
		answers?.querySelector<HTMLElement>('[value="3"]')?.focus({ preventScroll: true });
		answers?.scrollIntoView({ block: 'nearest' });
	}

	function onkeydown(event: KeyboardEvent) {
		if (!data.card || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
		const { target, key } = event;
		const isPress = key === ' ' || key === 'Enter';
		if (target instanceof HTMLElement) {
			if (target.closest('input, textarea, select')) return;
			// These keys press whatever has the focus.
			if (isPress && target.closest('a:not(.show), button, summary')) return;
		}
		if (!revealed) {
			if (isPress) void reveal(event);
			return;
		}
		// As in Anki: the space bar is "Good".
		const rating = key === ' ' ? '3' : key;
		const button = answers?.querySelector<HTMLElement>(`[value="${CSS.escape(rating)}"]`);
		if (!button) return;
		event.preventDefault();
		button.click();
	}

	const minutes = $derived(
		data.nextAt ? Math.max(1, Math.round((data.nextAt.getTime() - Date.now()) / 60_000)) : 0
	);
	const most = $derived(Math.max(1, ...(data.coming ?? [])));
	const DAY = 24 * 60 * 60_000;
	const weekday = (index: number, how: 'short' | 'long' = 'short') =>
		index === 0
			? 'Tomorrow'
			: new Date(Date.now() + (index + 1) * DAY).toLocaleDateString('en', { weekday: how });
	/** Counted from tomorrow. Negative when none come within the week. */
	const nextDay = $derived((data.coming ?? []).findIndex(Boolean));
	const count = (words: number) => `${words} ${words === 1 ? 'word' : 'words'}`;
</script>

<svelte:window {onkeydown} />

<svelte:head>
	<title>Review – Tonguetied</title>
</svelte:head>

<!-- Not while a card is asked, or it would change under their eyes. -->
{#if data.isWaiting}<JobWatcher job={data.job} url="/words/events?of=completion" />{/if}

<Page title="Review" back={{ href: '/words', name: 'Words' }} centered small={Boolean(data.card)}>
	{#snippet actions()}
		{#if data.card}<p class="muted">{data.place}</p>{/if}
		{#if data.canUndo}
			<Form action="?{at}undo">
				{#snippet children()}
					<button class="round" aria-label="Undo"><Icon name="undo" /></button>
				{/snippet}
			</Form>
		{/if}
		{#if data.card}
			{const word = $derived(data.card.word.id)}
			<Menu>
				<Form action="?{at}known">
					{#snippet children()}
						<button class="item" name="word" value={word}>I know this word</button>
					{/snippet}
				</Form>
				<Form action="?{at}pause">
					{#snippet children()}
						<button class="item" name="word" value={word}>Pause it</button>
					{/snippet}
				</Form>
				<a class="item" href="/words/{word}">Edit</a>
				<p class="left">
					{data.left.new} new, {data.left.learning} learning, {data.left.review} to review
				</p>
			</Menu>
		{/if}
	{/snippet}

	{#if data.card}
		{const { word, direction } = $derived(data.card)}
		<div class="card" aria-live="polite">
			{#key `${id} ${revealed}`}
				<div class={['face', { flip: revealed && !data.revealed }]}>
					<CardFace
						{word}
						{direction}
						side={revealed ? 'back' : 'front'}
						design={data.design}
						lang={data.lang}
						native={data.native}
						speak
					/>
				</div>
			{/key}
		</div>

		{#if revealed}
			<div class="room" bind:this={answers}>
				<Form action="?{at}answer">
					{#snippet children(pending, choice)}
						<input type="hidden" name="card" value={data.card?.id} />
						<input type="hidden" name="reps" value={data.card?.reps} />
						<div class="answers">
							{#each data.buttons as { rating, name, next } (rating)}
								<button
									name="rating"
									value={rating}
									class={['answer', `r${rating}`, { chosen: pending && choice === String(rating) }]}
									onclick={({ currentTarget }) => {
										const took = currentTarget.form?.elements.namedItem('took');
										if (took instanceof HTMLInputElement)
											took.value = String(Math.round(performance.now() - since));
									}}
								>
									<strong>{name}</strong>
									<small>{next}</small>
								</button>
							{/each}
						</div>
						<input type="hidden" name="took" value="0" />
					{/snippet}
				</Form>
			</div>
		{:else}
			<a
				class="button show"
				href="?{query}answer={data.card.id}"
				role="button"
				data-next
				data-sveltekit-preload-data="false"
				onclick={reveal}>Show answer</a
			>
		{/if}
	{:else if data.isWaiting}
		{#if data.job}
			<p class="muted" role="status">Looking up what you have saved…</p>
		{:else}
			<Failure reason={data.failure ?? ''}>
				<Form action="?{at}complete">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
			</Failure>
		{/if}
	{:else}
		<div class="panel done">
			<h2 tabindex="-1" data-next>
				{#if !data.hasCards}
					No words yet
				{:else if data.isEnough}
					Done. The rest can wait.
				{:else if data.nextAt}
					Next word in {minutes} {minutes === 1 ? 'minute' : 'minutes'}
				{:else}
					Done.{nextDay < 0 ? '' : ` The next ones come ${nextDay ? `on ${weekday(nextDay, 'long')}` : 'tomorrow'}.`}
				{/if}
			</h2>
			<Onward next={data.next}>
				{#if data.isEnough}
					<a class="button quiet" href="/words/review">{data.more} more</a>
				{:else if data.moreNew}
					<a class="button quiet" href="/words/review?extra={data.extra + 10}">
						{Math.min(10, data.moreNew)} more
					</a>
				{:else if !data.hasCards}
					<a class="button quiet" href="/words/new">Learn new words</a>
				{/if}
				{#if data.hasCards && !data.nextAt}
					<a class="button quiet" href="/practice/new?about=words">Practise them in sentences</a>
				{/if}
			</Onward>
		</div>
		{#if data.coming?.some(Boolean)}
			<section class="panel" aria-labelledby="coming">
				<h2 id="coming">Reviews coming up</h2>
				<ol>
					{#each data.coming as cards, index (index)}
						<li>
							<span>{weekday(index)}</span>
							<meter min="0" max={most} value={cards} aria-label={count(cards)}></meter>
							<b>{cards}</b>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	{/if}
</Page>

<style>
	.left {
		padding: 0.6rem 0.9rem;
		color: var(--muted);
	}

	.card {
		perspective: 70rem;
	}

	.face {
		display: grid;
		min-height: min(26rem, 54svh);
	}

	/* The card lies on the page itself; its own ground is for Anki. */
	.card :global(.tt) {
		padding: 0;
		background: none;
	}

	.card :global(.tt-card) {
		max-width: none;
		min-height: 100%;
	}

	@keyframes flip {
		from {
			opacity: 0.4;
			transform: rotateY(-55deg) scale(0.96);
		}
	}

	.flip {
		animation: flip 0.32s cubic-bezier(0.2, 0.9, 0.3, 1);
	}

	.show {
		width: 100%;
	}

	/* Always within reach of a thumb. */
	.room,
	.show {
		position: sticky;
		z-index: 1;
		bottom: calc(0.75rem + env(safe-area-inset-bottom));
	}

	.answers {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.5rem;
	}

	.room {
		container-type: inline-size;
	}

	/* Two and two when the text is large. */
	@container (max-width: 16rem) {
		.answers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.answer {
		display: grid;
		justify-items: center;
		min-height: 4rem;
		padding: 0.6rem 0.25rem;
		border: 2px solid var(--line);
		border-radius: var(--bubble);
		background: var(--surface);
		color: var(--text);
		font: 600 1.0625rem / 1.3 var(--body);
		cursor: pointer;
	}

	.answer small {
		color: var(--muted);
		font-size: 0.925rem;
		font-weight: 500;
	}

	.answer:hover,
	.chosen {
		background: var(--raised);
		border-color: var(--text);
	}

	.r3 {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--on-accent);
	}

	.r3 small {
		color: inherit;
	}

	.r3:hover,
	.r3.chosen {
		background: var(--accent-lighter);
	}

	.done {
		justify-items: start;
	}

	ol {
		display: grid;
		gap: 0.35rem;
	}

	li {
		display: grid;
		grid-template-columns: 5.5rem 1fr 2.5rem;
		align-items: center;
		gap: 0.75rem;
		color: var(--muted);
	}

	li b {
		color: var(--text);
		font-weight: 600;
		text-align: right;
	}

	meter {
		width: 100%;
		height: 0.6rem;
		border: 0;
		border-radius: 1rem;
		background: var(--raised);
		appearance: none;
	}

	meter::-webkit-meter-inner-element,
	meter::-webkit-meter-bar {
		height: 0.6rem;
		border: 0;
		border-radius: 1rem;
		background: var(--raised);
	}

	meter::-webkit-meter-optimum-value {
		border-radius: 1rem;
		background: var(--accent);
	}

	meter::-moz-meter-bar {
		border-radius: 1rem;
		background: var(--accent);
	}
</style>
