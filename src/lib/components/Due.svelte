<script lang="ts">
	// How much of something is due today, with the button for it, which can be a form's.
	import Form from './Form.svelte';

	type Props = {
		count: number;
		/** To do with them. */
		what?: string;
		name?: string;
		href?: string;
		form?: { action: string; fields: Record<string, string> };
		/** Something else is what to press first. */
		quiet?: boolean;
	};
	let { count, what = 'to review', name = 'Review', href = '/words/review', form, quiet = false }: Props =
		$props();
	const looks = $derived(['button', { quiet }]);
</script>

{#snippet number()}
	<strong>{count}</strong>
	<span class="what">{count === 1 ? 'word' : 'words'} {what}</span>
{/snippet}

{#if form}
	<div class="panel">
		{@render number()}
		<Form action={form.action}>
			{#snippet children()}
				{#each Object.entries(form.fields) as [name, value] (name)}
					<input type="hidden" {name} {value} />
				{/each}
				<button class={looks}>{name}</button>
			{/snippet}
		</Form>
	</div>
{:else}
	<a class="panel" {href}>
		{@render number()}
		<span class={looks}>{name}</span>
	</a>
{/if}

<style>
	.panel {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.9rem;
		font: 650 1.2rem / 1.3 var(--display);
		text-decoration: none;
	}

	a:hover {
		background: var(--raised);
	}

	strong {
		font-size: 2.6rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.04em;
	}

	.what {
		flex: 1 1 6rem;
	}
</style>
