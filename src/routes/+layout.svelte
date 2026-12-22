<script lang="ts">
	import '@fontsource-variable/onest/wght.css';
	import '@fontsource-variable/unbounded/wght.css';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
