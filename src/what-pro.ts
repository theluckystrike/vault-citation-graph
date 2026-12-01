import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import {
	evaluateVaultCitationGraph,
	type BibSource,
	type VaultCitationNote,
} from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_BIB: BibSource[] = [
	{
		filename: 'library.bib',
		content: `@article{vaswani2017attention,
  title = {Attention Is All You Need},
  author = {Vaswani, Ashish and Shazeer, Noam},
  year = {2017},
  doi = {10.48550/arXiv.1706.03762},
  journal = {NeurIPS}
}
@article{lewis2020rag,
  title = {Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks},
  author = {Lewis, Patrick and Perez, Ethan},
  year = {2020},
  doi = {10.48550/arXiv.2005.11401},
  journal = {NeurIPS}
}`,
	},
];

const SAMPLE_NOTES: VaultCitationNote[] = [
	{
		path: 'Drafts/Survey.md',
		basename: 'Survey',
		folder: 'Drafts',
		content: 'Modern retrieval pipelines combine @vaswani2017attention and @lewis2020rag.',
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'co-citation-clusters': (el) => {
		const report = evaluateVaultCitationGraph({
			bibSources: SAMPLE_BIB,
			notes: SAMPLE_NOTES,
			includeCoCitations: true,
			isPro: true,
		});
		demoText(
			el,
			'Co-cited paper pairs discovered locally.',
			report.coCitationPairs
				.map((p) => `@${p.citekeyA} + @${p.citekeyB} (${p.weight} shared note)`)
				.join('\n'),
		);
	},
	'large-bibliography-audit': (el) => {
		const report = evaluateVaultCitationGraph({
			bibSources: SAMPLE_BIB,
			notes: SAMPLE_NOTES,
			maxEntries: 10000,
			isPro: true,
		});
		demoText(
			el,
			'Expanded bibliography indexing ceiling.',
			`Entry cap: ${report.effectiveEntryCap} entries across ${report.sourcesIndexed} source file.`,
		);
	},
	'batch-literature-stubs': (el) => {
		const report = evaluateVaultCitationGraph({
			bibSources: SAMPLE_BIB,
			notes: SAMPLE_NOTES,
			isPro: true,
		});
		demoText(
			el,
			`Generated ${report.stubs.length} literature note stubs.`,
			report.stubs[0]?.markdown.slice(0, 280) ?? '',
		);
	},
	'graph-audit-export': (el) => {
		const report = evaluateVaultCitationGraph({
			bibSources: SAMPLE_BIB,
			notes: SAMPLE_NOTES,
			isPro: true,
		});
		demoText(
			el,
			`Export target (${report.exportFilename}).`,
			report.auditMarkdown.slice(0, 300),
		);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
