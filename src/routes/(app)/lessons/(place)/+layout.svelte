<script lang="ts">
	import { page } from '$app/state';
	import { onDay } from '#lib/begun.ts';
	import Choice from '#lib/components/Choice.svelte';
	import Face from '#lib/components/Face.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Kept from '#lib/components/Kept.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import { CHATS, type Chat, type Scene } from '#lib/scenes.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import type { LayoutProps } from './$types';
	import How from './How.svelte';

	let { data, children }: LayoutProps = $props();

	const { open, topic, speaks } = $derived(data);
	const LESSON = 10;
	const begin = $derived(`/lessons?/start${speaks ? '&aloud' : ''}`);
	/** Right in the tap, or phones would play nothing. */
	const onpress = $derived(speaks ? () => talk.begin() : undefined);
	const failed = $derived(page.url.pathname === '/lessons' ? page.form : null);
	const more = $derived(data.more.length > 0);

	const details: Record<Chat, string> = $derived({
		day: 'Easy questions, one at a time',
		likes: data.interests || 'You say what it is',
		question: data.asked
	});
</script>

<svelte:head>
	<title>Talk – Tonguetied</title>
</svelte:head>

{#snippet play(scenes: Scene[])}
	<Form action={begin}>
		{#snippet children()}
			<ul class="tiles">
				{#each scenes as { id, icon, title, who } (id)}
					<Choice {icon} name={title} detail={who} field="topic" value="scene:{id}" {onpress} />
				{/each}
			</ul>
		{/snippet}
	</Form>
{/snippet}

<Page title="Talk">
	{#snippet actions()}
		<Menu label="Settings for Talk" title="For everything in Talk">
			<a class="item" href="/settings/teacher#style">Your teacher <small>{data.style}</small></a>
			<a class="item" href="/settings/teacher#corrections">
				How much I correct you <small>{data.corrects}</small>
			</a>
			<a class="item" href="/settings/listening#voices">Voices</a>
			<a class="item" href="/settings/listening#speed">Speed</a>
			{#if data.canTalk}
				<Form action="/lessons?/quiet">
					{#snippet children()}
						<button class="item" aria-pressed={data.isQuiet}>
							I can’t talk now <small aria-hidden="true">{data.isQuiet ? 'On' : 'Off'}</small>
						</button>
					{/snippet}
				</Form>
			{/if}
		</Menu>
	{/snippet}

	<div class="hello">
		<div class="face"><Face character={page.data.character} /></div>
		<div class="said">
			<p class="hi" lang={data.learning.code} dir="auto">{data.learning.greeting}</p>
			<p>Talk with me. I help when you are stuck, and I correct you.</p>
		</div>
		<div class="how">
			<How {speaks} />
			{#if data.canTalk && data.isQuiet}
				<p class="muted">You can’t talk right now. This ends within the hour.</p>
			{/if}
		</div>
	</div>

	<div class="begin">
		{#if open}
			<Next kicker="You stopped here {onDay(open.when)}" title={open.title} lang={open.lang}>
				{#snippet note()}
					{#if open.waits}<span class="spoken" dir="auto">«{open.waits}»</span>{/if}
				{/snippet}
				<a class="button wide" href="{open.href}{speaks ? '?aloud' : ''}" onclick={onpress}>Go on talking</a>
				{#if topic && topic.id !== open.unit}
					<Form action={begin}>
						{#snippet children(pending)}
							<input type="hidden" name="unit" value={topic.id} />
							<button class="button quiet wide" onclick={onpress}>
								{pending ? 'Starting…' : `Or start “${topic.title}”`}
							</button>
						{/snippet}
					</Form>
				{/if}
			</Next>
		{:else}
			<Next
				kicker={topic ? `Your topic · step 1 of ${topic.of}` : 'Your teacher begins'}
				title={topic?.title ?? 'A bit of everything'}
				text={topic?.goal ?? (data.greeting || 'I ask you something, and we go on from there.')}
				textLang={!topic && data.greeting ? data.explainedIn : undefined}
				minutes={LESSON}
			>
				<Form action={begin}>
					{#snippet children(pending)}
						{#if topic}<input type="hidden" name="unit" value={topic.id} />{/if}
						<button class="button wide" onclick={onpress}>
							{pending ? 'Starting…' : topic?.isTalkedAbout ? 'Start another lesson' : 'Start the lesson'}
						</button>
					{/snippet}
				</Form>
			</Next>
		{/if}

		<div class="panel own">
			<Form action={begin}>
				{#snippet children(pending)}
					<Field
						name="about"
						label="Or say what you want to talk about"
						placeholder="I want to send back a cold soup"
						maxlength={ABOUT_MAX}
						autocomplete="off"
						value={failed?.about ?? ''}
						error={failed?.aboutError}
					/>
					{#if failed?.error}<p class="error" role="alert">{failed.error}</p>{/if}
					<button class="button quiet wide" onclick={onpress}>{pending ? 'Starting…' : 'Start talking'}</button>
				{/snippet}
			</Form>
		</div>

		<section class="section scenes" aria-labelledby="scenes-title">
			<h2 id="scenes-title">Play a scene</h2>
			<p class="muted">You play yourself, your teacher plays the other person.</p>
			{@render play(data.scenes)}
			{#each data.more as { name, scenes } (name)}
				<h3>{name}</h3>
				{@render play(scenes)}
			{/each}
			<a class="link" href={more ? '/lessons' : '/lessons?scenes'} data-sveltekit-noscroll>
				{more ? 'Fewer scenes' : 'More scenes'}
			</a>
		</section>
	</div>

	<section class="section" aria-labelledby="chats-title">
		<h2 id="chats-title">Just talk</h2>
		<Form action={begin}>
			{#snippet children()}
				<ul class="choices chats">
					{#each Object.entries(CHATS) as [id, { icon, title }] (id)}
						<Choice
							{icon}
							name={id === 'question' ? `A question about ${data.learning.name}` : title}
							detail={details[id as Chat]}
							field="topic"
							value="chat:{id}"
							{onpress}
						/>
					{/each}
				</ul>
			{/snippet}
		</Form>
	</section>

	<Kept {...data.earlier} icon="lessons" />
</Page>

{@render children()}

<style>
	.hello {
		display: grid;
		grid-template-columns: 4.6rem minmax(0, 1fr);
		align-items: center;
		gap: 1.1rem 1rem;
	}

	.said {
		display: grid;
		gap: 0.15rem;
	}

	.hi {
		font: 700 1.75rem / 1.15 var(--display);
	}

	.how {
		display: grid;
		grid-column: 1 / -1;
		gap: 0.5rem;
	}

	.begin {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2rem;
	}

	/* What we have to offer comes before what they have to think of. */
	.own {
		order: 1;
	}

	h3 {
		margin-top: 0.5rem;
		font-size: 1.2rem;
	}

	.link {
		justify-self: start;
	}

	@media (min-width: 64rem) {
		.hello {
			grid-template-columns: 6rem minmax(0, 1fr) 21rem;
			gap: 1.5rem;
		}

		.how {
			grid-column: auto;
		}

		.begin {
			grid-template-columns: minmax(0, 59fr) minmax(0, 41fr);
			gap: 2.25rem 1rem;
		}

		.own {
			order: 0;
		}

		.scenes {
			grid-column: 1 / -1;
		}

		.chats {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.75rem;
		}

		.chats :global(li > *) {
			height: 100%;
		}
	}
</style>
