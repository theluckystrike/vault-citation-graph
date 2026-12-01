// Pro facade through GitHub Sponsors + /pro/go attribution links.
// product.yaml holds the matching configuration values.
import type { SponsorsConfig, SponsorsManager } from './license/index';
import { proValueCardUrl, showProNoticeWithWhatPro } from './license/github-obsidian';
import type { Notice } from 'obsidian';

export const PLUGIN_ID = 'vault-citation-graph';
export const PRO_LABEL = 'Pro';
export const UPGRADE_COMMAND_ID = 'upgrade-to-pro';
export const UPGRADE_COMMAND_NAME = `Upgrade to ${PRO_LABEL}`;

export const SPONSORS: SponsorsConfig = {
	clientId: 'Ov23lic5UPGPZqhBlBGg',
	sponsorLogin: 'theluckystrike',
	minMonthlyUsd: 5,
	oneTimeUsd: 15,
	oneTimeMonths: 0,
	scope: 'read:user',
};

export const PRO_UI = {
	proSummary:
		'Pro adds 2-hop co-citation clusters, 10,000-entry multi-BibTeX indexing with duplicate DOI detection, batch literature note stub generation, and direct vault audit and SVG graph export.',
	priceText: 'Sponsor $5 a month, or $15 once ($15 locks lifetime access before Dec 31, then $29).',
};

export const COCITATION_PRO_LEAD = `Co-citation cluster analysis requires ${PRO_LABEL}.`;
export const LARGE_BIB_PRO_LEAD = `Indexing more than 100 BibTeX entries or multiple .bib files requires ${PRO_LABEL}.`;
export const BATCH_STUBS_PRO_LEAD = `Batch literature note stub generation requires ${PRO_LABEL}.`;
export const EXPORT_AUDIT_PRO_LEAD = `Direct vault export of citation audits and SVG maps requires ${PRO_LABEL}.`;

type ProListener = () => void;

let manager: SponsorsManager | null = null;
let unbindManager: (() => void) | null = null;
let whatPro: (() => void) | null = null;
const listeners = new Set<ProListener>();

export function isPro(): boolean {
	return manager?.isPro() ?? false;
}

export function onProChange(cb: ProListener): () => void {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}

export function bindPro(pro: SponsorsManager): void {
	unbindManager?.();
	manager = pro;
	unbindManager = pro.onChange(() => {
		for (const cb of [...listeners]) cb();
	});
}

export function bindWhatPro(open: (() => void) | null): void {
	whatPro = open;
}

export function resetPro(): void {
	unbindManager?.();
	unbindManager = null;
	manager = null;
	whatPro = null;
	listeners.clear();
}

export function proNotice(lead: string): Notice | null {
	return showProNoticeWithWhatPro(manager, lead, () => whatPro?.());
}

export function proGoUrl(surface: string): string {
	return proValueCardUrl(PLUGIN_ID, surface);
}

export function openUpgradePage(surface = 'command'): string {
	const url = proGoUrl(surface);
	window.open(url);
	return url;
}
