import { expect, it } from 'vitest';
import { toText } from './text.ts';

/** In milliseconds. Not the time on the clock, as other programs may keep the computer busy. */
const cpuTime = () => process.cpuUsage().user / 1000;

it.each([
	['<b>mela</b>&nbsp;rossa', 'mela rossa'],
	['one<br>two<br/><br />three', 'one\ntwo\nthree'],
	['<div>one</div><div>two</div>', 'one\ntwo'],
	['<p class="a">one</p>\n\n  <p>two  words</p>', 'one\ntwo words'],
	['<tr><td>io</td><td>sono</td></tr><tr><td>tu</td><td>sei</td></tr>', 'io sono\ntu sei'],
	['il\n  <i>pa</i>ne', 'il pane'],
	['pane [sound:pane.mp3]', 'pane'],
	['[anki:play:q:0]pane', 'pane'],
	['[anki:tts lang=it_IT]pane[/anki:tts]', 'pane'],
	['pane<img src="pane.jpg" alt="x">', 'pane'],
	['<style>.a > .b { color: red }</style>pane<script>if (a < b) alert("<b>")</script>', 'pane'],
	['pane<!-- a > <b>b</b> -->!', 'pane!'],
	['pane<style>never closed', 'pane'],
	['3 < 5 &lt;b&gt; &amp;amp; a <3', '3 < 5 <b> &amp; a <3'],
	['caff&egrave; &Agrave;&yuml; &#233;&#xE9; &hellip;', 'caffè Àÿ éé …'],
	['&unknown; &#0;&#xD800;&#99999999;', '&unknown; \ufffd\ufffd&#99999999;'],
	['Io {{c1::mangio}} una {{c2::pera::fruit}}.', 'Io mangio una pera.'],
	['{{c1::io {{c2::sono::to be}} qui::a <b>hint</b>}} ora', 'io sono qui ora'],
	['{{c1::never closed', 'never closed'],
	['a::b }} {{x}}', 'a::b }} {{x}}'],
	['e\u0300\u200b\0\ufeff', 'è'],
	['', '']
])('turns %j into plain text', (html, text) => {
	expect(toText(html)).toBe(text);
});

it.each(['<', '<a', '<!--', '<style>', '&', '&#', '[sound:', '{{c1::', '::', '}}', ' ', '-', '\n<br>'])(
	'takes no longer than its length for a field full of %j',
	(part) => {
		const start = cpuTime();
		toText(part.repeat(1_000_000 / part.length));
		expect(cpuTime() - start).toBeLessThan(2000);
	}
);
