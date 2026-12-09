import { App, PluginSettingTab, type Setting, type SettingDefinitionItem } from 'obsidian';
import type TaskadePlugin from './main';

export interface TaskadeSettings {
	token: string;
}

export const DEFAULT_SETTINGS: TaskadeSettings = {
	token: '',
};

export class TaskadeSettingTab extends PluginSettingTab {
	private readonly plugin: TaskadePlugin;

	constructor(app: App, plugin: TaskadePlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Personal access token',
				desc: 'Create a token in Taskade under Settings, then API. The plugin keeps it in the plugin data of this vault and sends it only to the Taskade API.',
				aliases: ['API token', 'Taskade token'],
				render: (setting: Setting) => {
					setting.addText((text) => {
						text.inputEl.type = 'password';
						text.inputEl.autocomplete = 'off';
						text.setPlaceholder('tskdp_...')
							.setValue(this.plugin.settings.token)
							.onChange(async (value) => {
								this.plugin.settings.token = value.trim();
								await this.plugin.saveSettings();
							});
					});
				},
			},
		];
	}
}
