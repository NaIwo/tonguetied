// Keeps sounds in a folder, so that nothing is spoken twice. The ones nobody has listened to for
// the longest time go first.
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const MB = 1024 * 1024;
const PART = '.part';

export class SoundCache {
	#folder: string;
	#max: number;
	/** What the sounds take up together. Null until the folder has been looked through. */
	#size: Promise<number> | null = null;
	#tidying: Promise<void> | null = null;

	constructor(folder: string, max = 500 * MB) {
		this.#folder = folder;
		this.#max = max;
	}

	async read(key: string): Promise<Buffer | null> {
		const path = join(this.#folder, key);
		try {
			const sound = await readFile(path);
			const now = new Date();
			void utimes(path, now, now).catch(() => {});
			return sound;
		} catch {
			return null;
		}
	}

	/** Under its name only once it is complete. */
	async write(key: string, sound: Buffer) {
		await mkdir(this.#folder, { recursive: true });
		const before = await (this.#size ??= this.#measure());
		const part = join(this.#folder, `${randomUUID()}${PART}`);
		try {
			await writeFile(part, sound);
			await rename(part, join(this.#folder, key));
		} catch (error) {
			await rm(part, { force: true }).catch(() => {});
			throw error;
		}
		this.#size = Promise.resolve(before + sound.length);
		if (before + sound.length > this.#max)
			await (this.#tidying ??= this.#tidy().finally(() => (this.#tidying = null)));
	}

	async #list() {
		const names = await readdir(this.#folder);
		const files = await Promise.all(
			names.map(async (name) => {
				const { size, mtimeMs } = await stat(join(this.#folder, name)).catch(() => ({ size: 0, mtimeMs: 0 }));
				return { name, size, usedAt: mtimeMs };
			})
		);
		return files.toSorted((a, b) => a.usedAt - b.usedAt);
	}

	/** Also removes what was being written when the app stopped. */
	async #measure() {
		let size = 0;
		for (const file of await this.#list())
			if (file.name.endsWith(PART)) await rm(join(this.#folder, file.name), { force: true });
			else size += file.size;
		return size;
	}

	/** Makes some more room than needed, or it would have to be done again with every sound. */
	async #tidy() {
		const files = (await this.#list()).filter(({ name }) => !name.endsWith(PART));
		let size = files.reduce((sum, file) => sum + file.size, 0);
		for (const file of files) {
			if (size <= this.#max * 0.9) break;
			await rm(join(this.#folder, file.name), { force: true });
			size -= file.size;
		}
		this.#size = Promise.resolve(size);
	}
}
