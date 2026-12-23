<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Earlier from '#lib/components/Earlier.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Lessons – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/today/events" />

<Page title="Lessons">
	{#snippet actions()}
		<Menu><a class="item" href="/settings/teacher">Settings</a></Menu>
	{/snippet}

	<Beginning
		open={data.open && { ...data.open, lang: data.explainedIn }}
		unit={data.isInUnit ? null : data.unit}
		otherwise={data.isInUnit ? undefined : 'A new lesson'}
		sent={form}
		max={ABOUT_MAX}
		ideas={data.ideas}
		lang={data.explainedIn}
		isThinking={Boolean(data.job)}
	/>

	<Earlier items={data.earlier} href="/lessons" lang={data.explainedIn} aboutLang="en" />
</Page>
