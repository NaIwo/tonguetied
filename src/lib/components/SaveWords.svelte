<script lang="ts">
	// A way to keep words, with their progress, before they are deleted.
	let { count }: { count: number } = $props();
</script>

<form method="POST" action="/words/anki/export">
	<input type="hidden" name="which" value="whole" />
	<input type="hidden" name="progress" value="on" />
	<h2>Keep your words?</h2>
	<p>Save them as an Anki file, with your progress. You can add it again later under Words, Anki.</p>
	<button class="button quiet">Save {count.toLocaleString('en')} {count === 1 ? 'word' : 'words'}</button>
</form>

<style>
	form {
		display: grid;
		gap: 0.5rem;
		padding-top: 1.2rem;
		border-top: 1px solid var(--separator);
	}

	h2 {
		font-size: 1.15rem;
	}

	button {
		justify-self: start;
		margin-top: 0.4rem;
	}
</style>
