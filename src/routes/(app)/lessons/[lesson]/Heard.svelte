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
</script>

<details open={Boolean(error)}>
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
			></textarea>
			{#if error}<p class="error" id="heard-error">{error}</p>{/if}
			<button class="button">Send</button>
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
	}
</style>
