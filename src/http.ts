import { requestUrl } from 'obsidian';
import type { HttpClient } from './taskade/client';

/** Sends API requests with Obsidian's requestUrl, which works on desktop and mobile. */
export const obsidianHttp: HttpClient = async (request) => {
	const response = await requestUrl({
		url: request.url,
		method: request.method,
		headers: request.headers,
		body: request.body,
		throw: false,
	});
	let json: unknown = null;
	try {
		json = response.json as unknown;
	} catch {
		json = null;
	}
	return { status: response.status, json };
};
