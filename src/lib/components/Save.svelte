<script lang="ts">
	type Props = { label: string; pending: boolean; saved?: boolean };
	let { label, pending, saved = false }: Props = $props();
</script>

<div>
	<button class="button">{pending ? 'Saving…' : label}</button>
	<p role="status">{saved ? 'Saved' : ''}</p>
</div>

<style>
	div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
	}

	p {
		margin: 0;
		color: var(--success);
		font-weight: 600;
	}
</style>
