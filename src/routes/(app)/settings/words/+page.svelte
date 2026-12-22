<script lang="ts">
	import { CARD_DESIGN_NAMES, CARD_DESIGNS } from '#lib/card-designs.ts';
	import CardFace from '#lib/components/CardFace.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Save from '#lib/components/Save.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(form?.values ?? data.limits);
	const word = $derived(
		data.example ?? {
			term: 'la lengua',
			meaning: 'tongue, language',
			example: 'Me he mordido la lengua.',
			exampleMeaning: 'I have bitten my tongue.',
			note: ''
		}
	);
	const lang = $derived(data.example ? data.learning : 'es');
	const native = $derived(data.example ? data.native : 'en');
</script>

<svelte:head>
	<title>Words settings – Tonguetied</title>
</svelte:head>

<section class="wide" aria-labelledby="design-title">
	<h2 id="design-title">Card design</h2>
	<Form action="?/design" keepLatest>
		{#snippet children(_pending, choice)}
			{#if form?.designError}<p class="error" role="alert">{form.designError}</p>{/if}
			<ul class="designs">
				{#each CARD_DESIGNS as design (design)}
					{const chosen = $derived(design === (choice ?? data.limits.cardDesign))}
					<li>
						<button name="design" value={design} aria-pressed={chosen}>
							<span class="sides" aria-hidden="true">
								<span class="front">
									<CardFace {word} direction="produce" side="front" {design} {lang} {native} />
								</span>
								<span class="back">
									<CardFace {word} direction="produce" side="back" {design} {lang} {native} />
								</span>
							</span>
							<span class="name">{CARD_DESIGN_NAMES[design]}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/snippet}
	</Form>
</section>

<section aria-labelledby="review-title">
	<h2 id="review-title">Reviewing</h2>
	<Form action="?/review">
		{#snippet children(pending)}
			<fieldset>
				<legend>New flashcards ask for</legend>
				{#each [['', 'Both'], ['recognise', 'The meaning'], ['produce', 'The word']] as [value, name] (value)}
					<label>
						<input
							type="radio"
							name="direction"
							{value}
							checked={(values.cardDirection ?? '') === value}
						/>
						{name}
					</label>
				{/each}
			</fieldset>
			<Field
				name="newPerDay"
				label="New cards a day"
				value={values.newPerDay}
				error={form?.newError}
				inputmode="numeric"
				autocomplete="off"
			/>
			<Field
				name="reviewsPerDay"
				label="Reviews a day, at most"
				value={values.reviewsPerDay}
				error={form?.reviewsError}
				inputmode="numeric"
				autocomplete="off"
			/>
			<Field
				name="retention"
				label="How much to remember, in percent"
				hint="A higher number means more reviews. Anki uses 90."
				value={values.retention}
				error={form?.retentionError}
				inputmode="numeric"
				autocomplete="off"
			/>
			<Save label="Save" {pending} saved={form?.saved} />
		{/snippet}
	</Form>
</section>

<style>
	.error {
		margin: 0;
		color: var(--error);
		font-weight: 600;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* All designs in a row on a phone, or the settings below would be a long way down. */
	@media (max-width: 40rem) {
		ul {
			grid-template-columns: none;
			grid-auto-columns: 82%;
			grid-auto-flow: column;
			margin-inline: calc(-1 * var(--gutter));
			padding-inline: var(--gutter);
			overflow-x: auto;
			scroll-padding-inline: var(--gutter);
			scroll-snap-type: x mandatory;
		}

		li {
			scroll-snap-align: start;
		}
	}

	button {
		display: grid;
		gap: 0.6rem;
		width: 100%;
		padding: 0.6rem 0.6rem 0.8rem;
		border: 2px solid transparent;
		border-radius: 1.6rem 1.6rem 1.6rem 0.4rem;
		background: var(--surface);
		color: var(--text);
		font: 650 1.1rem var(--display);
		cursor: pointer;
	}

	button:hover {
		border-color: var(--muted);
	}

	[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--raised);
	}

	[aria-pressed='true'] .name::after {
		display: inline-block;
		width: 0.4rem;
		height: 0.8rem;
		margin-left: 0.7rem;
		border: solid var(--accent);
		border-width: 0 3px 3px 0;
		rotate: 40deg;
		content: '';
	}

	/* The back; the front is there while somebody points at it or has it focused. */
	.sides {
		display: grid;
		height: 23rem;
		overflow: hidden;
		border-radius: 1.1rem 1.1rem 1.1rem 0.2rem;
	}

	.front,
	.back {
		display: grid;
		grid-area: 1 / 1;
		min-height: 0;
		min-width: 0;
		transition: opacity 0.18s;
	}

	.sides :global(.tt-card) {
		min-height: 100%;
		padding-block: 1rem;
	}

	.front {
		opacity: 0;
	}

	@media (hover: hover) {
		button:hover .front {
			opacity: 1;
		}
	}

	fieldset {
		display: grid;
		gap: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 0.3rem;
		font-weight: 650;
	}

	fieldset label {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 2.75rem;
		cursor: pointer;
	}

	fieldset input {
		width: 1.25rem;
		height: 1.25rem;
		margin: 0;
	}
</style>
