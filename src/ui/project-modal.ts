import { App, SuggestModal } from 'obsidian';
import type { TaskadeProject } from '../taskade/client';
import { parseProjectRef } from '../taskade/tasks';

/** Lets the user choose a project from the list, or paste a project link or ID. */
export class ProjectModal extends SuggestModal<TaskadeProject> {
	private readonly projects: TaskadeProject[];
	private readonly onChoose: (project: TaskadeProject) => void;

	constructor(app: App, projects: TaskadeProject[], onChoose: (project: TaskadeProject) => void) {
		super(app);
		this.projects = projects;
		this.onChoose = onChoose;
		this.setPlaceholder('Choose a Taskade project, or paste a project link');
		this.emptyStateText = 'No matching project.';
	}

	getSuggestions(query: string): TaskadeProject[] {
		const needle = query.trim().toLowerCase();
		const matches = this.projects.filter(
			(project) =>
				project.name.toLowerCase().includes(needle) || project.workspace.toLowerCase().includes(needle),
		);
		const pastedId = parseProjectRef(query);
		if (pastedId === null) {
			return matches;
		}
		const known = this.projects.find((project) => project.id === pastedId);
		if (known !== undefined) {
			return [known];
		}
		return [{ id: pastedId, name: `Project ${pastedId}`, workspace: 'From the pasted link or ID' }, ...matches];
	}

	renderSuggestion(project: TaskadeProject, el: HTMLElement): void {
		const content = el.createDiv({ cls: 'suggestion-content' });
		content.createDiv({ cls: 'suggestion-title', text: project.name });
		if (project.workspace !== '') {
			content.createDiv({ cls: 'suggestion-note', text: project.workspace });
		}
	}

	onChooseSuggestion(project: TaskadeProject): void {
		this.onChoose(project);
	}
}
