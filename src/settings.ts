import { PluginSettingTab, Setting, type App, type SettingDefinitionItem } from 'obsidian';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import { helloSettingItems } from './hello/settings';
import { FREE_MAX_ENTRIES, PRO_MAX_ENTRIES } from './engine';
import type VaultCitationGraphPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface VaultCitationGraphSettings {
	bibFolder: string;
	literatureFolder: string;
	exportFolder: string;
	maxEntries: number;
	includeCoCitations: boolean;
}

export const DEFAULT_SETTINGS: VaultCitationGraphSettings = {
	bibFolder: '',
	literatureFolder: 'Literature',
	exportFolder: 'Citation Audits',
	maxEntries: FREE_MAX_ENTRIES,
	includeCoCitations: false,
};

export function normalizeSettings(
	raw: Partial<VaultCitationGraphSettings> | null | undefined,
): VaultCitationGraphSettings {
	const rawEntries = Number(raw?.maxEntries);
	const maxEntries = Number.isFinite(rawEntries)
		? Math.max(10, Math.min(PRO_MAX_ENTRIES, Math.round(rawEntries)))
		: DEFAULT_SETTINGS.maxEntries;

	return {
		bibFolder: typeof raw?.bibFolder === 'string' ? raw.bibFolder.trim() : '',
		literatureFolder:
			typeof raw?.literatureFolder === 'string' && raw.literatureFolder.trim()
				? raw.literatureFolder.trim()
				: DEFAULT_SETTINGS.literatureFolder,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
		maxEntries,
		includeCoCitations: Boolean(raw?.includeCoCitations),
	};
}

export class VaultCitationGraphSettingTab extends PluginSettingTab {
	private plugin: VaultCitationGraphPlugin;

	constructor(app: App, plugin: VaultCitationGraphPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Citation graph defaults',
				items: [
					{
						name: 'BibTeX folder',
						desc: 'Optional folder prefix where your .bib bibliography files live.',
						control: { type: 'text', key: 'bibFolder', placeholder: 'Bibliography' },
					},
					{
						name: 'Literature notes folder',
						desc: 'Folder where literature notes are stored and where Pro creates new stubs.',
						control: { type: 'text', key: 'literatureFolder', placeholder: 'Literature' },
					},
					{
						name: 'Audit export folder',
						desc: 'Vault folder where Pro writes Markdown audit reports and SVG citation graphs.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Citation Audits' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (typeof value === 'string') {
			if (key === 'bibFolder') this.plugin.settings.bibFolder = value;
			else if (key === 'literatureFolder') this.plugin.settings.literatureFolder = value;
			else if (key === 'exportFolder') this.plugin.settings.exportFolder = value;
		}
		this.plugin.settings = normalizeSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}
}
