import { expect, test, type Page } from '@playwright/test';

/** What makes a page awkward on a phone, whatever is on it. */
async function expectComfortable(page: Page) {
	const problems = await page.evaluate(() => {
		const found: string[] = [];
		const { clientWidth, scrollWidth } = document.documentElement;
		if (scrollWidth > clientWidth) found.push(`scrolls sideways: ${scrollWidth} > ${clientWidth}`);
		for (const element of document.querySelectorAll<HTMLElement>('a, button, input, textarea')) {
			const { width, height, left, right } = element.getBoundingClientRect();
			if (!width || !height) continue;
			const name = `${element.tagName} "${element.textContent?.trim() || element.ariaLabel}"`;
			if (height < 43.5 || width < 24) found.push(`${name} is too small to tap: ${width}x${height}`);
			if (left < 0 || right > clientWidth + 0.5) found.push(`${name} is cut off`);
			// iOS zooms in on fields with smaller text.
			if (element.matches('input, textarea') && parseFloat(getComputedStyle(element).fontSize) < 16)
				found.push(`${name} makes iOS zoom in`);
		}
		return found;
	});
	expect(problems).toEqual([]);
}

async function signUp(page: Page) {
	await page.goto('/signup');
	await expectComfortable(page);
	await page.getByLabel('Username').fill(`p${Math.random().toString(36).slice(2, 12)}`);
	await page.getByLabel('Password', { exact: true }).fill('good-password');
	await page.getByRole('button', { name: 'Create account' }).tap();
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
}

async function setUp(page: Page) {
	await signUp(page);
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Cześć! Polish' }).tap();
	await page.getByRole('region', { name: 'I am learning' }).getByRole('button', { name: 'Spanish' }).tap();
	await page.getByRole('button', { name: 'A1 Beginner' }).tap();
	await expect(page.getByText('Hola, what shall we do?')).toBeVisible();
}

test('the first pages', async ({ page }) => {
	for (const path of ['/', '/login', '/signup']) {
		await page.goto(path);
		await expectComfortable(page);
	}
});

test('a whole lesson', async ({ page }) => {
	await setUp(page);
	await expectComfortable(page);
	const field = page.getByRole('textbox', { name: 'Your message' });
	await expect(field).toBeInViewport({ ratio: 0.9 });
	await expect(field).not.toBeFocused();

	await page.getByRole('button', { name: 'Telling the time' }).tap();
	await expect(page.getByRole('heading', { name: 'A lesson' })).toBeVisible();
	const teacher = page.getByText('Hola <b>there</b>');
	for (let answers = 2; answers <= 6; answers++) {
		await field.fill('son la una y son la una y son la una y son la una');
		await page.getByRole('button', { name: 'Send' }).tap();
		await expect(teacher).toHaveCount(answers);
	}
	await expect(page.getByText('es la una').last()).toBeVisible();
	await expectComfortable(page);
	// In a long conversation the latest message, the field and the way out are all at hand.
	await expect(teacher.last()).toBeInViewport();
	await expect(field).toBeInViewport({ ratio: 0.9 });

	await page.getByRole('button', { name: 'Finish' }).tap();
	const summary = page.getByText('You can say what time it is.');
	await expect(summary).toBeInViewport();
	await expectComfortable(page);

	await page.getByRole('link', { name: 'Lessons' }).tap();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'A lesson' }).tap();
	await expect(summary).toBeInViewport();
});

test('a connection that breaks while the teacher is writing', async ({ page }) => {
	await setUp(page);
	let broken = 0;
	await page.route(/\/teacher\/[^/]+\/events$/, (route) =>
		broken++ ? route.continue() : route.abort()
	);
	await page.getByRole('button', { name: 'Food' }).tap();
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	expect(broken).toBeGreaterThan(1);
});

test('a long message, sent from the keyboard', async ({ page }) => {
	await setUp(page);
	const field = page.getByRole('textbox', { name: 'Your message' });
	await field.fill('Donaudampfschifffahrtsgesellschaftskapitän'.repeat(12));
	await expect(field).toBeInViewport({ ratio: 0.9 });
	await field.press('Enter');
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await expectComfortable(page);
});

test('reading while the teacher writes', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/teacher');
	await page.getByLabel('Lessons').fill('half-a-second');
	await page.getByRole('button', { name: 'Save models' }).tap();
	await expect(page.getByText('Saved')).toBeVisible();
	await page.goto('/teacher');
	const field = page.getByRole('textbox', { name: 'Your message' });
	const teacher = page.getByText('Hola <b>there</b>');
	const send = async (text: string) => {
		await field.fill(text);
		await page.getByRole('button', { name: 'Send' }).tap();
	};
	for (let answers = 1; answers <= 5; answers++) {
		await send('son la una');
		await expect(teacher).toHaveCount(answers);
	}
	await send('gracias');
	await expect(page.getByText('gracias')).toBeInViewport();
	await page.evaluate(() => scrollTo(0, 40));
	await expect(teacher).toHaveCount(6);
	await page.waitForTimeout(300);
	expect(await page.evaluate(() => scrollY)).toBe(40);
});

test('a table in a reply', async ({ page }) => {
	await setUp(page);
	await page.getByRole('textbox', { name: 'Your message' }).fill('[layout]');
	await page.getByRole('button', { name: 'Send' }).tap();
	const table = page.getByRole('table');
	await expect(table).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	const card = page.locator('.table');
	expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test('very large text', async ({ page }) => {
	await setUp(page);
	await page.getByRole('button', { name: 'Food' }).tap();
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
	const title = await page.getByRole('heading', { name: 'A lesson' }).boundingBox();
	expect(title?.width).toBeGreaterThan(200);
	const { width, scrollWidth } = await page.evaluate(() => ({
		width: innerWidth,
		scrollWidth: document.documentElement.scrollWidth
	}));
	expect(scrollWidth).toBeLessThanOrEqual(width);
});

test('the settings', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Settings' }).tap();
	await expectComfortable(page);
	await page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name: 'Teacher' }).tap();
	const cheeky = page.getByRole('button', { name: 'Cheeky' });
	await cheeky.tap();
	await expect(cheeky).toHaveAttribute('aria-pressed', 'true');
	await expectComfortable(page);
});
