<script lang="ts">
	import { base } from '$app/paths';
	import Drawer from '$lib/ui/Drawer.svelte';
	import Sidebar from './Sidebar.svelte';
	import { packages, packageOrder, type PackageId } from '$lib/config/packages';

	interface Props {
		open: boolean;
		packageId: PackageId | null;
		onClose: () => void;
	}

	let { open, packageId, onClose }: Props = $props();
</script>

{#if open}
	<Drawer title="Navigation" {onClose}>
		<nav class="mobile-package-nav" aria-label="Packages">
			{#each packageOrder as id}
				{@const pkg = packages[id]}
				<a
					href="{base}/{pkg.docs}"
					class="mobile-package-link"
					class:active={packageId === id}
					aria-current={packageId === id ? 'location' : undefined}
					onclick={onClose}
				>
					{pkg.name}
				</a>
			{/each}
		</nav>

		{#if packageId}
			<div class="drawer-divider"></div>
			<Sidebar {packageId} onNavigate={onClose} />
		{/if}
	</Drawer>
{/if}

<style>
	.mobile-package-nav {
		display: flex;
		flex-direction: column;
		padding: var(--space-md);
		gap: var(--space-xs);
	}

	.mobile-package-link {
		display: block;
		padding: var(--space-sm) var(--space-md);
		font-size: var(--font-base);
		font-weight: 500;
		color: var(--text-muted);
		text-decoration: none;
		border-radius: var(--radius-sm);
		transition: all var(--transition-fast);
	}

	.mobile-package-link:hover {
		color: var(--text);
		background: var(--surface-hover);
		text-decoration: none;
	}

	.mobile-package-link.active {
		color: var(--accent);
		background: var(--accent-bg);
	}

	.drawer-divider {
		height: 1px;
		background: var(--border);
		margin: 0 var(--space-lg);
	}
</style>
