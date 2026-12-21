<!-- SPDX-License-Identifier: MIT -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { tooltip } from './Tooltip.svelte';
	import { theme } from './themeStore';
	import ThemeToggle from './ThemeToggle.svelte';

	interface Link {
		href: string;
		label: string;
		icon: string;
	}

	interface Props {
		brand: Link;
		links: Link[];
		children?: Snippet;
		onMenuClick?: () => void;
		menuOpen?: boolean;
	}

	let { brand, links, children, onMenuClick, menuOpen = false }: Props = $props();
</script>

{#snippet link(item: Link)}
	<a href={item.href} class="icon-btn" aria-label={item.label} use:tooltip={item.label}>
		<Icon name={item.icon} />
	</a>
{/snippet}

<header class="nav">
	<div class="nav-side start">
		{#if onMenuClick}
			<button class="icon-btn menu" aria-label="Menu" aria-expanded={menuOpen}
				onclick={onMenuClick} use:tooltip={'Menu'}>
				<Icon name="menu" />
			</button>
		{/if}
		{@render link(brand)}
		{@render children?.()}
	</div>
	<nav class="nav-side" aria-label="Project links">
		{#each links as item}
			{@render link(item)}
		{/each}
		<ThemeToggle {theme} />
	</nav>
</header>

<style>
	.nav .start {
		min-width: 0;
		gap: var(--space-md);
	}

	@media (min-width: 769px) {
		.menu {
			display: none;
		}
	}
</style>
