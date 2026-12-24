<script lang="ts">
	// What they have begun in a place, the latest first, with how far each of them is. A few of them,
	// and all of them on request.
	import { describeState, type Begun } from '#lib/begun.ts';
	import type { IconName } from '#lib/icons.ts';
	import Drawn from './Drawn.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		items: Begun[];
		/** How many there are altogether. */
		total: number;
		/** For what has no drawing of its own. */
		icon: IconName;
		title?: string;
	};
	let { items, total, icon, title = 'Earlier' }: Props = $props();
	const id = $props.id();
</script>

{#if items.length}
	<section class="section" aria-labelledby={id}>
		<h2 {id}>{title}</h2>
		<ul class="rows">
			{#each items as one (one.id)}
				{const isDone = $derived(one.state.is === 'done')}
				<li>
					<!-- Opened by the mouse passing over it, it would no longer be new. -->
					<a class={{ done: isDone }} href={one.href} data-sveltekit-preload-data="tap">
						<span class="pic">
							{#if isDone}<Icon name="check" />
							{:else if one.drawing}<Drawn name={one.drawing} />
							{:else}<Icon name={icon} />{/if}
						</span>
						<span class="named">
							<b lang={one.lang} dir="auto">{one.title || one.what}</b>
							<small class={{ ready: one.state.is === 'ready' }}>{describeState(one)}</small>
						</span>
						<span class="go"><Icon name="next" /></span>
					</a>
				</li>
			{/each}
		</ul>
		{#if total > items.length}
			<a class="link" href="?all" data-sveltekit-reset="false">All {total}</a>
		{/if}
	</section>
{/if}

<style>
	.done b {
		color: var(--muted);
	}

	.done .pic {
		background: none;
		box-shadow: inset 0 0 0 2px var(--ahead);
		color: var(--muted);
	}

	.ready {
		color: var(--text);
	}

	.link {
		justify-self: start;
	}
</style>
