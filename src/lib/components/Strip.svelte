<script lang="ts">
	// Something that is being made, is ready, or could not be made after all.
	import { page } from '$app/state';
	import { YOUR_MISTAKES, YOUR_WORDS, type Begun } from '#lib/begun.ts';
	import { CLAUDE_SIGNED_OUT } from '#lib/failures.ts';
	import Face from './Face.svelte';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';
	import Progress from './Progress.svelte';

	/** With `onclose` it can be put aside. */
	let { one, onclose }: { one: Begun; onclose?: () => void } = $props();
	const state = $derived(one.state);

	const NAMES = {
		learn: 'The lesson',
		lesson: 'The talk',
		practice: 'The exercises',
		listening: 'The recording',
		reading: 'The text'
	};
</script>

{#snippet what()}
	{#if one.title === YOUR_MISTAKES}
		{one.what} from your mistakes
	{:else if one.title === YOUR_WORDS}
		{one.what} with your words
	{:else}
		{one.what}{#if one.title}: <span lang={one.lang} dir="auto">{one.title}</span>{/if}
	{/if}
{/snippet}
{#snippet face(thinking = false)}
	<div class="face"><Face character={page.data.character} {thinking} /></div>
{/snippet}

{#if state.is === 'making'}
	<a class="strip" href={one.href} data-sveltekit-preload-data="tap">
		{@render face(true)}
		<div class="said">
			<b>{@render what()}</b>
			<Progress making={state} then="You can leave this page." />
		</div>
	</a>
{:else if state.is === 'failed'}
	<div class="strip">
		<div class="said">
			<b>{NAMES[one.way]} could not be made.</b>
			<p class="muted">{state.why.replace(/ Try again\.$/, '')}</p>
			<p class="muted">{@render what()}</p>
			<div class="buttons">
				{#if state.why === CLAUDE_SIGNED_OUT}
					<a class="link" href="/settings/claude">Connect Claude</a>
				{/if}
				{#if state.canRetry}
					<Form action="{one.href}?/again" stays>
						{#snippet children(pending)}
							<button class="link">{pending ? 'Starting…' : 'Try again'}</button>
						{/snippet}
					</Form>
				{/if}
				<Form action="{one.href}?/delete" stays>
					{#snippet children()}<button class="link muted">Delete</button>{/snippet}
				</Form>
			</div>
		</div>
		{@render close()}
	</div>
{:else}
	<div class="strip ready">
		{@render face()}
		<!-- Opened by the mouse passing over it, it would no longer be new. -->
		<a class="said" href={one.href} data-sveltekit-preload-data="tap">
			<b>Ready</b>
			<span>{@render what()}</span>
		</a>
		<span class="open" aria-hidden="true">Open</span>
		{@render close()}
	</div>
{/if}

{#snippet close()}
	{#if onclose}
		<button type="button" class="round" aria-label="Close" onclick={onclose}><Icon name="close" /></button>
	{/if}
{/snippet}

<style>
	.strip {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--bubble);
		background: var(--raised);
		font-weight: 400;
		line-height: 1.4;
		text-decoration: none;
	}

	.face {
		flex: none;
		width: 2.6rem;
	}

	.said {
		display: grid;
		flex: 1;
		gap: 0.1rem;
		min-width: 0;
		font-weight: 400;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	b {
		font-weight: 650;
	}

	.said > :global(.bar) {
		margin-top: 0.5rem;
	}

	.said > .buttons {
		gap: 0 1.25rem;
	}

	.ready {
		background: var(--text);
		color: var(--ground);
	}

	/* The whole of it can be tapped. */
	.ready .said::after {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		content: '';
	}

	.ready .said > span {
		color: #5c5452;
	}

	.open {
		padding: 0.6rem 1.1rem;
		border-radius: 1.5rem 1.5rem 1.5rem 0.3rem;
		background: var(--ground);
		color: var(--text);
		font-weight: 650;
	}

	.ready:has(a:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	.ready a:focus-visible {
		outline: none;
	}

	.round {
		position: relative;
		margin-inline: -0.5rem;
	}

	.ready .round {
		color: #5c5452;
	}

	.ready .round:hover {
		background: #0002;
		color: var(--ground);
	}
</style>
