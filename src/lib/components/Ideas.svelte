<script lang="ts">
	// Suggestions that are sent with one tap. Goes inside of a form, after what can be typed.
	type Props = { ideas: string[]; name: string; lang: string };
	let { ideas, name, lang }: Props = $props();
</script>

<ul class="chips" aria-label="Ideas" {lang}>
	{#each ideas as idea (idea)}
		<li><button class="chip" {name} value={idea}>{idea}</button></li>
	{/each}
</ul>

<style>
	li {
		max-width: 100%;
	}
</style>
