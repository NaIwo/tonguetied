import { expect, test, type Locator, type Page } from '@playwright/test';
import { RATE, writeWav } from '../src/lib/wav.ts';

/** What makes a page awkward on a phone, whatever is on it. */
async function expectComfortable(page: Page) {
	const problems = await page.evaluate(async () => {
		// Nothing has its size while it moves. What never stops, such as dots, has it all the time.
		const moves = document.getAnimations().filter(({ effect }) => Number(effect?.getComputedTiming().endTime) < 5000);
		await Promise.allSettled(moves.map(({ finished }) => finished));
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

// Only so many can sign up from one address.
test.beforeEach(({ page }) => {
	const part = () => Math.floor(Math.random() * 256);
	return page.setExtraHTTPHeaders({ 'x-address': `10.0.${part()}.${part()}` });
});

async function signUp(page: Page) {
	await page.goto('/signup');
	await expectComfortable(page);
	await page.getByLabel('Username').fill(`p${Math.random().toString(36).slice(2, 12)}`);
	await page.getByLabel('Password', { exact: true }).fill('good-password');
	await page.getByRole('button', { name: 'Create account' }).tap();
	await expect(page.getByRole('heading', { name: 'I speak' })).toBeVisible();
}

async function setUp(page: Page) {
	await signUp(page);
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Cześć! Polish' }).tap();
	await expect(page.getByRole('heading', { name: 'I am learning' })).toBeVisible();
	await page.getByRole('button', { name: '¡Hola! Spanish' }).tap();
	await page.getByRole('button', { name: 'A1 Beginner' }).tap();
	// The guided lesson of their first topic begins at once.
	await page.waitForURL('**/learn/*');
	await expect(page.getByRole('heading', { name: 'New phrases' })).toBeVisible();
	await page.goto('/today');
}

/** A talk about their first topic, without the phrases for it. */
async function firstLesson(page: Page) {
	await page.goto('/lessons');
	await page.getByRole('button', { name: 'Talk right away' }).tap();
	await page.waitForURL('**/lessons/*');
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
}

/** Through the guided lesson on the page. `look` sees every kind of page of it once. */
async function learnAll(page: Page, look: () => Promise<void> = async () => {}) {
	const over = page.getByRole('heading', { name: 'You can say this now' });
	const got = page.getByRole('button', { name: 'Got it' });
	const skip = page.getByRole('button', { name: 'I don’t know' });
	const next = page.getByRole('link', { name: 'Next' });
	const seen = new Set<string>();
	/** By its heading, and whether it has been answered. */
	const see = async (is = '') => {
		const kind = `${await page.getByRole('main').getByRole('heading', { level: 2 }).first().innerText()} ${is}`;
		if (seen.has(kind)) return;
		seen.add(kind);
		await look();
	};
	for (let taps = 0; taps < 80; taps++) {
		await expect(over.or(got).or(skip).first()).toBeVisible();
		await see();
		if (await over.isVisible()) return [...seen];
		if (await got.isVisible()) {
			await got.tap();
			await expect(got).toHaveCount(0);
		} else {
			await skip.tap();
			await expect(next).toBeVisible();
			await see('answered');
			await next.tap();
			await expect(next).toHaveCount(0);
		}
	}
	throw new Error('The guided lesson has no end');
}

/** Something about a topic of their own, wherever that is. */
async function askFor(page: Page, place: string, about: string) {
	await page.goto(place);
	await page.getByLabel('What about?').fill(about);
	await page.getByRole('region', { name: 'Something else' }).getByRole('button', { name: 'Start', exact: true }).tap();
}

/** From the place to a round about a topic, or with one kind of exercise only. */
async function startRound(page: Page, name: string, about = '') {
	await page.goto('/practice');
	await page.getByRole('link', { name }).tap();
	const sheet = page.getByRole('dialog', { name });
	if (about) await sheet.getByRole('textbox').fill(about);
	await sheet.getByRole('button', { name: /^(Make|Start) \d+ exercises$/ }).tap();
	await page.waitForURL(/\/practice\/[\da-f-]{36}$/);
}
const fillTheGap = (page: Page) => startRound(page, 'Fill the gap');

const startLesson = async (page: Page, about = 'Food') => {
	await page.goto('/lessons');
	await page.getByLabel('About (or leave it to me)').fill(about);
	await page.getByRole('button', { name: 'Start talking' }).tap();
	await page.waitForURL('**/lessons/*');
};
const endLesson = async (page: Page) => {
	await page.getByLabel('This talk').tap();
	await page.getByRole('button', { name: 'End the lesson' }).first().tap();
};

test('the first pages', async ({ page }) => {
	for (const path of ['/', '/login', '/signup']) {
		await page.goto(path);
		await expectComfortable(page);
	}
});

test('the guided lesson, from the first phrase to talking about it', async ({ page }) => {
	// Many taps, and every kind of page is looked at.
	test.slow();
	await signUp(page);
	for (const name of ['Cześć! Polish', '¡Hola! Spanish', 'A1 Beginner'])
		await page.getByRole('button', { name }).tap();
	await page.waitForURL('**/learn/*');
	await expect(page.getByRole('heading', { name: 'New phrases' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Got it' })).toBeInViewport({ ratio: 1 });

	const kinds = await learnAll(page, () => expectComfortable(page));
	// Phrases, the rule and the talk, and questions about them, also once answered.
	expect(kinds).toEqual(
		expect.arrayContaining(['New phrases ', 'I or you ', 'All of it together ', 'You can say this now '])
	);
	for (const asked of ['What does it mean?', 'What do you say?', 'Fill the gap', 'Build a sentence', 'Answer somebody'])
		expect(kinds).toEqual(expect.arrayContaining([`${asked} `, `${asked} answered`]));

	const talk = page.getByRole('button', { name: 'Talk about it' });
	await expect(talk).toBeInViewport({ ratio: 1 });
	await talk.tap();
	await page.waitForURL('**/lessons/*');
	const replies = page.locator('li.teacher[data-message]');
	await expect(replies).toHaveCount(1);
	const field = page.getByRole('textbox', { name: 'Your message' });
	await expect(field).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	await field.fill('¡Hola!');
	await page.getByRole('button', { name: 'Send' }).tap();
	await expect(replies).toHaveCount(2);
	await expectComfortable(page);
});

test('a whole lesson', async ({ page }) => {
	await setUp(page);
	await expect(page.getByRole('heading', { name: 'Say hello and goodbye' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start learning' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	// Talking can be begun from here too, before the phrases.
	await page.getByRole('button', { name: /^Talk with your teacher/ }).tap();
	await page.waitForURL('**/lessons/*');
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	const field = page.getByRole('textbox', { name: 'Your message' });
	const send = page.getByRole('button', { name: 'Send' });
	await expect(send).toBeInViewport({ ratio: 1 });
	await expect(field).not.toBeFocused();
	await expectComfortable(page);

	const message = 'son la una y son la una y son la una y son la una';
	const teacher = page.getByText('Hola <b>there</b>');
	for (let answers = 2; answers <= 6; answers++) {
		await field.fill(message);
		await send.tap();
		await expect(teacher).toHaveCount(answers);
	}
	await expect(page.getByText('es la una').last()).toBeVisible();
	await expectComfortable(page);
	// In a long conversation the latest message, the field and the way out are all at hand.
	await expect(teacher.last()).toBeInViewport();
	await expect(field).toBeInViewport({ ratio: 0.9 });

	await endLesson(page);
	const summary = page.getByText('You can say what time it is.');
	await expect(summary).toBeInViewport();
	await expectComfortable(page);

	// Back is where they came from.
	await page.getByRole('link', { name: 'Today' }).first().tap();
	await page.getByRole('link', { name: 'Talk', exact: true }).tap();
	await expect(page.getByRole('heading', { name: 'Talk', exact: true })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'A lesson' }).tap();
	await expect(summary).toBeInViewport();
});

test('the path', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'See the whole path' }).tap();
	await expect(page.getByRole('heading', { name: 'Path' })).toBeVisible();
	const stop = (name: string) => page.getByRole('link', { name: new RegExp(`^\\W*\\d*\\W*${name}`) });
	const chapter = (name: string) => page.getByRole('link', { name: new RegExp(`${name} \\d`) });
	const inside = (name: string) => page.getByRole('region', { name, exact: true });
	// Where they are is open.
	await expect(stop('First words')).toHaveAttribute('aria-current', 'step');
	await expect(stop('First words')).toHaveAttribute('aria-expanded', 'true');
	await expect(inside('First words').getByRole('button', { name: 'Start learning' })).toBeInViewport();
	await expect(inside('First words').getByRole('listitem')).toContainText(['Learn', 'Talk', 'Practise', 'Listen', 'Read', 'Say hello and goodbye', '', '']);
	await expectComfortable(page);
	await inside('First words').getByRole('button', { name: 'I can do this already' }).tap();
	await expect(inside('First words').getByText('Known')).toBeVisible();
	await expect(stop('About me')).toHaveAttribute('aria-current', 'step');
	// A slip of the thumb is taken back in place.
	await inside('First words').getByRole('button', { name: 'Undo' }).tap();
	await expect(stop('First words')).toHaveAttribute('aria-current', 'step');
	await inside('First words').getByRole('button', { name: 'I can do this already' }).tap();
	await expect(page.getByText('1 of 30 topics done')).toBeVisible();

	// Any other opens under the thumb, and the one before closes. The same goes for chapters.
	await chapter('Plans and memories').scrollIntoViewIfNeeded();
	await chapter('Plans and memories').tap();
	await expect(chapter('Plans and memories')).toBeInViewport();
	await expect(inside('First words')).toHaveCount(0);
	await stop('Buying clothes').tap();
	await expect(inside('Buying clothes').getByRole('button', { name: 'Talk' })).toBeInViewport();
	await expect(stop('Buying clothes')).toBeInViewport();
	await expectComfortable(page);
	await stop('Buying clothes').tap();
	await expect(inside('Buying clothes')).toHaveCount(0);

	// A chapter they know is over with one tap, and there again with another.
	await chapter('Hello').scrollIntoViewIfNeeded();
	await chapter('Hello').tap();
	await inside('Hello').getByRole('button', { name: 'I can do all of this already' }).tap();
	await expect(page.getByText('6 of 30 topics done')).toBeVisible();
	await inside('Hello').getByRole('button', { name: 'Undo' }).tap();
	await expect(page.getByText('30 topics in 5 chapters')).toBeVisible();

	await stop('At the café').tap();
	await inside('At the café').getByRole('button', { name: 'Go on from here' }).tap();
	await page.waitForURL('**/today');
	await expect(page.getByRole('heading', { name: 'At the café' })).toBeVisible();
	await page.goto('/path');
	await expect(inside('At the café').getByText('Now', { exact: true })).toBeInViewport();

	// Other levels are only looked at.
	await page.getByRole('link', { name: 'A2 Elementary' }).tap();
	await expect(page.getByRole('heading', { name: 'A2 Elementary' })).toBeVisible();
	await expect(page.getByRole('link', { name: /^A1 Beginner/ })).toBeVisible();
	await expectComfortable(page);
	await page.goto('/settings/path');
	await expectComfortable(page);
});

test('progress', async ({ page }) => {
	await setUp(page);
	const open = async () => {
		await page.goto('/today');
		await page.goto('/settings');
		await page.getByRole('main').getByRole('link', { name: 'Progress' }).tap();
		await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
		await expectComfortable(page);
	};
	// There is nothing to draw on the first day.
	await open();
	await expect(page.getByRole('heading', { name: 'Nothing done yet' })).toBeVisible();
	await expect(page.getByText('You can do 0 of 91 things')).toBeVisible();

	await startLesson(page);
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await page.getByRole('textbox', { name: 'Your message' }).fill('son la una');
	await page.getByRole('button', { name: 'Send' }).tap();
	await expect(page.getByText('Hola <b>there</b>')).toHaveCount(2);
	await open();
	const did = page.getByRole('region', { name: 'What you did' });
	await expect(did.getByRole('link', { name: /Talk/ })).toContainText('message');
	// What was pointed at stays when the finger is gone.
	const bars = did.locator('.bars').first();
	const { width } = (await bars.boundingBox())!;
	await bars.tap({ position: { x: width - 4, y: 20 } });
	await expect(did.locator('.head')).toContainText(/Today\s+\d+ message/);
	await did.getByText('Day by day').tap();
	await expect(did.getByRole('term')).toHaveText('Today');
	await expectComfortable(page);
	const mistake = page.locator('summary', { hasText: 'es la una' });
	await mistake.tap();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Practice your mistakes' }).tap();
	await page.waitForURL('**/practice/*');
});

/** So that there is time to see it, or to break it off. */
async function writeSlowly(page: Page) {
	await page.goto('/settings/claude');
	await page.getByLabel('Lessons').fill('half-a-second');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved')).toBeVisible();
}

test('a connection that breaks while the teacher is writing', async ({ page }) => {
	await setUp(page);
	await writeSlowly(page);
	let broken = 0;
	await page.route(/\/lessons\/[^/]+\/events$/, (route) =>
		broken++ ? route.continue() : route.abort()
	);
	await startLesson(page);
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	expect(broken).toBeGreaterThan(1);
});

test('a message written before the page is ready', async ({ page }) => {
	await setUp(page);
	await startLesson(page);
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await page.route(/\.js$/, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1000));
		await route.continue();
	});
	await page.reload({ waitUntil: 'commit' });
	const field = page.getByRole('textbox', { name: 'Your message' });
	await field.fill('son la una');
	await page.waitForLoadState('networkidle');
	await expect(field).toHaveValue('son la una');
});

test('a long message, sent from the keyboard', async ({ page }) => {
	await setUp(page);
	await firstLesson(page);
	const field = page.getByRole('textbox', { name: 'Your message' });
	await field.fill('Donaudampfschifffahrtsgesellschaftskapitän'.repeat(12));
	await field.scrollIntoViewIfNeeded();
	await expect(field).toBeInViewport({ ratio: 0.9 });
	await field.press('Enter');
	await expect(page.getByText('Hola <b>there</b>')).toHaveCount(2);
	await expectComfortable(page);
});

test('reading while the teacher writes', async ({ page }) => {
	await setUp(page);
	await writeSlowly(page);
	await firstLesson(page);
	const field = page.getByRole('textbox', { name: 'Your message' });
	const teacher = page.getByText('Hola <b>there</b>');
	const send = async (text: string) => {
		await field.fill(text);
		await page.getByRole('button', { name: 'Send' }).tap();
	};
	for (let answers = 2; answers <= 5; answers++) {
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
	await startLesson(page, '[layout]');
	const table = page.getByRole('table');
	await expect(table).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	const card = page.locator('.table');
	expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test('very large text', async ({ page }) => {
	await setUp(page);
	await startLesson(page);
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
	const title = await page.getByRole('heading', { name: 'A lesson' }).boundingBox();
	expect(title?.width).toBeGreaterThan(150);
	const { width, scrollWidth } = await page.evaluate(() => ({
		width: innerWidth,
		scrollWidth: document.documentElement.scrollWidth
	}));
	expect(scrollWidth).toBeLessThanOrEqual(width);

	const usual = page.viewportSize()?.width;
	for (const path of ['/today', '/path', '/progress']) {
		await page.goto(path);
		await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
		expect(await page.evaluate(() => innerWidth), path).toBe(usual);
	}
});

test('the settings', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Settings' }).tap();
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await expectComfortable(page);
	for (const name of ['About you', 'Password', 'Claude', 'My level']) {
		await page.getByRole('link', { name }).tap();
		await expect(page.getByRole('heading', { name })).toBeVisible();
		await expectComfortable(page);
		await page.getByRole('main').getByRole('link', { name: 'Settings' }).tap();
	}
	await page.getByRole('link', { name: 'Teacher' }).tap();
	const cheeky = page.getByRole('button', { name: 'Cheeky' });
	await cheeky.tap();
	await expect(cheeky).toHaveAttribute('aria-pressed', 'true');
	await expectComfortable(page);
	// The menu does not cover the end of a page.
	await page.goto('/settings/claude');
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	const [last, menu] = await Promise.all([
		page.getByText('Search the web').boundingBox(),
		page.getByRole('navigation', { name: 'Main' }).boundingBox()
	]);
	expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThan(menu?.y ?? 0);
});

test('choices that save themselves', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/practice');
	const [five, eight, twelve] = ['5', '8', '12'].map((name) => page.getByRole('radio', { name, exact: true })) as [Locator, Locator, Locator];
	await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);
	// Faster than the server: the last one counts, and nothing jumps back in between.
	await page.route('**/settings/practice*', async (route) => {
		if (route.request().method() === 'POST') await new Promise((resolve) => setTimeout(resolve, 500));
		await route.continue();
	});
	const seen = page.evaluate(async () => {
		const picked = new Set<string>();
		for (const start = Date.now(); Date.now() - start < 3000; await new Promise(requestAnimationFrame))
			picked.add(document.querySelector<HTMLInputElement>('[name=length]:checked')?.value ?? '');
		return [...picked];
	});
	await five.tap();
	await twelve.tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expect(twelve).toBeChecked();
	expect(await seen).toEqual(['8', '5', '12']);
	await page.unroute('**/settings/practice*');
	await page.reload();
	await expect(twelve).toBeChecked();

	// Without a connection what was picked stays, and there is a way to try again.
	await page.route('**/settings/practice*', (route) => route.abort());
	await eight.tap();
	await expect(page.getByText('Not saved')).toBeVisible();
	await expectComfortable(page);
	await page.unroute('**/settings/practice*');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);
	await page.reload();
	await expect(eight).toBeChecked();

	// Nothing is lost when somebody leaves right away.
	let posts = 0;
	await page.route('**/settings/practice*', async (route) => {
		if (route.request().method() === 'POST') await new Promise((resolve) => setTimeout(resolve, 1000));
		await route.continue();
		if (route.request().method() === 'POST') posts++;
	});
	await five.tap();
	await twelve.tap();
	await page.getByRole('main').getByRole('link', { name: 'Settings' }).tap();
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await expect.poll(() => posts).toBe(2);
	await page.unroute('**/settings/practice*');
	await expect(async () => {
		await page.goto('/settings/practice');
		await expect(twelve).toBeChecked({ timeout: 500 });
	}).toPass();
});

/** Opens a page as on a slow connection: all of it is there but its scripts, until they are let through. */
async function openSlowly(page: Page, path: string) {
	const { promise, resolve } = Promise.withResolvers<void>();
	await page.route(/\.js$/, async (route) => {
		await promise;
		await route.continue();
	});
	await page.goto(path, { waitUntil: 'commit' });
	return resolve;
}

/** Not a tap, as WebKit may not draw anything before the scripts are there. */
const press = (element: Locator) => element.evaluate((one: HTMLElement) => one.click());

test('what is picked before the scripts are there', async ({ page }) => {
	await setUp(page);
	const go = await openSlowly(page, '/settings/practice');
	const choice = (name: string) => page.getByRole('radio', { name, exact: true });
	const accents = page.getByRole('checkbox', { name: 'A missing accent is a mistake' });
	const saved = page.getByText('Saved', { exact: true });
	await press(choice('5'));
	await press(choice('12'));
	await press(accents);
	await expect(saved).toHaveCount(0);
	go();
	await expect(saved).toBeVisible();
	await expect(choice('12')).toBeChecked();
	await expect(accents).toBeChecked();
	await page.reload();
	await expect(choice('12')).toBeChecked();
	await expect(accents).toBeChecked();
});

test('an exercise that is answered before the scripts are there', async ({ page }) => {
	await setUp(page);
	await fillTheGap(page);
	await expect(page.getByText(/^1 of/)).toBeVisible();
	const go = await openSlowly(page, page.url());
	const option = page.locator('[data-key]').nth(1);
	await press(option);
	const check = page.getByRole('button', { name: 'Check' });
	go();
	await expect(check).not.toHaveClass(/quiet/);
	await expect(option).toBeChecked();
});

test('what is written or opened before the scripts are there', async ({ page }) => {
	await setUp(page);
	const go = await openSlowly(page, '/settings/words');
	const field = page.getByLabel('New words a day');
	await field.evaluate((one: HTMLInputElement) => (one.value = '7'));
	go();
	// There is something to save.
	await expect(page.getByRole('button', { name: 'Save' })).not.toHaveClass(/quiet/);
	await expect(field).toHaveValue('7');
	const start = await openSlowly(page, '/listening');
	const menu = page.getByLabel('Settings for Listen');
	await press(menu);
	start();
	await page.waitForLoadState('networkidle');
	await expect(menu.locator('..')).toHaveAttribute('open');
});

test('what is saved is said beside the choices, never on them', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/teacher');
	const choices = page.getByRole('group', { name: 'In writing' });
	await choices.getByRole('radio', { name: 'What matters' }).tap();
	const saved = await page.getByText('Saved', { exact: true }).boundingBox();
	const first = await choices.getByRole('radio').first().boundingBox();
	if (!saved || !first) throw new Error('Not on the page');
	expect(saved.y + saved.height).toBeLessThanOrEqual(first.y);
	await page.reload();
	await expect(choices.getByRole('radio', { name: 'What matters' })).toBeChecked();
});

