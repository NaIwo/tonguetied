<script lang="ts">
	// One of several things to choose from. The list around it says how it looks: `<ul class="choices">`
	// has rows, `<ul class="tiles">` has tiles. With `href` it is a link, with `value` a button of the
	// form around the list, and without either there is nothing to press.
	import type { IconName } from '#lib/icons.ts';
	import Icon from './Icon.svelte';

	type Props = {
		icon: IconName;
		name: string;
		detail?: string;
		/** What the detail is written in, if it is not the interface. */
		lang?: string;
		href?: string;
		/** The name of the button. */
		field?: string;
		value?: string;
		/** The one to begin with, which stands out in rows. */
		first?: boolean;
		/** For what has to happen right in the tap. */
		onpress?: (() => void) | undefined;
	};
	let { icon, name, detail, lang, href, field, value, first = false, onpress }: Props = $props();
	const kind = $derived(href ? 'a' : value === undefined ? 'div' : 'button');
</script>

<li class={{ first }}>
	<svelte:element this={kind} {href} onclick={onpress} {...kind === 'button' && { name: field, value }}>
		<span class="pic"><Icon name={icon} /></span>
		<span class="named">
			<b>{name}</b>
			{#if detail}<small {lang} dir="auto">{detail}</small>{/if}
		</span>
		{#if kind !== 'div'}<span class="go"><Icon name="next" /></span>{/if}
	</svelte:element>
</li>
