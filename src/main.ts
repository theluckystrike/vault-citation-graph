import { Modal, Notice, Plugin, TFile, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	evaluateVaultCitationGraph,
	type BibSource,
	type CitationAuditReport,
	type VaultCitationNote,
} from './engine';
import { VaultCitationGraphModal } from './modal';
import {
	BATCH_STUBS_PRO_LEAD,
	EXPORT_AUDIT_PRO_LEAD,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
	bindPro,
	bindWhatPro,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
} from './pro';
import {
	DEFAULT_SETTINGS,
	VaultCitationGraphSettingTab,
	normalizeSettings,
	type VaultCitationGraphSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import WHATS_NEW from './whats-new.json';

const PRO_TICK_MS = 6 * 60 * 60 * 1000;

export default class VaultCitationGraphPlugin extends Plugin {
	settings: VaultCitationGraphSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: VaultCitationGraphSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	trackModal(modal: Modal): void {
		this.openModals.add(modal);
	}

	untrackModal(modal: Modal): void {
		this.openModals.delete(modal);
	}

	async onload(): Promise<void> {
		this.hello = setupHello(this, WHATS_NEW);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new VaultCitationGraphSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('book-open', 'Open citation graph workbench', () => {
			void this.openWorkbench();
		});

		this.addCommand({
			id: 'open-vault-citation-graph',
			name: 'Open citation graph workbench',
			callback: () => {
				void this.openWorkbench();
			},
		});

		this.addCommand({
			id: 'copy-citation-audit-report',
			name: 'Copy citation audit markdown report',
			callback: () => {
				void this.copyAuditMarkdown();
			},
		});

		this.addCommand({
			id: 'generate-literature-note-stubs',
			name: 'Generate missing literature note stubs',
			callback: () => {
				void this.runStubGeneration();
			},
		});

		this.addCommand({
			id: 'export-citation-graph-report',
			name: 'Export citation audit report and SVG graph to vault',
			callback: () => {
				void this.runAuditExport();
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => this.openWhatPro(),
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.registerInterval(
			window.setInterval(() => {
				void pro.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
	}

	async openWorkbench(): Promise<void> {
		const [bibSources, notes] = await Promise.all([
			this.collectBibSources(),
			this.collectVaultNotes(),
		]);
		new VaultCitationGraphModal(this.app, this, bibSources, notes).open();
	}

	openWhatPro(): void {
		openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
	}

	async collectBibSources(): Promise<BibSource[]> {
		const folderPrefix = this.settings.bibFolder.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
		const bibFiles = this.app.vault.getFiles().filter((f) => {
			if (f.extension.toLowerCase() !== 'bib') return false;
			if (!folderPrefix) return true;
			const parentPath = (f.parent?.path ?? '').toLowerCase();
			return parentPath === folderPrefix || parentPath.startsWith(`${folderPrefix}/`);
		});
		const sources: BibSource[] = [];
		for (const file of bibFiles) {
			const content = await this.app.vault.cachedRead(file);
			sources.push({ filename: file.path, content });
		}
		return sources;
	}

	async collectVaultNotes(): Promise<VaultCitationNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: VaultCitationNote[] = [];
		for (const file of files) {
			const content = await this.app.vault.cachedRead(file);
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
			const citekey =
				typeof fm?.citekey === 'string'
					? fm.citekey
					: typeof fm?.citation_key === 'string'
						? fm.citation_key
						: undefined;
			const doi = typeof fm?.doi === 'string' ? fm.doi : undefined;
			const title = typeof fm?.title === 'string' ? fm.title : file.basename;
			notes.push({
				path: file.path,
				basename: file.basename,
				folder: file.parent?.path ?? '',
				citekey,
				doi,
				title,
				content,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(): Promise<CitationAuditReport> {
		const [bibSources, notes] = await Promise.all([
			this.collectBibSources(),
			this.collectVaultNotes(),
		]);
		return evaluateVaultCitationGraph({
			bibSources,
			notes,
			literatureFolder: this.settings.literatureFolder,
			maxEntries: this.settings.maxEntries,
			includeCoCitations: this.settings.includeCoCitations,
			isPro: isPro(),
		});
	}

	async copyAuditMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard?.writeText(report.auditMarkdown);
		new Notice(`Copied citation audit for ${report.indexedEntries} BibTeX entries.`);
	}

	async runStubGeneration(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await this.writeLiteratureStubs(report);
	}

	async runAuditExport(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await this.exportAuditToVault(report);
	}

	async writeLiteratureStubs(report: CitationAuditReport): Promise<void> {
		if (!isPro()) { proNotice(BATCH_STUBS_PRO_LEAD); return; }
		const folder = normalizePath(this.settings.literatureFolder || 'Literature');
		await this.ensureFolder(folder);
		let created = 0;
		for (const stub of report.stubs) {
			const targetPath = normalizePath(`${folder}/${stub.filename}`);
			if (!this.app.vault.getAbstractFileByPath(targetPath)) {
				await this.app.vault.create(targetPath, stub.markdown);
				created += 1;
			}
		}
		new Notice(`Created ${created} literature note stubs in ${folder}.`);
	}

	async exportAuditToVault(report: CitationAuditReport): Promise<void> {
		if (!isPro()) { proNotice(EXPORT_AUDIT_PRO_LEAD); return; }
		const folder = normalizePath(this.settings.exportFolder || 'Citation Audits');
		await this.ensureFolder(folder);
		await this.upsertFile(normalizePath(`${folder}/${report.exportFilename}`), report.auditMarkdown);
		await this.upsertFile(normalizePath(`${folder}/citation-graph.svg`), report.graphSvg);
		new Notice(`Exported citation audit report and SVG map to ${folder}.`);
	}

	private async ensureFolder(folderPath: string): Promise<void> {
		if (!this.app.vault.getAbstractFileByPath(folderPath)) {
			await this.app.vault.createFolder(folderPath);
		}
	}

	private async upsertFile(filePath: string, content: string): Promise<void> {
		const existing = this.app.vault.getAbstractFileByPath(filePath);
		if (existing instanceof TFile) {
			await this.app.vault.modify(existing, content);
		} else {
			await this.app.vault.create(filePath, content);
		}
	}

	async loadSettings(): Promise<void> {
		const raw = (await this.loadData()) as Partial<VaultCitationGraphSettings> | null;
		this.settings = normalizeSettings(raw);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
