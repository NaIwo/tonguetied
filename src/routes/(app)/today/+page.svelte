<script lang="ts">
	import { page } from '$app/state';
	import Face from '#lib/components/Face.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import News from '#lib/components/News.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import RoadPiece from '#lib/components/RoadPiece.svelte';
	import Steps from '#lib/components/Steps.svelte';
	import type { Offer } from '#lib/server/today.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { topic, missing } = $derived(data);
	const first = $derived(data.offers[0]);
	const rest = $derived(data.offers.slice(1));
	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));

	const at = $derived(topic ? topic.stops.findIndex(({ id }) => id === topic.id) + 1 : 0);
	const describe = ({ detail, minutes }: Offer) =>
		[detail, minutes && `about ${minutes} min`].filter(Boolean).join(' · ');
</script>

{#snippet go(offer: Offer, looks: string, inside: (pending: boolean) => ReturnType<typeof words>)}
	{const { form, isTalk } = $derived(offer)}
	{const isAloud = $derived(Boolean(isTalk && canTalk))}
	{const onclick = () => isAloud && talk.begin()}
	{#if offer.href}
		<!-- Opened by the mouse passing over it, it would no longer be new. -->
		<a class={looks} href={offer.href} {onclick} data-sveltekit-preload-data="tap">{@render inside(false)}</a>
	{:else if form}
		<Form action="{form.action}{isAloud ? '&aloud' : ''}">
			{#snippet children(pending)}
				{#each Object.entries(form.fields) as [name, value] (name)}
					<input type="hidden" {name} {value} />
				{/each}
				<button class={looks} {onclick}>{@render inside(pending)}</button>
			{/snippet}
		</Form>
	{/if}
{/snippet}

{#snippet words(pending: boolean)}{pending ? 'Starting…' : first?.button}{/snippet}

{#snippet signIn()}
	{#if missing?.owner}
		Only {missing.owner} can sign in to Claude.
	{:else}
		Without Claude nothing new can be written.
	{/if}
{/snippet}

<svelte:head>
	<title>Today – Tonguetied</title>
</svelte:head>

<Page title="Today">
	{#snippet actions()}
		<a class="course" href="/settings#learn">
			<span class="visually-hidden">Change:</span> {data.learning.name} {data.level}
		</a>
		<a class="round settings" href="/settings" aria-label="Settings"><Icon name="settings" /></a>
	{/snippet}

	<News />

	<div class={['parts', { alone: !topic }]}>
		<div class="now">
			{#if first}
				{const { kicker, title, lang, text, textLang, minutes, note, isQuiet } = $derived(first)}
				<Next {kicker} {title} {lang} {text} {textLang} {minutes} hasFace>
					{#snippet note()}{first.note}{/snippet}
					{@render go(first, isQuiet ? 'button quiet wide' : 'button wide', words)}
				</Next>
			{:else if missing}
				<Next title="Your teacher cannot write now." note={signIn} hasFace>
					{#if !missing.owner}<a class="button wide" href="/settings/claude">Sign in to Claude</a>{/if}
				</Next>
			{/if}

			{#if rest.length}
				<section class="section" aria-labelledby="then">
					<h2 id="then">{data.isNew ? 'After that' : 'Then'}</h2>
					<ul class="rows">
						{#each rest as offer (offer.title + offer.href)}
							{#snippet inside()}
								<span class="pic"><Icon name={offer.icon} /></span>
								<span class="named">
									<b lang={offer.lang} dir="auto">{offer.title}</b>
									<small>{describe(offer)}</small>
								</span>
								<span class="go"><Icon name="next" /></span>
							{/snippet}
							<li>{@render go(offer, '', inside)}</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if first && missing}
				<section class="panel" aria-label="Claude">
					<p><b>Your teacher cannot write now.</b> {@render signIn()}</p>
					{#if !missing.owner}<a class="button quiet" href="/settings/claude">Sign in to Claude</a>{/if}
				</section>
			{/if}
		</div>

		{#if topic}
			<section class="panel topic" aria-labelledby="topic">
				<div class="road">
					<RoadPiece stops={topic.stops}><Face character={page.data.character} /></RoadPiece>
				</div>
				<div class="about">
					<p class="muted">Topic {at} of {topic.stops.length} · {topic.chapter}</p>
					<h2 id="topic">{topic.title}</h2>
					<p class="muted">{topic.goal}</p>
				</div>
				<Steps unit={topic.id} steps={topic.steps} now={topic.now} toPlaces />
				<a class="link" href="/path#now">See the whole path</a>
			</section>
		{:else}
			<a class="link path" href="/path">See the path</a>
		{/if}
	</div>
</Page>

<style>
	.course {
		padding: 0.6rem 0.4rem;
		color: var(--muted);
		font-weight: 600;
		text-decoration: none;
	}

	.course:hover {
		color: var(--text);
	}

	.parts,
	.now {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.75rem;
	}

	/* From one edge of the panel to the other. */
	.road {
		margin: calc(-1 * clamp(1.1rem, 4vw, 1.75rem)) calc(-1 * clamp(1.1rem, 4vw, 1.75rem)) 0;
		border-radius: 2rem 2rem 0 0;
		overflow: hidden;
	}

	.about {
		display: grid;
		gap: 0.25rem;
		overflow-wrap: anywhere;
	}

	.topic h2 {
		font-size: 1.45rem;
	}

	.link {
		justify-self: start;
	}

	@media (min-width: 64rem) {
		.parts:not(.alone) {
			grid-template-columns: minmax(0, 59fr) minmax(0, 41fr);
			align-items: start;
			gap: 1.5rem;
		}

		.alone {
			max-width: 42rem;
		}

		/* The menu has them. */
		.settings,
		.path {
			display: none;
		}
	}
</style>
