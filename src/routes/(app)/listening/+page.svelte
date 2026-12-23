<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Earlier from '#lib/components/Earlier.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import { CLIP_FORMS, FORM_NAMES } from '#lib/listening.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const forms = [['', 'Any'], ...CLIP_FORMS.map((one) => [one, FORM_NAMES[one]] as const)] as const;
	const kinds = $derived([
		...[['', 'A mix'], ...data.kinds.map(({ kind, name }) => [kind, name] as const)],
		['none', 'None']
	] as [string, string][]);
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

	<Beginning
		open={data.open && { ...data.open, lang: data.language }}
		unit={data.unit}
		otherwise="Something new"
		sent={form}
		max={ABOUT_MAX}
	>
		<details open={Boolean(form?.form || form?.kind)}>
			<summary class="link">Form and exercises</summary>
			<div class="choices">
				{@render pills('form', 'Form', forms, form?.form ?? '')}
				{@render pills('kind', 'Exercises', kinds, form?.kind ?? '')}
			</div>
		</details>
	</Beginning>

	<Earlier items={data.earlier} href="/listening" lang={data.language} />
</Page>

<style>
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

	@media (forced-colors: active) {
		.chip:has(:checked) {
			border: 2px solid Highlight;
		}
	}
</style>
