<script lang="ts">
	import { CHOICE_NAMES } from '#lib/choices.ts';
	import Choices from '#lib/components/Choices.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import { LEVEL_NAMES, LEVELS, STARTS } from '#lib/levels.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const { choice, settings } = $derived(data);
	const languages = $derived(
		data.languages
			.filter(
				({ code, taught }) => choice === 'native' || (taught && code !== settings.nativeLanguage)
			)
			.map(({ code, name, greeting, rtl }) => ({
				value: code,
				title: greeting,
				note: name,
				lang: code,
				rtl
			}))
	);
	const learning = $derived(data.languages.find(({ code }) => code === settings.learningLanguage));
	const levels = LEVELS.map((level) => ({
		value: level,
		title: `${level} ${LEVEL_NAMES[level]}`,
		note: STARTS[level]
	}));
	const chosen = $derived(
		{
			native: settings.nativeLanguage,
			language: settings.learningLanguage,
			level: settings.level
		}[choice]
	);

	/** In the settings, or one step back while everything is chosen for the first time. */
	const back = $derived.by(() => {
		if (data.hasCourse) return { href: '/settings', name: 'Settings' };
		if (choice === 'native') return undefined;
		const before = choice === 'level' ? 'language' : 'native';
		return { href: `/settings/${before}`, name: CHOICE_NAMES[before] };
	});
</script>

<svelte:head>
	<title>{CHOICE_NAMES[choice]} – Tonguetied</title>
</svelte:head>

<Page title={CHOICE_NAMES[choice]} {back} narrow>
	{#key choice}
		<Form>
			{#snippet children(_pending, picked)}
				{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
				<Choices
					name="choice"
					options={choice === 'level' ? levels : languages}
					chosen={picked ?? chosen}
					wide={choice === 'level'}
				/>
			{/snippet}
		</Form>
	{/key}
	{#if choice === 'language' && data.hasCourse && learning}
		<a class="button quiet" href="/settings/language/delete">Delete {learning.name}</a>
	{/if}
</Page>

<style>
	.button {
		justify-self: start;
	}
</style>
