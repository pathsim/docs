<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { tooltip } from './Tooltip.svelte';
	import CodeBlock from './CodeBlock.svelte';
	import NotebookCode from './NotebookCode.svelte';
	import LiveOutput from './LiveOutput.svelte';
	import type { PythonEnvironment } from './pythonTypes';

	let {
		code, title = 'Python', environment, deferEditor = false,
		blocked = false, pending = false, onrun, onadvance, children
	}: {
		code: string;
		title?: string;
		environment: PythonEnvironment;
		deferEditor?: boolean;
		blocked?: boolean;
		pending?: boolean;
		onrun?: () => void;
		onadvance?: () => void;
		children?: Snippet;
	} = $props();

	let editor = $state<NotebookCode>();
	let editing = $state(untrack(() => !deferEditor));
	let running = $state(false);
	let progress = $state('');
	let stdout = $state('');
	let stderr = $state('');
	let plots = $state<string[]>([]);
	let error = $state<{ message: string } | null>(null);
	let duration = $state<number | null>(null);
	const hasOutput = $derived(!!(error || stdout || stderr || plots.length));

	export async function focus() {
		editing = true;
		await tick();
		editor?.focus();
	}

	function clearOutput() {
		stdout = stderr = '';
		plots = [];
		error = null;
		duration = null;
	}

	// A notebook can call this after its prerequisites finish.
	export async function run(): Promise<boolean> {
		if (running) return false;
		running = true;
		clearOutput();
		progress = 'Starting Python...';
		const source = editor?.getCurrentCode() ?? code;
		try {
			const { execute } = await import('./pythonRuntime');
			let start = performance.now();
			await execute(source, environment, event => {
				switch (event.type) {
					case 'progress':
						progress = event.message;
						start = performance.now();
						break;
					case 'stdout': stdout += event.text + '\n'; break;
					case 'stderr': stderr += event.text + '\n'; break;
					case 'plot': plots.push(event.data); break;
				}
			});
			duration = Math.round(performance.now() - start);
			return true;
		} catch (reason) {
			error = { message: reason instanceof Error ? reason.message : String(reason) };
			return false;
		} finally {
			running = false;
		}
	}

	function requestRun(advance = false) {
		if (blocked || pending || running) return;
		if (advance) onadvance?.();
		if (onrun) onrun();
		else void run();
	}
</script>

{#snippet controls()}
	{#if !editing}
		<button class="icon-btn" onclick={focus} aria-label="Edit code" use:tooltip={'Edit code'}>
			<Icon name="code" />
		</button>
	{/if}
	<button class="icon-btn" disabled={running || pending || blocked}
		aria-label="Run cell" onclick={() => requestRun()}
		use:tooltip={running ? progress : pending ? 'Waiting...' : blocked ? 'Execution in progress...' : 'Run cell'}>
		<Icon name={running || pending ? 'loader' : 'play'} />
	</button>
{/snippet}

<div class="notebook-cell elevated" class:running class:pending>
	{#if editing}
		<NotebookCode bind:this={editor} {code} {title} headerActions={controls}
			onrun={() => requestRun()} onrunadvance={() => requestRun(true)} />
	{:else}
		<CodeBlock {code} {title} headerActions={controls} />
	{/if}
	{#if running && !hasOutput}
		<div class="progress" role="status">{progress}</div>
	{:else if hasOutput}
		<div class="output-section">
			<LiveOutput {error} {stdout} {stderr} {plots} {duration} onClear={clearOutput} />
		</div>
	{:else if children}
		<div class="output-section">{@render children()}</div>
	{/if}
</div>

<style>
	.notebook-cell {
		min-width: 0;
		text-align: left;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		transition: border-color var(--transition-fast);
	}

	.notebook-cell.running, .notebook-cell:focus-within { border-color: var(--accent); }
	.notebook-cell.pending { border-color: var(--text-muted); }
	.notebook-cell :global(.code-panel) { border: none; border-radius: 0; }
	.output-section, .progress { border-top: 1px solid var(--border); }
	.progress { padding: var(--space-md); color: var(--text-muted); }
	@media (prefers-reduced-motion: no-preference) {
		:is(.running, .pending) button:disabled :global(svg) { animation: spin 1s linear infinite; }
	}
	@keyframes spin { to { transform: rotate(360deg); } }
</style>
