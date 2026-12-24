<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Start over – Tonguetied</title>
</svelte:head>

<Page title="Start over" back={{ href: '/settings', name: 'Settings' }} narrow>
	<ul class="rows">
		<li>
			{#if data.isAtStart}
				<div class="off">
					<span>Start the path again <small>You are at its first topic already.</small></span>
				</div>
			{:else}
				<a href="/settings/start-over/path">
					<span>
						Start the path again
						<small>Back to the first topic. Your words, lessons and texts stay.</small>
					</span>
					<Icon name="next" />
				</a>
			{/if}
		</li>
		<li>
			<a href="/settings/start-over/zero">
				<span>
					Start {data.name} from zero
					<small>Everything in {data.name} is deleted. You choose your level again.</small>
				</span>
				<Icon name="next" />
			</a>
		</li>
	</ul>
</Page>

<style>
	span {
		flex: 1;
		min-width: 0;
	}

	small {
		display: block;
		margin-top: 0.15rem;
		font-size: 1rem;
		font-weight: 400;
		line-height: 1.4;
	}

	.off {
		display: flex;
		padding: 0.8rem clamp(1.1rem, 4vw, 1.5rem);
		color: var(--muted);
		font-weight: 600;
	}

	a :global(svg) {
		margin-inline: -0.35rem;
		color: var(--line);
	}
</style>
