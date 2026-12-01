import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'co-citation-clusters',
		line: 'Compute 2-hop co-citation pairs and shared-reference clusters across your academic notes.',
		gate: { file: 'src/modal.ts', text: 'if (includeCoCitations && !isPro()) { proNotice(COCITATION_PRO_LEAD);' },
	},
	{
		id: 'large-bibliography-audit',
		line: 'Index up to 10,000 BibTeX entries across multiple .bib files with duplicate DOI detection.',
		gate: { file: 'src/modal.ts', text: 'if (entryLimit > FREE_MAX_ENTRIES && !isPro()) { proNotice(LARGE_BIB_PRO_LEAD);' },
	},
	{
		id: 'batch-literature-stubs',
		line: 'Generate formatted literature note stubs with YAML frontmatter directly into your vault.',
		gate: { file: 'src/main.ts', text: 'if (!isPro()) { proNotice(BATCH_STUBS_PRO_LEAD); return; }' },
	},
	{
		id: 'graph-audit-export',
		line: 'Write Markdown citation audit reports and standalone SVG citation graph maps to your vault.',
		gate: { file: 'src/main.ts', text: 'if (!isPro()) { proNotice(EXPORT_AUDIT_PRO_LEAD); return; }' },
	},
];
