import { describe, expect, it } from 'vitest';
import { App } from 'obsidian';
import VaultCitationGraphPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import { isPro } from '../src/pro';
import manifest from '../manifest.json';

describe('VaultCitationGraphPlugin lifecycle', () => {
	it('normalizes settings safely within bounds', () => {
		expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		const normalized = normalizeSettings({
			bibFolder: '  Refs  ',
			literatureFolder: '  Papers  ',
			exportFolder: '  Audits  ',
			maxEntries: 999999,
			includeCoCitations: true,
		});
		expect(normalized.bibFolder).toBe('Refs');
		expect(normalized.literatureFolder).toBe('Papers');
		expect(normalized.exportFolder).toBe('Audits');
		expect(normalized.maxEntries).toBe(10000);
		expect(normalized.includeCoCitations).toBe(true);
	});

	it('loads and unloads cleanly with Free Pro state', async () => {
		const app = new App();
		const plugin = new VaultCitationGraphPlugin(app, manifest);
		await plugin.onload();
		expect(plugin.pro).not.toBeNull();
		expect(isPro()).toBe(false);
		expect(plugin.settings.literatureFolder).toBe('Literature');
		plugin.onunload();
		expect(plugin.pro).toBeNull();
		expect(plugin.openModals.size).toBe(0);
	});

	it('evaluates empty vault without throwing', async () => {
		const app = new App();
		const plugin = new VaultCitationGraphPlugin(app, manifest);
		await plugin.onload();
		const report = await plugin.evaluateCurrentVault();
		expect(report.indexedEntries).toBe(0);
		expect(report.records).toEqual([]);
		plugin.onunload();
	});
});
