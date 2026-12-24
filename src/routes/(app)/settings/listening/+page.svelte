<script lang="ts">
	import Connected from '#lib/components/Connected.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import { VOICES, type Voice } from '#lib/listening.ts';
	import {
		BUILT_IN,
		describeProblem,
		dollars,
		LIMIT_MAX,
		QUALITIES,
		QUALITY_NAMES,
		ROLE_NAMES,
		type Quality
	} from '#lib/natural.ts';
	import { SPEEDS, speedName } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { PageProps } from './$types';
	import Pronunciation from './Pronunciation.svelte';

	let { data, form }: PageProps = $props();

	/** Something to try the speed and the voices on. */
	const SAMPLES: Record<string, string> = {
		en: 'Take the second street on the left and go straight on.',
		es: 'Toma la segunda calle a la izquierda y sigue todo recto.',
		de: 'Nimm die zweite Straße links und geh dann geradeaus.',
		fr: 'Prends la deuxième rue à gauche et continue tout droit.',
		it: 'Prendi la seconda strada a sinistra e vai sempre dritto.',
		pl: 'Skręć w drugą ulicę w lewo, a potem idź cały czas prosto.'
	};
	const lang = $derived(data.learning.code);
	const sample = $derived(SAMPLES[lang] ?? data.learning.greeting);

	/** With a key that can be read. */
	const natural = $derived(data.natural?.isLost ? null : data.natural);
	/** What went wrong since the page was loaded comes with the layout, and leaves alone what is picked. */
	const problem = $derived(natural && (data.voice.problem ?? natural.problem));
	/** As picked, before it is saved. */
	let quality = $derived<Quality | undefined>(natural?.quality);
	let cast = $derived<Partial<Record<Voice, string>>>(
		Object.fromEntries(Object.entries(natural?.cast ?? {}).map(([role, { id }]) => [role, id]))
	);

	const voices = $derived(natural?.voices ?? []);
	const GENDERS: Record<Voice, string> = { woman: 'female', man: 'male', 'other-woman': 'female', 'other-man': 'male' };
	/** Whether nobody left in the account speaks the language at home and could read this. */
	const lacksNative = (role: Voice) =>
		!voices.find(({ id }) => id === cast[role])?.isNative &&
		!voices.some(({ id, gender, isNative }) => isNative && gender === GENDERS[role] && !Object.values(cast).includes(id));
	const addName = $derived(`Add ${/^[AEIOU]/.test(data.learning.name) ? 'an' : 'a'} ${data.learning.name} voice`);
	const groups = $derived(
		[
			{ name: 'Women', voices: voices.filter(({ gender }) => gender === 'female') },
			{ name: 'Men', voices: voices.filter(({ gender }) => gender === 'male') },
			{ name: 'Others', voices: voices.filter(({ gender }) => !gender) }
		].filter(({ voices }) => voices.length)
	);
	const day = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', timeZone: 'UTC' });
</script>

<svelte:head>
	<title>Voice – Tonguetied</title>
</svelte:head>

