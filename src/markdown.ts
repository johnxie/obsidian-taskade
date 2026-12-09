import type { TaskNode } from './taskade/tasks';

/** Formats a task tree as a Markdown checklist. Subtasks are indented with one tab for each level. */
export function toChecklist(nodes: TaskNode[], depth = 0): string[] {
	const lines: string[] = [];
	for (const node of nodes) {
		lines.push(`${'\t'.repeat(depth)}- [ ] ${node.text}`);
		lines.push(...toChecklist(node.children, depth + 1));
	}
	return lines;
}

const LIST_MARKER = /^(?:[-*+]|\d+[.)])\s+/;
const CHECKBOX = /^\[.\](?:\s+|$)/;
const HEADING = /^#{1,6}\s+/;
const BLOCK_ID = /\s+\^[A-Za-z0-9-]+$/;
const WIKILINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

/** Turns one line of a note into the text of a task, or null for a blank line. */
export function lineToTaskContent(line: string): string | null {
	let text = line.trim().replace(HEADING, '');
	if (LIST_MARKER.test(text)) {
		text = text.replace(LIST_MARKER, '').replace(CHECKBOX, '');
	}
	text = text.replace(BLOCK_ID, '');
	text = text.replace(WIKILINK, (_match: string, target: string, alias?: string) => (alias ?? target).trim());
	text = text.trim();
	return text === '' ? null : text;
}

/** Turns the selected lines of a note into task texts. Blank lines are skipped. */
export function selectionToTaskContents(selection: string): string[] {
	const contents: string[] = [];
	for (const line of selection.split(/\r?\n/)) {
		const content = lineToTaskContent(line);
		if (content !== null) {
			contents.push(content);
		}
	}
	return contents;
}
