<script lang="ts">
	import Sheet from '#lib/components/Sheet.svelte';
</script>

<Sheet title="Speak with me" back="/lessons">
	<p>To speak with you I need a voice. It works with your own key from ElevenLabs, who charge for it.</p>
	<div class="foot">
		<a class="button wide" href="/settings/listening">Set it up</a>
		<a class="button quiet wide" href="/lessons">Write instead</a>
	</div>
</Sheet>
