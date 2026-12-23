<script lang="ts">
	// What they have done in a place of the app, the latest first.
	type Item = {
		id: string;
		/** Empty while it is being written, or when that has failed. */
		title: string;
		isWritten?: boolean;
		/** What it is from, or how it begins. */
		about?: string;
		detail?: string;
		at: Date;
	};
	type Props = {
		items: Item[];
		/** Each is below it, by its id. */
		href: string;
		lang: string;
		aboutLang?: string;
	};
	let { items, href, lang, aboutLang }: Props = $props();

	const id = $props.id();
	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

{#if items.length}
	<section aria-labelledby={id}>
		<h2 {id}>Earlier</h2>
		<ul class="rows">
			{#each items as item (item.id)}
				<li>
					<!-- Opening a text has its words explained, so it must not happen on the way of the mouse. -->
					<a href="{href}/{item.id}" data-sveltekit-preload-data="tap">
						<span class="title">
							{#if item.title}
								<span {lang} dir="auto">{item.title}</span>
							{:else}
								<span class="muted">{item.isWritten ? 'Writing…' : 'Not finished'}</span>
							{/if}
							{#if item.about}<small lang={aboutLang} dir="auto">{item.about}</small>{/if}
						</span>
						<small class="when">
							{#if item.detail}<span>{item.detail}</span>{/if}
							<time datetime={item.at.toISOString()}>{date.format(item.at)}</time>
						</small>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	section {
		display: grid;
		gap: 0.8rem;
	}

	a {
		gap: 0.1rem 1rem !important;
	}

	.title {
		flex: 1;
		min-width: 0;
	}

	.title small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.when {
		display: grid;
		justify-items: end;
		white-space: nowrap;
	}
</style>
