<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Earlier from '#lib/components/Earlier.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
	import Page from '#lib/components/Page.svelte';
	import Pills from '#lib/components/Pills.svelte';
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
	<title>Listen – Tonguetied</title>
</svelte:head>

<Page title="Listen">
	{#snippet actions()}
		<Menu><a class="item" href="/settings/listening">Settings</a></Menu>
	{/snippet}

	<News way="listening" />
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
				<Pills name="form" label="Form" options={forms} value={form?.form ?? ''} />
				<Pills name="kind" label="Exercises" options={kinds} value={form?.kind ?? ''} />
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
</style>
