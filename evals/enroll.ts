import { eq } from 'drizzle-orm';
import { db } from '../src/lib/server/db.ts';
import { currentLearner, saveSkills } from '../src/lib/server/learner.ts';
import { findUnit } from '../src/lib/path.ts';
import { chooseUnit, recordEvidence, setFollowPath } from '../src/lib/server/path.ts';
import { mistakes, users } from '../src/lib/server/schema.ts';
import {
	createUser,
	renameUser,
	setInterests,
	setLearningLanguage,
	setLevel,
	setNativeLanguage,
	setTeacherStyle
} from '../src/lib/server/users.ts';
import type { Persona } from './personas.ts';

const HOUR = 60 * 60_000;

/** Somebody new who has learned what the persona has. */
export async function enroll(persona: Persona, username: string) {
	await db.delete(users).where(eq(users.username, username));
	const user = await createUser(username, crypto.randomUUID());
	if (!user) throw new Error('The name is taken');
	await setNativeLanguage(user.id, persona.native);
	await setLearningLanguage(user.id, persona.learning);
	await setLevel(user.id, persona.learning, persona.level);
	await setTeacherStyle(user.id, persona.style);
	await setInterests(user.id, persona.interests ?? '');
	await renameUser(user.id, 'Robin');
	if (persona.followPath === false) await setFollowPath(user.id, false);
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('No learner');
	await saveSkills(learner.courseId, persona.skills ?? []);
	for (const mistake of persona.mistakes ?? [])
		await db.insert(mistakes).values({ courseId: learner.courseId, ...mistake });
	const unit = findUnit(persona.unit ?? null);
	if (unit) {
		await chooseUnit(learner.courseId, unit);
		for (const hours of [50, 25])
			await recordEvidence(
				learner.courseId,
				(persona.shown ?? []).map((can) => ({ unit: unit.id, can, how: 'produced', right: true })),
				Date.now() - hours * HOUR
			);
	}
	return learner;
}
