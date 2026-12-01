export type CitationStatus =
	| 'linked'
	| 'uncited-lit'
	| 'orphan-bib'
	| 'missing-bib'
	| 'duplicate-doi';

export interface BibEntry {
	citekey: string;
	entryType: string;
	title: string;
	authors: string[];
	year: string;
	doi: string;
	venue: string;
	sourceFile: string;
}

export interface VaultCitationNote {
	path: string;
	basename: string;
	folder: string;
	citekey?: string;
	doi?: string;
	title?: string;
	content: string;
}

export interface BibSource {
	filename: string;
	content: string;
}

export interface CitationGraphRequest {
	bibSources: BibSource[];
	notes: VaultCitationNote[];
	literatureFolder?: string;
	maxEntries?: number;
	includeCoCitations?: boolean;
	isPro?: boolean;
}

export interface CitationRecord {
	citekey: string;
	title: string;
	authors: string[];
	year: string;
	doi: string;
	venue: string;
	sourceFile: string;
	literatureNotePath: string | null;
	citedByPaths: string[];
	citationCount: number;
	status: CitationStatus;
}

export interface CoCitationPair {
	citekeyA: string;
	citekeyB: string;
	sharedNotes: string[];
	weight: number;
}

export interface LiteratureStub {
	citekey: string;
	filename: string;
	markdown: string;
}

export interface CitationGraphNode {
	id: string;
	label: string;
	kind: 'paper' | 'note';
	degree: number;
}

export interface CitationGraphEdge {
	from: string;
	to: string;
}

export interface CitationAuditReport {
	totalBibEntriesParsed: number;
	indexedEntries: number;
	truncatedEntries: boolean;
	effectiveEntryCap: number;
	sourcesIndexed: number;
	records: CitationRecord[];
	linkedCount: number;
	orphanBibCount: number;
	uncitedLitCount: number;
	missingBibCount: number;
	duplicateDoiCount: number;
	duplicateDois: Array<{ doi: string; citekeys: string[] }>;
	coCitationPairs: CoCitationPair[];
	nodes: CitationGraphNode[];
	edges: CitationGraphEdge[];
	graphSvg: string;
	stubs: LiteratureStub[];
	auditMarkdown: string;
	exportFilename: string;
}

export const FREE_MAX_ENTRIES = 100;
export const PRO_MAX_ENTRIES = 10000;

export function normalizeDoi(raw: string | undefined | null): string {
	if (!raw) return '';
	const cleaned = raw
		.trim()
		.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
		.replace(/^doi:\s*/i, '')
		.replace(/[.,;)\]]+$/, '')
		.trim()
		.toLowerCase();
	return /^10\.\d{4,9}\/\S+/.test(cleaned) ? cleaned : '';
}

