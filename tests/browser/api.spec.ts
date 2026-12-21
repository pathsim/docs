import { test, expect, type Page } from '@playwright/test';

const api = '/pathsim/v0.34.0/api';
const simulation = 'pathsim.simulation.Simulation';
const run = simulation + '.run';
const tile = (page: Page, id: string) => page.locator(`[id="${id}"]`);
const heading = (page: Page, id: string) => tile(page, id).locator(':scope > .panel-header');

async function expectOpen(page: Page, id: string) {
	const header = heading(page, id);
	await expect(header.getByRole('button', { expanded: true })).toBeVisible();
	await expect(header).toBeInViewport();
}

test.beforeEach(async ({ page, baseURL }) => {
	await page.route('**/*', route =>
		route.request().url().startsWith(baseURL + '/') ? route.continue() : route.abort()
	);
});

test('mobile links retain fragments on saved, historical and latest releases', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(() => localStorage.setItem('pathsim-docs-versions', '{"pathsim":"v0.33.0"}'));
	await page.goto('/pathsim/api#' + run);
	await expect(page).toHaveURL('/pathsim/v0.33.0/api#' + run);
	await expectOpen(page, run);
	expect((await page.reload())?.status()).toBe(200);
	await expectOpen(page, run);
	expect((await page.goto('/pathsim/latest/api#' + run))?.status()).toBe(200);
	await expectOpen(page, run);
});

test('the overview defers indexes and search opens the selected release', async ({ page }) => {
	const indexes: string[] = [];
	page.on('request', request => {
		if (request.url().endsWith('-index.json')) indexes.push(request.url());
	});
	await page.addInitScript(() => localStorage.setItem('pathsim-docs-versions', '{"pathsim":"v0.34.0"}'));
	await page.goto('/pathsim', { waitUntil: 'networkidle' });
	expect(indexes).toEqual([]);
	await page.locator('.sidebar input').first().fill('Integrator');
	await page.locator('.search-result').first().click();
	const id = 'pathsim.blocks.integrator.Integrator';
	await expect(page).toHaveURL(api + '#' + id);
	await expectOpen(page, id);
	expect(indexes.some(url => url.endsWith('/pathsim/v0.34.0/search-index.json'))).toBe(true);

	const link = page.locator(`.api-toc-class[href="#${id}"]`);
	await heading(page, id).getByRole('button', { expanded: true }).click();
	await link.click();
	await expectOpen(page, id);
});

test('direct links, references, history and versions follow the URL', async ({ page }) => {
	await page.goto(api + '#' + run);
	await expectOpen(page, run);
	const block = 'pathsim.blocks._block.Block';
	await tile(page, simulation).locator(`a[href$="#${block}"]`).first().click();
	await expectOpen(page, block);
	await page.goBack();
	await expectOpen(page, run);
	await page.goForward();
	await expectOpen(page, block);
	await page.goBack();
	await expectOpen(page, run);
	await page.locator('.version-selector-trigger').first().click();
	await page.getByRole('button', { name: 'v0.33.0', exact: true }).click();
	await expect(page).toHaveURL('/pathsim/v0.33.0/api#' + run);
	await expectOpen(page, run);
	await page.evaluate(() => { location.hash = 'Simulation.run'; });
	await expectOpen(page, 'pathsim.Simulation.run');
});

test('source loads on demand, retries failures and is shared within a module', async ({ page }) => {
	let requests = 0;
	await page.route('**/api-data/source-*.json', route =>
		++requests === 1 ? route.fulfill({ status: 503 }) : route.continue()
	);
	await page.goto(api + '#' + run, { waitUntil: 'networkidle' });
	await expectOpen(page, run);
	expect(requests).toBe(0);
	await heading(page, run).getByRole('button', { name: 'View source' }).click();
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(tile(page, run).locator('pre code')).toContainText('def run(');
	await heading(page, simulation).getByRole('button', { name: 'View source' }).click();
	await expect(tile(page, simulation).locator('pre code')).toContainText('class Simulation');
	expect(requests).toBe(2);
});
