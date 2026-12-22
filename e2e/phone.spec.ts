import { expect, test, type Page } from '@playwright/test';

/** What makes a page awkward on a phone, whatever is on it. */
async function expectComfortable(page: Page) {
	const problems = await page.evaluate(() => {
		const found: string[] = [];
		const { clientWidth, scrollWidth } = document.documentElement;
		if (scrollWidth > clientWidth) found.push(`scrolls sideways: ${scrollWidth} > ${clientWidth}`);
		for (const element of document.querySelectorAll<HTMLElement>('a, button, input, textarea')) {
			if (element.ariaHidden === 'true') continue;
			// The label of a choice can be tapped too.
			const choice = element instanceof HTMLInputElement && /radio|checkbox/.test(element.type);
			const target = (choice && element.labels?.[0]) || element;
			const { width, height, left, right } = target.getBoundingClientRect();
			if (!width || !height) continue;
			const name = `${element.tagName} "${element.textContent?.trim() || element.ariaLabel}"`;
			if (height < 43.5 || width < 24) found.push(`${name} is too small to tap: ${width}x${height}`);
			// The designs of the cards are meant to be swiped.
			const isInRow = element.closest('.designs');
			if (!isInRow && (left < 0 || right > clientWidth + 0.5)) found.push(`${name} is cut off`);
			// iOS zooms in on fields with smaller text.
			if (element.matches('input:not([type=radio], [type=checkbox]), textarea') && parseFloat(getComputedStyle(element).fontSize) < 16)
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

test('new words and their first review', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Words' }).tap();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'New words' }).tap();
	await expect(page.getByRole('button', { name: 'Climbing' })).toBeVisible();
	await expectComfortable(page);
	await page.getByLabel('Topic').fill('food');
	await page.getByRole('radio', { name: '10' }).tap();
	await page.getByRole('button', { name: 'Find words' }).tap();
	const make = page.getByRole('button', { name: 'Make flashcards' });
	await expect(make).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('group', { name: 'la palabra2', exact: true }).getByRole('radio', { name: 'Know' }).tap();
	await make.tap();

	await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
	await expect(page.getByText('la palabra1', { exact: true })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Show answer' }).tap();
	await expect(page.getByRole('button', { name: /^Good/ })).toBeInViewport({ ratio: 1 });
	await expect(page.getByText('meaning of la palabra1', { exact: true })).toBeInViewport();
	const easy = page.getByRole('button', { name: 'Easy' });
	await expect(easy).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	await easy.tap();
	await expect(page.getByText('la palabra3', { exact: true })).toBeVisible();
	// The keys press what has the focus, and rate only when nothing else has it.
	await page.getByRole('button', { name: 'Undo' }).press('Space');
	await expect(page.getByText('la palabra1', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Show answer' })).toBeFocused();

	await page.getByRole('link', { name: 'Words', exact: true }).first().tap();
	await page.getByLabel('Search').fill('palabra10');
	await expect(page.getByRole('link', { name: 'la palabra9' })).toHaveCount(0);
	await page.getByText('Select la palabra10').locator('..').tap();
	await expect(page.getByRole('group', { name: 'Selected words' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Know', exact: true }).tap();
	await expect(page.getByRole('link', { name: 'la palabra10' })).toBeVisible();
	await page.getByRole('link', { name: 'la palabra10' }).tap();
	await expect(page.getByRole('heading', { name: 'la palabra10' })).toBeVisible();
	await expectComfortable(page);
	for (const path of ['/words/anki', '/settings/words']) {
		await page.goto(path);
		await expectComfortable(page);
	}
});

test('words and questions in a lesson', async ({ page }) => {
	await setUp(page);
	await page.getByRole('button', { name: 'Food' }).tap();
	const teacher = page.getByText('Hola <b>there</b>');
	await expect(teacher).toBeVisible();
	await page.evaluate(() => {
		const word = [...document.querySelectorAll('[data-message] strong')].at(-1);
		if (word) getSelection()?.selectAllChildren(word);
	});
	const bar = page.getByRole('toolbar');
	await expect(bar).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	await bar.getByRole('button', { name: 'Hola' }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expect(bar).toHaveCount(0);

	await page.getByText('Save or ask').last().tap();
	const question = page.getByRole('textbox', { name: 'A question on the side' });
	await expectComfortable(page);
	await question.fill('why?');
	await page.getByRole('button', { name: 'Ask', exact: true }).tap();
	await expect(page.getByText('Because casa is feminine.')).toBeVisible();
	await expect(question).toBeHidden();
	await expectComfortable(page);
});
