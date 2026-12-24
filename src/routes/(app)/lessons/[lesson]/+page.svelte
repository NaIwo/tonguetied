<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate, beforeNavigate, goto, invalidateAll } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Bubble from '#lib/components/Bubble.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import LearnerMessage from '#lib/components/LearnerMessage.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import Undelivered from '#lib/components/Undelivered.svelte';
	import type { AsideSoFar } from '#lib/server/teacher/asides.ts';
	import type { ReplySoFar } from '#lib/server/teacher/reply.ts';
	import { Conversation } from '#lib/conversation.svelte.ts';
	import { say as saying } from '#lib/say.svelte.ts';
	import { aloud } from '#lib/speech.ts';
	import { talk, type Answer, type Unsent } from '#lib/talk.svelte.ts';
	import { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { PageProps } from './$types';
	import Extras from './Extras.svelte';
	import Heard from './Heard.svelte';
	import Over from './Over.svelte';
	import Selection from './Selection.svelte';
	import TalkDock from './TalkDock.svelte';
	import Talking, { type Mood } from './Talking.svelte';
	import TapDock from './TapDock.svelte';

	let { data, form }: PageProps = $props();

	/** The reply as it is being written. */
	let live = $state<ReplySoFar | null>(null);

	/** The answer to a question on the side, as it is being written. */
	let liveAside = $state<AsideSoFar | null>(null);
	/** What the next question on the side is about. */
	let about = $state({ message: '', quote: '' });

	/** Says for a moment what became of a word that was saved. */
	let notice = $state('');
	$effect(() => {
		if (form?.saveError) notice = form.saveError;
		else if (form?.saved !== undefined) notice = form.saved ? 'Saved' : 'You have it already';
		else return;
		const timer = setTimeout(() => (notice = ''), 3000);
		return () => {
			clearTimeout(timer);
			notice = '';
		};
	});

	const lang = $derived(data.learning.code);
	/** The answer to something they have just said, until the page knows of it, too. */
	let begun = $state.raw<{ job: PageProps['data']['job']; after: string | undefined } | null>(null);
	const job = $derived(data.job ?? begun?.job ?? null);
	const replying = $derived(job?.kind === 'reply');

	/** The latest message gets its corrections while the reply is still being written. */
	const correctionsOf = (index: number) =>
		(index === data.messages.length - 1 && live?.corrections) ||
		(data.messages[index]?.corrections ?? []);

	/** What they have said or written last. */
	const mine = $derived(data.messages.findLastIndex(({ author }) => author === 'learner'));

	const notPutRight = (message: string) => (form?.heardIn === message ? form : null);
	// The page was from before something else that they have said.
	$effect(() => {
		if (form?.isOld) void invalidateAll();
	});

	const last = $derived(data.messages.findLast(({ author }) => author === 'teacher'));
	// Not before the page has the answer, or it would go back to the one before and read this one again.
	$effect(() => {
		if (begun && (data.job || data.failure || data.waitsForReply || last?.id !== begun.after)) begun = null;
	});
	/** What the teacher says now. Nothing while they have to wait for it. */
	const written = $derived(
		replying ? (live?.text ?? '') : data.messages.at(-1)?.author === 'teacher' ? (last?.text ?? '') : ''
	);
	/** Going over the lesson takes a moment longer. */
	const isWhole = $derived(!replying || Boolean(live?.isWhole));

	const canTalk = $derived(Boolean(data.voice.canTalk));
	/** Same page for the next lesson. */
	const lesson = $derived(data.lessonId);
	/** What leads here says in the address whether they want to talk. Nobody is overheard for going back. */
	$effect.pre(() => {
		void lesson;
		untrack(() => (talk.isOn = page.url.searchParams.has('aloud') && navigating.type !== 'popstate'));
	});
	async function speak() {
		talk.begin('learner');
		await tick();
		if (dock && 'listen' in dock) dock.listen();
	}
	// A lesson that is over stays as it is while they begin another one from it.
	const isTalking = $derived(canTalk && talk.isOn && !(data.summary && talk.first === 'teacher'));
	const unsent = $derived(talk.unsentIn(lesson));
	const isUnanswered = $derived(!job && Boolean(data.failure || data.waitsForReply));

	/** They only have to speak, and nothing has to be tapped. */
	const isFree = $derived(isTalking && !talk.isByTap);
	let conversation = $state.raw<Conversation | null>(null);
	$effect(() => {
		void lesson;
		if (!isFree) return;
		const own = untrack(
			() =>
				new Conversation({
					...{ lesson: data.lessonId, level: data.level },
					reply: () => ({ tape: answer, text: written }),
					isBusy: () => replying && !isWhole,
					onanswer: (outcome) => void follow(outcome, data.lessonId)
				})
		);
		conversation = own;
		// What has not arrived comes first.
		untrack(() => unsent || !talk.isTapped || void own.open());
		return () => {
			own.close();
			conversation = null;
		};
	});
	/** Something has to be written or tried again first, and then it goes on by itself. */
	let isHeld = $state(false);
	function hold() {
		if (conversation?.state !== 'open') return;
		conversation.pause();
		isHeld = true;
	}
	$effect(() => {
		if (unsent?.problem) return untrack(() => conversation?.pause());
		if (!isUnanswered || !conversation) return;
		// It may only be that they go on, and that the teacher begins once more.
		const timer = setTimeout(hold, 1500);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (!isHeld || (!replying && conversation?.state === 'paused')) return;
		isHeld = false;
		untrack(() => void conversation?.open());
	});
	/** What they say to find out how it sounds is not for the teacher. */
	let interrupted: Conversation | null = null;
	$effect(() => {
		if (saying.open) {
			untrack(() => {
				if (conversation?.state !== 'open') return;
				interrupted = conversation;
				conversation.pause();
			});
		} else if (interrupted) {
			if (interrupted === untrack(() => conversation)) void interrupted.open();
			interrupted = null;
		}
	});
	/** Nothing is said before they can answer, nor while they speak. */
	const isQuiet = $derived(isFree && (conversation?.state !== 'open' || conversation.isHearing));

	/** What the teacher says, as it is read out to those who talk. */
	let answer = $state.raw<Tape | null>(null);
	/** How it begins. Only the voice gets to know, and only while the reply is new. */
	let tone = $state('');
	/** Which reply that is: first the one being written, and then the message it has become. */
	let heard = { job: '', message: '' };
	function readOut(begins: boolean) {
		// Nobody wants to hear the end of an answer to something else.
		answer?.stop();
		tone = '';
		answer = new Tape();
		if (begins) answer.expect();
	}
	$effect(() => {
		void lesson;
		if (!isTalking) return;
		return () => {
			answer?.stop();
			answer = null;
			heard = { job: '', message: '' };
		};
	});
	$effect(() => {
		void lesson;
		if (!isTalking) return;
		const [reply, message] = [replying ? (job?.id ?? '') : '', last?.id ?? ''];
		untrack(() => {
			if (reply) {
				if (reply !== heard.job) readOut(true);
				heard = { job: reply, message: '' };
			} else if (!answer) {
				readOut(talk.first === 'teacher');
				heard.message = message;
			} else {
				if (heard.message && heard.message !== message) readOut(true);
				heard.message = message;
			}
		});
	});
	$effect(() => {
		if (isQuiet) return;
		const lines = aloud(written, lang, data.lessonLanguage, tone)
			.filter(({ language }) => player.can(language))
			.map((line) => ({ ...line, isLive: true }));
		answer?.fill(isWhole ? lines : lines.slice(0, -1), isWhole);
	});
	$effect(() => answer?.follow());
	const mood: Mood = $derived.by(() => {
		if (isListening) return 'hearing';
		if (isFree && conversation?.state !== 'open') return unsent?.isSending ? 'thinking' : (conversation?.state ?? 'opening');
		if (conversation?.isHearing) return conversation.isWaiting ? 'waiting' : 'hearing';
		if (answer?.isOn && answer.hasBegun) return 'speaking';
		if (unsent?.isSending || (replying && !isWhole) || isUnanswered || answer?.isOn) return 'thinking';
		return isFree ? 'turn' : 'idle';
	});
	const status = $derived(
		{
			opening: 'Allow the microphone.',
			turn: 'Your turn. Just speak.',
			hearing: isFree ? 'I’m listening.' : '',
			waiting: 'Take your time.',
			thinking: 'One moment…',
			speaking: isFree ? 'Speak to interrupt.' : '',
			paused: conversation?.isNew && !conversation.problem ? 'Tap once, then just speak.' : conversation?.notice || 'Paused',
			idle: ''
		}[mood]
	);
	/** While they speak, they can see what they answer. */
	const shown = $derived(conversation?.isHearing ? (last?.text ?? '') : written || (last?.text ?? ''));

	let dock = $state<TalkDock | TapDock>();
	let isListening = $state(false);
	/** What was said while the teacher is not done yet waits for that. */
	let waiting: (() => void)[] = [];
	const goOn = () => {
		for (const send of waiting.splice(0)) send();
	};
	$effect(() => {
		if (!job) goOn();
	});
	$effect(() => goOn);

	/** Resolves to what they have to know, if there is nothing to send again. */
	async function say(one: Unsent) {
		const outcome = await talk.send(one, job ? new Promise<void>((resolve) => waiting.push(resolve)) : undefined);
		if ('problem' in outcome) {
			if (!outcome.isFinal) return '';
			if (conversation) conversation.problem = outcome.problem;
			return outcome.problem;
		}
		// They have tapped, so it can go on by itself.
		void conversation?.open();
		if ('job' in outcome) await follow(outcome, one.said.lesson);
		return '';
	}
	/** The answer is followed at once, without waiting for the rest of the page. */
	async function follow({ job }: Extract<Answer, { job: unknown }>, lesson: string) {
		if (lesson !== data.lessonId) return;
		begun = { job, after: last?.id };
		await invalidateAll();
		if (conversation && !conversation.isHearing) conversation.text = '';
	}

	async function write() {
		talk.isOn = false;
		await tick();
		if (!document.activeElement?.matches('textarea')) document.querySelector('h1')?.focus({ preventScroll: true });
		scrollToEnd();
	}
	// It ends with the lesson. One that they begin from here is not this one any more.
	$effect(() => {
		if (data.job?.kind === 'review') talk.isOn = false;
	});
	beforeNavigate(({ from, to, type }) => {
		if (type === 'popstate' || to?.route.id !== from?.route.id) talk.isOn = false;
	});

	/** Where they write that is the end, and where they talk all of it is at the top. */
	const scrollToEnd = () => scrollTo({ top: isTalking ? 0 : document.documentElement.scrollHeight });

	// Follows the reply as it grows, unless the reader has scrolled up, and only until the message
	// it answers reaches the top: its corrections are there to be read.
	const NEAR_END = 160;
	const BAR = 68;
	let list = $state<HTMLOListElement>();
	function followReply() {
		const { scrollHeight } = document.documentElement;
		const below = scrollHeight - scrollY - innerHeight;
		const answered = [...(list?.querySelectorAll('.said') ?? [])].at(-1);
		if (!answered) return;
		const { top, bottom } = answered.getBoundingClientRect();
		// A long message may leave through the top, so that half of the screen is for the reply.
		const above = Math.max(top - BAR, bottom - innerHeight / 2);
		scrollBy(0, Math.max(0, Math.min(below, above)));
	}
	$effect.pre(() => {
		void live;
		void data.messages;
		const { scrollHeight } = document.documentElement;
		if (scrollHeight - scrollY - innerHeight < NEAR_END) void tick().then(followReply);
	});
	const sent = $derived(data.messages[mine]?.id);
	$effect(() => {
		void sent;
		void isTalking;
		scrollToEnd();
	});
	// SvelteKit goes to the top of a page it opens, after the effects have run.
	afterNavigate(() => {
		scrollToEnd();
		// And puts the focus at the top.
		dock?.focus();
		// From here on it is up to them, and the forms lead back to the address without it.
		if (new URLSearchParams(location.search).has('aloud'))
			void goto(location.pathname, { shallow: true, replace: true });
	});

	/** The lesson that has just been finished here. */
	let finished = '';
	$effect(() => {
		if (data.job?.kind === 'review') finished = data.lessonId;
	});
	function showSummary(heading: HTMLElement) {
		if (finished !== data.lessonId) return;
		heading.focus({ preventScroll: true });
		scrollToEnd();
	}
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

<JobWatcher
	{job}
	url="/lessons/{data.lessonId}/events"
	onprogress={(progress: ReplySoFar | null) => {
		live = progress;
		if (progress?.tone) tone = progress.tone;
	}}
/>

<JobWatcher
	job={data.asking}
	url="/lessons/{data.lessonId}/events?aside"
	onprogress={(progress: AsideSoFar | null) => (liveAside = progress)}
/>

{#snippet failure()}
	{#if isTalking && form?.error}<p class="error" role="alert">{form.error}</p>{/if}
	{#if isUnanswered}
		<Failure reason={data.failure ?? 'That did not arrive.'}>
			{#if data.waitsForReply}
				<Form action="?/retry{isTalking ? '&aloud' : ''}">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
			{/if}
		</Failure>
	{/if}
{/snippet}

{#snippet undelivered()}
	{#if unsent?.problem}<Undelivered {unsent} onsend={say} />{/if}
{/snippet}

{#snippet controls()}
	{#if isFree}
		<TalkDock
			bind:this={dock}
			{conversation}
			{answer}
			usual={data.voice.speed}
			{unsent}
			onsend={say}
			onwrite={write}
			onwriting={hold}
			isWriting={isHeld}
			canFinish={data.canFinish}
			isStuck={isUnanswered && data.waitsForReply}
			{failure}
		/>
	{:else}
		<TapDock
			bind:this={dock}
			quiet={isUnanswered && data.waitsForReply}
			{lesson}
			{answer}
			usual={data.voice.speed}
			onsend={say}
			onlistening={(isOn) => (isListening = isOn)}
			onwrite={write}
			{failure}
		/>
	{/if}
{/snippet}

{#snippet end(look: string)}
	<Form action="?/finish">
		{#snippet children()}<button class={look}>End the lesson</button>{/snippet}
	</Form>
{/snippet}

{#snippet own(index: number)}
	{const { id, text, mispronounced } = $derived(data.messages[index]!)}
	<LearnerMessage
		{text}
		corrections={correctionsOf(index)}
		{mispronounced}
		{lang}
		rtl={data.learning.rtl}
		explainedIn={data.lessonLanguage}
	/>
	{#if id === data.lastSaid && !job}
		<Heard message={id} text={notPutRight(id)?.heard ?? text} error={notPutRight(id)?.heardError} {lang} />
	{/if}
{/snippet}

{#snippet extras(id: string, isTeacher: boolean)}
	<Extras
		message={id}
		{isTeacher}
		isLatest={id === last?.id}
		extras={data.extras[id]}
		live={liveAside}
		asking={Boolean(data.asking)}
		failure={data.askingFailed}
		quote={about.message === id ? about.quote : ''}
		onquote={(quote) => (about = { message: quote ? id : '', quote })}
		failed={form?.askError !== undefined && form.messageId === id ? form : null}
		{lang}
		explainedIn={data.lessonLanguage}
	/>
{/snippet}

<!-- Another lesson gets a new form, without the draft of this one. -->
{#key data.lessonId}
	<Chat
		title={data.title}
		titleLang={data.lessonLanguage}
		back={{ href: '/lessons', name: 'Talk' }}
		character={data.character}
		action="?/send"
		busy={Boolean(job)}
		quiet={Boolean(data.summary)}
		language={data.learning}
		failed={form?.error === undefined ? null : { text: form.text, error: form.error }}
		ontalk={canTalk && !unsent ? speak : undefined}
		notice={unsent ? undelivered : undefined}
		dock={isTalking ? controls : undefined}
	>
		{#snippet actions()}
			<Menu label="This talk">
				{#if isTalking}
					<button type="button" class="item" onclick={() => (talk.isByTap = !talk.isByTap)}>
						{talk.isByTap ? 'Speak without tapping' : 'Tap to speak'}
					</button>
				{/if}
				<a class="item" href="/settings/teacher#corrections">
					How much I correct you <small>{data.corrects}</small>
				</a>
				<a class="item" href="/settings/listening#voices">Voices</a>
				<a class="item" href="/settings/listening#speed">Speed</a>
				<details open={form?.nameError !== undefined}>
					<summary class="item">Rename</summary>
					<div class="rename">
						<Form action="?/rename">
							{#snippet children()}
								<Field
									name="name"
									label="New name"
									hideLabel
									value={form?.name ?? data.title}
									error={form?.nameError}
									autocomplete="off"
								/>
								<button class="button quiet">Save</button>
							{/snippet}
						</Form>
					</div>
				</details>
				{#if data.canFinish && !job}{@render end('item')}{/if}
				<details>
					<summary class="item">Delete</summary>
					<Form action="?/delete">
						{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
					</Form>
				</details>
			</Menu>
		{/snippet}

		{#snippet above()}
			<Selection
				{lang}
				{notice}
				onask={(message, quote) => (about = { message, quote })}
			/>
		{/snippet}

		{#if isTalking}
			<Talking
				character={data.character}
				text={shown}
				message={replying ? '' : (last?.id ?? '')}
				isLive={replying && shown === written}
				isOld={mood === 'thinking' && !written}
				{mood}
				{status}
				news={mood === 'opening' ? 'Allow the microphone, then just speak.' : mood === 'paused' ? status : ''}
				level={conversation?.level ?? 0}
				{lang}
				explainedIn={data.lessonLanguage}
			>
				{#snippet below()}
					{#if last && !replying}
						<Sources sources={last.sources} />
						{@render extras(last.id, true)}
					{/if}
				{/snippet}
				{#snippet said()}
					{#if conversation?.text}
						<Bubble author="learner" {lang} dir={data.learning.rtl ? 'rtl' : undefined}>
							{conversation.text}{conversation.isHearing ? ' …' : ''}
						</Bubble>
					{:else if unsent?.isSending}
						<Bubble author="learner" typing />
					{:else if mine >= 0}
						{@render own(mine)}
					{:else if data.ideas.length && !replying}
						<Form action="?/send&aloud">
							{#snippet children()}<Ideas ideas={data.ideas} name="text" lang={data.lessonLanguage} />{/snippet}
						</Form>
					{/if}
				{/snippet}
			</Talking>
		{:else}
		<ol role="log" aria-label="Lesson" bind:this={list}>
			{#each data.messages as { id, author, text, sources }, index (id)}
				<li class={author} data-message={id}>
					{#if author === 'teacher'}
						<Bubble {author} lang={data.lessonLanguage}><Markdown {text} boldLang={lang} /></Bubble>
						<Sources {sources} />
					{:else}
						{@render own(index)}
					{/if}
					{@render extras(id, author === 'teacher')}
				</li>
			{/each}
		</ol>

		{#if data.canFinish && data.isLong && !job && !isUnanswered}{@render end('button quiet')}{/if}

		{#if replying}
			{#if live?.text}
				<!-- Screen readers get the whole reply at once, when it is in the list above. -->
				<Bubble author="teacher" lang={data.lessonLanguage} hidden>
					<Markdown text={live.text} boldLang={lang} live />
				</Bubble>
			{:else}
				<Bubble author="teacher" typing />
			{/if}
		{/if}
		{#if data.summary}
			<Over
				summary={data.summary}
				wrong={data.wrong}
				toSave={data.toSave}
				next={data.next}
				learning={data.learning}
				explainedIn={data.lessonLanguage}
				onshow={showSummary}
			/>
		{/if}
		{/if}

		<p class="status" role="status">
			{#if live?.isSearching}
				Looking it up…
			{:else if replying}
				<span class="visually-hidden">The teacher is writing</span>
			{:else if job}
				Going over the lesson…
			{/if}
		</p>
		{#if !isTalking}{@render failure()}{/if}
	</Chat>
{/key}

<style>
	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.rename {
		padding: 0.4rem 0.6rem 0.8rem;
	}

	.status {
		color: var(--muted);
	}

	.status:not(:has(*)):empty,
	.status:has(.visually-hidden) {
		height: 0;
	}
</style>
