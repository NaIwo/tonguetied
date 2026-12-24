<script lang="ts">
	// What to do next in a place: the large card on top of it, with the one button to press.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Face from './Face.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		/** Where it belongs, above the title: "At the café · step 2 of 4". */
		kicker?: string;
		title: string;
		/** What the title is written in, if it is not the interface. */
		lang?: string;
		/** A line about it, and what that is written in. */
		text?: string;
		textLang?: string;
		/** What else to know before they begin. */
		note?: Snippet;
		/** How long it takes them. */
		minutes?: number;
		/** The teacher stands beside it. */
		hasFace?: boolean;
		/** Something else is what to press first. Only for `Beginning`. */
		small?: boolean;
		/** The button, `wide`. On a wide card it stands beside the rest. */
		children?: Snippet | undefined;
	};
	let {
		kicker,
		title,
		lang,
		text,
		textLang,
		note,
		minutes,
		hasFace = false,
		small = false,
		children
	}: Props = $props();
	const id = $props.id();
</script>

<section class={{ small }} aria-labelledby={id}>
	<div class="inside">
		<div class="about">
			<div class="said">
				{#if kicker}<p class="kicker">{kicker}</p>{/if}
				<h2 {id} {lang} dir="auto">{title}</h2>
				{#if text}<p lang={textLang} dir="auto">{text}</p>{/if}
				{#if note}<p class="muted note">{@render note()}</p>{/if}
				{#if minutes}<p class="time"><Icon name="clock" />about {minutes} min</p>{/if}
			</div>
			{#if hasFace}<div class="face"><Face character={page.data.character} /></div>{/if}
		</div>
		{#if children}<div class="do">{@render children()}</div>{/if}
	</div>
</section>

<style>
	section {
		container-type: inline-size;
		padding: clamp(1.2rem, 5vw, 1.9rem);
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	.inside,
	.do {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
	}

	.about {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 1rem;
	}

	.said {
		display: grid;
		gap: 0.4rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	h2 {
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.kicker,
	.time {
		color: var(--muted);
	}

	.kicker {
		font-weight: 600;
		line-height: 1.3;
	}

	.time {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	.note:empty {
		display: none;
	}

	/* High enough for a thumb, and the lines stay where they are. */
	.note :global(a) {
		display: inline-block;
		margin-block: -0.75rem;
		padding-block: 0.75rem;
	}

	.face {
		flex: none;
		width: clamp(3.4rem, 19cqi, 8rem);
	}

	@container (min-width: 40rem) {
		section:not(.small) .inside {
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: end;
			gap: 2rem;
		}

		h2 {
			font-size: 2.1rem;
		}
	}

	.small {
		padding-block: 1.1rem;
	}

	.small .inside {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
	}

	.small h2 {
		font-size: 1.35rem;
		line-height: 1.25;
	}
</style>
