import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TaskadeTask } from '../src/taskade/client.ts';
import { buildOpenTaskTree, countTasks, parseProjectRef, projectUrl } from '../src/taskade/tasks.ts';

const project: TaskadeTask[] = [
	{ id: 'root', text: 'Launch plan', completed: false },
	{ id: 'a', text: 'Write the brief', parentId: 'root', completed: false },
	{ id: 'a1', text: 'Collect  notes\nfrom calls', parentId: 'a', completed: false },
	{ id: 'a2', text: 'Old draft', parentId: 'a', completed: true },
	{ id: 'b', text: 'Book the venue', parentId: 'root', completed: true },
	{ id: 'b1', text: 'Confirm the date', parentId: 'b', completed: false },
	{ id: 'c', text: '   ', parentId: 'root', completed: false },
	{ id: 'c1', text: 'Child of a blank line', parentId: 'c', completed: false },
	{ id: 'd', text: 'Send invites', parentId: 'root', completed: false },
];

void test('buildOpenTaskTree leaves out the title, completed tasks and blank lines', () => {
	const tree = buildOpenTaskTree(project);
	assert.deepEqual(
		tree.map((node) => node.text),
		['Write the brief', 'Confirm the date', 'Child of a blank line', 'Send invites'],
	);
	assert.deepEqual(
		tree[0]?.children.map((node) => node.text),
		['Collect notes from calls'],
	);
	assert.equal(countTasks(tree), 5);
});

void test('buildOpenTaskTree keeps the order when a child comes before its parent', () => {
	const tree = buildOpenTaskTree([
		{ id: 'x1', text: 'Child', parentId: 'x', completed: false },
		{ id: 'root', text: 'Title', completed: false },
		{ id: 'x', text: 'Parent', parentId: 'root', completed: false },
	]);
	assert.deepEqual(tree.map((node) => node.text), ['Parent']);
	assert.deepEqual(tree[0]?.children.map((node) => node.text), ['Child']);
});

void test('buildOpenTaskTree stops on a parent loop', () => {
	const tree = buildOpenTaskTree([
		{ id: 'p', text: 'P', parentId: 'q', completed: true },
		{ id: 'q', text: 'Q', parentId: 'p', completed: true },
		{ id: 'r', text: 'R', parentId: 'p', completed: false },
	]);
	assert.deepEqual(tree.map((node) => node.text), ['R']);
});

void test('buildOpenTaskTree returns nothing for a project with only a title', () => {
	assert.deepEqual(buildOpenTaskTree([{ id: 'root', text: 'Empty', completed: false }]), []);
});

void test('parseProjectRef reads a link or a bare ID', () => {
	assert.equal(parseProjectRef('AbCdEf1234567890'), 'AbCdEf1234567890');
	assert.equal(parseProjectRef(' https://www.taskade.com/d/AbCdEf1234567890 '), 'AbCdEf1234567890');
	assert.equal(parseProjectRef('https://taskade.com/d/AbCdEf1234567890?view=list'), 'AbCdEf1234567890');
	assert.equal(parseProjectRef('https://www.taskade.com/d/AbCdEf1234567890/'), 'AbCdEf1234567890');
	assert.equal(parseProjectRef('https://www.taskade.com/d/short'), null);
	assert.equal(parseProjectRef('https://example.com/d/AbCdEf1234567890'), null);
	assert.equal(parseProjectRef('Launch plan'), null);
	assert.equal(projectUrl('AbCdEf1234567890'), 'https://www.taskade.com/d/AbCdEf1234567890');
});