test('a button that waits for something to save', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/words');
	const save = page.getByRole('button', { name: 'Save' });
	const field = page.getByLabel('New words a day');
	await expect(save).toHaveClass(/quiet/);
	const before = await field.inputValue();
	await field.fill('7');
	await expect(save).not.toHaveClass(/quiet/);
	await field.fill(before);
	await expect(save).toHaveClass(/quiet/);
	await field.fill('7');
	await save.tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expect(save).toHaveClass(/quiet/);
	await field.fill('8');
	await expect(page.getByText('Saved', { exact: true })).toBeHidden();
});

test('choices next to each other stay on one line', async ({ page }) => {
	await setUp(page);
	for (const path of ['/settings/practice', '/settings/words', '/settings/listening', '/settings/reading', '/reading/new', '/words/new', '/practice/new?about=topic', '/listening/new?form=story']) {
		await page.goto(path);
		// Chips are there for more than one line has room for.
		const lines = await page.locator('fieldset:not(:has(.chips))').evaluateAll((all) =>
			all
				.map((one) => [...one.querySelectorAll('label:has([type=radio])')].map((label) => label.getBoundingClientRect()))
				.filter((places) => places.length)
				.map((places) => ({
					lines: new Set(places.map(({ top }) => Math.round(top))).size,
					widest: Math.max(...places.map(({ width }) => width)) - Math.min(...places.map(({ width }) => width))
				}))
		);
		for (const { lines: count, widest } of lines) {
			expect(count, path).toBe(1);
			expect(widest, path).toBeLessThan(25);
		}
	}
});

