<script lang="ts">
	// For what was heard wrongly: they write what they have said, and the teacher answers that.
	import Form from '#lib/components/Form.svelte';
	import { MESSAGE_MAX } from '#lib/validation.ts';

	type Props = {
		message: string;
		/** What was heard. */
		text: string;
		error?: string;
		/** The language being learned. */
		lang: string;
	};
	let { message, text, error, lang }: Props = $props();

	let send = $state<HTMLButtonElement>();
	/** Not behind the bar at the bottom, which has grown by then, as the microphone pauses for this. */
	const show = () => requestAnimationFrame(() => send?.scrollIntoView({ block: 'nearest' }));
</script>

<details open={Boolean(error)} ontoggle={show}>
	<summary class="link">I said something else</summary>
	<Form action="?/putRight">
		{#snippet children()}
			<input type="hidden" name="message" value={message} />
			<textarea
				name="text"
				rows="2"
				aria-label="What you said"
				aria-invalid={error ? 'true' : undefined}
				aria-describedby={error ? 'heard-error' : undefined}
				maxlength={MESSAGE_MAX}
				autocomplete="off"
				spellcheck="false"
				{lang}
				value={text}
				onfocus={show}
			></textarea>
			{#if error}<p class="error" id="heard-error">{error}</p>{/if}
			<button class="button" bind:this={send}>Send</button>
		{/snippet}
	</Form>
</details>

<style>
	summary {
		justify-self: end;
		color: var(--muted);
		font-size: 0.975rem;
	}

	details {
		display: grid;
		justify-self: end;
		width: min(100%, 26rem);
		text-align: end;
	}

	textarea {
		field-sizing: content;
	}

	.button {
		justify-self: end;
		scroll-margin-bottom: 12rem;
	}
</style>
