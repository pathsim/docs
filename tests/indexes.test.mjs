import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createServer } from 'vite';

// Use the application modules with a fixed query vector and no browser or model download.
const stubs = new Map([
	['$app/paths', "export const base = '';"],
	['$lib/semantic/model', 'export async function embedQuery() { return new Float32Array([1, 0]); }']
]);
const server = await createServer({
	configFile: false,
	server: { middlewareMode: true, hmr: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	plugins: [{
		name: 'documentation-test',
		resolveId(id) {
			if (stubs.has(id)) return id;
			if (id.startsWith('$lib/')) return resolve('src/lib', id.slice(5) + '.ts');
		},
		load: id => stubs.get(id)
	}]
});
after(() => server.close());
const search = await server.ssrLoadModule('/src/lib/utils/search.ts');
const refs = await server.ssrLoadModule('/src/lib/utils/crossref.ts');
const { clearIndexCache, setIndexVersions } = await server.ssrLoadModule('/src/lib/utils/indexLoader.ts');

const core = { packageId: 'pathsim', tag: 'v1' };
const fast = { packageId: 'fastsim', tag: 'v2' };
const missing = { packageId: 'chem', tag: 'v1' };
const bad = { packageId: 'rf', tag: 'v1' };
const files = new Map();
function addPackage({ packageId, tag }, vectors) {
	const prefix = '/' + packageId + '/' + tag;
	const rows = ['Event', 'Simulation'].map(name => ({
		packageId, name, type: 'class', moduleName: packageId, description: '',
		path: prefix.slice(1) + '/api#' + name
	}));
	files.set(prefix + '/search-index.json', rows);
	files.set(prefix + '/crossref-index.json', {
		Event: rows[0], Simulation: rows[1], [packageId + '.Simulation']: rows[1],
		'Simulation.run': { ...rows[1], name: 'run', type: 'method', parentClass: 'Simulation', path: rows[1].path + '.run' }
	});
	if (vectors) files.set(prefix + '/embeddings-index.json', {
		model: 'test', dim: 2, count: vectors.length / 2,
		embeddings: Buffer.from(new Float32Array(vectors).buffer).toString('base64')
	});
}
addPackage(core, [0, 1, 0, 1]);
addPackage(fast, [0, 1, 1, 0]);
addPackage(missing);
addPackage(bad, [1, 0]);

function gatePromise() {
	let resolve;
	const promise = new Promise(done => { resolve = done; });
	return { promise, resolve };
}

function fetchIndex(url) {
	return files.has(url) ? Response.json(files.get(url)) : new Response(null, { status: 404 });
}

beforeEach(t => {
	t.mock.method(globalThis, 'fetch', fetchIndex);
	clearIndexCache();
});

for (const packages of [[core, missing, bad, fast], [fast, bad, missing, core]]) {
	test('Semantic matches retain their package and version with ' + packages[0].packageId + ' first', async () => {
		setIndexVersions(async () => packages);
		const { results } = await search.hybridSearch('unmatched');
		assert.deepEqual(results.map(r => r.path), ['fastsim/v2/api#Simulation']);
		assert.equal((await search.hybridSearch('Event')).results.length, packages.length);
	});

	test('References respect scope and qualification with ' + packages[0].packageId + ' first', async () => {
		setIndexVersions(async () => packages);
		await refs.crossrefIndexStore.ensure();
		assert.equal(refs.lookupRef('Event').packageId, 'pathsim');
		for (const { packageId, tag } of packages) {
			assert.equal(refs.lookupRef('Simulation.run', packageId).path, packageId + '/' + tag + '/api#Simulation.run');
			const html = refs.processCrossRefs('<code>Simulation</code><cite>fastsim.Simulation</cite>', '/docs', packageId);
			assert.ok(html.startsWith('<a href="/docs/' + packageId + '/' + tag + '/api#' + packageId + '.Simulation"'));
			assert.ok(html.includes('href="/docs/fastsim/v2/api#fastsim.Simulation"'));
			const method = refs.processCrossRefs('<code>Simulation.run()</code>', '', packageId);
			assert.ok(method.includes('href="/' + packageId + '/' + tag + '/api#' + packageId + '.Simulation.run"'));
			assert.equal(refs.lookupType('unknown.Simulation', packageId), undefined);
			assert.equal(refs.lookupType('fastsim.Simulation', packageId).packageId, 'fastsim');
			assert.equal(refs.lookupRef('fastsim.Simulation.run', packageId).packageId, 'fastsim');
		}
	});
}

test('Hybrid ranking keeps same-named exports in different modules distinct', async () => {
	const version = { ...fast, tag: 'shared' };
	addPackage(version, [0, 1, 1, 0]);
	const rows = files.get('/fastsim/shared/search-index.json');
	rows[1] = { ...rows[0], moduleName: 'fastsim.other' };
	setIndexVersions(async () => [version]);
	const { results } = await search.hybridSearch('Event');
	assert.deepEqual(results.map(r => r.moduleName), ['fastsim.other', 'fastsim']);
});

test('Only a nonblank query resolves search versions, and concurrent queries share files', async t => {
	const resolve = t.mock.fn(async () => [core, fast, missing]);
	setIndexVersions(resolve);
	assert.deepEqual((await search.hybridSearch('  ')).results, []);
	assert.equal(resolve.mock.callCount(), 0);
	const results = await Promise.all(['Event', 'Simulation'].map(q => search.hybridSearch(q)));
	assert.equal(resolve.mock.callCount(), 1);
	assert.equal(fetch.mock.callCount(), 3);
	assert.ok(fetch.mock.calls.every(call => call.arguments[0].endsWith('/search-index.json')));
	assert.deepEqual(results.map(r => r.results.length), [3, 3]);
});

test('A renderer can subscribe before configuration and release demand on unmount', async () => {
	const unsubscribe = refs.crossrefIndexStore.subscribe(() => {});
	assert.equal(fetch.mock.callCount(), 0);
	setIndexVersions(async () => [core]);
	await new Promise(resolve => setImmediate(resolve));
	assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), ['/pathsim/v1/crossref-index.json']);
	unsubscribe();
	setIndexVersions(async () => [fast]);
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(fetch.mock.callCount(), 1);
});