test('new words and their first review', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Words', exact: true }).tap();
	await expectComfortable(page);
	await expect(page.getByRole('button', { name: 'Learn 10 words' })).toBeInViewport({ ratio: 1 });
	await page.getByRole('link', { name: 'About something else' }).tap();
	await expect(page.getByRole('button', { name: 'Climbing' })).toBeVisible();
	await expectComfortable(page);
	await page.getByLabel('What about?').fill('food');
	await page.getByRole('radio', { name: '10' }).tap();
	await page.getByRole('button', { name: 'Choose 10 words' }).tap();
	const make = page.getByRole('button', { name: 'Save' });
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

	await page.getByRole('main').getByRole('link', { name: 'Words' }).tap();
	await page.getByLabel('Search').fill('palabra10');
	await expect(page.getByRole('link', { name: 'la palabra9' })).toHaveCount(0);
	await expect(page.getByRole('checkbox', { name: 'Select la palabra10' })).toBeHidden();
	await page.getByText('Choose several', { exact: true }).tap();
	await page.getByText('Select la palabra10').locator('..').tap();
	await expect(page.getByRole('group', { name: 'Selected words' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	// Only once that is saved, the page of the word knows it.
	const saved = page.waitForResponse((response) => response.request().method() === 'POST');
	await page.getByRole('button', { name: 'I know them' }).tap();
	await saved;
	await expect(page.getByRole('link', { name: 'la palabra10' })).toBeVisible();
	await page.getByRole('link', { name: 'la palabra10' }).tap();
	await expect(page.getByRole('heading', { name: 'la palabra10' })).toBeVisible();
	await expectComfortable(page);
	await page.getByLabel('This word').tap();
	await expect(page.getByRole('button', { name: 'I don’t know it after all' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	for (const path of ['/words/anki', '/settings/words']) {
		await page.goto(path);
		await expectComfortable(page);
	}
});

test('Talk leads by the hand, from a scene to what was wrong in it', async ({ page }) => {
	await setUp(page);
	const first = page.getByRole('main').locator('.button:not(.quiet):visible');
	await page.goto('/lessons');
	await expect(first).toHaveText('Start learning');
	await expectComfortable(page);

	// Without a voice, it says what is missing. Writing goes on.
	await page.getByRole('button', { name: 'Speak' }).tap();
	const sheet = page.getByRole('dialog', { name: 'Speak with me' });
	await expect(sheet.getByRole('link', { name: 'Set it up' })).toBeVisible();
	await expectComfortable(page);
	await sheet.getByRole('link', { name: 'Write instead' }).tap();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('button', { name: 'Write' })).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('link', { name: 'More scenes' }).tap();
	await expect(page.getByRole('heading', { name: 'Harder' })).toBeVisible();
	await page.getByRole('button', { name: /Order at a bar/ }).tap();
	await expect(page.getByRole('heading', { name: 'Order at a bar' })).toBeVisible();
	const teacher = page.getByText('Hola <b>there</b>');
	await expect(teacher).toHaveCount(1);
	const field = page.getByRole('textbox', { name: 'Your message' });
	const line = page.getByRole('log').locator('~ form').getByRole('button', { name: 'End the lesson' });
	for (let answers = 1; answers <= 6; answers++) {
		await expect(line).toHaveCount(0);
		await field.fill('son la una');
		await page.getByRole('button', { name: 'Send' }).tap();
		await expect(teacher).toHaveCount(answers + 1);
		if (answers > 1) continue;
		// It waits for them.
		await page.goto('/lessons');
		await expect(first).toHaveText('Go on talking');
		await expect(page.getByText('You stopped here today')).toBeVisible();
		await expect(page.getByText('«Hola <b>there</b>»')).toBeVisible();
		await expectComfortable(page);
		await first.tap();
	}
	await page.getByLabel('This talk').tap();
	await page.getByText('Rename').tap();
	await expectComfortable(page);
	await page.getByLabel('This talk').tap();
	await line.tap();
	await expect(page.getByRole('heading', { name: 'What was wrong' })).toBeFocused();
	await expect(page.getByText('1 more')).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'Back to Talk' }).tap();
	await expect(first).toHaveText('Start learning');
	await expect(page.getByRole('link', { name: /Order at a bar/ })).toBeVisible();
});

test('words and questions in a lesson', async ({ page }) => {
	await setUp(page);
	await startLesson(page);
	const teacher = page.getByText('Hola <b>there</b>');
	await expect(teacher).toBeVisible();
	const bar = await selectWord(page);
	await expect(bar).toBeInViewport({ ratio: 0.9 });
	await expectComfortable(page);
	await bar.getByRole('button', { name: 'Hola', exact: true }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expect(bar).toHaveCount(0);

	await page.getByText('Words and questions').last().tap();
	const question = page.getByRole('textbox', { name: 'Ask about this' });
	await expectComfortable(page);
	await question.fill('why?');
	await page.getByRole('button', { name: 'Ask', exact: true }).tap();
	await expect(page.getByText('Because casa is feminine.')).toBeVisible();
	await expect(question).toBeHidden();
	await expectComfortable(page);
});

test('deleting a lesson, a language and the account', async ({ page }) => {
	await setUp(page);
	await startLesson(page, 'Hola');
	await expect(page.getByText('there', { exact: false }).first()).toBeVisible();
	await page.getByLabel('This talk').tap();
	await page.getByText('Delete', { exact: true }).tap();
	await expect(page.getByRole('button', { name: 'Delete for good' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Delete for good' }).tap();
	await expect(page.getByRole('heading', { name: 'Talk', exact: true })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Earlier' })).toHaveCount(0);

	await page.goto('/settings/language');
	await page.getByRole('link', { name: 'Delete Spanish' }).tap();
	await expect(page.getByRole('heading', { name: 'Delete Spanish' })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Delete for good' }).tap();
	await expect(page.getByRole('heading', { name: 'I am learning' })).toBeVisible();

	await page.getByLabel('Account').tap();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'Delete account' }).tap();
	await expect(page.getByRole('heading', { name: 'Delete account' })).toBeVisible();
	await expectComfortable(page);
});

test('starting over', async ({ page }) => {
	await setUp(page);
	await page.goto('/path');
	await page.getByRole('button', { name: 'I can do this already' }).tap();
	await expect(page.getByText('1 of 30 topics done')).toBeVisible();
	await page.goto('/words/own');
	await page.getByRole('textbox', { name: 'Your own words' }).fill('la manzana = jabłko');
	await page.getByRole('button', { name: 'Save' }).tap();
	await page.waitForURL((url) => !url.pathname.endsWith('/own'));

	// From where one would look for it.
	await page.goto('/path');
	await page.getByRole('link', { name: 'Start over' }).tap();
	await expect(page.getByRole('heading', { name: 'Start over' })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: /^Start the path again/ }).tap();
	await expect(page.getByText('1 finished topic')).toBeVisible();
	await expect(page.getByText('1 word and its reviews')).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Start A1 again' }).tap();
	await page.waitForURL('**/today');
	await expect(page.getByRole('heading', { name: 'First words' })).toBeVisible();

	await page.goto('/settings');
	await page.getByRole('link', { name: 'Start over' }).tap();
	await expect(page.getByText('You are at its first topic already.')).toBeVisible();
	await page.getByRole('link', { name: /^Start Spanish from zero/ }).tap();
	await expect(page.getByRole('heading', { name: 'Start Spanish from zero' })).toBeVisible();
	await expectComfortable(page);
	const file = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Save 1 word' }).tap();
	expect((await file).suggestedFilename()).toMatch(/^tonguetied-es-.*\.apkg$/);
	await page.getByRole('button', { name: 'Delete and start from zero' }).tap();
	await expect(page.getByRole('heading', { name: 'My level' })).toBeVisible();
	await page.getByRole('button', { name: 'A1 Beginner' }).tap();
	await page.waitForURL('**/learn/*');
	await page.goto('/words');
	await expect(page.getByRole('heading', { name: 'No words yet' })).toBeVisible();
});

test('reading a text', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Read', exact: true }).tap();
	await page.getByRole('link', { name: 'Name a topic' }).tap();
	await page.getByRole('radio', { name: /^Long/ }).tap();
	const about = page.getByLabel('What do you want to read about?');
	await about.fill('[long] cats');
	await about.press('Enter');
	await expect(page.getByRole('heading', { name: 'El gato' })).toBeVisible();
	const player = page.getByRole('region', { name: 'Player' });
	await expect(player.getByRole('link', { name: 'Words' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);

	const hint = page.getByText('Tap a word or mark a phrase.');
	await expect(hint).toBeInViewport({ ratio: 1 });
	const word = (text: string) => page.locator('.word').getByText(text, { exact: true }).first();
	const sheet = page.getByRole('region', { name: 'Marked text' });
	const placeOf = (one: Locator) => one.evaluate((element) => element.getBoundingClientRect().top + scrollY);
	const place = await placeOf(word('gato'));
	await word('gato').tap();
	await expect(sheet.getByText('el gato')).toBeInViewport();
	await expect(hint).toBeHidden();
	// Nothing moves in the text. On a very small phone the page makes room, as the panel would cover the word.
	expect(await placeOf(word('gato'))).toBeCloseTo(place, 0);
	const isCovered = async () => {
		const [marked, over] = [await word('gato').boundingBox(), await sheet.boundingBox()];
		return !marked || !over || marked.y + marked.height > over.y;
	};
	await expect.poll(isCovered).toBe(false);
	await expect(sheet.getByText('cat', { exact: true })).toBeInViewport();
	await expect(word('gato')).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	const learning = page.locator('.word.learning');
	await expect(learning).toHaveCount(0);
	await sheet.getByRole('button', { name: 'Save' }).tap();
	await expect(sheet.getByRole('link', { name: 'Saved' })).toBeVisible();
	await expect(learning).toHaveText(['gato']);

	// The whole expression, not the word that was tapped.
	await word('dio').tap();
	await expect(sheet.getByText('darse cuenta')).toBeInViewport();
	// Nobody has explained this one yet.
	await word('Pide').tap();
	await expect(sheet.getByText('meaning of Pide')).toBeInViewport();

	await word('mira').tap();
	await sheet.getByRole('button', { name: 'Whole sentence' }).tap();
	await expect(sheet.getByText('El gato mira.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Other ways' }).tap();
	await expect(sheet.getByRole('button', { name: 'mira bien' })).toBeInViewport();
	await expect(word('mira')).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	await sheet.getByRole('textbox', { name: 'Your question about it' }).fill('why?');
	await sheet.getByRole('button', { name: 'Ask', exact: true }).tap();
	await expect(sheet.getByText('why?')).toBeInViewport();
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await expect(sheet).toHaveCount(0);

	// The words of the page are a tap away, from anywhere in it.
	const list = page.getByRole('region', { name: 'Words', exact: true });
	await expect(list).toBeHidden();
	await player.getByRole('link', { name: 'Words' }).tap();
	await expect(list.getByRole('heading', { name: 'Words on this page' })).toBeInViewport();
	await expect(list.getByText('el gato', { exact: true })).toBeInViewport();
	await expectComfortable(page);
	await list.getByRole('button', { name: 'Save: darse cuenta' }).tap();
	await expect(list.getByRole('button', { name: 'Save: darse cuenta' })).toHaveCount(0);
	await expect(list).toBeVisible();
	await list.getByRole('button', { name: 'el gato cat' }).tap();
	await expect(list).toBeHidden();
	await expect(sheet.getByText('el gato')).toBeInViewport();
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await expect(sheet).toHaveCount(0);

	await page.evaluate(() => {
		const words = [...document.querySelectorAll('.word')];
		const [from, to] = [words[3]?.firstChild, words[6]?.firstChild];
		if (from && to) getSelection()?.setBaseAndExtent(from, 1, to, 2);
	});
	await expect(sheet.getByText('Ana se dio cuenta', { exact: true })).toBeVisible();
	await sheet.getByRole('button', { name: 'Save' }).tap();
	await expect(sheet.getByRole('link', { name: 'Saved' })).toBeVisible();
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await expect(sheet).toHaveCount(0);

	const pages = page.getByRole('navigation', { name: 'Pages' });
	await pages.getByRole('link', { name: 'Next page' }).tap();
	await expect(pages.getByText('2 of')).toBeVisible();
	await expectComfortable(page);
	await page.goBack();
	await expect(pages.getByText('1 of')).toBeVisible();
	await page.goForward();
	await expect(pages.getByText('2 of')).toBeVisible();

	// Without a connection the text and the panel stay.
	const data = /__data\.json/;
	await page.route(data, (route) => route.abort());
	await word('mucho').tap();
	await expect(sheet.getByText('meaning of mucho')).toBeVisible();
	await page.context().setOffline(true);
	await sheet.getByRole('button', { name: 'Explain' }).tap();
	await expect(sheet.getByText('There is no connection.')).toBeVisible();
	await expect(word('mucho')).toBeVisible();
	await page.unroute(data);
	await page.context().setOffline(false);
	await expect(word('mucho')).toBeVisible();
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await page.getByRole('main').getByRole('link', { name: 'Read', exact: true }).tap();
	const paper = page.getByRole('region', { name: 'El gato' });
	await expect(paper.getByText('min left')).toBeVisible();
	await expect(paper.getByRole('link', { name: 'Read on' })).toBeVisible();
	await expectComfortable(page);
});

test('something to read on every shelf', async ({ page }) => {
	await setUp(page);
	await page.getByRole('link', { name: 'Read', exact: true }).tap();
	// There are covers from the first moment, while Claude is still thinking of some.
	for (const [name, other] of [['Stories', 'stories'], ['Good to know', 'articles'], ['Letters and messages', 'letters']] as const) {
		const shelf = page.getByRole('region', { name });
		await expect(shelf.getByRole('link')).toHaveCount(4);
		await expect(shelf.getByRole('button', { name: `Other ${other}` })).toBeVisible();
	}
	await expect(page.getByRole('region', { name: 'First words' }).getByText('Your topic · step')).toBeVisible();
	await expectComfortable(page);
	await expect(async () => {
		await page.reload();
		await expect(page.getByRole('region', { name: 'Stories' }).getByText('A cat at the market')).toBeVisible({ timeout: 500 });
	}).toPass();
	const stories = page.getByRole('region', { name: 'Stories' });
	await stories.getByRole('button', { name: 'Other stories' }).tap();
	await expect(stories.getByText('Who paid for dinner')).toBeVisible();
	await expect(stories.getByText('A cat at the market')).toBeHidden();
	// Those that were there stay until there are others.
	await stories.getByRole('button', { name: 'Other stories' }).tap();
	await expect(stories.getByRole('link')).toHaveCount(4);
	await expect(stories.getByRole('button', { name: 'Other stories' })).toBeVisible();

	const cover = stories.getByRole('link').first();
	const title = await cover.locator('b').innerText();
	await cover.tap();
	await expect(page.getByRole('heading', { name: title })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Write it for me' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	await page.getByRole('radio', { name: /^Short/ }).tap();
	await page.getByRole('radio', { name: /^Easy/ }).tap();
	await page.getByRole('button', { name: 'Write it for me' }).tap();
	await expect(page.getByRole('heading', { name: 'El gato' })).toBeVisible();
	const text = page.url();
	await expect(async () => {
		// It is only begun once all of it has been there.
		await page.goto(text);
		await page.goto('/reading');
		const paper = page.getByRole('region', { name: 'El gato' });
		await expect(paper.getByRole('link', { name: 'Read on' })).toBeVisible({ timeout: 500 });
	}).toPass();
	await expect(page.getByText(title, { exact: true })).toBeHidden();
	// How long it was counts for the next one, and can be changed for all of them.
	await page.getByLabel('Settings for Read').tap();
	await expect(page.getByRole('link', { name: 'Length Short' })).toBeVisible();
	await page.getByRole('link', { name: 'Difficulty Easy' }).tap();
	await page.getByRole('radio', { name: /^Just right/ }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expectComfortable(page);
	await page.goto('/reading/new');
	await expect(page.getByRole('radio', { name: /^Short/ })).toBeChecked();
	await expect(page.getByRole('radio', { name: /^Just right/ })).toBeChecked();
});

test('a text that is read aloud', async ({ page }) => {
	await setUp(page);
	const sounds: string[] = [];
	page.on('request', (request) => {
		const { pathname, searchParams } = new URL(request.url());
		if (pathname.startsWith('/voice/')) sounds.push(`${pathname.slice(7)} ${searchParams.get('text')}`);
	});
	await page.goto('/reading/own');
	const lines = ['El gato mira por la ventana.', 'Ana: Hola, Luis. ¿Y el gato?', 'Luis: Mira por la ventana.', 'Ana: Ya lo veo muy bien.'];
	const padding = Array.from({ length: 60 }, (_, index) => `\n\nEl gato número ${index} mira por la ventana y no dice nada a nadie.`);
	await page.getByLabel('Paste a text or a link').fill(lines.join('\n') + padding.join(''));
	await page.getByRole('button', { name: 'Open it' }).tap();
	const player = page.getByRole('region', { name: 'Player' });
	const play = player.getByRole('button', { name: 'Play', exact: true });
	await expect(play).toBeInViewport({ ratio: 1 });
	await page.waitForTimeout(1000);
	// Nothing is made, let alone bought, before somebody wants to hear it.
	expect(sounds).toEqual([]);

	await play.tap();
	await expect.poll(() => sounds.some((sound) => sound.startsWith('es/man '))).toBe(true);
	expect(sounds[0]).toBe('es/other-woman El gato mira por la ventana.');
	expect(sounds).toContain('es/woman Hola, Luis. ¿Y el gato?');
	expect(sounds).toContain('es/man Mira por la ventana.');
	await expectComfortable(page);
	await player.getByRole('button', { name: 'Pause' }).tap();
	await expect(player.getByRole('navigation', { name: 'Pages' })).toBeVisible();

	// Nothing but what is marked, however many sentences it touches.
	const sheet = page.getByRole('region', { name: 'Marked text' });
	await page.evaluate(() => {
		const words = [...document.querySelectorAll('.word')];
		const [from, to] = [words[3]?.firstChild, words[7]?.firstChild];
		if (from && to) getSelection()?.setBaseAndExtent(from, 1, to, 2);
	});
	sounds.length = 0;
	await sheet.getByRole('button', { name: /^Listen/ }).tap();
	await expect.poll(() => sounds.length).toBeGreaterThan(1);
	expect(sounds[0]).toBe('es/other-woman por la ventana.');
	await expectComfortable(page);
	await page.evaluate(() => getSelection()?.removeAllRanges());

	// From the end of the page, and on to the next one by itself.
	await page.locator('.word').last().tap();
	await sheet.getByRole('button', { name: 'From here' }).tap();
	await expect(sheet).toHaveCount(0);
	await expect(page).toHaveURL(/page=2$/);
	await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
	await expect(page.locator('.told .near').first()).toBeInViewport();
	await expectComfortable(page);

	// Whoever leaves in the last sentence goes where they wanted to.
	await player.getByRole('button', { name: 'Pause' }).tap();
	await page.evaluate(() => (HTMLMediaElement.prototype.play = () => new Promise(() => {})));
	await page.locator('.word').last().tap();
	await sheet.getByRole('button', { name: 'From here' }).tap();
	await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
	await page.getByRole('main').getByRole('link', { name: 'Read', exact: true }).tap();
	await expect(page.getByRole('heading', { name: 'Read', exact: true })).toBeVisible();
	await page.waitForTimeout(500);
	await expect(page).toHaveURL(/\/reading$/);
});

test('the end of a long text', async ({ page }) => {
	await setUp(page);
	const line = 'Llueve mucho sobre la ciudad y hoy nadie quiere salir de casa.';
	const talk = ['Ana: Hola, Luis.', 'Luis: El gato mira.', ...Array(12).fill([`Ana: ${line}`, 'Luis: Ya lo veo.']).flat()];
	await page.goto('/reading/own');
	await page.getByLabel('Paste a text or a link').fill(`${Array(240).fill(line).join('\n\n')}\n\n${talk.join('\n')}`);
	await page.getByRole('button', { name: 'Open it' }).tap();
	const player = page.getByRole('region', { name: 'Player' });
	const pages = player.getByRole('navigation', { name: 'Pages' });
	const count = Number(/of (\d+)/.exec((await pages.innerText()).replace(/\s+/g, ' '))?.[1]);
	expect(count).toBeGreaterThan(9);
	/** Nothing in the bar lies on something else, or is broken into lines. */
	const expectRoom = async () => {
		const boxes = await player.evaluate((bar) =>
			[...bar.querySelectorAll('.controls :is(a, button), nav > span[aria-hidden]')]
				.map((one) => ({ one, box: one.getBoundingClientRect() }))
				.filter(({ box }) => box.width)
				.map(({ one, box: { left, right, width, height } }) => ({
					...{ left, right, width, height },
					isCut: one.scrollWidth > one.clientWidth && one.clientWidth > 0
				}))
		);
		for (const [index, { left, right, width, height, isCut }] of boxes.entries()) {
			expect(isCut).toBe(false);
			expect(left).toBeGreaterThanOrEqual(boxes[index - 1]?.right ?? 0);
			expect(right).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
			expect(width).toBeGreaterThanOrEqual(height * 0.9);
		}
		await expectComfortable(page);
	};
	const address = page.url().replace(/\?.*/, '');
	for (const number of [count - 1, count]) {
		await page.goto(`${address}?page=${number}`);
		await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
		await expectRoom();
	}

	// A word from the list is in sight, above what is said about it, wherever they have been.
	await player.getByRole('link', { name: 'Words' }).tap();
	const list = page.getByRole('region', { name: 'Words', exact: true });
	// Nothing is explained before somebody asks for it.
	await expect(list.getByText('el gato')).toHaveCount(0);
	await list.getByRole('button', { name: 'Explain all words' }).tap();
	await expect(list.getByText('el gato')).toBeVisible();
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await list.getByRole('button', { name: 'el gato cat' }).tap();
	const marked = page.locator('.word.marked');
	await expect(marked).toHaveText(['gato']);
	await expect.poll(() => isInReach(marked)).toBe(true);
	await expect(marked).toHaveCSS('background-color', 'rgb(244, 99, 78)');
	const sheet = page.getByRole('region', { name: 'Marked text' });
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await expect(marked).toHaveCount(0);
	await expect(page.locator('.word.pointed')).toHaveCount(0);

	// Whoever is done sees what is next.
	await player.getByRole('button', { name: 'Done' }).tap();
	await expect(page.getByRole('heading', { name: 'Done', exact: true })).toBeFocused();
	const next = page.locator('.ending :is(a, button)').first();
	await expect.poll(() => isInReach(next)).toBe(true);
	await expect(player.getByRole('button', { name: 'Play', exact: true })).toHaveClass(/quiet/);
	await expectRoom();
});

test('the word that is read is marked, on paper', async ({ page }) => {
	await setUp(page);
	await page.goto('/reading/own');
	const line = 'Ana mira por la ventana de su casa y ve un gato muy grande.';
	await page.getByLabel('Paste a text or a link').fill(`La ventana\n\n${Array(40).fill(line).join('\n\n')}`);
	await page.getByRole('button', { name: 'Open it' }).tap();
	const paper = page.locator('.paper');
	await expect(paper.getByRole('heading', { level: 1 })).toHaveText('La ventana');
	await expect(paper.getByText(/^1 of \d+$/)).toHaveCount(1);
	// Dark letters on something light, with the dark app around it.
	const brightness = (selector: string, property: 'color' | 'backgroundColor') =>
		page.locator(selector).first().evaluate((element, name) => {
			const [red = 0, green = 0, blue = 0] = getComputedStyle(element)[name].match(/[\d.]+/g)?.map(Number) ?? [];
			return red + green + blue;
		}, property);
	expect(await brightness('.paper', 'backgroundColor')).toBeGreaterThan(600);
	expect(await brightness('.paper .word', 'color')).toBeLessThan(200);
	expect(await brightness('body', 'backgroundColor')).toBeLessThan(100);

	const mark = page.locator('.text > i');
	await expect(mark).toBeHidden();
	const player = page.getByRole('region', { name: 'Player' });
	/** The words the mark has been on. */
	await page.evaluate(() => {
		const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
		const step = () => {
			requestAnimationFrame(step);
			const box = document.querySelector<HTMLElement>('.text > i:not([hidden])')?.getBoundingClientRect();
			if (!box?.width) return;
			const on = [...document.querySelectorAll('.text .word')].find((word) => {
				const { left, top, height } = word.getBoundingClientRect();
				return Math.abs(left - box.left) < 2 && Math.abs(top - box.top) < height / 2;
			});
			if (on?.textContent && seen.at(-1) !== on.textContent) seen.push(on.textContent);
		};
		step();
	});
	await player.getByRole('button', { name: 'Play', exact: true }).tap();
	const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
	await expect.poll(async () => (await seen()).length).toBeGreaterThan(8);
	// Nobody hears of it who has the page read to them.
	await expect(mark).toHaveAttribute('aria-hidden', 'true');
	const order = [...new Set(await seen())].map((word) => line.indexOf(word));
	expect(order.filter((place) => place >= 0).length).toBeGreaterThan(3);
	await expectComfortable(page);
	// Tapping a word stops the voice and explains it, as ever.
	await page.locator('.word').getByText('gato', { exact: true }).first().tap();
	await expect(page.getByRole('region', { name: 'Marked text' }).getByText('el gato')).toBeVisible();
	await expect(mark).toBeHidden();
	await page.getByRole('region', { name: 'Marked text' }).getByRole('button', { name: 'Close' }).tap();

	const last = Number(/of (\d+)/.exec(await paper.locator('footer').innerText())?.[1]);
	await expect(paper.getByRole('img', { name: 'The end' })).toHaveCount(0);
	await page.goto(`${page.url().replace(/\?.*/, '')}?page=${last}`);
	await expect(paper.getByRole('img', { name: 'The end' })).toBeVisible();
	await expectComfortable(page);
});

test('a link that does not open', async ({ page }) => {
	await setUp(page);
	await page.goto('/reading/own');
	const field = page.getByLabel('Paste a text or a link');
	await expect(page.getByRole('button', { name: 'Open it' })).toBeVisible();
	// Nobody gets into the network of the server.
	await field.fill('http://127.0.0.1/news/1');
	await page.getByRole('button', { name: 'Fetch the text' }).tap();
	await expect(page.getByText('does not lead to a page on the web')).toBeInViewport();
	await expect(field).toHaveValue('http://127.0.0.1/news/1');
	await expectComfortable(page);
	// The way that always works is still there.
	await field.fill('El gato mira por la ventana.');
	await page.getByRole('button', { name: 'Open it' }).tap();
	await expect(page.locator('.word').getByText('gato')).toBeVisible();
});

test('a text after a file that was refused', async ({ page }) => {
	await setUp(page);
	await page.goto('/reading/own');
	const file = page.getByLabel('A PDF, photos or a text file');
	await file.setInputFiles({ name: 'a.docx', mimeType: '', buffer: Buffer.from('PK\0\0') });
	await expect(page.getByRole('alert')).toContainText('not a text');
	await expectComfortable(page);
	await page.getByLabel('Paste a text or a link').fill('El gato mira.');
	await page.getByRole('button', { name: 'Open it' }).tap();
	await expect(page.locator('.word').getByText('gato')).toBeVisible();
});

test('a conversation to read', async ({ page }) => {
	await setUp(page);
	await page.goto('/reading/own');
	const lines = ['El gato mira.', 'Ana: Hola, Luis. ¿Y el gato?', 'Luis: El gato mira.', 'Ana: Ya.'];
	await page.getByLabel('Paste a text or a link').fill(lines.join('\n'));
	await page.getByRole('button', { name: 'Open it' }).tap();
	const turns = page.locator('.text .turn');
	await expect(turns).toHaveCount(3);
	const [ana, luis] = [await turns.nth(0).boundingBox(), await turns.nth(1).boundingBox()];
	expect(ana?.x).toBeLessThan(luis?.x ?? 0);
	expect((luis?.x ?? 0) + (luis?.width ?? 0)).toBeGreaterThan((ana?.x ?? 0) + (ana?.width ?? 0));
	await expectComfortable(page);

	const sheet = page.getByRole('region', { name: 'Marked text' });
	await turns.nth(1).getByText('gato').tap();
	await expect(page.locator('.word.marked')).toHaveText(['gato']);
	// Without who says it.
	await sheet.getByRole('button', { name: 'Whole sentence' }).tap();
	await expect(sheet.getByText('El gato mira.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Close' }).tap();
	// Marking goes across the names, and ends where the finger does.
	await page.evaluate(() => {
		const word = (turn: number, text: string) =>
			[...(document.querySelectorAll('.turn')[turn]?.querySelectorAll('.word') ?? [])].find(
				({ textContent }) => textContent === text
			)?.firstChild;
		const [from, to] = [word(0, 'gato'), word(1, 'El')];
		if (from && to) getSelection()?.setBaseAndExtent(from, 1, to, 1);
	});
	await expect(page.locator('.word.marked')).toHaveText(['gato', 'Luis', 'El']);
	await sheet.getByRole('button', { name: 'Close' }).tap();

	// Every one of them stands out once the word is saved, unless somebody would rather just read.
	await turns.nth(1).getByText('gato').tap();
	await sheet.getByRole('button', { name: 'Save' }).tap();
	const learning = page.locator('.word.learning');
	await expect(learning).toHaveText(['gato', 'gato', 'gato']);
	await sheet.getByRole('button', { name: 'Close' }).tap();
	const more = page.getByRole('main').locator('summary', { has: page.locator('svg') }).first();
	await more.tap();
	await page.getByRole('button', { name: 'Don’t mark my words' }).tap();
	await expect(learning).toHaveCount(0);
	await page.reload();
	await expect(turns).toHaveCount(3);
	await expect(learning).toHaveCount(0);
	await more.tap();
	await page.getByRole('button', { name: 'Mark my words', exact: true }).tap();
	await expect(learning).toHaveCount(3);
});

test('reading with the keyboard', async ({ page }) => {
	await setUp(page);
	await page.goto('/reading/own');
	await page.getByLabel('Paste a text or a link').fill('El gato mira. Ana se dio cuenta.');
	await page.getByRole('button', { name: 'Open it' }).tap();
	const reachable = page.locator('.text [tabindex="0"]');
	await expect(reachable).toHaveText('El');
	await reachable.focus();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Shift+ArrowRight');
	await expect(page.locator('.word.marked')).toHaveText(['gato', 'mira']);
	await page.keyboard.press('Enter');
	const sheet = page.getByRole('region', { name: 'Marked text' });
	// Also once it is explained.
	await expect(sheet.getByText('meaning of gato mira')).toBeVisible();
	await expect(sheet.getByText('base gato mira')).toBeFocused();
	await sheet.getByRole('button', { name: 'Save' }).press('Enter');
	await expect(sheet.getByRole('link', { name: 'Saved' })).toBeFocused();
	await sheet.getByRole('button', { name: 'Whole sentence' }).press('Enter');
	await expect(sheet.getByText('El gato mira.')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(sheet).toHaveCount(0);
	await expect(reachable).toBeFocused();
});

async function typeAnswers(page: Page) {
	await page.goto('/settings/practice');
	await page.getByRole('radio', { name: 'Type them' }).check();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
}

/** Selects the last word in bold. What the teacher writes is drawn anew until it is all there. */
async function selectWord(page: Page) {
	const bar = page.getByRole('toolbar');
	await expect(async () => {
		await page.evaluate(() => {
			const word = [...document.querySelectorAll('[data-message] strong')].at(-1);
			if (word) getSelection()?.selectAllChildren(word);
		});
		await expect(bar).toBeVisible({ timeout: 1000 });
	}).toPass();
	return bar;
}

/** From the card on top to the first question, without waiting for the end of the recording. */
async function startListening(page: Page) {
	await page.goto('/listening');
	await expectComfortable(page);
	const listen = page.getByRole('main').getByRole('button', { name: 'Listen', exact: true });
	await listen.tap();
	await page.waitForURL(/\/listening\/[\da-f-]{36}$/);
	await expect(page.getByRole('heading', { name: 'Una mesa' })).toBeVisible();
	await listen.tap();
	await page.getByRole('link', { name: 'Go to the questions' }).tap();
	await expect(page.getByText('What does Ana want?')).toBeVisible();
}

async function goOn(page: Page) {
	await page.locator('a[data-main]').tap();
}

/** Answers, and goes on this long after the answer is there, in milliseconds. */
async function answerAndGoOn(page: Page, delay: number) {
	const number = page.locator('.exercise input[name=number]').first();
	const before = await number.inputValue();
	await page.evaluate(async (delay) => {
		const next = () => document.querySelector<HTMLElement>('a[data-main]');
		const isThere = new Promise<void>((resolve) => {
			new MutationObserver((_, observer) => {
				if (!next()) return;
				observer.disconnect();
				resolve();
			}).observe(document.body, { childList: true, subtree: true });
		});
		document.querySelector<HTMLElement>('button[name=skip]')?.click();
		await isThere;
		if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
		next()?.click();
	}, delay);
	await expect(number).not.toHaveValue(before);
}

/** A beginner on the path is not asked to fill in forms. Without it there is every kind of question. */
async function leaveThePath(page: Page) {
	await page.goto('/settings/path');
	const off = page.getByRole('button', { name: /^Off/ });
	const saved = page.waitForResponse((response) => response.request().method() === 'POST');
	await off.tap();
	await saved;
	await expect(off).toHaveAttribute('aria-pressed', 'true');
}

/** Whether something can be seen and tapped in the middle, and nothing lies over it. */
const isInReach = (locator: Locator) =>
	locator.evaluate((element) => {
		const { x, y, width, height } = element.getBoundingClientRect();
		const [middle, center] = [x + width / 2, y + height / 2];
		const top = document.elementFromPoint(middle, center);
		return center > 0 && center < innerHeight && (element.contains(top) || top?.contains(element));
	});

test('listening to something and answering', async ({ page }) => {
	await setUp(page);
	await leaveThePath(page);
	await typeAnswers(page);
	await startListening(page);
	const go = (name: string) => page.getByRole('button', { name, exact: true }).tap();
	const next = page.locator('a[data-main]');
	/** What came of it is in sight, and so is the way on. */
	const isAnswered = async (verdict: string) => {
		const said = page.getByRole('status').getByText(verdict);
		await expect(said).toBeInViewport();
		// The buttons and the player must not lie over it.
		const isOnTop = (element: Element) => {
			const { x, y, height } = element.getBoundingClientRect();
			return document.elementFromPoint(x + 5, y + height / 2) === element;
		};
		await expect.poll(() => said.evaluate(isOnTop)).toBe(true);
		await expect(next).toBeInViewport({ ratio: 0.9 });
		await expectComfortable(page);
	};

	await page.getByRole('radio', { name: 'A table' }).tap();
	await go('Check');
	await isAnswered('Right');
	await goOn(page);
	// The key at the end of the keyboard goes to the next field, and only then sends the answer.
	await page.getByLabel('Time').fill('9');
	await page.getByLabel('Time').press('Enter');
	await expect(page.getByLabel('People')).toBeFocused();
	await expect(next).toHaveCount(0);
	await page.getByLabel('People').fill('4');
	await expectComfortable(page);
	await go('Check');
	await isAnswered('Right');
	await goOn(page);
	await page.getByLabel('Word 1').fill('mesa');
	// An answer with a gap left goes to the gap.
	await go('Check');
	await expect(page.getByLabel('Word 2')).toBeFocused();
	await page.getByLabel('Word 2').fill('ventana');
	await expectComfortable(page);
	await go('Check');
	await isAnswered('Right');
	await goOn(page);
	await page.getByLabel('What you hear').fill('claro no hay problema');
	await go('Check');
	await isAnswered('Not quite');
	await goOn(page);
	// One that the app has made itself from another line.
	await page.getByLabel('What you hear').fill('perfecto y mi hermano viene más tarde');
	await go('Check');
	await isAnswered('Right');
	await goOn(page);
	await go('I don’t know');
	await expect(next).toHaveText('Read along');
	await goOn(page);
	await expect(page.getByText('4 of 6 right.')).toBeVisible();
	await expect(page.getByText('Restaurante Sol, buenas tardes.')).toBeVisible();
	await expect(page.getByRole('link', { name: 'You missed this one' })).toHaveCount(2);
	await page.getByLabel('Meaning and words').first().tap();
	await expect(page.getByText('meaning of line 1')).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'Done', exact: true }).tap();
	await expect(page.getByRole('heading', { name: '4 of 6 right' })).toBeVisible();
	await page.getByRole('button', { name: 'problema' }).tap();
	await expect(page.getByRole('button', { name: 'problema' })).toHaveClass(/done/);
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Another recording' }).tap();
	await expect(page.getByRole('heading', { name: 'Otra mesa' })).toBeVisible();
});

test('a recording leads from one step to the next', async ({ page }) => {
	await setUp(page);
	await page.goto('/listening');
	await page.getByRole('link', { name: /^A story/ }).tap();
	const sheet = page.getByRole('dialog', { name: 'A story' });
	await expectComfortable(page);
	await sheet.getByRole('radio', { name: /^Medium/ }).check();
	await sheet.getByRole('button', { name: 'Make it' }).tap();
	const line = Buffer.from(writeWav(new Float32Array(0.2 * RATE)));
	await page.route('**/sound/*', (route) => route.fulfill({ body: line, contentType: 'audio/wav' }));
	const now = page.getByRole('list', { name: 'Steps' }).locator('[aria-current]');
	await expect(now).toHaveText(/Listen/);
	await expect(page.getByText('Just listen. The questions come after it.')).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Listen', exact: true }).tap();
	await expect(page.getByRole('heading', { name: 'Just listen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Pause' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	// Nobody has to press anything at the end.
	await expect(page.getByText('Now the questions.')).toBeVisible();
	await expect(now).toHaveText(/Questions/);
	const player = page.getByRole('region', { name: 'Player' });
	await expect(player).toHaveCount(0);

	// Only what the question is about: the first three lines.
	const heard = new Set<string>();
	page.on('request', (request) => {
		const [, number] = /\/sound\/(\d+)$/.exec(request.url()) ?? [];
		if (number) heard.add(number);
	});
	const part = page.getByRole('button', { name: 'Hear that part again' });
	await part.tap();
	await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
	await expect(part).toBeVisible();
	expect([...heard].filter((number) => Number(number) > 2)).toEqual([]);

	// Later they go on where they have stopped.
	const here = page.url().replace(/\?.*/, '');
	await page.goto(here);
	await expect(page.getByText('You had heard it once.')).toBeVisible();
	await page.getByRole('link', { name: 'Hear it again' }).tap();
	await expect(page.getByRole('heading', { name: 'Just listen' })).toBeVisible();
	await expect(page.getByText('Question 1 of')).toBeVisible();

	// Without the sound there is the text, and then it plays by itself.
	await page.getByLabel('This recording').tap();
	await page.getByRole('button', { name: 'Read it instead' }).tap();
	await expect(now).toHaveText(/Read along/);
	await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible();
	await expectComfortable(page);
});

test('listening and tapping the answers', async ({ page }) => {
	await setUp(page);
	await startListening(page);
	await page.getByRole('radio', { name: 'A table' }).tap();
	await page.getByRole('button', { name: 'Check' }).tap();
	await goOn(page);
	const bank = page.getByRole('group', { name: 'Words' });
	await bank.getByRole('button', { name: 'mesas' }).tap();
	await page.getByRole('button', { name: 'Word 1: mesas' }).tap();
	await bank.getByRole('button', { name: 'mesa', exact: true }).tap();
	await bank.getByRole('button', { name: 'ventana' }).tap();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Check' }).tap();
	await goOn(page);
	await expect(page.getByRole('heading', { name: 'Dictation' })).toBeVisible();
	for (const word of ['claro', 'no', 'hay', 'problema'])
		await bank.getByRole('button', { name: word, exact: true }).tap();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Check' }).tap();
	await expect(page.getByRole('status').getByText(/^(Right|Not quite)(, but.*)?$/)).toBeVisible();
});

test('answering with the keyboard open, and with little room', async ({ page }) => {
	await setUp(page);
	await leaveThePath(page);
	await typeAnswers(page);
	const { width = 0, height = 0 } = page.viewportSize() ?? {};
	/** The keyboard takes the lower half, and the browser scrolls to the field. */
	const isWritable = async (field: Locator) => {
		await field.tap();
		await page.setViewportSize({ width, height: Math.min(440, height - 200) });
		await field.evaluate((element) => element.scrollIntoView({ block: 'nearest' }));
		await expect.poll(() => isInReach(field)).toBe(true);
		await page.setViewportSize({ width, height });
	};
	await fillTheGap(page);
	await isWritable(page.getByRole('textbox').first());

	await startListening(page);
	for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
		await page.setViewportSize(size);
		await expect.poll(() => isInReach(page.getByText('What does Ana want?'))).toBe(true);
		await expect.poll(() => isInReach(page.locator('fieldset label').first())).toBe(true);
	}
	await page.setViewportSize({ width, height });
	await page.getByRole('button', { name: 'I don’t know' }).tap();
	await goOn(page);
	await isWritable(page.getByLabel('Time'));
	await isWritable(page.getByLabel('People'));
});

test('two quick taps on the button', async ({ page }) => {
	await setUp(page);
	await fillTheGap(page);
	await page.locator('[data-key]').first().tap();
	const verdict = page.getByRole('status').getByText(/^(Right|Not quite)(, but.*)?$/);
	// Several, as nobody knows when the answer comes.
	await page.locator('[data-main]').evaluate(async (button: HTMLElement) => {
		const { x, y, width, height } = button.getBoundingClientRect();
		for (let taps = 0; taps < 7; taps++) {
			const under = document.elementFromPoint(x + width / 2, y + height / 2);
			under?.closest<HTMLElement>('a, button')?.click();
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	});
	await expect(verdict).toBeVisible();
	await page.waitForTimeout(500);
	await expect(verdict).toBeVisible();
	await goOn(page);
	await expect(verdict).toHaveCount(0);
});

test('going on right after an answer', async ({ page }) => {
	await setUp(page);
	await fillTheGap(page);
	await expect(page.locator('.exercise')).toBeVisible();
	for (const delay of [0, 150, 400]) await answerAndGoOn(page, delay);
	await startListening(page);
	for (const delay of [0, 150, 400]) await answerAndGoOn(page, delay);
});

test('an answer while a recording plays', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/listening');
	await page.getByLabel('Key', { exact: true }).first().fill('sk_test_0123456789abcdef');
	await page.getByRole('button', { name: 'Connect' }).first().tap();
	await expect(page.getByText('Connected', { exact: true }).first()).toBeVisible();
	await startListening(page);
	// The page takes longer to come than a line to be over, and after each the app asks how the voices are.
	const line = Buffer.from(writeWav(new Float32Array(1.2 * RATE)));
	await page.route('**/sound/*', (route) => route.fulfill({ body: line, contentType: 'audio/wav' }));
	await page.route(/__data\.json/, async (route) => {
		const response = await route.fetch();
		await new Promise((resolve) => setTimeout(resolve, 1800));
		await route.fulfill({ response });
	});
	await page.getByRole('button', { name: 'Hear that part again' }).tap();
	// The first line is over, and the news about it are on their way.
	await page.waitForRequest(/__data\.json/);
	await page.getByRole('button', { name: 'I don’t know' }).tap();
	await expect(page.locator('a[data-main]')).toBeVisible();
	await page.unroute(/__data\.json/);
	await page.waitForTimeout(400);
	await goOn(page);
	for (const delay of [0, 150]) {
		await page.getByRole('button', { name: 'Hear the line' }).tap();
		await answerAndGoOn(page, delay);
	}
});

test('something to read while it is being written', async ({ page }) => {
	await setUp(page);
	const failed: string[] = [];
	page.on('pageerror', ({ message }) => failed.push(message));
	await page.goto('/settings/claude');
	await page.getByLabel('Everything else').fill('some-seconds');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved')).toBeVisible();
	await startRound(page, 'A topic or a rule', 'Food');
	const note = page.getByRole('complementary', { name: 'Meanwhile' });
	await expect(note).toHaveText(/palabra1 is a word/);
	await expect(page.getByRole('heading', { name: 'On it: 8 exercises' })).toBeInViewport();
	await expectComfortable(page);
	await note.getByRole('button', { name: 'Another one' }).tap();
	await expect(note).toHaveText(/palabra2 is a word/);
	// There was no time to read it, so it stays where it is until they go on.
	const before = await note.boundingBox();
	await expect(page.locator('.exercise')).toBeVisible();
	await expect(note).toBeInViewport({ ratio: 1 });
	expect((await note.boundingBox())?.x).toBe(before?.x);
	await expectComfortable(page);
	await page.locator('[data-key]').first().tap();
	await page.locator('[data-main]').tap();
	await expect(note).toBeVisible();
	await goOn(page);
	await expect(note).toHaveCount(0);
	expect(failed).toEqual([]);
});

test('leaving while something is being made', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/claude');
	await page.getByLabel('Everything else').fill('some-seconds');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved')).toBeVisible();
	const main = page.getByRole('main');
	const above = page.locator('.news');
	const practice = page.getByRole('navigation').getByRole('link', { name: 'Practice' });

	// The question stands over the place, and goes back to it.
	await page.goto('/practice');
	await expectComfortable(page);
	await page.getByRole('link', { name: /^A topic or a rule/ }).tap();
	const sheet = page.getByRole('dialog', { name: 'A topic or a rule' });
	await expect(sheet).toBeVisible();
	await expectComfortable(page);
	await sheet.getByRole('link', { name: 'Close' }).tap();
	await expect(sheet).toHaveCount(0);
	await expect(page).toHaveURL(/\/practice$/);
	await page.getByRole('link', { name: /^A topic or a rule/ }).tap();
	await sheet.getByRole('button', { name: 'Food' }).tap();
	await expect(sheet.getByRole('textbox')).toHaveValue('Food');
	await sheet.getByRole('radio', { name: /^5/ }).check();
	const make = sheet.getByRole('button', { name: 'Make 5 exercises' });
	await expect(make).toBeInViewport({ ratio: 1 });
	await make.tap();

	await expect(page.getByRole('heading', { name: 'On it: 5 exercises' })).toBeVisible();
	await expect(main.getByText('You can leave this page, I will tell you.')).toBeInViewport();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'Back to Practice' }).tap();
	await expect(main.getByText('5 exercises: Food')).toBeInViewport();
	await expect(main.getByText('You can leave this page.')).toBeVisible();
	await expectComfortable(page);

	// Wherever they are, they are told. Not where it stands anyway.
	await page.getByRole('link', { name: 'Words', exact: true }).tap();
	await expect(above).toBeEmpty();
	await expect(above.getByText('Ready')).toBeInViewport({ timeout: 15_000 });
	await expect(practice).toHaveAccessibleName(/something is ready/);
	await expectComfortable(page);
	await practice.tap();
	await expect(main.getByText('Ready')).toBeVisible();
	await expect(above).toBeEmpty();
	await page.getByRole('link', { name: 'Today', exact: true }).tap();
	await page.waitForURL('**/today');
	await expect(above).toBeEmpty();
	await main.getByRole('link', { name: /^Ready/ }).tap();
	await expect(page.getByText('1 of 5')).toBeVisible();

	// It is not new any more, and still there.
	await main.getByRole('link', { name: 'Today' }).tap();
	await expect(main.getByText('Ready')).toHaveCount(0);
	await practice.tap();
	await expect(main.getByRole('link', { name: /^Food Ready/ })).toBeVisible();
	await expect(practice).not.toHaveAccessibleName(/ready/);

	// What could not be made says so, and can be tried again from there.
	await page.goto('/settings/claude');
	await page.getByLabel('Everything else').fill('crash');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved')).toBeVisible();
	await startRound(page, 'A topic or a rule', 'Colours');
	await expect(page.getByRole('heading', { name: 'The exercises could not be made' })).toBeVisible();
	await page.goto('/words');
	await expect(above.getByText('The exercises could not be made.')).toBeInViewport();
	await expectComfortable(page);
	await above.getByRole('button', { name: 'Delete' }).tap();
	await expect(above).toBeEmpty();
	await expect(page).toHaveURL(/\/words$/);
});

test('listening while the rest is written', async ({ page }) => {
	await setUp(page);
	await page.goto('/listening');
	await page.getByRole('link', { name: /^You name it/ }).tap();
	const sheet = page.getByRole('dialog', { name: 'You name it' });
	await sheet.getByRole('textbox').fill('slowly');
	await sheet.getByRole('button', { name: 'Make it' }).tap();
	// The address of a line does not tell what it says.
	const sound = page.waitForResponse((response) => /\/sound\/\d+$/.test(response.url()));
	await page.getByRole('button', { name: 'Listen', exact: true }).tap();
	expect((await sound).ok()).toBe(true);
	await page.getByRole('link', { name: 'Go to the questions' }).tap();
	await expect(page.getByText('The questions are nearly there.')).toBeVisible();
	await expectComfortable(page);
	await expect(page.getByText('What does Ana want?')).toBeVisible();
});

test('listening', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/listening');
	await expectComfortable(page);
	const sounds: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/voice/')) sounds.push(request.url());
	});
	const listen = page.getByRole('button', { name: /^Listen: Toma/ });
	await listen.tap();
	await expect.poll(() => sounds.length).toBeGreaterThan(0);
	expect(sounds[0]).toMatch(/\/voice\/es\/woman\?text=Toma/);
	// The sound is short, and then it can be heard again.
	await expect(listen).toBeVisible();
	await page.getByRole('radio', { name: '0.8×' }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('radio', { name: '0.8×' })).toBeChecked();
});

test('voices of ElevenLabs', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/listening');
	const connect = async (key: string, button: string) => {
		await page.getByLabel('Key', { exact: true }).fill(key);
		await page.getByRole('button', { name: button }).tap();
	};
	await connect('sk_test_unknown_key', 'Connect');
	await expect(page.getByText('ElevenLabs does not know this key.')).toBeVisible();
	await connect('sk_test_0123456789abcdef', 'Connect');
	// What there is to choose now is in sight, and the focus is where it begins.
	const connected = page.getByText('Connected', { exact: true });
	await expect(connected.locator('..')).toBeFocused();
	await expect(connected).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole('radio', { name: 'Best' }).locator('..')).toBeInViewport({ ratio: 0.9 });
	await page.getByLabel('Woman', { exact: true }).selectOption({ label: 'Marta (accent)' });
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await expectComfortable(page);
	const sound = page.waitForRequest(/\/voice\/es\/woman\?.*as=Marta/);
	await page.getByRole('button', { name: 'Listen: Woman, Marta' }).tap();
	await sound;
	await page.reload();
	await expect(page.getByLabel('Woman', { exact: true })).toHaveValue('Marta0000000000');

	await page.getByText('Use another key').tap();
	await expectComfortable(page);
	await connect('sk_test_no_credits_', 'Replace');
	await expect(page.getByLabel('Key', { exact: true })).toHaveValue('');
	// Until then the page is about the old key.
	await expect(page.getByRole('button', { name: 'Replace' })).toBeVisible();
	// Why it cannot be heard is said at once, and what was picked stays.
	// What was saved just before must not bring the page back as it was, and leave it at that.
	const { promise: isOver, resolve: goOn } = Promise.withResolvers<void>();
	const saved = page.waitForRequest(/__data\.json/);
	await page.route(/__data\.json/, async (route) => {
		const response = await route.fetch();
		await isOver;
		await route.fulfill({ response });
	});
	await page.getByLabel('Woman', { exact: true }).selectOption('Lucía');
	await saved;
	await page.waitForTimeout(300);
	const refused = page.waitForResponse(/as=Pablo/);
	await page.getByRole('button', { name: 'Listen: Man, Pablo' }).tap();
	await refused;
	await page.waitForTimeout(300);
	goOn();
	await expect(page.getByText(/credits for your key are used up/)).toBeVisible();
	await page.unroute(/__data\.json/);
	await expect(page.getByLabel('Woman', { exact: true })).toHaveValue('Lucia0000000000');
	await page.goto('/words');
	const notice = page.getByRole('status').filter({ hasText: 'used up' });
	await expect(notice).toBeVisible();
	await expectComfortable(page);
	expect(await isInReach(page.getByRole('heading', { name: 'Words', exact: true }))).toBe(true);
	expect(await isInReach(page.getByRole('main').getByLabel('Settings for Words'))).toBe(true);
	await notice.getByRole('button', { name: 'Close' }).tap();
	await expect(page.getByText(/used up/)).toHaveCount(0);
	await expect(page).toHaveURL(/\/words$/);

	await page.goto('/settings/listening');
	await page.getByText('Remove the key').tap();
	await page.getByRole('button', { name: 'Remove for good' }).tap();
	await expect(page.getByRole('button', { name: 'Connect' })).toBeVisible();
});

test('who listens to pronunciation', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings/listening');
	const section = page.getByRole('region', { name: 'Pronunciation' });
	const connect = async (key: string) => {
		await page.getByLabel('Region').selectOption('North Europe');
		await page.getByLabel('Azure key', { exact: true }).fill(key.padEnd(32, '0'));
		await section.getByRole('button', { name: 'Connect' }).tap();
	};
	await page.getByText('Have Azure listen').tap();
	await expectComfortable(page);
	await connect('testunknown');
	await expect(page.getByText('Azure does not know this key in this region.')).toBeVisible();
	await expect(page.getByLabel('Region')).toHaveValue('northeurope');
	await connect('testgood');
	await expect(page.getByText('Connected to Azure')).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole('radio', { name: 'Azure' })).toBeChecked();
	await page.getByLabel('Limit in minutes a month').fill('90');
	await page.getByText('Use another key').tap();
	await expectComfortable(page);
	await section.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await page.getByRole('radio', { name: 'Off' }).tap();
	await expect(page.getByLabel('Limit in minutes a month')).toHaveCount(0);
	await page.getByText('Remove the key').tap();
	await page.getByRole('button', { name: 'Remove for good' }).tap();
	await expect(page.getByText('Have Azure listen')).toBeVisible();
});

