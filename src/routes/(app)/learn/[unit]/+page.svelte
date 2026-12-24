<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import CanDos from '#lib/components/CanDos.svelte';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import UnitWay from '#lib/components/UnitWay.svelte';
	import Wait from '#lib/components/Wait.svelte';
	import { refresh } from '#lib/refresh.ts';
	import type { GuideSoFar } from '#lib/server/learn/writer.ts';
	import type { PageProps } from './$types';
	import Part from './Part.svelte';
	import Said from './Said.svelte';

	let { data, form }: PageProps = $props();

	const TODAY = { href: '/today', name: 'Today' };
	const { guide, languages } = $derived(data);

	/** Which question is on the page. It stays there once it is answered, until they go on. */
	let on = $state<{ unit: string; number: number }>();
	const current = $derived.by(() => {
		if (!guide) return;
		const number = on?.unit === data.unit ? on.number : form?.answered;
		const answered = guide.exercises.find((one) => one.number === number);
		if (answered?.result) return answered;
		const { place } = guide;
		return place.at === 'question' ? guide.exercises.find((one) => one.number === place.number) : undefined;
	});
	$effect(() => {
		if (current) on = { unit: data.unit, number: current.number };
	});
	/** What there is to look at, if they are not being asked. */
	const part = $derived(guide?.place.at === 'question' || !current ? guide?.part : undefined);
	const isOver = $derived(guide?.place.at === 'end' && !current && !guide.failure);
	const isWaiting = $derived(guide?.job && guide.place.at === 'wait' && !current);

	let written = $state(0);
	function onprogress(latest: GuideSoFar | null) {
		if (!latest) return void (written = 0);
		// Only whoever waits for it needs to know at once.
		if (latest.written > written && isWaiting) void refresh();
		written = latest.written;
	}

	/** What comes next is here already, so there is nothing to load. */
	async function goOn(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		on = { unit: data.unit, number: 0 };
		await tick();
		scrollTo(0, 0);
		document.querySelector<HTMLElement>('main h2')?.focus({ preventScroll: true });
	}

	/** Only a script can listen. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
	const canTalk = $derived(isAlive && Boolean(page.data.voice?.canTalk));
	const isSaved = $derived(data.phrases?.every((phrase) => phrase.isSaved));
	const percent = $derived(Math.round(100 * (guide?.share ?? 0)));
</script>

<!-- As in the questions between them. A button or a link that has the focus is pressed by the browser. -->
<svelte:window
	onkeydown={(event) => {
		const isElsewhere = event.target instanceof Element && event.target.closest('a, button, input, textarea, select, summary, dialog');
		if (event.key !== 'Enter' || event.repeat || event.defaultPrevented || isElsewhere || guide?.place.at !== 'part' || !part) return;
		event.preventDefault();
		document.querySelector<HTMLElement>('.foot [data-main]')?.click();
	}}
/>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

{#if guide}
	<JobWatcher job={guide.job} url="/learn/{data.unit}/events" refresh={Boolean(isWaiting)} {onprogress} />
{/if}

<Page title={data.title} back={TODAY} centered filled={Boolean(guide && !isWaiting)} small={Boolean(guide)}>
	{#snippet actions()}
		{#if guide?.hasParts}
			<Menu label="This lesson">
				{#if !isOver}
					<UnitWay way="lesson" unit={data.unit} looks="item">
						{#snippet children()}Talk about it now{/snippet}
					</UnitWay>
				{/if}
				<Form action="?/again">
					{#snippet children()}<button class="item">{isOver ? 'Do it again' : 'Start again'}</button>{/snippet}
				</Form>
			</Menu>
		{/if}
	{/snippet}

	{#if guide?.hasParts && !isOver}
		<div class="progress" role="progressbar" aria-label="How far you are" aria-valuenow={percent}>
			<i style:width="{Math.max(4, percent)}%"></i>
		</div>
	{/if}

	{#if !guide}
		<div class="body">
			<p class="goal">{data.goal}</p>
			<section class="panel" aria-labelledby="then">
				<h2 id="then">What you can do then</h2>
				<CanDos can={data.can.map((text) => ({ text, state: 'open' }))} />
			</section>
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			<Form action="?/write">
				{#snippet children(pending)}
					<button class="button wide">{pending ? 'Starting…' : 'Start learning'}</button>
				{/snippet}
			</Form>
		</div>
	{:else if current && !part}
		<Exercise
			exercise={current}
			mode="choose"
			{languages}
			error={form?.answered === current.number ? form.error : undefined}
			next={{ href: '?', name: 'Next', onclick: goOn }}
			look="?look"
		/>
	{:else if part}
		{#key 'part' in guide.place && guide.place.part}
			<div class="body shown"><Part {part} {languages} /></div>
		{/key}
		<div class="foot">
			{#if guide.place.at === 'part'}
				<Form action="?/pass">
					{#snippet children(pending)}
						<input type="hidden" name="part" value={guide.place.at === 'part' ? guide.place.part : ''} />
						<button class="button wide" data-main>{pending ? 'One moment…' : 'Got it'}</button>
					{/snippet}
				</Form>
			{:else}
				<a class="button wide" href="?">Back to the question</a>
			{/if}
		</div>
	{:else if guide.making}
		<Wait
			what={guide.hasParts ? 'the next part' : 'your first phrases'}
			making={guide.making}
			then=""
			back={TODAY}
		/>
	{:else if guide.failure}
		<div class="body">
			<h2 tabindex="-1">{guide.hasParts ? 'The rest could not be written' : 'It could not be written'}</h2>
			<Failure reason={form?.error ?? guide.failure}>
				<Form action="?/write">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
			</Failure>
		</div>
	{:else}
		<div class="body">
			<h2 class="result" tabindex="-1">You can say this now</h2>
			<Said phrases={data.phrases ?? []} {languages} small />
			<Form action="?/save">
				{#snippet children(pending)}
					<button class="button quiet save" disabled={isSaved || pending}>
						<Icon name={isSaved ? 'check' : 'plus'} />{isSaved ? 'In your words' : 'Save as words'}
					</button>
				{/snippet}
			</Form>
		</div>
		<div class="foot">
			{#if data.isTalkedAbout}
				<Onward next={data.next ?? null} />
			{:else}
				<p class="muted">Next: say it to your teacher, one phrase at a time.</p>
				<UnitWay way="lesson" unit={data.unit} aloud={canTalk} looks="button wide">
					{#snippet children(pending)}
						<Icon name="lessons" />{pending ? 'Starting…' : 'Talk about it'}
					{/snippet}
				</UnitWay>
			{/if}
		</div>
	{/if}
</Page>

<style>
	.progress {
		height: 5px;
		margin-bottom: 0.4rem;
		border-radius: 3px;
		background: var(--ahead);
		overflow: hidden;
	}

	.progress i {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--text);
		transition: width 0.4s ease-out;
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		align-content: start;
	}

	.goal {
		font-size: 1.25rem;
		line-height: 1.45;
	}

	.panel h2 {
		font-size: 1.2rem;
	}

	.result {
		font-size: 2rem;
	}

	.save {
		justify-self: start;
	}

	/* Where the button of a question is, so that the thumb stays there. */
	.foot {
		position: sticky;
		z-index: 1;
		bottom: 0;
		display: grid;
		gap: 0.6rem;
		margin-top: auto;
		padding-block: 0.75rem calc(0.75rem + env(safe-area-inset-bottom));
		background: var(--ground);
	}

	@media (min-width: 64rem) {
		.foot {
			margin-top: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.progress i {
			transition: none;
		}
	}
</style>
