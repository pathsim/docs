/* SPDX-License-Identifier: AGPL-3.0-only */
/**
 * Pyodide Web Worker
 * Executes Python code in a separate thread for documentation notebooks
 */

import {
	PYODIDE_INDEX_URL,
	PYODIDE_PRELOAD,
	BASE_PACKAGES,
	PROGRESS_MESSAGES,
	ERROR_MESSAGES,
	type PackageConfig
} from './pyodideConfig';
import type { WorkerRequest, WorkerResponse, PythonEnvironment } from './pythonTypes';

// Pyodide types (loaded dynamically from the local distribution)
interface PyodideInterface {
	runPythonAsync(code: string): Promise<unknown>;
	loadPackage(packages: readonly string[]): Promise<void>;
	setStdout(options: { batched: (msg: string) => void }): void;
	setStderr(options: { batched: (msg: string) => void }): void;
}

let pyodide: PyodideInterface | null = null;

// Execution tracking for stdout/stderr routing
let executing = false;

/**
 * Send a response to the main thread
 */
function send(response: WorkerResponse): void {
	postMessage(response);
}

async function initialize({ packages, versions, assetOrigin = self.location.origin }: PythonEnvironment) {
	send({ type: 'progress', message: PROGRESS_MESSAGES.LOADING_PYODIDE });

	// Docs serves the same runtime assets to both sites.
	const indexURL = new URL(PYODIDE_INDEX_URL, assetOrigin).href;
	const moduleURL = new URL('pyodide.mjs', indexURL).href;
	const archivedStyle = new URL('/pathsim/v0.34.0/pathsim_docs.mplstyle', assetOrigin).href;
	const { loadPyodide } = await import(/* @vite-ignore */ moduleURL);
	pyodide = await loadPyodide({ indexURL });
	if (!pyodide) throw new Error(ERROR_MESSAGES.FAILED_TO_LOAD_PYODIDE);

	// Setup stdout/stderr capture with routing to current execution
	pyodide.setStdout({
		batched: (msg: string) => {
			if (executing) {
				send({ type: 'stdout', text: msg });
			}
		}
	});
	pyodide.setStderr({
		batched: (msg: string) => {
			if (executing) {
				send({ type: 'stderr', text: msg });
			}
		}
	});

	// Load preloaded packages (numpy, scipy, micropip)
	send({ type: 'progress', message: PROGRESS_MESSAGES.INSTALLING_DEPS });
	await pyodide.loadPackage([...PYODIDE_PRELOAD]);

	// Build package list: dynamic simulation packages first, then base packages
	const allPackages: PackageConfig[] = [
		...packages.map((p) => ({
			pip: p.pip,
			import: p.import,
			pre: p.pre,
			required: true
		})),
		...BASE_PACKAGES
	];

	// Install packages via micropip
	for (const pkg of allPackages) {
		// Check if a specific version was requested for this package
		const version = versions?.[pkg.pip];
		const versionSuffix = version ? `==${version}` : '';

		const versionDisplay = version ? ` ${version}` : '';
		send({
			type: 'progress',
			message: `Installing ${pkg.pip}${versionDisplay}...`
		});

		try {
			const preFlag = pkg.pre ? ', pre=True' : '';
			await pyodide.runPythonAsync(`
import micropip
await micropip.install(${JSON.stringify(pkg.pip + versionSuffix)}${preFlag})
			`);

			// Verify installation
			await pyodide.runPythonAsync(`
import importlib
_package = importlib.import_module(${JSON.stringify(pkg.import)})
			`);
		} catch (error) {
			if (pkg.required) {
				throw new Error(`Failed to install required package ${pkg.pip}${versionSuffix}: ${error}`);
			}
			console.warn(`Optional package ${pkg.pip} failed to install:`, error);
		}
	}

	// Setup matplotlib backend and apply PathSim docs style
	await pyodide.runPythonAsync(`
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
import io
import base64

try:
    from pathsim.utils.plotting import DOCS_STYLE
except ImportError:
    # Older wheels and standalone toolboxes use the archived Core style.
    import re
    from pathlib import Path
    from pyodide.http import pyfetch
    response = await pyfetch(${JSON.stringify(archivedStyle)})
    response.raise_for_status()
    DOCS_STYLE = Path('pathsim_docs.mplstyle')
    # Matplotlib 3.5 in Pyodide treats a quoted hex prefix as a comment.
    style = re.sub(r'"#([0-9a-fA-F]{6})"', lambda match: match[1], await response.string())
    DOCS_STYLE.write_text(style, encoding='utf-8')

plt.style.use(DOCS_STYLE)
# Keep raster layers at browser resolution even when a cell reapplies the print style.
plt.rcParams['figure.dpi'] = plt.rcParams['savefig.dpi'] = 150

def _capture_plots():
    """Capture all open matplotlib figures as base64 SVGs."""
    plots = []
    for fig_num in plt.get_fignums():
        fig = plt.figure(fig_num)
        buf = io.BytesIO()
        fig.savefig(buf, format='svg', bbox_inches='tight')
        buf.seek(0)
        plots.append(base64.b64encode(buf.read()).decode('utf-8'))
        plt.close(fig)
    return plots
	`);

	// Import numpy as np globally (common convention)
	await pyodide.runPythonAsync(`import numpy as np`);

	await resetNamespace();

	send({ type: 'ready' });
}

/**
 * Execute Python code in the user namespace
 */
async function executeCode(code: string): Promise<void> {
	if (!pyodide) throw new Error(ERROR_MESSAGES.WORKER_NOT_INITIALIZED);

	executing = true;

	try {
		await pyodide.runPythonAsync(`
_code = ${JSON.stringify(code)}
try:
    exec(_code, _user_namespace)
except BaseException:
    plt.close('all')
    raise
finally:
    del _code
		`);

		// Capture any matplotlib plots
		const plotsJson = (await pyodide.runPythonAsync(`
import json
json.dumps(_capture_plots())
		`)) as string;
		const plots: string[] = JSON.parse(plotsJson);

		// Send plots if any were captured
		for (const plotData of plots) {
			send({ type: 'plot', data: plotData });
		}

		send({ type: 'result' });
	} finally {
		executing = false;
	}
}

/**
 * Reset user namespace (clear all user-defined variables)
 */
async function resetNamespace(): Promise<void> {
	if (!pyodide) throw new Error(ERROR_MESSAGES.WORKER_NOT_INITIALIZED);

	await pyodide.runPythonAsync(`
# Reset namespace but keep common imports
_user_namespace = {
    'np': np,
    'plt': plt,
    '__builtins__': __builtins__
}
# Clear any open matplotlib figures
plt.close('all')
	`);
}

// Sequential message queue to prevent concurrent execution.
// The async onmessage handler doesn't block the event loop during awaits,
// so without a queue, multiple exec messages could overlap and corrupt
// the active Python namespace.
let messageQueue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
	messageQueue = messageQueue.then(() => handleMessage(event));
};

async function handleMessage(event: MessageEvent<WorkerRequest>): Promise<void> {
	const { type } = event.data;

	try {
		switch (type) {
			case 'init':
				await initialize(event.data.environment);
				break;

			case 'exec': {
				const { code } = event.data;
				await executeCode(code);
				break;
			}

			case 'reset':
				await resetNamespace();
				break;

			default:
				throw new Error(`Unknown message type: ${type}`);
		}
	} catch (error) {
		send({
			type: 'error',
			fatal: type !== 'exec',
			error: error instanceof Error ? error.message : String(error)
		});
	}
}