/** Headless browsers have no microphone. This one hums, unless it is to be refused. */
const hum = () => {
	const getUserMedia = async () => {
		if (localStorage.getItem('refused')) throw new DOMException('', 'NotAllowedError');
		const context = new AudioContext();
		await context.resume();
		const [tone, volume] = [context.createOscillator(), context.createGain()];
		const microphone = context.createMediaStreamDestination();
		// Somebody can stop speaking.
		const speak = () => (volume.gain.value = localStorage.getItem('hushed') ? 0.002 : 0.3);
		setInterval(speak, 50);
		speak();
		tone.connect(volume).connect(microphone);
		tone.start();
		return microphone.stream;
	};
	Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });

	// WebKit on Linux has nothing that records. This hums for half a second.
	if ('MediaRecorder' in window) return;
	type Fake = Pick<MediaRecorder, 'start' | 'stop'> & {
		state: RecordingState;
		ondataavailable?: (event: { data: Blob }) => void;
		onstop?: () => void;
	};
	function Recorder(): Fake {
		const recorder: Fake = {
			state: 'inactive',
			start: () => void (recorder.state = 'recording'),
			stop() {
				recorder.state = 'inactive';
				setTimeout(() => {
					recorder.ondataavailable?.({ data: humming() });
					recorder.onstop?.();
				});
			}
		};
		return recorder;
	}
	/** A WAV: one channel with 16,000 samples of 16 bits a second. */
	function humming() {
		const wav = new DataView(new ArrayBuffer(44 + 16_000));
		const text = (at: number, letters: string) =>
			[...letters].forEach((letter, index) => wav.setUint8(at + index, letter.charCodeAt(0)));
		text(0, 'RIFF');
		wav.setUint32(4, wav.byteLength - 8, true);
		text(8, 'WAVEfmt ');
		wav.setUint32(16, 16, true);
		wav.setUint16(20, 1, true);
		wav.setUint16(22, 1, true);
		wav.setUint32(24, 16_000, true);
		wav.setUint32(28, 32_000, true);
		wav.setUint16(32, 2, true);
		wav.setUint16(34, 16, true);
		text(36, 'data');
		wav.setUint32(40, wav.byteLength - 44, true);
		for (let at = 0; at < 8000; at++) wav.setInt16(44 + at * 2, Math.sin(at / 6) * 9000, true);
		return new Blob([wav]);
	}
	Object.defineProperty(window, 'MediaRecorder', { value: Recorder });
};

