import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	API_V1,
	API_V2,
	MAX_TASK_LENGTH,
	TaskadeApiError,
	TaskadeClient,
	type HttpRequest,
	type HttpResponse,
} from '../src/taskade/client.ts';

function fakeHttp(responses: HttpResponse[]): { calls: HttpRequest[]; http: (request: HttpRequest) => Promise<HttpResponse> } {
	const calls: HttpRequest[] = [];
	return {
		calls,
		http: async (request) => {
			calls.push(request);
			const next = responses.shift();
			if (next === undefined) {
				throw new Error('unexpected request');
			}
			return next;
		},
	};
}

void test('listProjects lists the open projects of each workspace', async () => {
	const { calls, http } = fakeHttp([
		{ status: 200, json: { ok: true, items: [{ id: 's1', name: 'Home' }, { id: 's2', name: 'Team' }] } },
		{ status: 200, json: { ok: true, items: [{ id: 'p1', name: 'Roadmap' }, { id: 'p2', name: 'Old', archived: true }] } },
		{ status: 200, json: { ok: true, items: [{ id: 'p3' }] } },
	]);
	const client = new TaskadeClient(http, () => ' tskdp_example ');
	const projects = await client.listProjects();
	assert.deepEqual(projects, [
		{ id: 'p1', name: 'Roadmap', workspace: 'Home' },
		{ id: 'p3', name: 'Untitled', workspace: 'Team' },
	]);
	assert.equal(calls[0]?.url, `${API_V2}/listSpaces`);
	assert.equal(calls[0]?.method, 'POST');
	assert.equal(calls[0]?.headers.Authorization, 'Bearer tskdp_example');
	assert.equal(calls[1]?.body, JSON.stringify({ spaceId: 's1' }));
	assert.equal(calls[2]?.body, JSON.stringify({ spaceId: 's2' }));
});

void test('listTasks follows the cursor until the last page', async () => {
	const { calls, http } = fakeHttp([
		{ status: 200, json: { ok: true, items: [{ id: 'root', text: 'Title' }, { id: 't1', text: 'One', parentId: 'root', completed: false }], hasMore: true, nextCursor: 't1' } },
		{ status: 200, json: { ok: true, items: [{ id: 't2', text: 'Two', parentId: 'root', completed: true }], hasMore: false, nextCursor: null } },
	]);
	const client = new TaskadeClient(http, () => 'tskdp_example');
	const tasks = await client.listTasks('proj/1');
	assert.deepEqual(tasks, [
		{ id: 'root', text: 'Title', parentId: undefined, completed: false },
		{ id: 't1', text: 'One', parentId: 'root', completed: false },
		{ id: 't2', text: 'Two', parentId: 'root', completed: true },
	]);
	assert.equal(calls[0]?.url, `${API_V1}/projects/proj%2F1/tasks?limit=1000`);
	assert.equal(calls[1]?.url, `${API_V1}/projects/proj%2F1/tasks?limit=1000&after=t1`);
	assert.equal(calls[0]?.body, undefined);
	assert.equal(calls[0]?.headers['Content-Type'], undefined);
});

void test('listTasks stops when the cursor does not move', async () => {
	const page = { status: 200, json: { ok: true, items: [], hasMore: true, nextCursor: 'same' } };
	const { calls, http } = fakeHttp([page, page, page]);
	const client = new TaskadeClient(http, () => 'tskdp_example');
	await client.listTasks('p');
	assert.equal(calls.length, 2);
});

void test('createTasks sends batches of 20 Markdown tasks at the end of the project', async () => {
	const ok = { status: 200, json: { ok: true, item: [] } };
	const { calls, http } = fakeHttp([ok, ok]);
	const client = new TaskadeClient(http, () => 'tskdp_example');
	const contents = Array.from({ length: 23 }, (_, index) => `Task ${index + 1}`);
	assert.equal(await client.createTasks('p1', contents), 23);
	assert.equal(calls.length, 2);
	assert.equal(calls[0]?.url, `${API_V1}/projects/p1/tasks/`);
	assert.equal(calls[0]?.headers['Content-Type'], 'application/json');
	const first = JSON.parse(calls[0]?.body ?? '{}') as { tasks: Array<{ content: string; contentType: string; placement: string }> };
	const second = JSON.parse(calls[1]?.body ?? '{}') as { tasks: unknown[] };
	assert.equal(first.tasks.length, 20);
	assert.equal(second.tasks.length, 3);
	assert.deepEqual(first.tasks[0], { contentType: 'text/markdown', content: 'Task 1', placement: 'beforeend' });
});

void test('createTasks refuses a task that is too long before it sends anything', async () => {
	const { calls, http } = fakeHttp([]);
	const client = new TaskadeClient(http, () => 'tskdp_example');
	await assert.rejects(client.createTasks('p1', ['ok', 'x'.repeat(MAX_TASK_LENGTH + 1)]), TaskadeApiError);
	assert.equal(calls.length, 0);
});

void test('a missing token stops the call before any request', async () => {
	const { calls, http } = fakeHttp([]);
	const client = new TaskadeClient(http, () => '  ');
	await assert.rejects(client.listProjects(), /personal access token/);
	assert.equal(calls.length, 0);
});

void test('errors map to plain messages and never hold the token', async () => {
	const cases: Array<[number, unknown, RegExp]> = [
		[401, { ok: false, message: 'Unauthorized' }, /did not accept the token/],
		[404, { ok: false, message: 'Document not found' }, /could not find the project/],
		[429, null, /rate limit/],
		[403, { ok: false, message: 'Plan limit' }, /\(403\): Plan limit/],
		[500, 'not json', /\(500\)\.$/],
	];
	for (const [status, json, pattern] of cases) {
		const { http } = fakeHttp([{ status, json }]);
		const client = new TaskadeClient(http, () => 'tskdp_secret_value');
		await assert.rejects(client.listTasks('p1'), (error: unknown) => {
			assert.ok(error instanceof TaskadeApiError);
			assert.equal(error.status, status);
			assert.match(error.message, pattern);
			assert.doesNotMatch(error.message, /tskdp_secret_value/);
			return true;
		});
	}
});

void test('a network failure becomes a plain error', async () => {
	const client = new TaskadeClient(async () => {
		throw new Error('socket hang up Bearer tskdp_secret_value');
	}, () => 'tskdp_secret_value');
	await assert.rejects(client.listProjects(), (error: unknown) => {
		assert.ok(error instanceof TaskadeApiError);
		assert.equal(error.status, 0);
		assert.doesNotMatch(error.message, /tskdp_/);
		return true;
	});
});
