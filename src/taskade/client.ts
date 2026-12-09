// A small client for the public Taskade API.
// It has no dependency on the host app: the caller gives it an HTTP function.

export const API_V1 = 'https://www.taskade.com/api/v1';
export const API_V2 = 'https://www.taskade.com/api/v2';

// Limits from the public OpenAPI spec of POST /projects/{projectId}/tasks/.
export const MAX_TASKS_PER_REQUEST = 20;
export const MAX_TASK_LENGTH = 2000;
const TASK_PAGE_SIZE = 1000;
const MAX_TASK_PAGES = 50;

export interface HttpRequest {
	method: 'GET' | 'POST';
	url: string;
	headers: Record<string, string>;
	body?: string;
}

export interface HttpResponse {
	status: number;
	json: unknown;
}

export type HttpClient = (request: HttpRequest) => Promise<HttpResponse>;

export interface TaskadeProject {
	id: string;
	name: string;
	workspace: string;
}

export interface TaskadeTask {
	id: string;
	text: string;
	parentId?: string;
	completed: boolean;
}

export class TaskadeApiError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'TaskadeApiError';
		this.status = status;
	}
}

interface NamedItem {
	id: string;
	name?: string;
	archived?: boolean;
}

interface TaskPage {
	items: Array<{ id: string; text?: string; parentId?: string; completed?: boolean }>;
	hasMore?: boolean;
	nextCursor?: string | null;
}

function messageFromBody(json: unknown): string | null {
	if (typeof json === 'object' && json !== null && 'message' in json) {
		const message = json.message;
		if (typeof message === 'string' && message.trim() !== '') {
			return message.trim();
		}
	}
	return null;
}

export function errorForStatus(status: number, json: unknown): TaskadeApiError {
	const detail = messageFromBody(json);
	switch (status) {
		case 401:
			return new TaskadeApiError(
				status,
				'Taskade did not accept the token. Check the personal access token in the plugin settings.',
			);
		case 404:
			return new TaskadeApiError(status, 'Taskade could not find the project, or the token cannot open it.');
		case 429:
			return new TaskadeApiError(status, 'Taskade rate limit reached. Wait one minute, then try again.');
		default:
			return new TaskadeApiError(
				status,
				detail === null ? `Taskade returned an error (${status}).` : `Taskade returned an error (${status}): ${detail}`,
			);
	}
}

export class TaskadeClient {
	private readonly http: HttpClient;
	private readonly getToken: () => string;

	constructor(http: HttpClient, getToken: () => string) {
		this.http = http;
		this.getToken = getToken;
	}

	private async call<T>(method: 'GET' | 'POST', url: string, body?: unknown): Promise<T> {
		const token = this.getToken().trim();
		if (token === '') {
			throw new TaskadeApiError(0, 'Add your Taskade personal access token in the plugin settings.');
		}
		const headers: Record<string, string> = {
			Authorization: `Bearer ${token}`,
			Accept: 'application/json',
		};
		const request: HttpRequest = { method, url, headers };
		if (body !== undefined) {
			headers['Content-Type'] = 'application/json';
			request.body = JSON.stringify(body);
		}
		let response: HttpResponse;
		try {
			response = await this.http(request);
		} catch {
			throw new TaskadeApiError(0, 'Could not reach Taskade. Check your network connection.');
		}
		if (response.status < 200 || response.status >= 300) {
			throw errorForStatus(response.status, response.json);
		}
		return response.json as T;
	}

	/** Lists the open (not archived) projects of every workspace that the token can see. */
	async listProjects(): Promise<TaskadeProject[]> {
		const spaces = await this.call<{ items?: NamedItem[] }>('POST', `${API_V2}/listSpaces`, {});
		const projects: TaskadeProject[] = [];
		for (const space of spaces.items ?? []) {
			const list = await this.call<{ items?: NamedItem[] }>('POST', `${API_V2}/listProjects`, {
				spaceId: space.id,
			});
			for (const project of list.items ?? []) {
				if (project.archived === true) {
					continue;
				}
				projects.push({
					id: project.id,
					name: project.name ?? 'Untitled',
					workspace: space.name ?? '',
				});
			}
		}
		return projects;
	}

	/** Lists every node of a project, in document order. The first node is the project title. */
	async listTasks(projectId: string): Promise<TaskadeTask[]> {
		const tasks: TaskadeTask[] = [];
		let after: string | null = null;
		for (let page = 0; page < MAX_TASK_PAGES; page++) {
			const params = new URLSearchParams({ limit: String(TASK_PAGE_SIZE) });
			if (after !== null) {
				params.set('after', after);
			}
			const result = await this.call<TaskPage>(
				'GET',
				`${API_V1}/projects/${encodeURIComponent(projectId)}/tasks?${params.toString()}`,
			);
			for (const item of result.items ?? []) {
				tasks.push({
					id: item.id,
					text: item.text ?? '',
					parentId: item.parentId,
					completed: item.completed === true,
				});
			}
			const next = result.hasMore === true ? (result.nextCursor ?? null) : null;
			if (next === null || next === after) {
				break;
			}
			after = next;
		}
		return tasks;
	}

	/** Adds each entry as a new task at the end of the project, in order. Returns the number of tasks created. */
	async createTasks(projectId: string, contents: string[]): Promise<number> {
		const tooLong = contents.find((content) => content.length > MAX_TASK_LENGTH);
		if (tooLong !== undefined) {
			throw new TaskadeApiError(0, `A task can have at most ${MAX_TASK_LENGTH} characters.`);
		}
		let created = 0;
		for (let start = 0; start < contents.length; start += MAX_TASKS_PER_REQUEST) {
			const batch = contents.slice(start, start + MAX_TASKS_PER_REQUEST);
			await this.call('POST', `${API_V1}/projects/${encodeURIComponent(projectId)}/tasks/`, {
				tasks: batch.map((content) => ({
					contentType: 'text/markdown',
					content,
					placement: 'beforeend',
				})),
			});
			created += batch.length;
		}
		return created;
	}
}
