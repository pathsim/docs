<script lang="ts">
	import { base } from '$app/paths';
	import Icon from '$lib/ui/Icon.svelte';
	import Sidebar from './Sidebar.svelte';
	import { packages, packageOrder, type PackageId } from '$lib/config/packages';

	interface Props {
		open: boolean;
		packageId: PackageId | null;
		onClose: () => void;
	}

	let { open, packageId, onClose }: Props = $props();

	function showDrawer(dialog: HTMLDialogElement) {
		dialog.showModal();
		return { destroy: () => dialog.close() };
	}
</script>

{#if open}
	<dialog
		class="drawer"
		use:showDrawer
		aria-label="Navigation menu"
		onclose={onClose}
		onpointerdown={(event) => {
			if (event.target === event.currentTarget && event.clientX > event.currentTarget.getBoundingClientRect().right) {
				onClose();
			}
		}}
	>
		<div class="drawer-header">
			<span class="drawer-title">Navigation</span>
			<button class="icon-btn" onclick={onClose} aria-label="Close menu">
				<Icon name="x" size={14} />
			</button>
		</div>
		<div class="drawer-content">
			<!-- Package selector for mobile -->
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
		</div>
	</dialog>
{/if}

<style>
	.drawer::backdrop {
		background: color-mix(in srgb, var(--surface) 50%, transparent);
		backdrop-filter: blur(4px);
	}

	.drawer {
		position: fixed;
		top: 0;
		left: 0;
		bottom: 0;
		width: 300px;
		max-width: 85vw;
		background: var(--surface);
		border: none;
		border-right: 1px solid var(--border);
		height: 100%;
		max-height: none;
		margin: 0;
		padding: 0;
		color: inherit;
		display: flex;
		flex-direction: column;
		animation: slideIn var(--transition-normal);
	}

	@media (prefers-reduced-motion: reduce) {
		.drawer {
			animation: none;
		}
	}

	@keyframes slideIn {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(0);
		}
	}

	.drawer-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-sm) var(--space-lg);
		background: var(--surface-raised);
		border-bottom: 1px solid var(--border);
	}

	.drawer-title {
		font-size: var(--font-base);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		color: var(--text-muted);
	}

	.drawer-content {
		flex: 1;
		overflow-y: auto;
	}

	.drawer-content :global(.sidebar) {
		width: 100%;
		border-right: none;
	}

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
