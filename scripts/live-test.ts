// Live test of the plugin's API code against the Taskade API, outside Obsidian.
//
// Usage: TASKADE_TOKEN=... TASKADE_WORKSPACE_ID=... node scripts/live-test.ts
//
// It creates a scratch project in the workspace, runs the import and send code on it,
// checks the results, and archives the project at the end. It never prints the token.

import assert from 'node:assert/strict';
import { selectionToTaskContents, toChecklist } from '../src/markdown.ts';
import {
	API_V1,
	API_V2,
	TaskadeApiError,
	TaskadeClient,
	type HttpClient,
	type HttpRequest,
	type HttpResponse,
} from '../src/taskade/client.ts';
import { buildOpenTaskTree, countTasks } from '../src/taskade/tasks.ts';

const token = process.env.TASKADE_TOKEN ?? '';
const workspaceId = process.env.TASKADE_WORKSPACE_ID ?? '';
if (token === '' || workspaceId === '') {
	console.error('Set TASKADE_TOKEN and TASKADE_WORKSPACE_ID.');
	process.exit(2);
}

// Keep well under the API rate limit (40 calls in 60 seconds for each IP address).
const GAP_MS = Number(process.env.TASKADE_GAP_MS ?? 6500);
let lastCall = 0;

async function send(request: HttpRequest, retries: number): Promise<HttpResponse> {
	const wait = lastCall + GAP_MS - Date.now();
	if (wait > 0) {
		await new Promise((resolve) => setTimeout(resolve, wait));
	}
	lastCall = Date.now();
	const response = await fetch(request.url, { method: request.method, headers: request.headers, body: request.body });
	const json: unknown = await response.json().catch(() => null);
	console.log(`${request.method} ${request.url.replace(/^https:\/\/www\.taskade\.com/, '')} -> ${response.status}`);
	if (response.status === 429 && retries > 0) {
		// Other clients on the same IP address can use up the limit. Wait one minute, then try again.
		await new Promise((resolve) => setTimeout(resolve, 61_000));
		return send(request, retries - 1);
	}
	return { status: response.status, json };
}

const nodeHttp: HttpClient = (request) => send(request, 2);

const client = new TaskadeClient(nodeHttp, () => token);

async function raw(method: 'POST', url: string, body: unknown): Promise<unknown> {
	const response = await nodeHttp({
		method,
		url,
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
		body: JSON.stringify(body),
	});
	assert.equal(response.status, 200, `${url} failed`);
	return response.json;
}

const PROJECT_MARKDOWN = [
	'# Obsidian plugin test',
	'',
	'- [ ] Write the brief',
	'  - [ ] Collect notes from calls',
	'  - [x] Old draft',
	'- [x] Book the venue',
	'  - [ ] Confirm the date',
	'- [ ] Send the invites',
].join('\n');

const SELECTION = [
	'- [ ] Call the printer',
	'',
	'## Review [[Q4 Plan]] with [[People/Ana|Ana]] ^abc123',
	'1. Order *badges* for the team',
	...Array.from({ length: 18 }, (_, index) => `- Placeholder line ${index + 1}`),
].join('\n');

let projectId = '';
try {
	const before = await client.listProjects();
	console.log(`listProjects: ${before.length} open projects in ${new Set(before.map((p) => p.workspace)).size} workspaces`);

	const created = (await raw('POST', `${API_V1}/workspaces/${workspaceId}/projects`, {
		contentType: 'text/markdown',
		content: PROJECT_MARKDOWN,
	})) as { item: { id: string } };
	projectId = created.item.id;
	console.log(`scratch project created: ${projectId}`);

	const after = await client.listProjects();
	assert.ok(after.some((p) => p.id === projectId), 'the new project is in the project list');
	console.log('listProjects: the scratch project is in the list');

	const tasks = await client.listTasks(projectId);
	const tree = buildOpenTaskTree(tasks);
	const checklist = toChecklist(tree).join('\n');
	console.log(`import: ${tasks.length} nodes, ${countTasks(tree)} open tasks\n${checklist}`);
	assert.equal(
		checklist,
		['- [ ] Write the brief', '\t- [ ] Collect notes from calls', '- [ ] Confirm the date', '- [ ] Send the invites'].join('\n'),
	);

	const contents = selectionToTaskContents(SELECTION);
	assert.equal(contents.length, 21);
	assert.equal(await client.createTasks(projectId, contents), 21);
	const afterSend = await client.listTasks(projectId);
	const added = afterSend.slice(tasks.length).map((task) => task.text);
	console.log(`send: ${added.length} new tasks, first 3: ${JSON.stringify(added.slice(0, 3))}, last: ${JSON.stringify(added.at(-1))}`);
	assert.deepEqual(added.slice(0, 3), ['Call the printer', 'Review Q4 Plan with Ana', 'Order badges for the team']);
	assert.equal(added.at(-1), 'Placeholder line 18');
	assert.equal(added.length, 21);

	const badToken = new TaskadeClient(nodeHttp, () => 'tskdp_not_a_real_token');
	await assert.rejects(badToken.listTasks(projectId), (error: unknown) => {
		assert.ok(error instanceof TaskadeApiError);
		console.log(`invalid token: ${error.status} "${error.message}"`);
		return error.status === 401;
	});
	await assert.rejects(client.listTasks('AAAAAAAAAAAAAAAA'), (error: unknown) => {
		assert.ok(error instanceof TaskadeApiError);
		console.log(`unknown project: ${error.status} "${error.message}"`);
		return error.status === 404;
	});
	console.log('LIVE TEST PASSED');
} finally {
	if (projectId !== '') {
		await raw('POST', `${API_V2}/archiveProject`, { projectId });
		console.log(`scratch project archived: ${projectId}`);
	}
}
