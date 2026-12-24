<script lang="ts">
	// A button that starts one of the ways into a unit of the path, or into anything without one.
	import type { Snippet } from 'svelte';
	import type { IconName } from '#lib/icons.ts';
	import type { Way } from '#lib/server/ways.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		way: Way;
		unit: string | null;
		/** The lesson of this unit they are in the middle of. */
		openLesson?: string | null;
		/** The way to take next, which has the room to say what happens. */
		main?: boolean;
		/** Which step of the topic that is. */
		step?: number | undefined;
		/** Not the button to press on this page. */
		quiet?: boolean;
		/** A lesson in which they talk instead of writing. */
		aloud?: boolean;
		/** What it looks like instead of a button with an icon and a name. */
		children?: Snippet;
	};
	let {
		way,
		unit,
		openLesson = null,
		main = false,
		step,
		quiet = !main,
		aloud = false,
		children: own
	}: Props = $props();

	const WAYS: Record<Way, { name: string; main: string; icon: IconName; action: string }> = {
		lesson: { name: 'Talk', main: 'Start the lesson', icon: 'lessons', action: '/lessons?/start' },
		practice: { name: 'Practise', main: 'Practice', icon: 'practice', action: '/practice?/start' },
		listening: { name: 'Listen', main: 'Listen', icon: 'listening', action: '/listening?/start' },
		reading: { name: 'Read', main: 'Read', icon: 'reading', action: '/reading?/start' }
	};
	const TALK = { ...WAYS.lesson, name: 'Talk', icon: 'microphone', action: `${WAYS.lesson.action}&aloud` } as const;
	const { icon, action, ...names } = $derived(aloud ? TALK : WAYS[way]);
	const looks = $derived(own ? 'step' : ['button', { quiet }]);
	const onclick = () => {
		if (aloud) talk.begin();
	};
</script>

{#if way === 'lesson' && openLesson}
	<a class={looks} href="/lessons/{openLesson}{aloud ? '?aloud' : ''}" {onclick}>
		{#if own}{@render own()}{:else}<Icon name={icon} />{main ? 'Go on with the lesson' : names.name}{/if}
	</a>
{:else}
	<Form {action}>
		{#snippet children(pending)}
			{#if unit}<input type="hidden" name="unit" value={unit} />{/if}
			<button class={looks} {onclick}>
				{#if own}
					{@render own()}
				{:else}
					<Icon name={icon} />{pending && main ? 'Starting…' : step ? `Step ${step}: ${names.name}` : main ? names.main : names.name}
				{/if}
			</button>
		{/snippet}
	</Form>
{/if}
