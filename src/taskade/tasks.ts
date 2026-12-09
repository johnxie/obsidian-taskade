import type { TaskadeTask } from './client';

export interface TaskNode {
	id: string;
	text: string;
	children: TaskNode[];
}

const PROJECT_ID = /^[A-Za-z0-9]{16}$/;
const PROJECT_LINK = /^https?:\/\/(?:www\.)?taskade\.com\/d\/([A-Za-z0-9]{16})(?:[/?#].*)?$/;

/** Returns the project ID in a Taskade project link or a bare project ID, else null. */
export function parseProjectRef(input: string): string | null {
	const value = input.trim();
	if (PROJECT_ID.test(value)) {
		return value;
	}
	const match = PROJECT_LINK.exec(value);
	return match?.[1] ?? null;
}

export function projectUrl(projectId: string): string {
	return `https://www.taskade.com/d/${projectId}`;
}

function oneLine(text: string): string {
	return text.replace(/\s+/g, ' ').trim();
}

/**
 * Builds the tree of open tasks. The project title node (the node with no parent) is left out.
 * A completed or empty node is left out too, and its open children move up to the nearest open ancestor.
 */
export function buildOpenTaskTree(tasks: TaskadeTask[]): TaskNode[] {
	const byId = new Map<string, TaskadeTask>();
	for (const task of tasks) {
		byId.set(task.id, task);
	}
	const isKept = (task: TaskadeTask): boolean =>
		task.parentId !== undefined && !task.completed && oneLine(task.text) !== '';

	const nodes = new Map<string, TaskNode>();
	for (const task of tasks) {
		if (isKept(task)) {
			nodes.set(task.id, { id: task.id, text: oneLine(task.text), children: [] });
		}
	}

	const roots: TaskNode[] = [];
	for (const task of tasks) {
		const node = nodes.get(task.id);
		if (node === undefined) {
			continue;
		}
		let parent: TaskNode | undefined;
		const seen = new Set<string>([task.id]);
		let ancestor = task.parentId === undefined ? undefined : byId.get(task.parentId);
		while (ancestor !== undefined && !seen.has(ancestor.id)) {
			seen.add(ancestor.id);
			parent = nodes.get(ancestor.id);
			if (parent !== undefined) {
				break;
			}
			ancestor = ancestor.parentId === undefined ? undefined : byId.get(ancestor.parentId);
		}
		if (parent === undefined) {
			roots.push(node);
		} else {
			parent.children.push(node);
		}
	}
	return roots;
}

export function countTasks(nodes: TaskNode[]): number {
	return nodes.reduce((total, node) => total + 1 + countTasks(node.children), 0);
}
