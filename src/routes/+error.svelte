<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	const message = $derived.by(() => {
		if (page.status === 404)
			return ['This page does not exist', 'The address is wrong or the page has moved.'];
		if (page.status < 500)
			return ['This did not work', 'We could not understand the request. Go back and try again.'];
		return ['Something went wrong', 'The problem is on our side. Reload the page in a moment.'];
	});
</script>

<svelte:head>
	<title>{message[0]} – Tonguetied</title>
</svelte:head>

<div class="page">
	<Logo />
	<main>
		<h1>{message[0]}</h1>
		<p>{message[1]}</p>
		<a class="button" href="/">Back to the start page</a>
	</main>
</div>

<style>
	.page {
		min-height: 100svh;
		padding: 1rem var(--gutter);
		background: var(--lavender);
	}

	main {
		max-width: 44rem;
		padding-top: 18vh;
	}

	h1 {
		margin: 0;
		font: 800 clamp(2rem, 7vw, 3.75rem) / 1.08 var(--display);
		letter-spacing: -0.04em;
	}

	p {
		margin: 1.25rem 0 2rem;
		font-size: 1.1875rem;
	}
</style>
