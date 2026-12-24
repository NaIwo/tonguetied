<script lang="ts">
	import { CHOICE_NAMES } from '#lib/choices.ts';
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import { IN_WRITING_NAMES } from '#lib/corrections.ts';
	import { LEVEL_NAMES } from '#lib/levels.ts';
	import { speedName } from '#lib/speech.ts';
	import { TEACHER_STYLE_NAMES } from '#lib/teacher-styles.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const settings = $derived(data.settings);
	/** Where each setting is, and what it is now. */
	const groups = $derived([
		{
			...{ id: 'learn', title: 'What you learn' },
			rows: [
				['/settings/native', CHOICE_NAMES.native, data.native],
				['/settings/language', CHOICE_NAMES.language, data.learning],
				['/settings/level', CHOICE_NAMES.level, settings.level && `${settings.level} ${LEVEL_NAMES[settings.level]}`],
				['/settings/path', 'Follow the path', settings.followPath ? 'On' : 'Off'],
				['/progress', 'Progress', ''],
				['/settings/start-over', 'Start over', '']
			]
		},
		{
			...{ id: 'how', title: 'How you learn' },
			rows: [
				['/settings/teacher#corrections', 'Corrections', IN_WRITING_NAMES[settings.correctsInWriting]],
				['/settings/practice', 'Exercises', `${settings.roundLength} at once`],
				['/settings/reading', 'Texts', `${data.textLength} min`],
				['/settings/words', 'Words', `${settings.newPerDay} new a day`]
			]
		},
		{
			...{ id: 'teacher', title: 'Your teacher and voices' },
			rows: [
				['/settings/teacher', 'Teacher', TEACHER_STYLE_NAMES[settings.teacherStyle].title],
				['/settings/listening', 'Voices and speed', speedName(data.voice.speed)],
				['/settings/claude', 'Claude', data.isConnected ? 'Connected' : 'Not connected']
			]
		},
		{
			...{ id: 'account', title: 'Your account' },
			rows: [
				['/settings/you', 'About you', settings.name],
				['/settings/password', 'Password', ''],
				['/settings/account', 'Delete account', '']
			]
		}
	]);
</script>

<svelte:head>
	<title>Settings – Tonguetied</title>
</svelte:head>

<Page title="Settings" narrow>
	{#each groups as { id, title, rows } (id)}
		<section class="section" {id} aria-labelledby="{id}-title">
			<h2 id="{id}-title">{title}</h2>
			<ul class="rows">
				{#each rows as [href, name, value] (href)}
					<li>
						<a {href}>
							<span>{name}</span>
							<small>{value}</small>
							<Icon name="next" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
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
