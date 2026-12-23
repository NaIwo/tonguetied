<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import GoOn from '#lib/components/GoOn.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import { CLIP_FORMS, FORM_NAMES } from '#lib/listening.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
	const forms = [['', 'Any'], ...CLIP_FORMS.map((one) => [one, FORM_NAMES[one]] as const)] as const;
	const kinds = $derived([
		...[['', 'A mix'], ...data.kinds.map(({ kind, name }) => [kind, name] as const)],
		['none', 'None']
	] as [string, string][]);

	/** The latest one, while there is something left to do. */
	const left = $derived(data.clips.slice(0, 1).find(({ title, answered, total }) => title && answered < total));
	const earlier = $derived(data.clips.filter((one) => one !== left));

	/** With another form or other exercises, what comes next is something else, too. */
	const isEnough = (form: HTMLFormElement) => {
		const given = new FormData(form);
		return Boolean(given.get('form') || given.get('kind'));
	};
</script>

<svelte:head>
	<title>Listening – Tonguetied</title>
</svelte:head>

{#snippet pills(name: string, label: string, options: readonly (readonly [string, string])[], chosen: string)}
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
	{#snippet actions()}
		<Menu><a class="item" href="/settings/listening">Settings</a></Menu>
	{/snippet}

	{#if left}
		{const { id, title, answered, total } = $derived(left)}
		<GoOn href="/listening/{id}" {title} lang={data.language} done={answered} {total} />
	{/if}

	<Form>
		{#snippet children(pending)}
			{#if data.unit}<input type="hidden" name="unit" value={data.unit.id} />{/if}
			<div class="ways">
				<Next title={data.unit?.title ?? 'Something new'} {pending} error={form?.error} />

				<section class="panel" aria-label="Something else">
					<Topic
						placeholder={data.unit?.title ?? 'Something new'}
						value={form?.about}
						error={form?.aboutError}
						max={ABOUT_MAX}
						button="Listen to it"
						{isEnough}
					>
						<details open={Boolean(form?.form || form?.kind)}>
							<summary class="link">Form and exercises</summary>
							<div class="choices">
								{@render pills('form', 'Form', forms, form?.form ?? '')}
								{@render pills('kind', 'Exercises', kinds, form?.kind ?? '')}
							</div>
						</details>
					</Topic>
				</section>
			</div>
		{/snippet}
	</Form>

	{#if earlier.length}
		<section class="earlier" aria-labelledby="earlier-title">
			<h2 id="earlier-title">Earlier</h2>
			<ul class="rows">
				{#each earlier as { id, title, form, createdAt, total, answered, isWritten } (id)}
					<li>
						<a href="/listening/{id}">
							{#if title}
								<span class="title" lang={data.language} dir="auto">{title}</span>
							{:else}
								<span class="title muted">{isWritten ? 'Writing…' : 'Not finished'}</span>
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
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 1.1rem;
	}

	@media (min-width: 64rem) {
		.ways {
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		}
	}

	.choices {
		display: grid;
		gap: 1.1rem;
		padding-top: 0.5rem;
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

	.earlier {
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
