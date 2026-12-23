<script lang="ts">
	import { CARD_DESIGN_NAMES } from '#lib/card-designs.ts';
	import { CHOICE_NAMES } from '#lib/choices.ts';
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import { MODE_NAMES } from '#lib/exercises/types.ts';
	import { LEVEL_NAMES } from '#lib/levels.ts';
	import { TEACHER_STYLE_NAMES } from '#lib/teacher-styles.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const settings = $derived(data.settings);
	/** Where each setting is, and what it is now. */
	const groups = $derived([
		[
			['native', CHOICE_NAMES.native, data.native],
			['language', CHOICE_NAMES.language, data.learning],
			['level', CHOICE_NAMES.level, settings.level && `${settings.level} ${LEVEL_NAMES[settings.level]}`]
		],
		[
			['teacher', 'Teacher', TEACHER_STYLE_NAMES[settings.teacherStyle].title],
			['practice', 'Practice', MODE_NAMES.find(([mode]) => mode === data.answerMode)?.[1]],
			['words', 'Flashcards', CARD_DESIGN_NAMES[data.design]],
			['claude', 'Claude', data.isConnected ? 'Connected' : 'Not connected']
		],
		[
			['you', 'About you', settings.name],
			['password', 'Password', '']
		]
	]);
</script>

<svelte:head>
	<title>Settings – Tonguetied</title>
</svelte:head>

<Page title="Settings" narrow>
	{#each groups as group, index (index)}
		<ul class="rows">
			{#each group as [path, name, value] (path)}
				<li>
					<a href="/settings/{path}">
						<span>{name}</span>
						<small>{value}</small>
						<Icon name="next" />
					</a>
				</li>
			{/each}
		</ul>
	{/each}

	<form method="POST" action="?/logout">
		<button class="button quiet">Log out</button>
	</form>
</Page>

<style>
	span {
		flex: 1 0 auto;
	}

	small {
		font-size: 1rem;
		text-align: end;
	}

	a :global(svg) {
		margin-inline: -0.35rem;
		color: var(--line);
	}
</style>