test('A query retries an empty version list without fetching embeddings for missing rows', async () => {
	let selection = [];
	setIndexVersions(async () => selection);
	assert.deepEqual((await search.hybridSearch('Event')).results, []);
	assert.equal(fetch.mock.callCount(), 0);
	selection = [core];
	assert.equal((await search.hybridSearch('Event')).results[0].packageId, 'pathsim');
});

test('A delayed manifest cannot trigger downloads for a superseded selection', async () => {
	const gate = gatePromise();
	setIndexVersions(async () => { await gate.promise; return [fast]; });
	const pending = search.hybridSearch('Event');
	setIndexVersions(async () => [core]);
	assert.equal((await search.hybridSearch('Event')).results[0].packageId, 'pathsim');
	gate.resolve();
	assert.deepEqual((await pending).results, []);
	assert.ok(fetch.mock.calls.every(call => call.arguments[0].startsWith('/pathsim/v1/')));
});

test('A later query retries missing files while preserving successful package loads', async t => {
	t.mock.method(console, 'warn', () => {});
	let offline = true;
	const request = t.mock.fn(url => {
		if (offline && url === '/chem/v1/search-index.json') return new Response(null, { status: 503 });
		return fetchIndex(url);
	});
	setIndexVersions(async () => [core, missing], request);
	assert.deepEqual((await search.hybridSearch('Event')).results.map(r => r.packageId), ['pathsim']);
	offline = false;
	assert.deepEqual((await search.hybridSearch('Event')).results.map(r => r.packageId), ['pathsim', 'chem']);
	assert.equal(request.mock.calls.filter(call => call.arguments[0].includes('search-index')).length, 3);
});

test('Cancelling a pending query prevents subsequent semantic requests', async () => {
	const controller = new AbortController();
	setIndexVersions(async () => [core], url => {
		controller.abort();
		return fetch(url);
	});
	assert.deepEqual((await search.hybridSearch('unmatched', 20, controller.signal)).results, []);
	assert.equal(fetch.mock.callCount(), 1);
});

test('A pending semantic query cannot return an earlier version after switching tags', async () => {
	const next = { ...fast, tag: 'v3' };
	addPackage(next, [1, 0, 0, 1]);
	const started = gatePromise();
	const gate = gatePromise();
	setIndexVersions(async () => [fast], async url => {
		if (url.endsWith('embeddings-index.json')) {
			started.resolve();
			await gate.promise;
		}
		return fetchIndex(url);
	});
	const pending = search.hybridSearch('unmatched');
	await started.promise;
	setIndexVersions(async () => [next]);
	gate.resolve();
	assert.deepEqual((await pending).results, []);
	assert.deepEqual((await search.hybridSearch('unmatched')).results.map(r => r.path), ['fastsim/v3/api#Event']);
});

test('A later version takes precedence over delayed index loads', async () => {
	const next = { ...fast, tag: 'v4' };
	addPackage(next, [1, 0, 0, 1]);
	const gate = gatePromise();
	const query = () => Promise.all([search.hybridSearch('Event'), refs.crossrefIndexStore.ensure()]);
	setIndexVersions(async () => [fast], async url => { await gate.promise; return fetchIndex(url); });
	const pending = query();
	await new Promise(resolve => setImmediate(resolve));
	setIndexVersions(async () => [next]);
	await query();
	gate.resolve();
	await pending;
	assert.equal(refs.lookupRef('Event', 'fastsim').path, 'fastsim/v4/api#Event');
	assert.equal((await search.hybridSearch('Event')).results[0].path, 'fastsim/v4/api#Event');
});
