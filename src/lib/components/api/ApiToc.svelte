<script lang="ts">
	import { untrack } from 'svelte';
	import type { APIModule } from '$lib/api/generated';
	import Icon from '$lib/ui/Icon.svelte';
	import { apiId, targetId } from '$lib/api/navigation';
	import { apiTarget } from '$lib/stores/searchNavigation';

	interface Props {
		modules: APIModule[];
		onNavigate?: () => void;
	}

	interface TreeNode {
		name: string;
		fullPath: string;
		module: APIModule | null;
		children: Map<string, TreeNode>;
	}

	let { modules, onNavigate }: Props = $props();

	// Build a tree structure from flat module list
	let moduleTree = $derived.by(() => {
		const root: TreeNode = {
			name: '',
			fullPath: '',
			module: null,
			children: new Map()
		};

		for (const mod of modules) {
			const parts = mod.name.split('.');
			let current = root;

			for (let i = 0; i < parts.length; i++) {
				const part = parts[i];
				const fullPath = parts.slice(0, i + 1).join('.');

				if (!current.children.has(part)) {
					current.children.set(part, {
						name: part,
						fullPath,
						module: null,
						children: new Map()
					});
				}
				current = current.children.get(part)!;
			}

			// Assign the module to the leaf node
			current.module = mod;
		}

		return root;
	});

	// Track expanded state for each group path
	let expandedGroups = $state<Set<string>>(new Set());

	// Track active element (from scroll position)
	let activeId = $state<string | null>(null);

	function toggleGroup(path: string) {
		const newExpanded = new Set(expandedGroups);
		if (newExpanded.has(path)) {
			newExpanded.delete(path);
		} else {
			newExpanded.add(path);
		}
		expandedGroups = newExpanded;
	}

	// Get sorted children entries
	function getSortedChildren(node: TreeNode): [string, TreeNode][] {
		return Array.from(node.children.entries()).sort((a, b) => a[0].localeCompare(b[0]));
	}

	// Check if a node has any content (classes or functions) in itself or descendants
	function hasContent(node: TreeNode): boolean {
		if (node.module && (node.module.classes.length > 0 || node.module.functions.length > 0)) {
			return true;
		}
		for (const child of node.children.values()) {
			if (hasContent(child)) return true;
		}
		return false;
	}

	function expandPathTo(modulePath: string): void {
		const parts = modulePath.split('.');
		const newExpanded = new Set(expandedGroups);

		// Expand each ancestor level
		for (let i = 1; i <= parts.length; i++) {
			const ancestorPath = parts.slice(0, i).join('.');
			newExpanded.add(ancestorPath);
		}

		expandedGroups = newExpanded;
	}

	$effect(() => {
		const target = $apiTarget;
		if (!target) return;
		untrack(() => expandPathTo(target.moduleName));
		activeId = target.parentClass ? apiId(target.moduleName, target.parentClass) : targetId(target);
	});

	// Set up intersection observer to track active section
	$effect(() => {
		if (typeof window === 'undefined') return;

		const scrollContainer = document.querySelector('.doc-main');

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						activeId = entry.target.id;
					}
				}
			},
			{
				root: scrollContainer,
				rootMargin: '-10% 0px -80% 0px',
				threshold: 0
			}
		);

		// Methods share the sidebar entry of their class.
		for (const mod of modules) {
			const moduleEl = document.getElementById(apiId(mod.name));
			if (moduleEl) observer.observe(moduleEl);

			for (const symbol of [...mod.classes, ...mod.functions]) {
				const tile = document.getElementById(apiId(mod.name, symbol.name));
				if (tile) observer.observe(tile);
			}
		}

		return () => observer.disconnect();
	});
</script>