function escapeXml(raw: string): string {
	return raw
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

function cleanBibValue(raw: string): string {
	let val = raw.trim();
	while (
		(val.startsWith('{') && val.endsWith('}')) ||
		(val.startsWith('"') && val.endsWith('"'))
	) {
		val = val.slice(1, -1).trim();
	}
	return val.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

function splitAuthors(raw: string): string[] {
	if (!raw.trim()) return [];
	return raw
		.split(/\s+and\s+/i)
		.map((a) => a.trim())
		.filter(Boolean);
}

/**
 * Pure local BibTeX parser supporting balanced braces and quoted field values.
 */
export function parseBibTex(content: string, sourceFile = 'references.bib'): BibEntry[] {
	const entries: BibEntry[] = [];
	if (!content || !content.trim()) return entries;

	const headerRe = /@([A-Za-z]+)\s*\{\s*([^,\s]+)\s*,/g;
	let match: RegExpExecArray | null = headerRe.exec(content);

	while (match !== null) {
		const entryType = (match[1] ?? '').toLowerCase();
		const citekey = (match[2] ?? '').trim();
		const bodyStart = match.index + match[0].length;

		if (entryType === 'comment' || entryType === 'preamble' || entryType === 'string') {
			match = headerRe.exec(content);
			continue;
		}

		let depth = 1;
		let i = bodyStart;
		while (i < content.length && depth > 0) {
			const ch = content[i];
			if (ch === '{') depth += 1;
			else if (ch === '}') depth -= 1;
			i += 1;
		}

		const body = content.slice(bodyStart, Math.max(bodyStart, i - 1));
		const fields: Record<string, string> = {};

		let pos = 0;
		while (pos < body.length) {
			while (pos < body.length && /[\s,]/.test(body[pos] ?? '')) pos += 1;
			const keyStart = pos;
			while (pos < body.length && /[A-Za-z0-9_-]/.test(body[pos] ?? '')) pos += 1;
			const fieldName = body.slice(keyStart, pos).toLowerCase();
			while (pos < body.length && /\s/.test(body[pos] ?? '')) pos += 1;
			if (!fieldName || body[pos] !== '=') {
				while (pos < body.length && body[pos] !== ',') pos += 1;
				pos += 1;
				continue;
			}
			pos += 1;
			while (pos < body.length && /\s/.test(body[pos] ?? '')) pos += 1;

			let val = '';
			const opener = body[pos];
			if (opener === '{') {
				let d = 0;
				const vStart = pos;
				while (pos < body.length) {
					if (body[pos] === '{') d += 1;
					else if (body[pos] === '}') {
						d -= 1;
						if (d === 0) {
							pos += 1;
							break;
						}
					}
					pos += 1;
				}
				val = body.slice(vStart, pos);
			} else if (opener === '"') {
				const vStart = pos;
				pos += 1;
				while (pos < body.length) {
					if (body[pos] === '"' && body[pos - 1] !== '\\') {
						pos += 1;
						break;
					}
					pos += 1;
				}
				val = body.slice(vStart, pos);
			} else {
				const vStart = pos;
				while (pos < body.length && body[pos] !== ',' && body[pos] !== '\n') pos += 1;
				val = body.slice(vStart, pos);
			}

			fields[fieldName] = cleanBibValue(val);
		}

		entries.push({
			citekey,
			entryType,
			title: fields.title ?? citekey,
			authors: splitAuthors(fields.author ?? ''),
			year: fields.year ?? '',
			doi: normalizeDoi(fields.doi ?? ''),
			venue: fields.journal ?? fields.booktitle ?? fields.publisher ?? '',
			sourceFile,
		});

		headerRe.lastIndex = i;
		match = headerRe.exec(content);
	}

	return entries;
}

/**
 * Extracts Pandoc/Obsidian citekeys (@key, [@key], [[@key]]) from Markdown content,
 * ignoring email addresses and fenced code blocks.
 */
export function extractCitekeysFromMarkdown(markdown: string): string[] {
	if (!markdown) return [];
	const stripped = markdown.replace(/```[\s\S]*?```/g, ' ');
	const found = new Set<string>();
	const re = /(?:^|[\s([;])@([A-Za-z][A-Za-z0-9_:-]{1,64})/gm;
	let m: RegExpExecArray | null = re.exec(stripped);
	while (m !== null) {
		const key = (m[1] ?? '').replace(/[.,;:)\]]+$/, '');
		if (key) found.add(key);
		m = re.exec(stripped);
	}
	return [...found].sort((a, b) => a.localeCompare(b));
}

function normalizeTitleKey(raw: string): string {
	return raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function renderLiteratureStub(entry: BibEntry): LiteratureStub {
	const authorsYaml =
		entry.authors.length > 0
			? entry.authors.map((a) => `  - "${a.replace(/"/g, '\\"')}"`).join('\n')
			: '  - "Unknown"';
	const lines = [
		'---',
		`citekey: "${entry.citekey}"`,
		`title: "${entry.title.replace(/"/g, '\\"')}"`,
		`year: "${entry.year}"`,
		`doi: "${entry.doi}"`,
		`venue: "${entry.venue.replace(/"/g, '\\"')}"`,
		'authors:',
		authorsYaml,
		'tags:',
		'  - literature-note',
		'---',
		'',
		`# ${entry.title}`,
		'',
		`Citation key: \`@${entry.citekey}\``,
		'',
		'## Summary',
		'',
		'## Key claims',
		'',
		'## Vault links',
		'',
	];
	return {
		citekey: entry.citekey,
		filename: `@${entry.citekey}.md`,
		markdown: lines.join('\n'),
	};
}

export function renderCitationGraphSvg(
	nodes: CitationGraphNode[],
	edges: CitationGraphEdge[],
): string {
	const width = 520;
	const height = 260;
	const cx = width / 2;
	const cy = height / 2;
	const radius = 92;

	const parts: string[] = [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Vault citation graph">`,
		`<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="var(--background-secondary, #1e1e2e)" stroke="var(--background-modifier-border, #3b3b52)"/>`,
		`<text x="16" y="24" font-size="13" font-weight="600" fill="var(--text-normal, #cdd6f4)">Local citation graph (${nodes.length} nodes, ${edges.length} edges)</text>`,
	];

	const visibleNodes = nodes.slice(0, 18);
	if (visibleNodes.length === 0) {
		parts.push(
			`<text x="16" y="130" font-size="12" fill="var(--text-muted, #a6adc8)">No citation links found yet</text>`,
		);
		parts.push('</svg>');
		return parts.join('');
	}

	const posMap = new Map<string, { x: number; y: number }>();
	visibleNodes.forEach((node, idx) => {
		const angle = (idx / visibleNodes.length) * Math.PI * 2 - Math.PI / 2;
		const x = Math.round((cx + Math.cos(angle) * radius * 1.65) * 10) / 10;
		const y = Math.round((cy + 10 + Math.sin(angle) * radius) * 10) / 10;
		posMap.set(node.id, { x, y });
	});

	for (const edge of edges) {
		const a = posMap.get(edge.from);
		const b = posMap.get(edge.to);
		if (!a || !b) continue;
		parts.push(
			`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="var(--text-muted, #6c7086)" stroke-opacity="0.55" stroke-width="1.3"/>`,
		);
	}

	for (const node of visibleNodes) {
		const pt = posMap.get(node.id);
		if (!pt) continue;
		const r = Math.min(11, 5 + node.degree);
		const fill =
			node.kind === 'paper'
				? 'var(--interactive-accent, #7c3aed)'
				: 'var(--text-accent, #38bdf8)';
		const shortLabel = node.label.length > 14 ? `${node.label.slice(0, 13)}...` : node.label;
		parts.push(
			`<circle cx="${pt.x}" cy="${pt.y}" r="${r}" fill="${fill}"/>`,
			`<text x="${pt.x}" y="${pt.y - r - 4}" text-anchor="middle" font-size="10" fill="var(--text-normal, #cdd6f4)">${escapeXml(shortLabel)}</text>`,
		);
	}

	parts.push('</svg>');
	return parts.join('');
}

export function evaluateVaultCitationGraph(req: CitationGraphRequest): CitationAuditReport {
	const isPro = Boolean(req.isPro);
	const allowedSources = isPro ? req.bibSources : req.bibSources.slice(0, 1);
	const allParsed: BibEntry[] = [];
	for (const src of allowedSources) {
		allParsed.push(...parseBibTex(src.content, src.filename));
	}

	const maxAllowed = isPro ? PRO_MAX_ENTRIES : FREE_MAX_ENTRIES;
	const requestedCap =
		typeof req.maxEntries === 'number' && req.maxEntries > 0
			? Math.floor(req.maxEntries)
			: maxAllowed;
	const effectiveEntryCap = Math.min(requestedCap, maxAllowed);
	const indexed = allParsed.slice(0, effectiveEntryCap);
	const truncatedEntries = allParsed.length > indexed.length;

	// Detect duplicate DOIs
	const doiToKeys = new Map<string, string[]>();
	for (const entry of indexed) {
		if (!entry.doi) continue;
		const list = doiToKeys.get(entry.doi) ?? [];
		list.push(entry.citekey);
		doiToKeys.set(entry.doi, list);
	}
	const duplicateDois = [...doiToKeys.entries()]
		.filter(([, keys]) => keys.length > 1)
		.map(([doi, citekeys]) => ({ doi, citekeys: [...citekeys].sort() }))
		.sort((a, b) => a.doi.localeCompare(b.doi));
	const dupKeySet = new Set<string>(duplicateDois.flatMap((d) => d.citekeys));

	// Map literature notes by citekey, normalized DOI, and normalized title
	const litByCitekey = new Map<string, string>();
	const litByDoi = new Map<string, string>();
	const litByTitle = new Map<string, string>();
	const litFolder = (req.literatureFolder ?? '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();

	for (const note of req.notes) {
		const explicitKey = note.citekey?.replace(/^@/, '').trim();
		const basenameKey = note.basename.startsWith('@') ? note.basename.slice(1).trim() : '';
		const noteKey = explicitKey || basenameKey;
		if (noteKey) {
			litByCitekey.set(noteKey.toLowerCase(), note.path);
		}
		const nDoi = normalizeDoi(note.doi);
		if (nDoi) {
			litByDoi.set(nDoi, note.path);
		}
		const inLitFolder =
			!litFolder ||
			note.folder.toLowerCase() === litFolder ||
			note.folder.toLowerCase().startsWith(`${litFolder}/`);
		if (inLitFolder && note.title) {
			litByTitle.set(normalizeTitleKey(note.title), note.path);
		}
	}

	// Scan note citations
	const citekeyToNotePaths = new Map<string, Set<string>>();
	const noteToCitekeys = new Map<string, string[]>();

	for (const note of req.notes) {
		const cited = extractCitekeysFromMarkdown(note.content);
		const ownKey = (note.citekey ?? (note.basename.startsWith('@') ? note.basename.slice(1) : ''))
			.replace(/^@/, '')
			.trim()
			.toLowerCase();
		const externalCited = cited.filter((k) => k.toLowerCase() !== ownKey);
		noteToCitekeys.set(note.path, externalCited);
		for (const key of externalCited) {
			const lower = key.toLowerCase();
			const set = citekeyToNotePaths.get(lower) ?? new Set<string>();
			set.add(note.path);
			citekeyToNotePaths.set(lower, set);
		}
	}

	const bibKeyMap = new Map<string, BibEntry>();
	const records: CitationRecord[] = [];

	for (const entry of indexed) {
		const lowerKey = entry.citekey.toLowerCase();
		bibKeyMap.set(lowerKey, entry);

		const litPath =
			litByCitekey.get(lowerKey) ??
			(entry.doi ? litByDoi.get(entry.doi) : undefined) ??
			litByTitle.get(normalizeTitleKey(entry.title)) ??
			null;
		const citedByPaths = [...(citekeyToNotePaths.get(lowerKey) ?? new Set<string>())].sort();

		let status: CitationStatus = 'orphan-bib';
		if (isPro && dupKeySet.has(entry.citekey)) {
			status = 'duplicate-doi';
		} else if (citedByPaths.length > 0) {
			status = 'linked';
		} else if (litPath) {
			status = 'uncited-lit';
		}

		records.push({
			citekey: entry.citekey,
			title: entry.title,
			authors: entry.authors,
			year: entry.year,
			doi: entry.doi,
			venue: entry.venue,
			sourceFile: entry.sourceFile,
			literatureNotePath: litPath,
			citedByPaths,
			citationCount: citedByPaths.length,
			status,
		});
	}

	// Find missing citekeys referenced in vault notes but absent from BibTeX
	const seenMissing = new Set<string>();
	for (const note of req.notes) {
		const cited = noteToCitekeys.get(note.path) ?? [];
		for (const key of cited) {
			const lower = key.toLowerCase();
			if (!bibKeyMap.has(lower) && !seenMissing.has(lower)) {
				seenMissing.add(lower);
				const citedByPaths = [...(citekeyToNotePaths.get(lower) ?? new Set<string>())].sort();
				records.push({
					citekey: key,
					title: '(Missing from BibTeX)',
					authors: [],
					year: '',
					doi: '',
					venue: '',
					sourceFile: '',
					literatureNotePath: litByCitekey.get(lower) ?? null,
					citedByPaths,
					citationCount: citedByPaths.length,
					status: 'missing-bib',
				});
			}
		}
	}

	records.sort((a, b) => b.citationCount - a.citationCount || a.citekey.localeCompare(b.citekey));

	// Build citation graph nodes and edges
	const nodeMap = new Map<string, CitationGraphNode>();
	const edges: CitationGraphEdge[] = [];

	const ensureNode = (id: string, label: string, kind: 'paper' | 'note'): CitationGraphNode => {
		const existing = nodeMap.get(id);
		if (existing) return existing;
		const created: CitationGraphNode = { id, label, kind, degree: 0 };
		nodeMap.set(id, created);
		return created;
	};

	for (const rec of records) {
		if (rec.citedByPaths.length === 0) continue;
		const paperId = `paper:${rec.citekey}`;
		const paperNode = ensureNode(paperId, `@${rec.citekey}`, 'paper');
		for (const notePath of rec.citedByPaths) {
			const noteId = `note:${notePath}`;
			const basename = notePath.split('/').pop()?.replace(/\.md$/i, '') ?? notePath;
			const noteNode = ensureNode(noteId, basename, 'note');
			edges.push({ from: noteId, to: paperId });
			paperNode.degree += 1;
			noteNode.degree += 1;
		}
	}

	const nodes = [...nodeMap.values()].sort(
		(a, b) => b.degree - a.degree || a.id.localeCompare(b.id),
	);

	// Pro: 2-hop co-citation pairs
	const coCitationPairs: CoCitationPair[] = [];
	if (isPro && req.includeCoCitations !== false) {
		const pairMap = new Map<string, Set<string>>();
		for (const [notePath, keys] of noteToCitekeys.entries()) {
			const unique = [...new Set(keys)].sort((a, b) => a.localeCompare(b));
			for (let i = 0; i < unique.length; i += 1) {
				for (let j = i + 1; j < unique.length; j += 1) {
					const a = unique[i]!;
					const b = unique[j]!;
					const pairKey = `${a}|||${b}`;
					const set = pairMap.get(pairKey) ?? new Set<string>();
					set.add(notePath);
					pairMap.set(pairKey, set);
				}
			}
		}
		for (const [pairKey, shared] of pairMap.entries()) {
			const [citekeyA = '', citekeyB = ''] = pairKey.split('|||');
			coCitationPairs.push({
				citekeyA,
				citekeyB,
				sharedNotes: [...shared].sort(),
				weight: shared.size,
			});
		}
		coCitationPairs.sort(
			(a, b) =>
				b.weight - a.weight ||
				a.citekeyA.localeCompare(b.citekeyA) ||
				a.citekeyB.localeCompare(b.citekeyB),
		);
	}

	// Literature stubs for BibTeX entries missing a literature note
	const stubs: LiteratureStub[] = indexed
		.filter((entry) => {
			const rec = records.find((r) => r.citekey === entry.citekey);
			return rec !== undefined && rec.literatureNotePath === null;
		})
		.map((entry) => renderLiteratureStub(entry));

	const linkedCount = records.filter((r) => r.status === 'linked').length;
	const orphanBibCount = records.filter((r) => r.status === 'orphan-bib').length;
	const uncitedLitCount = records.filter((r) => r.status === 'uncited-lit').length;
	const missingBibCount = records.filter((r) => r.status === 'missing-bib').length;
	const duplicateDoiCount = duplicateDois.length;

	const graphSvg = renderCitationGraphSvg(nodes, edges);

	const mdLines: string[] = [
		'# Vault Citation Audit',
		'',
		`Indexed ${indexed.length} of ${allParsed.length} BibTeX entries across ${allowedSources.length} bibliography file(s).`,
		`Linked: ${linkedCount} | Orphan BibTeX: ${orphanBibCount} | Uncited literature notes: ${uncitedLitCount} | Missing BibTeX: ${missingBibCount}.`,
		'',
		'## References',
		'',
		'| Citekey | Status | Citations | Literature note |',
		'| --- | --- | ---: | --- |',
		...records.map(
			(r) =>
				`| @${r.citekey} | ${r.status} | ${r.citationCount} | ${r.literatureNotePath ?? 'None'} |`,
		),
	];

	if (isPro && coCitationPairs.length > 0) {
		mdLines.push(
			'',
			'## Co-citation pairs',
			'',
			'| Paper A | Paper B | Shared notes |',
			'| --- | --- | ---: |',
			...coCitationPairs.map((p) => `| @${p.citekeyA} | @${p.citekeyB} | ${p.weight} |`),
		);
	}

	return {
		totalBibEntriesParsed: allParsed.length,
		indexedEntries: indexed.length,
		truncatedEntries,
		effectiveEntryCap,
		sourcesIndexed: allowedSources.length,
		records,
		linkedCount,
		orphanBibCount,
		uncitedLitCount,
		missingBibCount,
		duplicateDoiCount,
		duplicateDois,
		coCitationPairs,
		nodes,
		edges,
		graphSvg,
		stubs,
		auditMarkdown: mdLines.join('\n') + '\n',
		exportFilename: 'citation-audit-report.md',
	};
}
