<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Earlier from '#lib/components/Earlier.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
	import Page from '#lib/components/Page.svelte';
	import Pills from '#lib/components/Pills.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { ABOUT_MAX, EASE_NAMES, KIND_NAMES, LENGTH_NAMES, type Length } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const LENGTHS = Object.entries(LENGTH_NAMES) as [Length, string][];
	const KINDS = Object.entries(KIND_NAMES);
	/** Nothing is easier than the first level, or harder than the last. */
	const eases = $derived(
		Object.entries(EASE_NAMES).filter(
			([ease]) => !(ease === 'easier' && data.level === 'A1') && !(ease === 'harder' && data.level === 'C2')
		)
	);
</script>

<svelte:head>
	<title>Read – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.ideasJob} url="/reading/events" />

<Page title="Read">
	{#snippet actions()}
		<Menu><a class="item" href="/reading/own">Bring your own text</a></Menu>
	{/snippet}

	<News way="reading" />
	<Beginning
		open={data.open && { ...data.open, lang: data.language }}
		unit={data.unit}
		otherwise="A surprise"
		sent={form}
		max={ABOUT_MAX}
		ideas={data.ideas}
		lang={data.explainedIn}
		isThinking={Boolean(data.ideasJob)}
		renews={data.ideasFailed ? 'failed' : true}
	>
		<Pills name="kind" label="What it is" hideLabel options={KINDS} value={form?.kind ?? 'story'} />
		<Segments
			name="length"
			label="Length"
			hideLabel
			options={LENGTHS}
			value={form?.length ?? 'medium'}
		/>
		<Segments name="ease" label="How hard" hideLabel options={eases} value={form?.ease ?? 'usual'} />
	</Beginning>

	<Earlier
		items={data.earlier}
		href="/reading"
		lang={data.language}
		aboutLang={data.language}
	/>
</Page>
