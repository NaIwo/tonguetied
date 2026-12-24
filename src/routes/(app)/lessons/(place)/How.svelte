<script lang="ts">
	// "Speak | Write": it holds for everything that begins on the page, and stays for the next time.
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { speaks }: { speaks: boolean } = $props();
	const WAYS = [
		{ how: 'speak', icon: 'microphone', name: 'Speak' },
		{ how: 'write', icon: 'keyboard', name: 'Write' }
	] as const;
</script>

<Form action="/lessons?/how" keepLatest>
	{#snippet children(_, choice)}
		<div role="group" aria-label="How do you want to talk?">
			{#each WAYS as { how, icon, name } (how)}
				<button name="how" value={how} aria-pressed={(choice ?? (speaks ? 'speak' : 'write')) === how}>
					<Icon name={icon} />{name}
				</button>
			{/each}
		</div>
	{/snippet}
</Form>

<style>
	div {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		padding: 0.2rem;
		border-radius: 1.7rem 1.7rem 1.7rem 0.45rem;
		background: var(--raised);
	}

	button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 3.1rem;
		border: 0;
		border-radius: 1.45rem 1.45rem 1.45rem 0.3rem;
		background: none;
		color: var(--muted);
		font: 600 1.0625rem / 1.2 var(--body);
		cursor: pointer;
	}

	button:hover {
		color: var(--text);
	}

	button[aria-pressed='true'] {
		background: var(--text);
		color: var(--ground);
	}

	@media (forced-colors: active) {
		button[aria-pressed='true'] {
			background: Highlight;
			forced-color-adjust: none;
		}
	}
</style>