/** Somebody with a microphone and with Azure to listen to them. */
async function setUpToSpeak(page: Page) {
	await page.addInitScript(hum);
	await setUp(page);
	await page.goto('/practice');
	await expect(page.getByRole('link', { name: 'Fill the gap' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Say it aloud' })).toHaveCount(0);
	await page.goto('/settings/listening');
	await page.getByText('Have Azure listen').tap();
	await page.getByLabel('Azure key', { exact: true }).fill('testgood'.padEnd(32, '0'));
	await page.getByRole('region', { name: 'Pronunciation' }).getByRole('button', { name: 'Connect' }).tap();
	await expect(page.getByRole('radio', { name: 'Azure' })).toBeChecked();
}

async function sayIt(page: Page) {
	await page.getByRole('button', { name: 'Say it', exact: true }).tap();
	const done = page.getByRole('button', { name: 'Done', exact: true });
	await expect(done).toBeInViewport({ ratio: 1 });
	await page.waitForTimeout(700);
	await done.tap();
}

test('saying a word and its example', async ({ page }) => {
	await setUpToSpeak(page);
	await page.goto('/words/new');
	await page.getByLabel('What about?').fill('food');
	await page.getByRole('button', { name: /^Choose \d+ words$/ }).tap();
	await page.getByRole('button', { name: 'Save' }).tap();
	const answer = page.getByRole('button', { name: 'Show answer' });
	await expect(answer).toBeVisible();
	// The other side is still to be guessed.
	await expect(page.getByRole('button', { name: /^Say it/ })).toHaveCount(0);
	await answer.tap();
	await expectComfortable(page);

	const example = page.getByRole('button', { name: 'Say it: Aquí está la palabra1.' });
	const sheet = page.getByRole('dialog', { name: 'Say it' });
	await example.tap();
	await expect(sheet).toBeVisible();
	await expectComfortable(page);
	await sayIt(page);
	await expect(sheet.locator('.said mark')).toHaveText('está');
	await expect(sheet.locator('li mark')).toHaveText('s');
	await expect(sheet.getByText('está: s was off')).toBeVisible();
	await expectComfortable(page);
	await sheet.getByRole('button', { name: 'How do I say it?' }).tap();
	await expect(sheet.getByText('Roll your tongue in está.')).toBeVisible();
	await sheet.getByRole('button', { name: 'Hear yourself' }).tap();
	await expect(sheet.getByRole('button', { name: 'Hear yourself' })).toBeVisible();
	await sheet.getByRole('button', { name: 'I said it right' }).tap();
	await expect(sheet.locator('mark')).toHaveCount(0);
	await sayIt(page);
	await expect(sheet.getByText('Nothing to correct.')).toBeVisible();

	// The keys that rate a card do nothing in here, and Escape ends a recording first.
	await page.keyboard.press('3');
	const microphone = sheet.getByRole('button', { name: 'Say it', exact: true });
	await microphone.press('Enter');
	const done = sheet.getByRole('button', { name: 'Done', exact: true });
	await expect(done).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(done).toHaveCount(0);
	await expect(sheet).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(sheet).toHaveCount(0);
	await expect(example).toBeFocused();
	await expect(page.getByRole('button', { name: /^Good/ })).toBeVisible();
});

test('exercises to say aloud', async ({ page }) => {
	await setUpToSpeak(page);
	await startRound(page, 'Say it aloud');
	await expect(page.getByText(/^1 of/)).toBeVisible();
	await expectComfortable(page);
	await sayIt(page);
	await expect(page.getByText('Nothing to correct.')).toBeAttached();
	const next = page.getByRole('link', { name: 'Next' });
	await expect(next).toBeInViewport({ ratio: 1 });
	// The buttons at the bottom cover nothing of it.
	const again = await page.getByRole('button', { name: 'Say it again' }).boundingBox();
	expect((again?.y ?? 0) + (again?.height ?? 0)).toBeLessThan((await next.boundingBox())?.y ?? 0);
	await expectComfortable(page);
	await goOn(page);
	await expect(page.getByText(/^2 of/)).toBeVisible();
	// The whole of it with one key.
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
	await page.waitForTimeout(700);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('link', { name: 'Next' })).toBeVisible();

	// Without a microphone nothing is wrong, and one can go on without talking.
	await goOn(page);
	await expect(page.getByText(/^3 of/)).toBeVisible();
	await page.evaluate(() => localStorage.setItem('refused', '1'));
	await page.getByRole('button', { name: 'Say it', exact: true }).tap();
	await expect(page.getByRole('alert')).toContainText('microphone');
	await expect(page.getByText(/^3 of/)).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Can’t talk now' }).tap();
	await expect(page.getByRole('heading', { name: 'All correct' })).toBeVisible();
	await expectComfortable(page);
});

test('a sound goes on when the page gets its data again', async ({ page }) => {
	await setUpToSpeak(page);
	await page.goto('/settings/listening');
	await page.getByLabel('Key', { exact: true }).first().fill('sk_test_0123456789abcdef');
	await page.getByRole('button', { name: 'Connect' }).first().tap();
	await expect(page.getByText('Connected', { exact: true }).first()).toBeVisible();
	const long = Buffer.from(writeWav(new Float32Array(5 * RATE).map((_, at) => Math.sin(at / 6) / 4)));
	await page.route('**/voice/es/**', (route) => route.fulfill({ body: long, contentType: 'audio/wav' }));
	await startRound(page, 'Say it aloud');
	await expect(page.getByText(/^1 of/)).toBeVisible();
	// As it does with voices of ElevenLabs, soon after one has begun.
	const news = page.waitForResponse(/__data\.json/);
	await page.getByRole('button', { name: /^Listen/ }).first().tap();
	const stop = page.getByRole('button', { name: 'Stop', exact: true });
	await expect(stop).toBeVisible();
	await news;
	await page.waitForTimeout(500);
	await expect(stop).toBeVisible();
});

test('a round of exercises', async ({ page }) => {
	// Every answer is looked at for a moment.
	test.slow();
	await setUp(page);
	await typeAnswers(page);
	await page.goto('/practice');
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Start 8 exercises' }).tap();
	const main = page.locator('[data-main]');
	const field = page.getByRole('textbox').first();
	const isOver = page.getByRole('heading', { name: 'What went wrong' });
	for (let answers = 0; answers < 20; answers++) {
		await expect(main.or(isOver).first()).toBeVisible();
		if (await isOver.isVisible()) break;
		// On a low screen it comes after the exercise.
		await main.scrollIntoViewIfNeeded();
		await expectComfortable(page);
		if (await field.isVisible()) {
			await field.fill('mal');
			await page.getByRole('button', { name: 'á', exact: true }).tap();
			await expect(field).toHaveValue('malá');
		} else await page.locator('[data-key]').first().tap();
		const { y = 0 } = (await main.boundingBox()) ?? {};
		await main.tap();
		const next = page.getByRole('link', { name: /Next|Done/ });
		await expect(next).toBeInViewport({ ratio: 1 });
		// The thumb stays where it is.
		const moved = Math.abs(((await next.boundingBox())?.y ?? 0) - y);
		if ((page.viewportSize()?.height ?? 0) > 700) expect(moved).toBeLessThan(4);
		await expect(page.getByText(/^(Not quite|Right)$/).last()).toBeInViewport();
		await expectComfortable(page);
		await goOn(page);
	}
	await expect(isOver).toBeVisible();
	await expect(page.getByRole('heading', { name: /^\d of 8 right$/ })).toBeVisible();
	// However much went wrong, what comes next is in sight.
	await expect(page.getByRole('button', { name: 'Step 2: Talk' })).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	await page.getByRole('button', { name: 'la palabra' }).tap();
	await expect(page.getByRole('button', { name: 'la palabra saved' })).toBeVisible();
	await page.getByRole('button', { name: 'Do these again' }).tap();
	await expect(main).toBeVisible();
	await page.goto('/settings/practice');
	await expectComfortable(page);
});

test('exercises with the keyboard', async ({ page }) => {
	await setUp(page);
	await fillTheGap(page);
	const verdict = page.getByText(/^(Not quite|Right)$/).last();
	for (const place of [1, 2]) {
		await expect(page.getByText(new RegExp(`^${place} of`))).toBeVisible();
		await page.keyboard.press('2');
		await page.keyboard.press('Enter');
		await expect(verdict).toBeVisible();
		// What was pressed is gone, and the next Tab goes on from there.
		await expect(page.locator('.verdict')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.locator('.verdict').getByRole('button')).toBeFocused();
		await page.locator('.verdict').focus();
		await page.waitForTimeout(500);
		await page.keyboard.press('Enter');
		await expect(verdict).toHaveCount(0);
		await expect(page.getByRole('heading', { name: 'Fill the gap' })).toBeFocused();
	}
});

test('a pile of words has an end', async ({ page }) => {
	test.slow();
	await setUp(page);
	await page.goto('/settings/words');
	await page.getByLabel('New words a day').fill('40');
	await page.getByRole('button', { name: 'Save' }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await page.goto('/words/own');
	const words = Array.from({ length: 26 }, (_, index) => `palabra ${index} = word ${index}`);
	await page.getByRole('textbox').fill(words.join('\n'));
	await page.getByRole('button', { name: 'Save' }).tap();
	await page.waitForURL('**/words?*');

	// They come right after the open step of the topic, and only as many as one sitting has.
	await page.goto('/today');
	await expect(page.getByRole('button', { name: 'Start learning' })).toBeVisible();
	await expect(page.getByRole('listitem').first().getByRole('link', { name: /^Learn 20 new words/ })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: /^Learn 20 new words/ }).tap();
	const over = page.getByRole('heading', { name: 'Done. The rest can wait.', exact: true });
	for (let index = 0; index < 20; index++) {
		await expect(over).toHaveCount(0);
		await expect(page.getByText(`${index + 1} of 20`, { exact: true })).toBeVisible();
		if (index === 9) await expectComfortable(page);
		await page.getByRole('button', { name: 'Show answer' }).tap();
		await page.getByRole('button', { name: 'Easy' }).tap();
		await expect(page.getByRole('button', { name: 'Easy' })).toHaveCount(0);
	}
	await expect(over).toBeFocused();
	await expectComfortable(page);
	await expect(page.getByRole('button', { name: 'Step 1: Learn' })).toBeVisible();

	// The rest waits, and is not in the way of anything else.
	await page.goto('/today');
	await expect(page.getByRole('button', { name: 'Start learning' })).toBeVisible();
	await expectComfortable(page);
	await page.goto('/words');
	await expect(page.getByRole('heading', { name: 'Learn 6 new words' })).toBeVisible();
	await page.goBack();
	await page.goBack();
	// One that is taken back is asked again, in its place.
	await page.getByRole('button', { name: 'Undo' }).tap();
	await expect(page.getByText('20 of 20', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Show answer' }).tap();
	await page.getByRole('button', { name: 'Easy' }).tap();
	await page.getByRole('link', { name: '6 more' }).tap();
	await expect(page.getByText('1 of 6', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Show answer' })).toBeVisible();
});

test('a lesson goes on from Today', async ({ page }) => {
	await setUp(page);
	const card = page.getByRole('link', { name: 'Go on talking' }).first();
	await firstLesson(page);
	const lesson = page.url();
	// What they have not answered is still the first lesson.
	await page.goto('/today');
	await expect(page.getByText('Your first lesson')).toBeVisible();
	await page.goto(lesson);
	const teacher = page.getByText('Hola <b>there</b>');
	await page.getByRole('textbox', { name: 'Your message' }).fill('Hola');
	await page.getByRole('button', { name: 'Send' }).tap();
	await expect(teacher).toHaveCount(2);
	await page.goto('/today');
	await expect(page.getByText('You are in the middle of this')).toBeVisible();
	await expectComfortable(page);
	await card.tap();
	await page.waitForURL(lesson);
	await expect(teacher).toHaveCount(2);
	await page.goto('/lessons');
	await expect(page.getByRole('link', { name: 'Go on talking' })).toBeVisible();
});

test('without a language, the arrow goes one step back', async ({ page }) => {
	await setUp(page);
	await page.goto('/settings');
	await page.getByRole('link', { name: /I am learning/ }).tap();
	await page.getByRole('link', { name: 'Delete Spanish' }).tap();
	await page.getByRole('main').getByRole('button', { name: /Delete/ }).tap();
	await expect(page.getByRole('heading', { name: 'I am learning' })).toBeVisible();
	await page.getByRole('link', { name: 'I speak' }).tap();
	await expect(page.getByRole('heading', { name: 'I speak' })).toBeVisible();
});

test('a whole day', async ({ page }) => {
	test.slow();
	await setUp(page);
	const main = page.getByRole('main');
	/** The one button that stands out. */
	const first = main.locator('.button:not(.quiet):visible');
	const heading = (name: string) => page.getByRole('heading', { name, exact: true });
	const today = async () => {
		await page.goto('/today');
		await expectComfortable(page);
		await expect(first).toHaveCount(1);
	};
	/** Every way ends like this. */
	const leadsTo = async (name: string, more = main.getByRole('button', { name: /^(One more|Another recording)$/ })) => {
		await expect(more).toBeVisible();
		await expect(first).toHaveText(name);
		await expectComfortable(page);
	};

	// The phrases first.
	await today();
	await expect(first).toHaveText('Start learning');
	await first.tap();
	await page.waitForURL('**/learn/*');
	await learnAll(page);
	await expect(first).toHaveText('Talk about it');

	// A lesson, with a word to save.
	await first.tap();
	await page.waitForURL('**/lessons/*');
	const replies = page.locator('li.teacher[data-message]');
	await expect(replies).toHaveCount(1);
	await page.getByRole('textbox', { name: 'Your message' }).fill('Yo soy cansado');
	await page.getByRole('button', { name: 'Send' }).tap();
	await expect(replies).toHaveCount(2);
	await today();
	await expect(page.getByText('You are in the middle of this')).toBeVisible();
	await expect(first).toHaveText('Go on talking');
	await first.tap();
	await page.waitForURL('**/lessons/*');
	const bar = await selectWord(page);
	await bar.getByRole('button', { name: 'Hola', exact: true }).tap();
	await expect(page.getByText('Saved', { exact: true })).toBeVisible();
	await endLesson(page);
	await expect(heading('To remember')).toBeVisible();
	await expect(page.locator('.composer')).toHaveClass(/quiet/);
	await leadsTo('Step 3: Practise', main.getByRole('link', { name: 'Back to Talk' }));

	// It comes back by itself, and leads on to what is next in the unit.
	await today();
	await expect(first).toHaveText('Start 8 exercises');
	await main.getByRole('link', { name: /^Learn 1 new word/ }).tap();
	await expect(heading('Review')).toBeVisible();
	await page.getByRole('button', { name: 'Show answer' }).tap();
	await expect(page.getByText('meaning of Hola', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Easy' }).tap();
	await expect(page.getByRole('heading', { name: /^Done\./ })).toBeVisible();
	await expect(main.getByRole('link', { name: 'Practise them in sentences' })).toBeVisible();
	await expect(first).toHaveText('Step 3: Practise');
	await first.tap();

	// A round they break off, go on with and finish.
	await page.waitForURL('**/practice/*');
	const skip = async () => {
		// Not for good, if there is none.
		await page.getByRole('button', { name: 'I don’t know' }).tap({ timeout: 15_000 });
		await goOn(page);
	};
	await skip();
	await today();
	await expect(first).toHaveText('Go on practising');
	await first.tap();
	const result = page.getByRole('heading', { name: /^\d of 8 right$/ });
	while (!(await result.isVisible())) {
		await skip();
		await expect(result.or(page.getByRole('button', { name: 'I don’t know' })).first()).toBeVisible();
	}
	await leadsTo('Step 4: Listen', main.getByRole('button', { name: '8 new ones' }));
	await first.tap();

	// A recording.
	await page.waitForURL('**/listening/*');
	await main.getByRole('button', { name: 'Listen', exact: true }).tap();
	await main.getByRole('link', { name: 'Go to the questions' }).tap();
	await skip();
	// The way back is where they have come from, by way of the round.
	await main.getByRole('link', { name: 'Today', exact: true }).tap();
	await page.waitForURL('**/today');
	await expect(first).toHaveText('Go on listening');
	await first.tap();
	// Little of this recording was ever shown to them, so there is less to ask about.
	await expect(main.getByText(/^Question 2 of [2-4]$/)).toBeVisible();
	const all = Number((await main.getByText(/^Question 2 of/).innerText()).at(-1));
	for (let place = 2; place <= all; place++) {
		await expect(main.getByText(`Question ${place} of ${all}`)).toBeVisible();
		await skip();
	}
	await expect(heading('Once more, with the text')).toBeVisible();
	await main.getByRole('link', { name: 'Done', exact: true }).tap();
	await expect(heading(`0 of ${all} right`)).toBeVisible();
	await leadsTo('Step 5: Read');
	await expect(first).toBeInViewport({ ratio: 1 });
	await first.tap();

	// A text.
	await expect(heading('El gato')).toBeVisible();
	// Until all of it is written, there is nothing to go on with.
	await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
	await today();
	await expect(first).toHaveText('Go on reading');
	await first.tap();
	await page.getByRole('button', { name: 'Done' }).tap();
	await expect(heading('Done')).toBeFocused();
	await leadsTo('Start the lesson');
	// Nothing has to be done any more, so nothing stands out.
	await page.goto('/today');
	await expect(heading('That was today.')).toBeVisible();
	await expect(main.getByRole('button', { name: 'Go on anyway' })).toBeVisible();
	await expect(first).toHaveCount(0);
	await expectComfortable(page);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('from one thing to the next', async ({ page }) => {
		test.slow();
		await page.goto('/signup');
		await page.getByLabel('Username').fill(`p${Math.random().toString(36).slice(2, 12)}`);
		await page.getByLabel('Password', { exact: true }).fill('good-password');
		for (const name of ['Create account', 'Cześć! Polish', '¡Hola! Spanish', 'A1 Beginner'])
			await page.getByRole('button', { name }).tap();
		await page.waitForURL('**/learn/*');
		await page.goto('/path');
		await page.getByRole('button', { name: 'Step 5: Read' }).tap();
		await page.waitForURL('**/reading/*');
		await expect(async () => {
			await page.reload();
			await expect(page.getByRole('button', { name: 'Done' })).toBeVisible({ timeout: 500 });
		}).toPass();
		await page.getByRole('button', { name: 'Done' }).tap();
		await expect(page.getByRole('heading', { name: 'Done', exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Step 2: Talk' }).tap();
		await page.waitForURL('**/lessons/*');

		// The road opens and changes by its addresses.
		await page.goto('/path');
		await page.getByRole('link', { name: 'Numbers and details' }).tap();
		const stop = page.getByRole('region', { name: 'Numbers and details' });
		await stop.getByRole('button', { name: 'Not now' }).tap();
		await expect(stop.getByText('Left out')).toBeVisible();
	});
});

/** Somebody with a microphone and with voices from ElevenLabs. */
async function setUpToTalk(page: Page) {
	await page.addInitScript(hum);
	await setUp(page);
	await page.goto('/settings/listening');
	await page.getByLabel('Key', { exact: true }).first().fill('sk_test_0123456789abcdef');
	await page.getByRole('button', { name: 'Connect', exact: true }).first().tap();
	await expect(page.getByText('credits left')).toBeVisible();
}
const hush = (page: Page) => page.evaluate(() => localStorage.setItem('hushed', 'yes'));
/** Somebody begins to hum. That it was quiet before has to be heard first: what always hums is no voice. */
async function unhush(page: Page) {
	await page.waitForTimeout(700);
	await page.evaluate(() => localStorage.removeItem('hushed'));
}
/** Says something without touching the phone, and resolves to what the app makes of it. */
async function sayAloud(page: Page) {
	const answer = page.waitForResponse('**/say');
	await unhush(page);
	await expect(page.getByText('I’m listening.')).toBeVisible();
	await page.waitForTimeout(800);
	await hush(page);
	return (await answer).json();
}

test('a conversation without tapping', async ({ page }) => {
	test.slow();
	await setUpToTalk(page);
	await hush(page);
	await page.goto('/lessons');
	await page.getByRole('button', { name: 'Talk right away' }).tap();
	await page.waitForURL('**/lessons/*');

	// The first tap was enough: the teacher speaks, and then it is their turn.
	const turn = page.getByText('Your turn. Just speak.');
	const pause = page.getByRole('button', { name: 'Pause' });
	await expect(turn).toBeVisible();
	await expect(pause).toBeInViewport({ ratio: 1 });
	await expectComfortable(page);
	expect(await sayAloud(page)).toMatchObject({ job: { kind: 'reply' }, text: 'Yo sabo' });
	await expect(page.getByText('Hola <b>there</b>')).toBeVisible();
	await expect(turn).toBeVisible();
	await expect(page.getByText('Yo sabo')).toBeVisible();
	await expectComfortable(page);
	// And so it goes on.
	expect(await sayAloud(page)).toMatchObject({ job: { kind: 'reply' }, text: 'Yo sabo' });
	await expect(turn).toBeVisible();

	// Nothing listens during a pause.
	await pause.tap();
	await expect(page.getByText('Paused').first()).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Go on' }).tap();
	await expect(turn).toBeVisible();

	// Nothing arrives, and it is not lost.
	const lesson = page.url();
	await page.route('**/say', (route) => route.abort());
	await unhush(page);
	await expect(page.getByText('I’m listening.')).toBeVisible();
	await page.waitForTimeout(800);
	await hush(page);
	const lost = page.getByText('There is no connection.');
	await expect(lost).toBeVisible();
	await expectComfortable(page);
	await page.unroute('**/say');
	await page.getByRole('button', { name: 'Send again' }).tap();
	await expect(lost).toBeHidden();
	await expect(turn).toBeVisible();

	// They write in between.
	await page.getByRole('button', { name: 'Write', exact: true }).tap();
	const field = page.getByRole('textbox', { name: 'Your message' });
	await expect(field).toBeVisible();
	await expect(page.getByText('Yo sabo')).toHaveCount(3);
	await page.getByRole('button', { name: 'Speak', exact: true }).tap();
	await expect(turn).toBeVisible();

	// Whoever has just come has not tapped anything yet.
	await page.goto(`${lesson}?aloud`);
	await expect(page.getByText('Tap once, then just speak.').first()).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Start talking' }).tap();
	await expect(turn).toBeVisible();

	// The microphone is taken away.
	await page.evaluate(() => localStorage.setItem('refused', 'yes'));
	await pause.tap();
	await page.getByRole('button', { name: 'Go on' }).tap();
	await expect(page.getByText('Allow the microphone for this page in your browser.')).toBeVisible();
	await expectComfortable(page);
	await page.evaluate(() => localStorage.removeItem('refused'));
	await page.getByRole('button', { name: 'Try again' }).tap();
	await expect(turn).toBeVisible();

	// The end has what went wrong, and leads on to another talk.
	await page.getByRole('button', { name: 'End', exact: true }).tap();
	await expect(page.getByRole('heading', { name: 'To remember' })).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('link', { name: 'Back to Talk' }).tap();
	await page.getByRole('button', { name: /Order at a bar/ }).tap();
	await expect(turn).toBeVisible();
	await expect(page).not.toHaveURL(lesson);
});

test('a word that was said wrongly in a conversation', async ({ page }) => {
	await setUpToTalk(page);
	await page.getByText('Have Azure listen').tap();
	await page.getByLabel('Azure key', { exact: true }).fill('testgood'.padEnd(32, '0'));
	await page.getByRole('region', { name: 'Pronunciation' }).getByRole('button', { name: 'Connect' }).tap();
	await expect(page.getByRole('radio', { name: 'Azure' })).toBeChecked();
	await hush(page);
	await page.goto('/lessons');
	await page.getByRole('button', { name: 'Talk right away' }).tap();
	const turn = page.getByText('Your turn. Just speak.');
	await expect(turn).toBeVisible();
	await sayAloud(page);
	await expect(turn).toBeVisible();
	const sayIt = page.getByRole('button', { name: 'Say it' });
	await expect(sayIt).toBeVisible();
	await expectComfortable(page);

	// What they try out is not for the teacher.
	let isSent = false;
	page.on('request', (request) => (isSent ||= request.url().endsWith('/say')));
	await sayIt.tap();
	const sheet = page.getByRole('dialog', { name: 'Say it' });
	await expect(sheet).toBeVisible();
	await expectComfortable(page);
	await unhush(page);
	await page.waitForTimeout(1200);
	await hush(page);
	await page.waitForTimeout(1200);
	expect(isSent).toBe(false);
	await sheet.getByRole('button', { name: 'Close' }).tap();
	await expect(sheet).toBeHidden();
	await expect(turn).toBeVisible();
	expect(await sayAloud(page)).toMatchObject({ job: { kind: 'reply' } });
});

/** For loud places. */
async function tapToSpeak(page: Page) {
	await page.getByLabel('This talk').tap();
	await page.getByRole('button', { name: 'Tap to speak' }).tap();
}

test('speaking when the teacher has only just begun', async ({ page }) => {
	// A busy phone tells late that a sound has begun.
	await page.addInitScript(() => {
		const { set } = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'onplaying') ?? {};
		const late = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onplaying')?.set ?? set;
		Object.defineProperty(HTMLMediaElement.prototype, 'onplaying', {
			configurable: true,
			set(tell: () => void) {
				late?.call(this, () => setTimeout(tell, 1500));
			}
		});
	});
	await setUpToTalk(page);
	await hush(page);
	await page.goto('/lessons');
	await page.getByRole('button', { name: 'Talk right away' }).tap();
	await expect(page.getByText('Your turn. Just speak.')).toBeVisible();
	await tapToSpeak(page);
	await page.getByRole('button', { name: 'Again' }).tap();
	await page.getByRole('button', { name: 'Speak' }).tap();
	// It still listens once the news has come.
	await expect(page.getByText(/^0:0[3-9]$/)).toBeVisible();
	await expect(page.getByText('You were interrupted.')).toBeHidden();
});

test('tapping to speak', async ({ page }) => {
	test.slow();
	await setUpToTalk(page);
	await hush(page);

	// The teacher begins, aloud.
	await page.goto('/lessons');
	const greeting = page.waitForResponse(/\/voice\//);
	await page.getByRole('button', { name: 'Talk right away' }).tap();
	await page.waitForURL('**/lessons/*');
	await greeting;
	await tapToSpeak(page);
	await page.evaluate(() => localStorage.removeItem('hushed'));
	const start = page.getByRole('button', { name: 'Speak', exact: true });
	const mic = page.getByRole('button', { name: 'Speak' });
	const done = page.getByRole('button', { name: 'Done' });
	const time = page.getByText(/^0:(0[1-9]|[1-5]\d)$/);
	const again = page.getByRole('button', { name: /^(Stop|Again)$/ });
	const field = page.getByRole('textbox', { name: 'Your message' });
	const teacher = page.getByText('Hola <b>there</b>');
	await expect(teacher).toBeVisible();
	await expect(mic).toBeInViewport({ ratio: 1 });
	await expect(field).toBeHidden();
	await expectComfortable(page);
	await mic.tap();
	await expect(time).toBeVisible();
	await expectComfortable(page);
	await done.tap();
	await expect(page.getByText('Yo sabo')).toBeVisible();
	await expect(teacher).toBeVisible();
	await expect(again).toBeVisible();
	await expectComfortable(page);

	// Nothing arrives, and it is not lost.
	const lesson = page.url();
	await page.route('**/say', (route) => route.abort());
	await mic.tap();
	await expect(time).toBeVisible();
	await done.tap();
	const lost = page.getByText('There is no connection.');
	await expect(lost).toBeVisible();
	await expectComfortable(page);
	// Nothing else can be said before that, and it waits in its lesson, where they can write now.
	await expect(mic).toBeHidden();
	await page.getByRole('link', { name: 'Talk', exact: true }).first().tap();
	await page.waitForURL('**/lessons');
	await expect(lost).toBeHidden();
	await page.goBack();
	await page.waitForURL(lesson);
	await expect(lost).toBeVisible();
	await expect(field).toBeVisible();
	await expect(start).toBeHidden();
	await expectComfortable(page);
	await page.unroute('**/say');
	await page.getByRole('button', { name: 'Send again' }).tap();
	await expect(teacher).toHaveCount(3);
	await expect(lost).toBeHidden();

	// It was understood wrongly.
	await page.getByText('I said something else').tap();
	await expectComfortable(page);
	await page.getByRole('textbox', { name: 'What you said' }).fill('son la una');
	await page.getByRole('button', { name: 'Send', exact: true }).tap();
	await expect(page.getByText('One hour.')).toBeVisible();
	await expect(teacher).toHaveCount(3);
	await field.fill('Hola');
	await page.getByRole('button', { name: 'Send' }).tap();
	await expect(teacher).toHaveCount(4);

	// Back to talking, which begins with what they say.
	await start.tap();
	await expect(time).toBeVisible();
	// Whoever leaves in the middle finds what they have said.
	await page.getByRole('link', { name: 'Talk', exact: true }).first().tap();
	await page.waitForURL('**/lessons');
	await page.goBack();
	await expect(page.getByText('You were interrupted.')).toBeVisible();
	await expectComfortable(page);
	await page.getByRole('button', { name: 'Delete', exact: true }).last().tap();

	await page.goto('/settings/teacher');
	await expect(page.getByText('Aloud')).toBeVisible();
	await expectComfortable(page);
});
