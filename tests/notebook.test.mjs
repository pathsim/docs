import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
	configFile: false,
	server: { middlewareMode: true, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const { notebookStore: notebook } = await server.ssrLoadModule('/src/lib/stores/notebookStore.ts');
beforeEach(() => notebook.reset());

test('a cell runs its prerequisites once unless a full rerun is requested', async () => {
	const calls = [];
	notebook.registerCell('plot', async () => calls.push('plot'), ['solve', 'setup']);
	notebook.registerCell('setup', async () => calls.push('setup'));
	notebook.registerCell('solve', async () => calls.push('solve'), ['setup']);
	await notebook.runWithPrerequisites('plot');
	await notebook.runWithPrerequisites('plot');
	assert.deepEqual(calls, ['setup', 'solve', 'plot', 'plot']);
	calls.length = 0;
	await notebook.runAll();
	assert.deepEqual(calls, ['setup', 'solve', 'plot']);
});

test('a failed prerequisite releases pending cells and can be retried', async () => {
	let fail = true;
	notebook.registerCell('setup', async () => { if (fail) throw new Error('setup failed'); });
	notebook.registerCell('plot', async () => {}, ['setup']);
	assert.equal((await notebook.runWithPrerequisites('plot')).error, 'setup failed');
	assert.equal(notebook.getCell('plot').status, 'idle');
	assert.equal(notebook.isExecuting(), false);
	fail = false;
	assert.deepEqual((await notebook.runWithPrerequisites('plot')).executedCells, ['setup', 'plot']);
});

test('navigation during execution cannot mark a replacement cell as executed', async () => {
	let finish;
	notebook.registerCell('setup', () => new Promise(resolve => { finish = resolve; }));
	const running = notebook.runAll();
	notebook.unregisterCell('setup');
	notebook.registerCell('setup', async () => {});
	finish();
	await running;
	assert.equal(notebook.getCell('setup').status, 'idle');
	assert.equal(notebook.isExecuting(), false);
});