{#snippet keyForm(label: string)}
	<Form action="?/connect" reset>
		{#snippet children(pending)}
			<Field
				name="key"
				type="password"
				label="Key"
				error={form?.keyError}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Save {label} busy="Checking…" {pending} saved={form?.connected} />
		{/snippet}
	</Form>
{/snippet}

{#snippet advice()}
	<p>Give it a credit limit, and access only to Text to Speech, Speech to Text, Voices and User.</p>
	<a class="link" href="https://elevenlabs.io/app/developers/api-keys" target="_blank" rel="noreferrer">
		Make a key
	</a>
{/snippet}

<Page title="Voices and speed" back={{ href: '/settings', name: 'Settings' }} narrow>
	<section class="panel" id="speed" aria-label="Speed">
		<Form action="?/speed" saves saved={form?.speedSaved}>
			{#snippet children()}
				{#if form?.speedError}<p class="error" role="alert">{form.speedError}</p>{/if}
				<Segments
					name="speed"
					label="Speed"
					options={SPEEDS.map((speed) => [String(speed), speedName(speed)])}
					value={String(data.speed)}
					onpick={(speed) => (player.speed = Number(speed))}
				/>
			{/snippet}
		</Form>
		<p class="sample">
			<span {lang} dir="auto">{sample}</span>
			<Speak text={sample} language={lang} />
		</p>
		<p class="muted">
			{#if data.voice.isUp}
				The voices are made by a machine.
			{:else}
				The built-in voice is not running. Until it is, your browser reads aloud if it can.
			{/if}
		</p>
	</section>

	<section class="panel" id="voices" aria-labelledby="key-title">
		<h2 id="key-title" tabindex="-1" data-next={!natural || undefined}>ElevenLabs</h2>
		{#if natural}
			{#if natural.voices && problem !== 'key'}<Connected />{/if}
			{#if problem && quality !== 'off'}<p class="error" role="alert">{describeProblem(problem)}</p>{/if}
			{#if natural.balance}
				{const { left, of, renewsAt } = $derived(natural.balance)}
				<p>
					{left.toLocaleString('en')} of {of.toLocaleString('en')} credits left{renewsAt
						? ` until ${day.format(renewsAt)}`
						: ''}
				</p>
			{:else if natural.voices}
				<p>Your key does not say how many credits are left.</p>
			{/if}
			<Form action="?/voices" saves saved={form?.voicesSaved}>
				{#snippet children()}
					{#if form?.voicesError}<p class="error" role="alert">{form.voicesError}</p>{/if}
					<Segments
						name="quality"
						label="Voices"
						options={QUALITIES.map((one) => [one, QUALITY_NAMES[one]])}
						value={natural.quality}
						onpick={(picked) => (quality = picked as Quality)}
					/>
					{#if quality !== 'off'}
						{#if natural.voices}
							<div class="cast">
								{#each VOICES as role (role)}
									{const chosen = $derived(voices.find(({ id }) => id === cast[role]))}
									<label for="{role}-voice">{ROLE_NAMES[role]}</label>
									<select
										id="{role}-voice"
										name={role}
										value={cast[role] ?? ''}
										onchange={({ currentTarget }) => (cast = { ...cast, [role]: currentTarget.value })}
									>
										{#each groups as { name, voices } (name)}
											<optgroup label={name}>
												{#each voices as { id, name, hasAccent } (id)}
													<option value={id}>{name}{hasAccent ? ' (accent)' : ''}</option>
												{/each}
											</optgroup>
										{/each}
										<option value="">{BUILT_IN}</option>
									</select>
									{#if chosen}
										<Speak
											text={sample}
											language={lang}
											as={{ id: chosen.id, name: `${ROLE_NAMES[role]}, ${chosen.name}` }}
										/>
									{:else}<span></span>{/if}
									{#if chosen?.hasAccent || lacksNative(role)}
										<p class="add">
											{#if chosen?.hasAccent}<span class="muted">Has a foreign accent.</span>{/if}
											{#if lacksNative(role)}
												<a class="link" href="/settings/listening/add/{role}" aria-label="{addName}: {ROLE_NAMES[role]}">
													{addName}
												</a>
											{/if}
										</p>
									{/if}
								{/each}
							</div>
						{:else}
							<p>ElevenLabs does not answer, so its voices cannot be changed now.</p>
						{/if}
					{/if}
				{/snippet}
			</Form>
			<Form action="?/limit">
				{#snippet children(pending)}
					<Field
						name="limit"
						type="number"
						label="Limit in dollars a month"
						hint="About {dollars(natural.spent)} so far. An hour of talking is about {dollars(
							natural.hour
						)}. At the limit, the built-in voice reads and talking stops."
						error={form?.limitError}
						value={natural.monthLimit}
						min="1"
						max={LIMIT_MAX}
						inputmode="numeric"
					/>
					<Save label="Save" {pending} saved={form?.saved} />
				{/snippet}
			</Form>
			<details open={Boolean(form?.keyError) || problem === 'key'}>
				<summary class="link">Use another key</summary>
				<div class="more">
					{@render advice()}
					{@render keyForm('Replace')}
				</div>
			</details>
			<details>
				<summary class="link">Remove the key</summary>
				<div class="more">
					<Form action="?/remove">
						{#snippet children()}<button class="button danger">Remove for good</button>{/snippet}
					</Form>
				</div>
			</details>
		{:else}
			{#if data.natural}
				<p class="error">The key cannot be read any more. Enter it again.</p>
			{:else}
				<p>Natural voices, and lessons in which you can talk, with a key of your own.</p>
			{/if}
			{@render advice()}
			{@render keyForm('Connect')}
		{/if}
		<p class="muted">
			What is read aloud and what you say goes to ElevenLabs. Only for adults. Only enter a key
			where you trust whoever runs the server.
		</p>
	</section>

	<Pronunciation {data} {form} />
</Page>

<style>
	.sample {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2.75rem;
	}

	.cast {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) 2.75rem;
		align-items: center;
		gap: 0.6rem 0.75rem;
	}

	.cast label {
		font-weight: 650;
	}

	/* Under the voice it could take the place of. */
	.cast .add {
		grid-column: 2 / -1;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.6rem;
		margin-block: -0.35rem 0;
	}

	.more {
		display: grid;
		gap: 1.1rem;
		padding-block: 0.4rem 0.75rem;
	}

	.button,
	.link {
		justify-self: start;
	}

	/* The name above, as there is no room beside it. */
	@media (max-width: 30rem) {
		.cast {
			grid-template-columns: minmax(0, 1fr) 2.75rem;
		}

		.cast label {
			grid-column: 1 / -1;
			margin-bottom: -0.3rem;
		}

		.cast .add {
			grid-column: 1 / -1;
		}
	}
</style>
