<script lang="ts">
	// A text to say: hear how it should sound, say it, see which words were off, and hear yourself.
	// The recording is judged and forgotten; the latest one stays here, in the browser.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { answerFrom, isOff, offIn, piecesOf, type Place } from '#lib/exercises/aloud.ts';
	import { UNHEARD, type HeardWord, type Judgement } from '#lib/pronunciation.ts';
	import type { Take } from '#lib/recorder.ts';
	import { askTip, judgeTake, trust } from '#lib/say.svelte.ts';
	import type { Spoken } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import Icon from './Icon.svelte';
	import Markdown from './Markdown.svelte';
	import Microphone from './Microphone.svelte';
	import Speak from './Speak.svelte';

	type Props = {
		text: string;
		language: string;
		model?: Spoken | undefined;
		/** What was off before, until they say it again here. */
		off?: Place[];
		/** Whether the microphone is what Enter presses, see Exercise.svelte. */
		main?: boolean;
		/** They have said it, and something else is what to press now. */
		quiet?: boolean;
		/** Gets what was heard. Without it, they can say here that they were right. */
		onheard?: (words: HeardWord[]) => void;
		children?: Snippet;
	};
	let { text, language, model, off = [], main = false, quiet = false, onheard, children }: Props = $props();

	let judgement = $state.raw<Judgement | null>(null);
	let isJudging = $state(false);
	/** Why nothing can be recorded. */
	let problem = $state('');
	let own = $state.raw<Spoken[]>([]);
	const isOwnOn = $derived(
		player.lines === own && (player.state === 'waiting' || player.state === 'playing')
	);
	const words = $derived(judgement?.kind === 'heard' ? judgement.words.filter(isOff) : []);
	const marked = $derived(
		judgement?.kind === 'heard' ? (offIn(text, answerFrom(judgement.words)) ?? []) : off
	);

	/** By word, as they are asked for. */
	let tips = $state<Record<string, { tip?: string; error?: string } | 'coming'>>({});

	const forget = () => {
		if (player.lines === own) player.stop();
		for (const { take } of own) if (take) URL.revokeObjectURL(take);
		own = [];
	};
	$effect(() => () => forget());

	async function ontake({ wav }: Take) {
		forget();
		own = [{ text, language, take: URL.createObjectURL(wav) }];
		isJudging = true;
		judgement = await judgeTake(text, wav);
		isJudging = false;
		tips = {};
		if (judgement.kind === 'heard') onheard?.(judgement.words);
	}

	async function explain(word: string) {
		tips[word] = 'coming';
		tips[word] = await askTip(word);
	}

	function insist() {
		if (judgement?.kind !== 'heard') return;
		void trust(words.map(({ word }) => word));
		judgement = null;
	}
</script>

<div class="pronounce">
	<div class="text">
		<p class="sentence" lang={language} dir="auto">
			{#each piecesOf(text, marked) as piece, index (index)}{#if piece.isOff}<mark>{piece.text}</mark
				>{:else}{piece.text}{/if}{/each}
		</p>
		{@render children?.()}
	</div>

	<div class="controls">
		<div class="side">
			<Speak {text} {language} {model} />
			{#if player.can(language)}<small aria-hidden="true">Listen</small>{/if}
		</div>
		<Microphone label="Say it" large {main} {quiet} busy={isJudging} {ontake} onproblem={(sentence) => (problem = sentence)} />
		<div class="side">
			{#if own.length}
				<button
					type="button"
					class="round"
					aria-label={isOwnOn ? 'Stop' : 'Hear yourself'}
					onclick={() => (isOwnOn ? player.stop() : player.play(own))}
				>
					<Icon name={isOwnOn ? 'stop' : 'play'} />
				</button>
				<small aria-hidden="true">You</small>
			{/if}
		</div>
	</div>

	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
	<div class="result" role="status">
		{#if judgement?.kind === 'unheard'}
			<p>{UNHEARD[judgement.why]}</p>
		{:else if judgement && !words.length}
			<p>Nothing to correct.</p>
		{:else if words.length}
			<ul>
				{#each words as { word, start, isMissing, like, sounds } (start)}
					{const sound = $derived(sounds.find(({ expected, heard }) => expected && heard && expected !== heard))}
					{const tip = $derived(tips[word])}
					<li>
						<div class="word">
							<p>
								<b lang={language}>{word}</b>
								{#if isMissing}
									was left out
								{:else if like}
									sounded like <b lang={language}>{like}</b>
								{:else if sound}
									sounded like <span class="ipa">[{sound.heard}]</span>, not
									<span class="ipa">[{sound.expected}]</span>
								{:else}
									was off
								{/if}
							</p>
							<Speak text={word} {language} />
						</div>
						{#if !isMissing}
							{#if tip === 'coming'}
								<p class="muted">Thinking…</p>
							{:else if tip?.tip}
								<div lang={page.data.explained} dir="auto"><Markdown text={tip.tip} boldLang={language} /></div>
							{:else}
								{#if tip?.error}<p class="error">{tip.error}</p>{/if}
								<button type="button" class="link" onclick={() => explain(word)}>
									How do I say it?
								</button>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	{#if words.length && !onheard}
		<button type="button" class="link" onclick={insist}>I said it right</button>
	{/if}
</div>

<style>
	.pronounce,
	.text {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.sentence {
		font-size: 1.4rem;
		font-weight: 550;
		line-height: 1.5;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	mark {
		background: none;
		color: var(--error);
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.25em;
	}

	/* The microphone stays in the middle, whatever is beside it. */
	.controls {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: start;
		margin-block: 0.75rem;
	}

	.side {
		display: grid;
		justify-items: center;
		min-width: 0;
		margin-top: 1.75rem;
	}

	.side :global(.round) {
		color: var(--text);
		font-size: 1.6rem;
	}

	.result {
		overflow-wrap: anywhere;
	}

	li {
		padding-block: 0.6rem;
		border-top: 1px solid var(--separator);
	}

	.word {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.ipa {
		white-space: nowrap;
	}

	.link {
		justify-self: start;
		color: var(--muted);
	}
</style>
