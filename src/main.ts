import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { obsidianHttp } from './http';
import { DEFAULT_SETTINGS, TaskadeSettingTab, type TaskadeSettings } from './settings';
import { TaskadeClient } from './taskade/client';

export default class TaskadePlugin extends Plugin {
	settings: TaskadeSettings = { ...DEFAULT_SETTINGS };
	readonly client = new TaskadeClient(obsidianHttp, () => this.settings.token);

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new TaskadeSettingTab(this.app, this));
		registerCommands(this);
	}

	async loadSettings(): Promise<void> {
		const data = (await this.loadData()) as Partial<TaskadeSettings> | null;
		this.settings = {
			...DEFAULT_SETTINGS,
			token: typeof data?.token === 'string' ? data.token : DEFAULT_SETTINGS.token,
		};
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
