<script lang="ts">
	// The steps of a topic, in their order: what is behind them, where they are, and one tap into each.
	// The one to take next, if there is one, stands above them.
	import { page } from '$app/state';
	import type { Next, Steps, Way } from '#lib/server/ways.ts';
	import Icon from './Icon.svelte';
	import UnitWay from './UnitWay.svelte';

	type Props = {
		unit: string;
		steps: Steps;
		openLesson: string | null;
		next?: Next | null;
		/** Something of this unit they are in the middle of, which goes first. */
		begun?: { href: string; way: Way } | null;
	};
	let { unit, steps, openLesson, next = null, begun = null }: Props = $props();

	const NAMES = {
		lesson: { name: 'Talk', goOn: 'Go on with the lesson', icon: 'lessons' },
		practice: { name: 'Practise', goOn: 'Go on practising', icon: 'practice' },
		listening: { name: 'Listen', goOn: 'Go on listening', icon: 'listening' },
		reading: { name: 'Read', goOn: 'Go on reading', icon: 'reading' }
	} as const;
	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));
	const now = $derived(begun?.way ?? next?.main);
</script>

{#if begun}
	<a class="button" href={begun.href}><Icon name={NAMES[begun.way].icon} />{NAMES[begun.way].goOn}</a>
{:else if next}
	<UnitWay way={next.main} {unit} {openLesson} main aloud={canTalk && next.main === 'lesson'} />
{/if}
<ol role="list">
	{#each steps as { way, isDone }, index (way)}
		<li class={{ done: isDone, now: way === now }} aria-current={way === now ? 'step' : undefined}>
			<UnitWay {way} {unit} {openLesson} aloud={canTalk && way === 'lesson'}>
				<span class="mark"><Icon name={isDone && way !== now ? 'check' : NAMES[way].icon} /></span>
				<span><span class="visually-hidden">Step {index + 1}:</span> {NAMES[way].name}<span class="visually-hidden">{isDone ? ', done' : ''}</span></span>
			</UnitWay>
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		/* All four fit next to each other on the smallest phone, and wrap when the text is very large. */
		grid-template-columns: repeat(auto-fit, minmax(max(3rem, 20%), 1fr));
		gap: 0.5rem clamp(0.25rem, 1.3vw, 0.5rem);
	}

	li :global(.step) {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: var(--muted);
		font: 600 clamp(0.78rem, 3.9vw, 0.95rem) / 1.3 var(--body);
		text-decoration: none;
		cursor: pointer;
	}

	.mark {
		display: grid;
		place-items: center;
		width: 100%;
		height: 3rem;
		border-radius: var(--bubble);
		background: var(--raised);
	}

	.mark :global(svg) {
		width: 1.35rem;
		height: 1.35rem;
	}

	li :global(.step:hover),
	.now :global(.step) {
		color: var(--text);
	}

	.done .mark {
		background: none;
		box-shadow: inset 0 0 0 2px var(--ahead);
	}

	.now .mark {
		background: var(--text);
		box-shadow: none;
		color: var(--ground);
	}
</style>
