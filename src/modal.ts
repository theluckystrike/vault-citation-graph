import { Modal, Notice, type App } from 'obsidian';
import {
	FREE_MAX_ENTRIES,
	evaluateVaultCitationGraph,
	type BibSource,
	type CitationAuditReport,
	type CitationStatus,
	type VaultCitationNote,
} from './engine';
import type VaultCitationGraphPlugin from './main';
import {
	COCITATION_PRO_LEAD,
	LARGE_BIB_PRO_LEAD,
	isPro,
	proNotice,
} from './pro';

type StatusFilter = 'all' | CitationStatus;

function appendSafeSvg(container: HTMLElement, svgMarkup: string): void {
	if (!svgMarkup.trim()) return;
	const parser = new DOMParser();
	const parsed = parser.parseFromString(svgMarkup, 'image/svg+xml');
	const root = parsed.documentElement;
	if (!root || root.tagName.toLowerCase() !== 'svg') return;
	container.appendChild(activeDocument.importNode(root, true));
}

export class VaultCitationGraphModal extends Modal {
	private plugin: VaultCitationGraphPlugin;
	private bibSources: BibSource[];
	private notes: VaultCitationNote[];
	private statusFilter: StatusFilter = 'all';
	private searchQuery = '';
	private entryLimit: number;
	private includeCoCitations: boolean;
	private lastReport: CitationAuditReport | null = null;
	private bodyEl: HTMLElement | null = null;

	constructor(
		app: App,
		plugin: VaultCitationGraphPlugin,
		bibSources: BibSource[],
		notes: VaultCitationNote[],
	) {
		super(app);
		this.plugin = plugin;
		this.bibSources = bibSources;
		this.notes = notes;
		this.entryLimit = plugin.settings.maxEntries;
		this.includeCoCitations = plugin.settings.includeCoCitations;
	}

	onOpen(): void {
		this.plugin.trackModal(this);
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('vcg-modal');

		contentEl.createEl('h2', { text: 'Vault citation graph' });

		const controls = contentEl.createDiv({ cls: 'vcg-controls' });

		const filterWrap = controls.createDiv({ cls: 'vcg-field' });
		filterWrap.createEl('label', { text: 'Audit filter' });
		const filterSelect = filterWrap.createEl('select');
		const filterOptions: Array<[StatusFilter, string]> = [
			['all', 'All references'],
			['linked', 'Linked citations'],
			['orphan-bib', 'Orphan BibTeX entries'],
			['uncited-lit', 'Uncited literature notes'],
			['missing-bib', 'Missing from BibTeX'],
			['duplicate-doi', 'Duplicate DOIs (pro)'],
		];
		for (const [val, label] of filterOptions) {
			const opt = filterSelect.createEl('option', { text: label, value: val });
			if (val === this.statusFilter) opt.selected = true;
		}
		filterSelect.addEventListener('change', () => {
			this.statusFilter = filterSelect.value as StatusFilter;
			this.renderReport();
		});

		const searchWrap = controls.createDiv({ cls: 'vcg-field' });
		searchWrap.createEl('label', { text: 'Search citekey or title' });
		const searchInput = searchWrap.createEl('input', {
			type: 'text',
			value: this.searchQuery,
			placeholder: 'Filter references',
		});
		searchInput.addEventListener('input', () => {
			this.searchQuery = searchInput.value.trim().toLowerCase();
			this.renderReport();
		});

		const capWrap = controls.createDiv({ cls: 'vcg-field' });
		capWrap.createEl('label', { text: 'Bibliography cap' });
		const capSelect = capWrap.createEl('select');
		for (const cap of [100, 1000, 10000]) {
			const label = cap <= FREE_MAX_ENTRIES ? `${cap} entries (free)` : `${cap} entries (pro)`;
			const opt = capSelect.createEl('option', { text: label, value: String(cap) });
			if (cap === this.entryLimit) opt.selected = true;
		}
		capSelect.addEventListener('change', () => {
			const entryLimit = Number(capSelect.value);
			if (entryLimit > FREE_MAX_ENTRIES && !isPro()) { proNotice(LARGE_BIB_PRO_LEAD); capSelect.value = String(FREE_MAX_ENTRIES); this.entryLimit = FREE_MAX_ENTRIES; } else { this.entryLimit = entryLimit; }
			this.renderReport();
		});

		const coWrap = controls.createDiv({ cls: 'vcg-field' });
		coWrap.createEl('label', { text: 'Co-citation mode' });
		const coSelect = coWrap.createEl('select');
		coSelect.createEl('option', { text: '1-hop citations (free)', value: 'off' });
		coSelect.createEl('option', { text: '2-hop co-citations (pro)', value: 'on' });
		coSelect.value = this.includeCoCitations && isPro() ? 'on' : 'off';
		coSelect.addEventListener('change', () => {
			const includeCoCitations = coSelect.value === 'on';
			if (includeCoCitations && !isPro()) { proNotice(COCITATION_PRO_LEAD); coSelect.value = 'off'; this.includeCoCitations = false; } else { this.includeCoCitations = includeCoCitations; }
			this.renderReport();
		});

		const actions = contentEl.createDiv({ cls: 'vcg-actions' });
		const copyBtn = actions.createEl('button', { text: 'Copy audit markdown' });
		copyBtn.addEventListener('click', () => {
			if (!this.lastReport) return;
			void navigator.clipboard?.writeText(this.lastReport.auditMarkdown);
			new Notice('Citation audit report copied to clipboard.');
		});

		const stubsBtn = actions.createEl('button', { text: 'Generate literature stubs (pro)' });
		stubsBtn.addEventListener('click', () => {
			if (!this.lastReport) return;
			void this.plugin.writeLiteratureStubs(this.lastReport);
		});

		const exportBtn = actions.createEl('button', {
			text: 'Export audit and SVG map (pro)',
			cls: 'mod-cta',
		});
		exportBtn.addEventListener('click', () => {
			if (!this.lastReport) return;
			void this.plugin.exportAuditToVault(this.lastReport);
		});

		this.bodyEl = contentEl.createDiv({ cls: 'vcg-body' });
		this.renderReport();
	}

