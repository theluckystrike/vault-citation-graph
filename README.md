# Vault Citation Graph

Vault Citation Graph builds a local BibTeX and DOI citation network directly inside your academic Obsidian vault. It links `.bib` entries to your literature notes, audits orphan references and missing citekeys, and maps co-citation clusters across drafts. Everything runs locally in memory with zero cloud syncing and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/vault-citation-graph/HEAD/docs/vault-citation-graph.gif" alt="Vault Citation Graph rendering a local SVG citation network, orphan reference audit table, and co-citation literature stubs" width="720">

## Features

### Local BibTeX parsing and interactive citation graph

<img src="https://raw.githubusercontent.com/theluckystrike/vault-citation-graph/HEAD/docs/citation-network-graph.png" alt="Local SVG citation network connecting academic vault drafts to cited BibTeX papers with degree-scaled nodes" width="720">

Academic vaults grow messy fast when references sit in Zotero exports while drafts live in separate Markdown folders. Switching between reference managers and backlink panes hides which papers actually anchor your argument.

Vault Citation Graph parses your local `.bib` files directly, normalizes DOI URLs and prefixes, and scans every Markdown note for Pandoc `@citekey` references while skipping email addresses and fenced code blocks. It renders a crisp local SVG network showing how drafts connect to cited papers using your active Obsidian theme colors.

The Free MIT core indexes up to 100 entries from a single `.bib` file, links literature notes by citekey or DOI, and copies Markdown audit summaries in one click.

### Orphan reference and missing citekey auditor

<img src="https://raw.githubusercontent.com/theluckystrike/vault-citation-graph/HEAD/docs/orphan-reference-audit.png" alt="Citation audit table flagging linked papers, orphan BibTeX entries, uncited literature notes, missing citekeys, and duplicate DOIs" width="720">

Dead citations slip into manuscripts right before submission, and unused papers pile up in bibliography files for months. Checking every `@key` by hand doesn't scale across a thesis or literature review.

The workbench classifies every entry into clear audit buckets so you can filter by orphan BibTeX entries, uncited literature notes, or broken `@citekey` mentions absent from your bibliography. NoteMods Pro expands indexing to 10,000 entries across multiple `.bib` files and automatically flags duplicate DOIs hiding under different citekeys.

### Co-citation clusters and batch literature stubs

<img src="https://raw.githubusercontent.com/theluckystrike/vault-citation-graph/HEAD/docs/cocitation-literature-stubs.png" alt="Pro co-citation pair panel next to a generated YAML frontmatter literature note stub" width="720">

Papers you cite together across multiple drafts often belong to the same conceptual thread. Pro computes 2-hop co-citation pairs ranked by shared notes so you can spot clusters and missing synthesis sections early.

When your bibliography contains papers without matching literature notes, Pro generates clean `@citekey.md` stubs prefilled with YAML frontmatter directly inside your literature folder, and exports full Markdown audit reports alongside standalone SVG graph files.

## Install

Install from Obsidian Community plugins by opening Settings, choosing Community plugins, selecting Browse, searching for Vault Citation Graph, and enabling it.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release. Copy those three files into `<your-vault>/.obsidian/plugins/vault-citation-graph/`, reload Obsidian, and enable the plugin.

## Usage

Place one or more `.bib` files inside your vault, such as an auto-updated Better BibTeX export from Zotero or JabRef. Open the command palette and run Open citation graph workbench, or click the book icon in the left ribbon.

The workbench scans your bibliography and vault notes immediately, renders the local SVG citation graph, and populates the audit table. Filter the table by status (`linked`, `orphan-bib`, `uncited-lit`, `missing-bib`, or `duplicate-doi`) or search by citekey, title, or DOI.

Use Copy audit markdown to paste a summary table into any note. With Pro enabled, click Generate literature stubs to create `@citekey.md` notes for unlinked references, or click Export audit and SVG map to save both files into your audit folder.

## Settings

Open Settings and select Vault Citation Graph to customize folder paths.

- BibTeX folder restricts `.bib` discovery to a specific vault directory, or leave it blank to scan the entire vault.
- Literature notes folder tells the linker where your literature notes live and where Pro writes generated `@citekey.md` stubs.
- Audit export folder sets the vault directory where Pro saves `citation-audit-report.md` and `citation-graph.svg`.

## FAQ

### Does Vault Citation Graph contact Crossref, Semantic Scholar, or any cloud API

No. All BibTeX parsing, DOI normalization, citation matching, co-citation clustering, and SVG rendering happen locally in memory. Your unpublished drafts and reading notes never leave your machine.

### How does the plugin recognize existing literature notes

The linker checks three signals in order. First it looks for a `citekey` or `citation_key` frontmatter property or an `@citekey.md` filename, next it matches normalized DOIs in frontmatter, and finally it checks normalized titles inside your configured literature folder.

### What stays Free versus what requires Pro

The Free MIT core scans up to 100 BibTeX entries from one `.bib` file, renders the local SVG citation graph, flags orphans and missing citekeys, and copies Markdown audit tables. Pro unlocks 2-hop co-citation clusters, up to 10,000 entries across multiple `.bib` files with duplicate DOI checks, batch literature stub generation, and direct vault export.

## Support

Report bugs or request features on the [GitHub issue tracker](https://github.com/theluckystrike/vault-citation-graph/issues). Documentation and companion NoteMods plugins live at [notemods.com](https://notemods.com/docs/vault-citation-graph/).

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $5 a month or more, or $15 once. A total payment of $15 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=vault-citation-graph&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault Citation Graph makes no network requests. Sign in uses the GitHub device flow. Vault Citation Graph sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault Citation Graph sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## License

MIT License. See [LICENSE](LICENSE).
