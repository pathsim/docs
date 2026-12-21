/* SPDX-License-Identifier: AGPL-3.0-only */
import { ERROR_MESSAGES, TIMEOUTS } from './pyodideConfig';
import type { PythonEnvironment, WorkerRequest, WorkerResponse } from './pythonTypes';

type Output = Extract<WorkerResponse, { type: 'stdout' | 'stderr' | 'plot' | 'progress' }>;

// Cells in one notebook share a namespace. A different package or version needs a fresh worker.
let runtime: { worker: Worker; key: string; cancel?: () => void } | undefined;

export function reset() {
	if (runtime?.cancel) runtime.cancel();
	else runtime?.worker.postMessage({ type: 'reset' } satisfies WorkerRequest);
}

export function execute(
	code: string,
	environment: PythonEnvironment,
	output: (message: Output) => void
): Promise<void> {
	if (runtime?.cancel) throw new Error('Another cell is running.');
	const key = JSON.stringify(environment);
	const start = runtime?.key !== key;
	if (!runtime || start) {
		runtime?.worker.terminate();
		runtime = { worker: new Worker(new URL('./pythonWorker.ts', import.meta.url), { type: 'module' }), key };
	}

	const session = runtime;
	const { worker } = session;
	return new Promise((resolve, reject) => {
		let timer: ReturnType<typeof setTimeout>;
		function finish(error?: string, terminate = false) {
			clearTimeout(timer);
			worker.onmessage = null;
			worker.onerror = null;
			session.cancel = undefined;
			if (terminate) {
				worker.terminate();
				runtime = undefined;
			}
			if (error) reject(new Error(error));
			else resolve();
		}
		function send(request: WorkerRequest) {
			clearTimeout(timer);
			const limit = request.type === 'init' ? TIMEOUTS.INIT : TIMEOUTS.EXECUTION;
			timer = setTimeout(() => finish(ERROR_MESSAGES.EXECUTION_TIMEOUT, true), limit);
			worker.postMessage(request);
		}
		function run() {
			output({ type: 'progress', message: 'Running...' });
			send({ type: 'exec', code });
		}

		session.cancel = () => finish('Execution cancelled.', true);
		worker.onerror = event => finish(event.message || ERROR_MESSAGES.FAILED_TO_LOAD_PYODIDE, true);
		worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
			switch (data.type) {
				case 'ready': run(); break;
				case 'result': finish(); break;
				case 'error': finish(data.error, data.fatal); break;
				default: output(data);
			}
		};
		// Send plain data even if the package configuration is a reactive proxy.
		if (start) send({ type: 'init', environment: JSON.parse(key) });
		else run();
	});
}
