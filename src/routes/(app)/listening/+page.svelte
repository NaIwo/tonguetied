<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import { CLIP_FORMS, FORM_NAMES } from '#lib/listening.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

<svelte:head>
	<title>Listening – Tonguetied</title>
</svelte:head>

{#snippet pills(name: string, label: string, options: (readonly [string, string])[], chosen: string)}
	<fieldset>
		<legend>{label}</legend>
		<div class="chips">
			{#each options as [value, title] (value)}
				<label class="chip">
					<input type="radio" {name} {value} checked={value === chosen} />{title}
				</label>
			{/each}
		</div>
	</fieldset>
{/snippet}

<Page title="Listening">
	<Form>
		{#snippet children(pending)}
			{#if data.unit}<input type="hidden" name="unit" value={data.unit.id} />{/if}
			<div class="ways">
				<section class="panel" aria-labelledby="next-title">
					<div class="next">
						{#if data.unit}<p class="muted">Next</p>{/if}
						<h2 id="next-title">{data.unit?.title ?? 'Something new'}</h2>
						{#if data.unit}<p>{data.unit.can}</p>{/if}
					</div>
					<button class="button go" name="next" value="1">{pending ? 'Starting…' : 'Listen'}</button>
				</section>

				<section class="panel" aria-labelledby="own-title">
					<h2 id="own-title">Your choice</h2>
					<Field
						name="about"
						label="What about?"
						hint={data.unit ? `Empty: ${data.unit.title}` : undefined}
						value={form?.about}
						error={form?.aboutError}
						autocomplete="off"
						maxlength={ABOUT_MAX}
						required={false}
					/>
					{@render pills(
						'form',
						'Form',
						[['', 'Any'], ...CLIP_FORMS.map((one) => [one, FORM_NAMES[one]] as const)],
						form?.form ?? ''
					)}
					{@render pills(
						'kind',
						'Exercises',
						[['', 'A mix'], ...data.kinds.map(({ kind, name }) => [kind, name] as const), ['none', 'None']],
						form?.kind ?? ''
					)}
					<button class="button quiet go">{pending ? 'Starting…' : 'Make it'}</button>
				</section>
			</div>
		{/snippet}
	</Form>

	{#if data.clips.length}
		<section aria-labelledby="earlier-title">
			<h2 id="earlier-title">Earlier</h2>
			<ul class="rows">
				{#each data.clips as { id, title, form, createdAt, total, answered } (id)}
					<li>
						<a href="/listening/{id}">
							{#if title}
								<span class="title" lang={data.language} dir="auto">{title}</span>
							{:else}
								<span class="title muted">Not finished</span>
							{/if}
							<small>
								{#if form}<span>{FORM_NAMES[form]}</span>{/if}
								{#if answered < total}<span>{answered} of {total}</span>{/if}
								<time datetime={createdAt.toISOString()}>{date.format(createdAt)}</time>
							</small>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</Page>

<style>
	.ways {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 1rem;
	}

	.next {
		display: grid;
		gap: 0.25rem;
	}

	.next h2 {
		font-size: 1.6rem;
	}

	.go {
		justify-self: start;
	}

	.chips {
		gap: 0.5rem;
	}

	.chip {
		position: relative;
	}

	.chip input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
	}

	.chip:has(:checked),
	.chip:has(:checked):hover {
		background: var(--text);
		color: var(--ground);
	}

	.chip:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	section:not(.panel) {
		display: grid;
		gap: 0.8rem;
	}

	.rows a {
		flex-wrap: wrap;
		gap: 0.1rem 1rem !important;
	}

	.title {
		flex: 1 1 12rem;
		min-width: 0;
	}

	small {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1rem;
	}

	@media (forced-colors: active) {
		.chip:has(:checked) {
			border: 2px solid Highlight;
		}
	}
</style>