{#snippet treeItem(node: TreeNode, depth: number)}
	{@const isExpanded = expandedGroups.has(node.fullPath)}
	{@const nodeId = apiId(node.fullPath)}
	{@const hasClasses = node.module?.classes && node.module.classes.length > 0}
	{@const hasFunctions = node.module?.functions && node.module.functions.length > 0}

	{#if hasContent(node)}
		<div class="api-toc-item" style="--depth: {depth}">
			{#snippet label()}
				<span class="api-toc-icon" class:expanded={isExpanded}>
					<Icon name="chevron-down" size={12} />
				</span>
				<span class="api-toc-name">{node.name}</span>
			{/snippet}
			{#if node.module && !isExpanded}
				<a class="api-toc-node" class:active={activeId === nodeId} href="#{encodeURIComponent(nodeId)}">
					{@render label()}
				</a>
			{:else}
				<button class="api-toc-node" class:active={activeId === nodeId} onclick={() => toggleGroup(node.fullPath)}>
					{@render label()}
				</button>
			{/if}

			{#if isExpanded}
				<div class="api-toc-children">
					<!-- Child submodules -->
					{#each getSortedChildren(node) as [, child]}
						{@render treeItem(child, depth + 1)}
					{/each}

					<!-- Classes in this module -->
					{#if hasClasses}
						{#each node.module!.classes as cls}
							{@const id = apiId(node.fullPath, cls.name)}
							<a
								class="api-toc-class"
								class:active={activeId === id}
								style="--depth: {depth + 1}"
								href="#{encodeURIComponent(id)}"
								onclick={onNavigate}
							>
								{cls.name}
							</a>
						{/each}
					{/if}

					<!-- Functions in this module -->
					{#if hasFunctions}
						{#each node.module!.functions as func}
							{@const id = apiId(node.fullPath, func.name)}
							<a
								class="api-toc-function"
								class:active={activeId === id}
								style="--depth: {depth + 1}"
								href="#{encodeURIComponent(id)}"
								onclick={onNavigate}
							>
								{func.name}()
							</a>
						{/each}
					{/if}
				</div>
			{/if}
		</div>
	{/if}
{/snippet}

<div class="api-toc">
	<nav class="api-toc-nav">
		{#each getSortedChildren(moduleTree) as [, rootNode]}
			{@render treeItem(rootNode, 0)}
		{/each}
	</nav>
</div>

<style>
	.api-toc {
		display: flex;
		flex-direction: column;
		padding: var(--space-md);
		padding-top: 0;
	}

	.api-toc-nav {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.api-toc-item {
		display: flex;
		flex-direction: column;
	}

	.api-toc-node {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: var(--space-xs);
		width: 100%;
		padding: var(--space-xs) var(--space-sm);
		padding-left: calc(var(--space-sm) + var(--depth, 0) * var(--space-md));
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		font-size: var(--font-base);
		color: var(--text-muted);
		text-align: left;
		cursor: pointer;
		transition: all var(--transition-fast);
	}

	.api-toc-node:hover {
		color: var(--text);
		background: var(--surface-hover);
	}

	.api-toc-node.active {
		color: var(--accent);
		background: var(--accent-bg);
	}

	.api-toc a {
		text-decoration: none;
	}

	.api-toc-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		transform: rotate(-90deg);
		transition: transform var(--transition-fast);
	}

	.api-toc-icon.expanded {
		transform: rotate(0deg);
	}

	.api-toc-name {
		font-family: var(--font-mono);
		font-size: var(--font-base);
	}

	.api-toc-children {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.api-toc-class,
	.api-toc-function {
		display: flex;
		justify-content: flex-start;
		width: 100%;
		padding: var(--space-xs) var(--space-sm);
		padding-left: calc(var(--space-sm) + 12px + var(--space-xs) + var(--depth, 0) * var(--space-md));
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		font-family: var(--font-mono);
		font-size: var(--font-base);
		color: var(--text-muted);
		text-align: left;
		cursor: pointer;
		transition: all var(--transition-fast);
	}

	.api-toc-class:hover,
	.api-toc-function:hover {
		color: var(--text);
		background: var(--surface-hover);
	}

	.api-toc-class.active,
	.api-toc-function.active {
		color: var(--accent);
		background: var(--accent-bg);
	}
</style>
