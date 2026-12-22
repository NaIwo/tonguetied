/** How the teacher talks. What it teaches stays the same. */
export const TEACHER_STYLES = ['warm', 'cheeky', 'direct'] as const;
export type TeacherStyle = (typeof TEACHER_STYLES)[number];

export const TEACHER_STYLE_NAMES: Record<TeacherStyle, { title: string; note: string }> = {
	warm: { title: 'Warm', note: 'Curious and friendly' },
	cheeky: { title: 'Cheeky', note: 'Jokes and teases you' },
	direct: { title: 'Direct', note: 'Short and to the point' }
};

export const isTeacherStyle = (value: string): value is TeacherStyle =>
	TEACHER_STYLES.some((style) => style === value);
