<script lang="ts">
	// Something they have said that has not arrived: why, and what to do with it.
	import { talk, type Unsent } from '#lib/talk.svelte.ts';

	let { unsent, onsend }: { unsent: Unsent; onsend: (one: Unsent) => void } = $props();
</script>

<div class="unsent">
	<p class="error" role="alert">{unsent.problem}</p>
	<div>
		<button type="button" class="chip" onclick={() => onsend(unsent)}>Send again</button>
		<button type="button" class="link" onclick={() => talk.forget(unsent)}>Delete</button>
	</div>
</div>

<style>
	.unsent,
	.unsent div {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}

	.unsent .error {
		flex: 1 1 10rem;
	}
</style>
