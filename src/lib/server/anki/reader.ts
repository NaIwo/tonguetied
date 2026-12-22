// A program of its own, run by isolate.ts: takes a package on its input and writes what is in it,
// the summary on the first line and everything on the second. Or why it cannot.
import { describePackage } from './describe.ts';
import { PackageError, readPackage } from './read.ts';

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk);

let answer = '';
try {
	const content = readPackage(Buffer.concat(chunks));
	answer = `${JSON.stringify(describePackage(content))}\n${JSON.stringify(content)}`;
} catch (error) {
	answer = error instanceof PackageError ? error.reason : 'too-big';
}
process.stdout.write(answer);
