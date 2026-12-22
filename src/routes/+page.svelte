<script lang="ts">
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Being tongue-tied, as other languages put it.
	const idioms = [
		{
			lang: 'es',
			text: '¿te ha comido la lengua el gato?',
			language: 'Spanish',
			literally: 'has the cat eaten your tongue?'
		},
		{
			lang: 'de',
			text: 'es verschlägt mir die Sprache',
			language: 'German',
			literally: 'it knocks the speech out of me'
		},
		{
			lang: 'pl',
			text: 'zapomnieć języka w gębie',
			language: 'Polish',
			literally: 'to forget the tongue in your mouth'
		},
		{
			lang: 'fr',
			text: 'tu as perdu ta langue\u202f?',
			language: 'French',
			literally: 'have you lost your tongue?'
		}
	];
</script>

<svelte:head>
	<title>Tonguetied – learn languages</title>
	<meta
		name="description"
		content="Tonguetied is an app for learning languages. Create an account without an email and pick a language."
	/>
</svelte:head>

<div class="hero">
	<header>
		<Logo />
		<a class="login" href="/login">Log in</a>
	</header>

	<main>
		<div class="pitch">
			<h1>Get your tongue untied.</h1>
			<p>
				Create an account and pick a language. All you need is a username and a password, no email.
				Flashcards and exercises are on the way.
			</p>
			<a class="button accent" href="/signup">Create account</a>
		</div>

		<section aria-label="Being tongue-tied in other languages">
			<ul>
				{#each idioms as idiom (idiom.lang)}
					<li>
						<span class="idiom" lang={idiom.lang}>{idiom.text}</span>
						<span class="gloss">{idiom.language}, literally “{idiom.literally}”</span>
					</li>
				{/each}
			</ul>
		</section>
	</main>
</div>

<section class="languages" aria-labelledby="languages-title">
	<h2 id="languages-title">Languages to choose from</h2>
	<ul>
		{#each data.languages as language (language.code)}
			<li>{language.name}</li>
		{/each}
	</ul>
</section>

<style>
	.hero {
		min-height: min(100svh, 60rem);
		display: grid;
		grid-template-rows: auto 1fr;
		background: var(--lavender);
	}

	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		padding: 1rem var(--gutter);
	}

	.login {
		padding: 0.6rem 0;
	}

	main {
		display: grid;
		align-items: center;
		gap: 3.5rem clamp(2rem, 6vw, 6rem);
		padding: 2rem var(--gutter) 4.5rem;
	}

	main > * {
		min-width: 0;
	}

	h1 {
		margin: 0;
		overflow-wrap: anywhere;
		font: 800 clamp(2.35rem, 11.5vw, 4.5rem) / 1.16 var(--display);
		letter-spacing: -0.05em;
	}

	.pitch p {
		max-width: 30rem;
		margin: 1.75rem 0 2rem;
		font-size: 1.1875rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	main ul {
		display: grid;
		gap: 0.75rem;
	}

	main li {
		display: grid;
		gap: 0.3rem;
		max-width: 27rem;
		padding: 1.1rem 1.4rem 1.2rem;
		border-radius: 1.75rem 1.75rem 1.75rem 0.3rem;
		background: #fff;
		transform-origin: 0 100%;
		animation: say 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}

	main li:nth-child(even) {
		justify-self: end;
		border-radius: 1.75rem 1.75rem 0.3rem 1.75rem;
		background: var(--ink);
		color: #fff;
		transform-origin: 100% 100%;
	}

	main li:nth-child(2) {
		animation-delay: 0.35s;
	}
	main li:nth-child(3) {
		animation-delay: 0.7s;
	}
	main li:nth-child(4) {
		animation-delay: 1.05s;
	}

	.idiom {
		overflow-wrap: anywhere;
		font: 600 clamp(1.05rem, 4.6vw, 1.3rem) / 1.3 var(--display);
		letter-spacing: -0.03em;
	}

	.gloss {
		font-size: 0.95rem;
		line-height: 1.4;
	}

	@keyframes say {
		from {
			opacity: 0;
			transform: scale(0.8);
		}
	}

	.languages {
		padding: 4rem var(--gutter) 5rem;
		background: var(--ink);
		color: #fff;
	}

	h2 {
		margin: 0 0 1.5rem;
		font: 600 1.25rem / 1.3 var(--display);
		letter-spacing: -0.03em;
	}

	.languages ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.5rem;
		max-width: 68rem;
		color: var(--lavender);
		font-size: clamp(1.25rem, 3vw, 1.75rem);
		line-height: 1.4;
	}

	@media (min-width: 60rem) {
		main {
			grid-template-columns: 1.1fr 0.9fr;
		}

		h1 {
			font-size: clamp(3.5rem, 6.1vw, 6rem);
		}
	}
</style>
