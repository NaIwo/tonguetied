<script lang="ts">
	import Connected from '#lib/components/Connected.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const { connection, settings } = $derived(data);
	const isConnected = $derived(connection.state === 'connected');
</script>

<svelte:head>
	<title>Claude – Tonguetied</title>
</svelte:head>

<Page title="Claude" back={{ href: '/settings', name: 'Settings' }} narrow>
	<section class="panel" aria-label="Account">
		{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
		{#if data.attempt && !form?.problem}
			<ol>
				<li>
					<a class="button" href={data.attempt.address} target="_blank" rel="noreferrer">
						Open claude.ai <Icon name="open" />
					</a>
				</li>
				<li>
					<Form action="?/code">
						{#snippet children(pending)}
							<input type="hidden" name="attempt" value={data.attempt?.id} />
							<Field
								name="code"
								label="Code from that page"
								error={form?.codeError}
								autocomplete="off"
								autocapitalize="none"
								spellcheck="false"
							/>
							<Save label="Connect" busy="Connecting…" {pending} />
						{/snippet}
					</Form>
				</li>
			</ol>
			<Form action="?/cancel">
				{#snippet children()}<button class="link">Cancel</button>{/snippet}
			</Form>
		{:else}
			{#if isConnected}
				<Connected>Connected{connection.token ? ' with the token from .env' : ''}</Connected>
			{:else if connection.token}
				<p>The token in .env does not work. Make a new one with <code>claude setup-token</code>.</p>
			{:else if !data.isOwner}
				<p>Not connected. {data.owner} can do it.</p>
			{:else if connection.state === 'refused'}
				<p>Claude no longer accepts this sign-in.</p>
			{:else}
				<p>You need a Claude plan with Claude Code.</p>
			{/if}
			{#if data.isOwner && !connection.token}
				<Form action="?/connect">
					{#snippet children(pending)}
						<button class={['button', { quiet: isConnected }]}>
							{pending ? 'Starting…' : isConnected ? 'Use another account' : 'Connect Claude'}
						</button>
					{/snippet}
				</Form>
			{/if}
		{/if}
	</section>

	<section class="panel" aria-labelledby="models-title">
		<h2 id="models-title">Models</h2>
		<Form action="?/models">
			{#snippet children(pending)}
				<Field
					name="teacher"
					label="Lessons"
					value={form?.teacher ?? settings.teacherModel}
					error={form?.teacherError}
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
				/>
				<Field
					name="helper"
					label="Everything else"
					hint="opus, sonnet, haiku, fable or a full model name."
					value={form?.helper ?? settings.helperModel}
					error={form?.helperError}
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
				/>
				<Save label="Save" {pending} saved={form?.saved} />
			{/snippet}
		</Form>
	</section>

	<section class="panel" aria-label="Web">
		<Form action="?/web" saves saved={form?.webSaved}>
			{#snippet children()}
				<label class="check">
					<input type="checkbox" name="web" checked={settings.searchesWeb} />
					Search the web
				</label>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	ol {
		display: grid;
		gap: 1.5rem;
		counter-reset: step;
	}

	li {
		display: grid;
		grid-template-columns: 2rem minmax(0, 1fr);
		align-items: start;
		gap: 0.75rem;
		counter-increment: step;
	}

	li::before {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 1rem 1rem 1rem 0.2rem;
		background: var(--raised);
		font: 700 1.05rem var(--display);
		content: counter(step);
	}

	.button {
		justify-self: start;
	}

	code {
		font-size: 0.95em;
	}
</style>
