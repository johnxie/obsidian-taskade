import { Editor, Notice } from 'obsidian';
import type TaskadePlugin from './main';
import { toChecklist, selectionToTaskContents } from './markdown';
import { TaskadeApiError, type TaskadeProject } from './taskade/client';
import { buildOpenTaskTree, countTasks } from './taskade/tasks';
import { ProjectModal } from './ui/project-modal';

export function registerCommands(plugin: TaskadePlugin): void {
	plugin.addCommand({
		id: 'import-open-tasks',
		name: 'Import open tasks from a project',
		editorCallback: (editor: Editor) => {
			void pickProject(plugin, (project) => void importOpenTasks(plugin, editor, project));
		},
	});

	plugin.addCommand({
		id: 'send-selected-lines',
		name: 'Send selected lines as tasks',
		editorCallback: (editor: Editor) => {
			const selection = editor.getSelection();
			const text = selection.trim() === '' ? editor.getLine(editor.getCursor().line) : selection;
			const contents = selectionToTaskContents(text);
			if (contents.length === 0) {
				new Notice('Select one or more lines with text first.');
				return;
			}
			void pickProject(plugin, (project) => void sendTasks(plugin, project, contents));
		},
	});
}

function plural(count: number, word: string): string {
	return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function showError(error: unknown): void {
	const message = error instanceof TaskadeApiError ? error.message : 'The Taskade request failed.';
	new Notice(message);
}

async function pickProject(plugin: TaskadePlugin, onChoose: (project: TaskadeProject) => void): Promise<void> {
	if (plugin.settings.token === '') {
		new Notice('Add your Taskade personal access token in the plugin settings.');
		return;
	}
	let projects: TaskadeProject[];
	try {
		projects = await plugin.client.listProjects();
	} catch (error) {
		showError(error);
		return;
	}
	new ProjectModal(plugin.app, projects, onChoose).open();
}

/** Inserts the text on the line of the cursor when that line is blank, else on a new line below it. */
function insertBlock(editor: Editor, text: string): void {
	const cursor = editor.getCursor();
	const line = editor.getLine(cursor.line);
	if (line.trim() === '') {
		editor.replaceRange(text, { line: cursor.line, ch: 0 }, { line: cursor.line, ch: line.length });
	} else {
		editor.replaceRange(`\n${text}`, { line: cursor.line, ch: line.length });
	}
}

async function importOpenTasks(plugin: TaskadePlugin, editor: Editor, project: TaskadeProject): Promise<void> {
	try {
		const tasks = await plugin.client.listTasks(project.id);
		const title = tasks.find((task) => task.parentId === undefined)?.text.trim();
		const name = title !== undefined && title !== '' ? title : project.name;
		const tree = buildOpenTaskTree(tasks);
		if (tree.length === 0) {
			new Notice(`No open tasks in ${name}.`);
			return;
		}
		insertBlock(editor, toChecklist(tree).join('\n'));
		new Notice(`Imported ${plural(countTasks(tree), 'open task')} from ${name}.`);
	} catch (error) {
		showError(error);
	}
}

async function sendTasks(plugin: TaskadePlugin, project: TaskadeProject, contents: string[]): Promise<void> {
	try {
		const created = await plugin.client.createTasks(project.id, contents);
		new Notice(`Sent ${plural(created, 'task')} to ${project.name}.`);
	} catch (error) {
		showError(error);
	}
}
