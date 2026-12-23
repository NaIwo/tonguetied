<script lang="ts">
	// How many words want to be asked. It comes before everything else wherever it is.
	let { count }: { count: number } = $props();
</script>

<a class="panel" href="/words/review">
	<strong>{count}</strong>
	<span>{count === 1 ? 'word' : 'words'} to review</span>
	<span class="button">Review</span>
</a>

<style>
	.panel {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.9rem;
		font: 650 1.2rem / 1.3 var(--display);
		text-decoration: none;
	}

	.panel:hover {
		background: var(--raised);
	}

	strong {
		font-size: 2.6rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.04em;
	}

	span:not(.button) {
		flex: 1 1 6rem;
	}
</style>
