<script lang="ts">
	import { page } from '$app/state';
	import Choice from '#lib/components/Choice.svelte';
	import Form from '#lib/components/Form.svelte';
	import Kept from '#lib/components/Kept.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import { CLIP_FORMS, FORMS } from '#lib/listening.ts';
	import { speedName } from '#lib/speech.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const { topic, open } = $derived(data);
</script>

<svelte:head>
	<title>Listen – Tonguetied</title>
</svelte:head>

<Page title="Listen" lead="Short recordings. First you listen, then come a few questions.">
	{#snippet actions()}
		<Menu label="Settings for Listen" title="For everything in Listen">
			<a class="item" href="/settings/practice#after">
				Kinds of questions <small>{data.kinds} of {data.allKinds}</small>
			</a>
			<a class="item" href="/settings/listening#voices">Voices</a>
			<a class="item" href="/settings/listening#speed">Speed <small>{speedName(data.voice.speed)}</small></a>
		</Menu>
	{/snippet}

	<News way="listening" />

	<Next
		kicker={topic ? `Your topic · step ${topic.step} of ${topic.of}` : undefined}
		title={topic?.title ?? 'Something new'}
		text={topic?.goal ?? 'From everyday life, or about what you like.'}
		minutes={data.minutes}
	>
		{#if open}
			<a class="button wide" href={open.href}>Go on: {open.done} of {open.of} done</a>
		{:else if topic?.href}
			<a class="button wide" href={topic.href} data-sveltekit-preload-data="tap">Listen</a>
		{:else}
			<Form action="/listening?/start">
				{#snippet children(pending)}
					{#if topic}<input type="hidden" name="unit" value={topic.id} />{/if}
					<button class="button wide">{pending ? 'Starting…' : 'Listen'}</button>
				{/snippet}
			</Form>
		{/if}
		{#if page.form?.error && page.url.pathname === '/listening'}
			<p class="error" role="alert">{page.form.error}</p>
		{/if}
	</Next>

	<section class="section" aria-labelledby="what-title">
		<h2 id="what-title">What do you want to hear?</h2>
		<ul class="choices">
			{#each CLIP_FORMS as form (form)}
				{const { name, about, icon } = $derived(FORMS[form])}
				<Choice {icon} {name} detail={about} href="/listening/new?form={form}" />
			{/each}
			<Choice icon="practice" name="You name it" detail="Your own idea" href="/listening/new?about=topic" />
		</ul>
	</section>

	<Kept {...data.earlier} icon="listening" />
</Page>

{@render children()}

<style>
	@media (min-width: 64rem) {
		.choices {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>
