import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runnerImport } from 'vite';

const config = {
	configFile: false,
	plugins: [{
		name: 'docs-base',
		resolveId: id => id === '$app/paths' ? id : undefined,
		load: id => id === '$app/paths' ? "export const base = '/docs';" : undefined
	}]
};
const { module: { splitApi } } = await runnerImport('./src/lib/api/payload.ts', config);
const { module: { getApiData } } = await runnerImport('./src/lib/api/versions.ts', config);
const { module: { loadSource } } = await runnerImport('./src/lib/api/source.ts', config);

test('the docs index defers class, method and function code to one request per module', async t => {
	const mod = {
		classes: ['A', 'B'].map(name => ({
			name, source: 'class ' + name, methods: [{ name: 'run', source: name + '.run' }]
		})),
		functions: [{ name: 'fn', source: 'def fn()' }, { name: 'stub', source: null }]
	};
	const snapshot = { modules: { 'lib.Mixed': mod } };
	const files = splitApi(snapshot, 'lib', 'v1');
	const requests = [];
	const fetch = t.mock.method(globalThis, 'fetch', async url => {
		requests.push(url);
		return Response.json(files.get(url.split('/').pop().replace(/\.json$/, '')));
	});
	const docs = await getApiData('lib', '1', fetch);
	assert.deepEqual(requests, ['/docs/lib/v1/api-data/index.json']);
	const { classes, functions } = docs.modules['lib.Mixed'];
	assert.equal(functions[1].source, null);
	assert.equal(JSON.stringify(docs).includes('class A'), false);
	assert.deepEqual(await Promise.all([
		loadSource(classes[0].source),
		loadSource(classes[0].methods[0].source),
		loadSource(classes[1].methods[0].source)
	]), ['class A', 'A.run', 'B.run']);
	assert.equal(await loadSource(functions[0].source), 'def fn()');
	assert.deepEqual(requests.slice(1), ['/docs/lib/v1/api-data/source-lib.Mixed.json']);
});

test('failed source requests can be retried and releases stay separate', async t => {
	const responses = [new Response(null, { status: 404 }), Response.json(['v2']), Response.json(['v3'])];
	t.mock.method(globalThis, 'fetch', async () => responses.shift());
	const ref = version => ({ path: `/lib/${version}/api-data/source-lib.Mixed.json`, index: 0 });
	await assert.rejects(loadSource(ref('v2')), /404/);
	assert.equal(await loadSource(ref('v2')), 'v2');
	assert.equal(await loadSource(ref('v3')), 'v3');
});
