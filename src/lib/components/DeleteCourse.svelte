<script lang="ts">
	// Deletes all that somebody has in a language, once they have seen what that is and could save their words.
	import type { Snippet } from 'svelte';
	import type { CourseToDelete } from '#lib/server/belongings.ts';
	import Form from './Form.svelte';
	import GoesAndStays from './GoesAndStays.svelte';
	import SaveWords from './SaveWords.svelte';

	type Props = { course: CourseToDelete; title: string; button: string; children: Snippet };
	let { course, title, button, children }: Props = $props();

	const goes = $derived([
		...course.things,
		'Your level, your place on the path, your mistakes and your progress'
	]);
	const stays = $derived([
		...course.others.map((name) => `Everything in ${name}`),
		'Your name, your interests and your settings'
	]);
</script>

<section class="panel" aria-label={title}>
	<GoesAndStays {goes} {stays} />
	{#if course.words}<SaveWords count={course.words} />{/if}
	<div class="last">
		{@render children()}
		<Form>
			{#snippet children(pending)}
				<button class="button danger" name="language" value={course.code}>
					{pending ? 'Deleting…' : button}
				</button>
			{/snippet}
		</Form>
	</div>
</section>

<style>
	.last {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding-top: 1.2rem;
		border-top: 1px solid var(--separator);
	}

	button {
		justify-self: start;
	}
</style>
