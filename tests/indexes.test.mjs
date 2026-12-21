import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createServer } from 'vite';

// Use the application modules with a fixed query vector and no browser or model download.
const stubs = new Map([
	['$app/paths', "export const base = '';"],
	['$app/navigation', 'export function goto() {}'],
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
const { clearIndexCache } = await server.ssrLoadModule('/src/lib/utils/indexLoader.ts');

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
		'Simulation.run': { ...rows[1], name: 'run', type: 'method', path: rows[1].path + '.run' }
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

function fetchIndex(url) {
	return files.has(url) ? Response.json(files.get(url)) : new Response(null, { status: 404 });
}

beforeEach(t => {
	t.mock.method(globalThis, 'fetch', fetchIndex);
	search.resetSearch();
	refs.resetCrossref();
	clearIndexCache();
});

for (const packages of [[core, missing, bad, fast], [fast, bad, missing, core]]) {
	test('Semantic matches retain their package and version with ' + packages[0].packageId + ' first', async () => {
		await search.initializeSearch(packages);
		const { results } = await search.hybridSearch('unmatched');
		assert.deepEqual(results.map(r => r.path), ['fastsim/v2/api#Simulation']);
		assert.equal(search.search('Event').length, packages.length);
	});

	test('References respect scope and qualification with ' + packages[0].packageId + ' first', async () => {
		await refs.initializeCrossref(packages);
		assert.equal(refs.lookupRef('Event').packageId, 'pathsim');
		for (const { packageId, tag } of packages) {
			assert.equal(refs.lookupRef('Simulation.run', packageId).path, packageId + '/' + tag + '/api#Simulation.run');
			const html = refs.processCrossRefs('<code>Simulation</code><cite>fastsim.Simulation</cite>', '/docs', packageId);
			assert.ok(html.startsWith('<a href="/docs/' + packageId + '/' + tag + '/api#Simulation"'));
			assert.ok(html.includes('href="/docs/fastsim/v2/api#Simulation"'));
			const method = refs.processCrossRefs('<code>Simulation.run()</code>', '', packageId);
			assert.ok(method.includes('href="/' + packageId + '/' + tag + '/api#Simulation.run"'));
			assert.equal(refs.lookupType('unknown.Simulation', packageId), undefined);
			assert.equal(refs.lookupType('fastsim.Simulation', packageId).packageId, 'fastsim');
			assert.equal(refs.lookupRef('fastsim.Simulation.run', packageId).packageId, 'fastsim');
		}
	});
}

test('A pending query cannot return an earlier version after switching tags', async () => {
	const next = { ...fast, tag: 'v3' };
	addPackage(next, [1, 0, 0, 1]);
	await search.initializeSearch([fast]);
	const pending = search.hybridSearch('unmatched');
	await search.initializeSearch([next]);
	assert.ok((await pending).results.every(r => r.path.startsWith('fastsim/v3/')));
	assert.deepEqual((await search.hybridSearch('unmatched')).results.map(r => r.path), ['fastsim/v3/api#Event']);
});

test('A later version takes precedence over a delayed index load', async () => {
	const next = { ...fast, tag: 'v4' };
	addPackage(next, [1, 0, 0, 1]);
	let release;
	const gate = new Promise(resolve => { release = resolve; });
	const delayed = async url => { await gate; return fetchIndex(url); };
	const initialize = (version, fetch) => Promise.all([
		search.initializeSearch([version], fetch), refs.initializeCrossref([version], fetch)
	]);
	const pending = initialize(fast, delayed);
	await initialize(next, fetchIndex);
	release();
	await pending;
	assert.equal(refs.lookupRef('Event', 'fastsim').path, 'fastsim/v4/api#Event');
	assert.equal(search.search('Event')[0].path, 'fastsim/v4/api#Event');
});
