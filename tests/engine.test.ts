import { describe, expect, it } from 'vitest';
import {
	FREE_MAX_ENTRIES,
	PRO_MAX_ENTRIES,
	evaluateVaultCitationGraph,
	extractCitekeysFromMarkdown,
	normalizeDoi,
	parseBibTex,
	renderCitationGraphSvg,
	renderLiteratureStub,
	type BibSource,
	type VaultCitationNote,
} from '../src/engine';

const SAMPLE_BIB: BibSource = {
	filename: 'references.bib',
	content: `@article{vaswani2017attention,
  title = {{Attention Is All You Need}},
  author = {Vaswani, Ashish and Shazeer, Noam},
  year = {2017},
  doi = {https://doi.org/10.48550/arXiv.1706.03762},
  journal = {NeurIPS}
}
@inproceedings{lewis2020rag,
  title = "Retrieval-Augmented Generation",
  author = "Lewis, Patrick and Perez, Ethan",
  year = 2020,
  doi = {doi:10.48550/arXiv.2005.11401},
  booktitle = {NeurIPS}
}
@book{orphan2021book,
  title = {Unused Reference Monograph},
  author = {Doe, Jane},
  year = {2021},
  publisher = {Academic Press}
}`,
};

const SAMPLE_NOTES: VaultCitationNote[] = [
	{
		path: 'Literature/@vaswani2017attention.md',
		basename: '@vaswani2017attention',
		folder: 'Literature',
		citekey: 'vaswani2017attention',
		doi: '10.48550/arXiv.1706.03762',
		content: '# Attention Is All You Need\nSelf reference @vaswani2017attention.',
	},
	{
		path: 'Drafts/Paper1.md',
		basename: 'Paper1',
		folder: 'Drafts',
		content: 'We build on [@vaswani2017attention; @lewis2020rag] and cite @missing2025key.',
	},
	{
		path: 'Drafts/Paper2.md',
		basename: 'Paper2',
		folder: 'Drafts',
		content: 'See @vaswani2017attention and @lewis2020rag for details.',
	},
];

