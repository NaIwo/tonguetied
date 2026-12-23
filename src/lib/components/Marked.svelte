<script lang="ts">
	// A message of the learner with the mistakes crossed out and put right, as on paper.
	import type { Segment } from '#lib/corrections.ts';

	let { segments }: { segments: Segment[] } = $props();
</script>

{#each segments as { text, right }, index (index)}{#if right === undefined}{text}{:else}{#if text}<span
				class="visually-hidden"
				lang="en">Wrong:&nbsp;</span
			><del>{text}</del>{/if}{#if text && right}{' '}{/if}{#if right}<span
				class="visually-hidden"
				lang="en">Right:&nbsp;</span
			><ins>{right}</ins>{/if}{/if}{/each}

<style>
	del {
		color: var(--muted);
		text-decoration-color: var(--accent);
		text-decoration-thickness: 2px;
	}

	ins {
		color: var(--success);
		font-weight: 650;
		text-decoration: none;
	}
</style>