	onClose(): void {
		this.plugin.untrackModal(this);
		this.contentEl.empty();
	}

	private renderReport(): void {
		if (!this.bodyEl) return;
		this.bodyEl.empty();

		const report = evaluateVaultCitationGraph({
			bibSources: this.bibSources,
			notes: this.notes,
			literatureFolder: this.plugin.settings.literatureFolder,
			maxEntries: this.entryLimit,
			includeCoCitations: this.includeCoCitations,
			isPro: isPro(),
		});
		this.lastReport = report;

		const summary = this.bodyEl.createDiv({ cls: 'vcg-summary-bar' });
		summary.createSpan({ text: `Indexed ${report.indexedEntries} entries`, cls: 'vcg-stat' });
		summary.createSpan({ text: `Linked ${report.linkedCount}`, cls: 'vcg-stat-accent' });
		summary.createSpan({ text: `Orphans ${report.orphanBibCount}`, cls: 'vcg-stat' });
		summary.createSpan({ text: `Missing ${report.missingBibCount}`, cls: 'vcg-stat' });

		const graphCard = this.bodyEl.createDiv({ cls: 'vcg-graph-card' });
		appendSafeSvg(graphCard, report.graphSvg);

		const filtered = report.records.filter((rec) => {
			if (this.statusFilter !== 'all' && rec.status !== this.statusFilter) return false;
			if (this.searchQuery) {
				const hay = `${rec.citekey} ${rec.title} ${rec.doi}`.toLowerCase();
				if (!hay.includes(this.searchQuery)) return false;
			}
			return true;
		});

		const wrap = this.bodyEl.createDiv({ cls: 'vcg-table-wrap' });
		if (filtered.length === 0) {
			wrap.createEl('p', { text: 'No references match the current filter.', cls: 'vcg-empty' });
			return;
		}
		const table = wrap.createEl('table', { cls: 'vcg-table' });
		const thead = table.createEl('thead');
		const hRow = thead.createEl('tr');
		hRow.createEl('th', { text: 'Citekey' });
		hRow.createEl('th', { text: 'Status' });
		hRow.createEl('th', { text: 'Citations' });
		hRow.createEl('th', { text: 'Literature note' });

		const tbody = table.createEl('tbody');
		for (const rec of filtered.slice(0, 100)) {
			const row = tbody.createEl('tr');
			row.createEl('td', { text: `@${rec.citekey}` });
			row.createEl('td', { text: rec.status });
			row.createEl('td', { text: String(rec.citationCount) });
			row.createEl('td', { text: rec.literatureNotePath ?? 'None' });
		}
	}
}
