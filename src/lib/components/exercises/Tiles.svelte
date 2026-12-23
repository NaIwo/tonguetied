<script lang="ts">
	// Words or letters to put in order by tapping them. Without a script they are only shown, and typed.
	type Props = {
		tiles: string[];
		label: string;
		/** What it is called once it is put together. */
		result?: string;
		joint?: string;
		lang: string;
	};
	let { tiles, label, result = 'Your sentence', joint = ' ', lang }: Props = $props();

	/** The places of the tiles in use, in order. The same word can be there twice. */
	let used = $state<number[]>([]);
	let isReady = $state(false);
	$effect(() => {
		isReady = true;
	});

	let bank = $state<HTMLElement>();
	const answer = $derived(used.map((index) => tiles[index]).join(joint));

	function put(index: number) {
		used.push(index);
		// The button that was pressed is gone, so the next one takes over.
		const next = [...(bank?.querySelectorAll<HTMLElement>('button:enabled') ?? [])].find(
			(button) => button !== document.activeElement
		);
		if (document.activeElement?.closest('.bank')) next?.focus();
	}
	function takeBack(place: number) {
		const [index] = used.splice(place, 1);
		bank?.querySelectorAll<HTMLElement>('button')[index ?? 0]?.focus({ preventScroll: true });
	}
</script>

<div class="tiles" {lang}>
	{#if isReady}<input type="hidden" name="answer" value={answer} />{/if}
	<ol class="line" aria-label={result}>
		{#each used as index, place (index)}
			<li>
				<button type="button" class="tile" aria-label="Take back {tiles[index]}" onclick={() => takeBack(place)}>
					{tiles[index]}
				</button>
			</li>
		{/each}
	</ol>
	<p class="visually-hidden" role="status" dir="auto">{answer}</p>
	<div class="bank" role="group" aria-label={label} bind:this={bank}>
		{#each tiles as tile, index (index)}
			<button type="button" class="tile" disabled={used.includes(index)} data-key onclick={() => put(index)}>
				{tile}
			</button>
		{/each}
	</div>
	<noscript><input type="text" name="answer" aria-label={result} autocomplete="off" /></noscript>
</div>

<style>
	.tiles {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
	}

	.line,
	.bank {
		display: flex;
		flex-wrap: wrap;
		align-content: start;
		gap: 0.5rem;
	}

	/* As high as two rows, so that nothing moves while it is filled. */
	.line {
		min-height: 7.75rem;
		padding: 0.6rem;
		border: 2px solid var(--line);
		border-radius: var(--bubble);
		background: var(--ground);
	}

	@media (max-height: 42rem) {
		.line {
			min-height: 4.35rem;
		}
	}

	.tile {
		min-width: 2.75rem;
		max-width: 100%;
		min-height: 2.9rem;
		padding: 0.4rem 0.95rem;
		border: 0;
		border-radius: 0.95rem 0.95rem 0.95rem 0.25rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1.1rem / 1.3 var(--body);
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.line .tile {
		background: var(--text);
		color: var(--ground);
	}

	/* What is used leaves its place empty. */
	.tile:disabled {
		opacity: 0.18;
		cursor: default;
	}

	@media (hover: hover) {
		.bank .tile:enabled:hover {
			background: var(--separator);
		}
	}

	@media (scripting: none) {
		.line {
			display: none;
		}
	}
</style>
