<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Earlier from '#lib/components/Earlier.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { ABOUT_MAX, LENGTH_NAMES, type Length } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const LENGTHS = Object.entries(LENGTH_NAMES) as [Length, string][];
</script>

<svelte:head>
	<title>Reading – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.ideasJob} url="/reading/events" />

<Page title="Reading">
	{#snippet actions()}
		<Menu><a class="item" href="/reading/own">Your own text</a></Menu>
	{/snippet}

	<Beginning
		open={data.open && { ...data.open, lang: data.language }}
		unit={data.unit}
		otherwise="A surprise"
		sent={form}
		max={ABOUT_MAX}
		ideas={data.ideas}
		lang={data.explainedIn}
		isThinking={Boolean(data.ideasJob)}
	>
		<Segments
			name="length"
			label="Length"
			hideLabel
			options={LENGTHS}
			value={form?.length ?? 'medium'}
		/>
	</Beginning>

	<Earlier
		items={data.earlier}
		href="/reading"
		lang={data.language}
		aboutLang={data.language}
	/>
</Page>
