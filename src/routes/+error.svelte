<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	const message = $derived.by(() => {
		if (page.status === 404) return 'Page not found';
		if (page.status < 500) return 'Bad request';
		return 'Something broke';
	});
</script>

<svelte:head>
	<title>{message} – Tonguetied</title>
</svelte:head>

<div class="page">
	<Logo />
	<main>
		<h1>{message}</h1>
		<a class="button" href="/">Home</a>
	</main>
</div>

<style>
	.page {
		min-height: 100svh;
		padding: 1rem var(--gutter);
		background: var(--ground);
	}

	main {
		max-width: 44rem;
		padding-top: 18vh;
	}

	h1 {
		margin: 0 0 2rem;
		font: 800 clamp(2rem, 7vw, 3.75rem) / 1.08 var(--display);
		letter-spacing: -0.015em;
	}
</style>
