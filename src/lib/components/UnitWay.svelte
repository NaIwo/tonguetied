<script lang="ts">
	// A button that starts one of the ways into a unit of the path, or into anything without one.
	import type { IconName } from '#lib/icons.ts';
	import type { Way } from '#lib/server/ways.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		way: Way;
		unit: string | null;
		/** The lesson of this unit they are in the middle of. */
		openLesson?: string | null;
		/** The way to take next, which has the room to say what happens. */
		main?: boolean;
		/** Not the button to press on this page. */
		quiet?: boolean;
	};
	let { way, unit, openLesson = null, main = false, quiet = !main }: Props = $props();

	const WAYS: Record<Way, { name: string; main: string; icon: IconName; action: string }> = {
		lesson: { name: 'Lesson', main: 'Start the lesson', icon: 'lessons', action: '/lessons?/start' },
		practice: { name: 'Practice', main: 'Practice', icon: 'practice', action: '/practice?/start' },
		listening: { name: 'Listen', main: 'Listen', icon: 'listening', action: '/listening?/start' },
		reading: { name: 'Read', main: 'Read', icon: 'reading', action: '/reading?/start' }
	};
	const { icon, action, ...names } = $derived(WAYS[way]);
	const looks = $derived(['button', { quiet }]);
</script>

{#if way === 'lesson' && openLesson}
	<a class={looks} href="/lessons/{openLesson}">
		<Icon name={icon} />{main ? 'Go on with the lesson' : names.name}
	</a>
{:else}
	<Form {action}>
		{#snippet children(pending)}
			{#if unit}<input type="hidden" name="unit" value={unit} />{/if}
			<button class={looks}>
				<Icon name={icon} />{pending && main ? 'Starting…' : main ? names.main : names.name}
			</button>
		{/snippet}
	</Form>
{/if}
