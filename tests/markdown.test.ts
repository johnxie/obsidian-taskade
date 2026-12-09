import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lineToTaskContent, selectionToTaskContents, toChecklist } from '../src/markdown.ts';

void test('toChecklist indents subtasks with tabs', () => {
	const lines = toChecklist([
		{ id: 'a', text: 'Write the brief', children: [{ id: 'a1', text: 'Collect notes', children: [] }] },
		{ id: 'b', text: 'Send *invites*', children: [] },
	]);
	assert.deepEqual(lines, ['- [ ] Write the brief', '\t- [ ] Collect notes', '- [ ] Send *invites*']);
});

void test('lineToTaskContent removes list, checkbox and heading markers', () => {
	assert.equal(lineToTaskContent('- [ ] Call the printer'), 'Call the printer');
	assert.equal(lineToTaskContent('\t* [x] Done item'), 'Done item');
	assert.equal(lineToTaskContent('1. First step'), 'First step');
	assert.equal(lineToTaskContent('2) Second step'), 'Second step');
	assert.equal(lineToTaskContent('## Plan the launch'), 'Plan the launch');
	assert.equal(lineToTaskContent('Plain line'), 'Plain line');
	assert.equal(lineToTaskContent('[A] is a label, not a checkbox'), '[A] is a label, not a checkbox');
	assert.equal(lineToTaskContent('- [ ]'), null);
	assert.equal(lineToTaskContent('   '), null);
});

void test('lineToTaskContent turns wikilinks into text and drops block IDs', () => {
	assert.equal(lineToTaskContent('- Review [[Q4 Plan]] with [[People/Ana|Ana]] ^abc123'), 'Review Q4 Plan with Ana');
	assert.equal(lineToTaskContent('Keep **bold** and `code`'), 'Keep **bold** and `code`');
});

void test('selectionToTaskContents skips blank lines', () => {
	assert.deepEqual(selectionToTaskContents('- [ ] One\r\n\n  - Two\n\nThree\n'), ['One', 'Two', 'Three']);
});