describe('vault-citation-graph engine', () => {
	it('normalizes DOI URLs, prefixes, and trailing punctuation', () => {
		expect(normalizeDoi('https://doi.org/10.1000/XYZ123.')).toBe('10.1000/xyz123');
		expect(normalizeDoi('http://dx.doi.org/10.1145/3366423.3380211)')).toBe(
			'10.1145/3366423.3380211',
		);
		expect(normalizeDoi('doi: 10.48550/arXiv.1706.03762')).toBe('10.48550/arxiv.1706.03762');
		expect(normalizeDoi('not-a-doi')).toBe('');
		expect(normalizeDoi(null)).toBe('');
	});

	it('parses BibTeX entries with nested braces, quotes, and bare numbers', () => {
		const entries = parseBibTex(SAMPLE_BIB.content, SAMPLE_BIB.filename);
		expect(entries.length).toBe(3);
		expect(entries[0]?.citekey).toBe('vaswani2017attention');
		expect(entries[0]?.title).toBe('Attention Is All You Need');
		expect(entries[0]?.authors).toEqual(['Vaswani, Ashish', 'Shazeer, Noam']);
		expect(entries[0]?.doi).toBe('10.48550/arxiv.1706.03762');
		expect(entries[1]?.year).toBe('2020');
		expect(entries[2]?.venue).toBe('Academic Press');
	});

	it('ignores @comment, @preamble, and @string blocks in BibTeX', () => {
		const raw = `@comment{ignore me}\n@string{j = {Journal}}\n@article{k2024, title={Real}, year={2024}}`;
		const entries = parseBibTex(raw);
		expect(entries.length).toBe(1);
		expect(entries[0]?.citekey).toBe('k2024');
	});

	it('extracts Pandoc and Obsidian citekeys while ignoring emails and code fences', () => {
		const md = `Email me at alice@example.com.\n\`\`\`\n@ignoredInCode\n\`\`\`\nCite [@smith2020; @jones2021] and @lee2022.`;
		expect(extractCitekeysFromMarkdown(md)).toEqual(['jones2021', 'lee2022', 'smith2020']);
	});

	it('links literature notes, counts citations, and flags orphans and missing citekeys', () => {
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB],
			notes: SAMPLE_NOTES,
			isPro: false,
		});
		expect(report.indexedEntries).toBe(3);
		expect(report.linkedCount).toBe(2);
		expect(report.orphanBibCount).toBe(1);
		expect(report.missingBibCount).toBe(1);

		const vaswani = report.records.find((r) => r.citekey === 'vaswani2017attention');
		expect(vaswani?.literatureNotePath).toBe('Literature/@vaswani2017attention.md');
		expect(vaswani?.citationCount).toBe(2);

		const missing = report.records.find((r) => r.citekey === 'missing2025key');
		expect(missing?.status).toBe('missing-bib');
	});

	it('flags uncited literature notes when a literature note exists with zero citations', () => {
		const notes: VaultCitationNote[] = [
			{
				path: 'Literature/@orphan2021book.md',
				basename: '@orphan2021book',
				folder: 'Literature',
				citekey: 'orphan2021book',
				content: '# Unused Reference Monograph',
			},
		];
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB],
			notes,
			isPro: false,
		});
		const orphan = report.records.find((r) => r.citekey === 'orphan2021book');
		expect(orphan?.status).toBe('uncited-lit');
		expect(report.uncitedLitCount).toBe(1);
	});

	it('matches literature notes by normalized DOI when citekey frontmatter is absent', () => {
		const notes: VaultCitationNote[] = [
			{
				path: 'Literature/Attention Notes.md',
				basename: 'Attention Notes',
				folder: 'Literature',
				doi: 'https://doi.org/10.48550/arXiv.1706.03762',
				content: 'Summary of attention.',
			},
		];
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB],
			notes,
			isPro: false,
		});
		const rec = report.records.find((r) => r.citekey === 'vaswani2017attention');
		expect(rec?.literatureNotePath).toBe('Literature/Attention Notes.md');
	});

	it('enforces Free 100-entry and single-source cap while hiding Pro co-citations', () => {
		const bigBib = Array.from(
			{ length: 140 },
			(_, i) => `@article{ref${i}, title={Paper ${i}}, year={2024}}`,
		).join('\n');
		const report = evaluateVaultCitationGraph({
			bibSources: [
				{ filename: 'a.bib', content: bigBib },
				{ filename: 'b.bib', content: '@article{extra1, title={Extra}, year={2025}}' },
			],
			notes: SAMPLE_NOTES,
			maxEntries: 5000,
			includeCoCitations: true,
			isPro: false,
		});
		expect(report.sourcesIndexed).toBe(1);
		expect(report.effectiveEntryCap).toBe(FREE_MAX_ENTRIES);
		expect(report.indexedEntries).toBe(FREE_MAX_ENTRIES);
		expect(report.truncatedEntries).toBe(true);
		expect(report.coCitationPairs).toEqual([]);
	});

	it('unlocks multi-BibTeX indexing, duplicate DOI detection, and co-citation pairs in Pro', () => {
		const dupBib: BibSource = {
			filename: 'second.bib',
			content: `@article{vaswani_dup, title={Attention Dup}, year={2017}, doi={10.48550/arXiv.1706.03762}}`,
		};
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB, dupBib],
			notes: SAMPLE_NOTES,
			maxEntries: PRO_MAX_ENTRIES,
			includeCoCitations: true,
			isPro: true,
		});
		expect(report.sourcesIndexed).toBe(2);
		expect(report.effectiveEntryCap).toBe(PRO_MAX_ENTRIES);
		expect(report.duplicateDoiCount).toBe(1);
		expect(report.duplicateDois[0]?.citekeys).toEqual(['vaswani2017attention', 'vaswani_dup']);
		expect(report.coCitationPairs.length).toBeGreaterThan(0);
		expect(report.coCitationPairs[0]?.weight).toBe(2);
		expect(report.auditMarkdown).toContain('## Co-citation pairs');
	});

	it('generates clean YAML literature note stubs for unlinked BibTeX entries', () => {
		const entry = parseBibTex(SAMPLE_BIB.content)[1]!;
		const stub = renderLiteratureStub(entry);
		expect(stub.filename).toBe('@lewis2020rag.md');
		expect(stub.markdown).toContain('citekey: "lewis2020rag"');
		expect(stub.markdown).toContain('doi: "10.48550/arxiv.2005.11401"');
		expect(stub.markdown).toContain('# Retrieval-Augmented Generation');
	});

	it('renders valid self-contained SVG citation graph without external scripts', () => {
		const svg = renderCitationGraphSvg(
			[
				{ id: 'paper:k1', label: '@k1', kind: 'paper', degree: 2 },
				{ id: 'note:A.md', label: 'A', kind: 'note', degree: 1 },
			],
			[{ from: 'note:A.md', to: 'paper:k1' }],
		);
		expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
		expect(svg).toContain('<circle');
		expect(svg).toContain('<line');
		expect(svg).not.toContain('<script');
	});

	it('handles empty bibliography and empty notes cleanly', () => {
		const report = evaluateVaultCitationGraph({ bibSources: [], notes: [], isPro: true });
		expect(report.indexedEntries).toBe(0);
		expect(report.records).toEqual([]);
		expect(report.nodes).toEqual([]);
		expect(report.edges).toEqual([]);
		expect(report.graphSvg).toContain('No citation links found yet');
	});

	it('builds graph edges and node degrees accurately', () => {
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB],
			notes: SAMPLE_NOTES,
			isPro: false,
		});
		expect(report.edges.length).toBe(5);
		const paperNode = report.nodes.find((n) => n.id === 'paper:vaswani2017attention');
		expect(paperNode?.degree).toBe(2);
	});

	it('sorts records by descending citation count then alphabetically by citekey', () => {
		const report = evaluateVaultCitationGraph({
			bibSources: [SAMPLE_BIB],
			notes: SAMPLE_NOTES,
			isPro: false,
		});
		expect(report.records[0]?.citekey).toBe('lewis2020rag');
		expect(report.records[1]?.citekey).toBe('vaswani2017attention');
	});
});
