// The ways into a topic, as steps: what one does there, in the words of the pages, and what starts it.
import type { IconName } from './icons.ts';

type Step = {
	/** As the steps of a topic are called: "Step 2: Practise". */
	name: string;
	/** What one does, as the title of a card or a row. */
	title: string;
	/** On the button that begins it, and on the one that goes on with it. */
	start: string;
	goOn: string;
	icon: IconName;
	action: string;
};

export const STEPS = {
	learn: {
		...{ name: 'Learn', title: 'Learn the first phrases', icon: 'learn' },
		...{ start: 'Start learning', goOn: 'Go on learning', action: '/learn?/start' }
	},
	lesson: {
		...{ name: 'Talk', title: 'Talk with your teacher', icon: 'lessons' },
		...{ start: 'Start the lesson', goOn: 'Go on talking', action: '/lessons?/start' }
	},
	practice: {
		...{ name: 'Practise', title: 'Practise what you learned', icon: 'practice' },
		...{ start: 'Start the exercises', goOn: 'Go on practising', action: '/practice?/start' }
	},
	listening: {
		...{ name: 'Listen', title: 'Listen to a recording', icon: 'listening' },
		...{ start: 'Start listening', goOn: 'Go on listening', action: '/listening?/start' }
	},
	reading: {
		...{ name: 'Read', title: 'Read a text', icon: 'reading' },
		...{ start: 'Start reading', goOn: 'Go on reading', action: '/reading?/start' }
	}
} satisfies Record<string, Step>;

type Done = { isDone: boolean; isLeftOut: boolean };
/** Nothing waits for them any more. */
export const areBehind = (steps: Done[]) => steps.every(({ isDone, isLeftOut }) => isDone || isLeftOut);
