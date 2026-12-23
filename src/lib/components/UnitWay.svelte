<script lang="ts">
	// A button for one way into a unit of the path.
	import type { IconName } from '#lib/icons.ts';
	import type { Way } from '#lib/server/ways.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		way: Way;
		unit: string;
		/** The lesson of this unit they are in the middle of. */
		openLesson: string | null;
		/** The one to press first. */
		main?: boolean;
	};
	let { way, unit, openLesson, main = false }: Props = $props();

	const WAYS: Record<Way, { name: string; icon: IconName; href?: string }> = {
		lesson: { name: 'Lesson', icon: 'lessons' },
		practice: { name: 'Practice', icon: 'practice', href: '/practice' },
		listening: { name: 'Listen', icon: 'listening', href: '/listening' },
		reading: { name: 'Read', icon: 'reading', href: '/reading/new' }
	};
	const { icon, href, name } = $derived(WAYS[way]);
	const looks = $derived(['button', { quiet: !main }]);
</script>

{#if href}
	<a class={looks} href="{href}?unit={unit}"><Icon name={icon} />{name}</a>
{:else if openLesson}
	<a class={looks} href="/lessons/{openLesson}">
		<Icon name={icon} />{main ? 'Go on with the lesson' : name}
	</a>
{:else}
	<Form action="/today?/begin">
		{#snippet children()}
			<input type="hidden" name="unit" value={unit} />
			<button class={looks}><Icon name={icon} />{main ? 'Start the lesson' : name}</button>
		{/snippet}
	</Form>
{/if}
