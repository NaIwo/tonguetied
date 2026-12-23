<script lang="ts">
	// A topic of their own, and the button for it.
	import type { Snippet } from 'svelte';
	import Field from './Field.svelte';

	type Props = {
		/** What it is without one, or what it can be. */
		placeholder: string;
		value?: string;
		error?: string;
		max: number;
		button: string;
		/** Whether there is something to do without a topic, too. */
		isEnough?: (form: HTMLFormElement) => boolean;
		/** What else can be chosen. */
		children?: Snippet;
	};
	let { placeholder, value, error, max, button, isEnough, children }: Props = $props();

	function onclick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const { form } = event.currentTarget;
		const field = form?.querySelector<HTMLInputElement>('[name="about"]');
		if (!form || !field || field.value.trim() || isEnough?.(form)) return;
		event.preventDefault();
		field.focus();
	}
</script>

<Field
	name="about"
	label="What about?"
	{placeholder}
	{value}
	{error}
	autocomplete="off"
	maxlength={max}
	required={false}
/>
{@render children?.()}
<button class="button quiet" {onclick}>{button}</button>

<style>
	button {
		justify-self: start;
	}
</style>
