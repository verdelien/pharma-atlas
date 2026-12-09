# Reproducing and extending Pharma Atlas

Everything on the site is static: two HTML pages and three generated JS data files. There is no server and no package to install. You need `python3` (stdlib only) and `node` ≥ 18 for the checks.

```bash
make            # rebuild pipeline.js + prodfix.js, schema-check the pipeline data, audit both pages
make serve      # preview at http://localhost:8000 (index.html = English, zh.html = Chinese)
```

## Where the data lives

| Data | Source of truth | Generated file | Built by |
|---|---|---|---|
| R&D pipelines, "What to watch" | `research/data/<id>.json` (one per company) | `pipeline.js` | `research/build.py` |
| Verified product revenue / LOE, products for companies that had none | `research/prod/<id>.json` | `prodfix.js` | `research/build_prod.py` |
| Corporate lineage (mergers, acquisitions, spin-offs, renames since 1977) for the Company lineage time axis | `research/lineage.json` | injected into `index.html` and `zh.html` between `// LIN-BEGIN` and `// LIN-END` | `research/build_lineage.py` |
| Primer tab text | `primer.js` (hand-written, `en` and `zh` in one file) | — | — |
| Companies, ranking, deals, ownership, profiles, top products, events, competitors, stock series, historical rankings | inline in `index.html` **and** `zh.html` (`const D`, `SUP`, `OWN`, `DEALS`, `PROF`, `PROD`, `EVENTS`, `COMP`, ...) | — | — |

Never edit `pipeline.js` or `prodfix.js` by hand; edit the JSON and run `make build`. The pages apply `prodfix.js` on top of the inline `PROD` at load time, matching rows by exact brand name (`b`).

## English and Chinese pages

`zh.html` was written first. `index.html` was produced from it once by an LLM-assisted translation (commit `967c4c5`); **there is no generator script**, so both pages are now maintained in parallel:

1. Make the same change in both files (data in the inline script, UI strings, Method text). Data values (ids, years, numbers, URLs) must be identical; only text differs.
2. Run `node research/page_audit.js`. It loads each page's data exactly as the browser does and fails if the two pages disagree on companies, deals, deal years, profiles, founding years, product brands or revenue, events, competitor pairs, Method section count or Primer sections.

Text inside `research/data/*.json` and `research/prod/*.json` is bilingual in the JSON itself (`{"en", "zh"}` objects, or `*_zh` fields), so one file feeds both pages.

## Research passes

Each pass is a brief that an agent (or a person) follows, writing JSON into `research/data/` or `research/prod/`. The rule throughout: **missing is better than invented** — every value needs a source URL that was actually opened; unverifiable fields stay `null`.

| Pass | Brief | Writes |
|---|---|---|
| Pipeline, first pass | `BRIEF.md` | `research/data/<id>.json` (English only, `"zh": null`) |
| Pipeline, fill nulls and re-check phases | `BRIEF_FILL.md` | edits `research/data/<id>.json` in place |
| Product revenue / LOE, pass 1 | `BRIEF_PRODUCTS.md` + `todo_products.json` | `research/prod/<id>.json` |
| Product LOE, pass 2 (settlements, Orange/Purple Book) | `BRIEF_PRODUCTS2.md` + `todo_products2.json` | merges into `research/prod/<id>.json` |

To start the next product pass, generate a fresh to-do list from what the page currently shows:

```bash
node research/page_audit.js --todo research/todo_products3.json
```

### Chinese pass

New English strings are written with `"zh": null` and translated afterwards in chunks:

```bash
python3 research/zh.py extract $TMPDIR/zh            # pipeline strings -> chunk_NN.json {"<en>": null}
# fill each value with natural simplified Chinese (keep drug names, targets, trial names in English)
python3 research/zh.py merge $TMPDIR/zh              # writes zh into research/data/*.json
python3 research/zh_prod.py extract $TMPDIR/zhp      # same for research/prod (v_note_zh, note_zh, ind_zh)
python3 research/zh_prod.py merge $TMPDIR/zhp
make build
```

## Checks

| Command | What it checks |
|---|---|
| `python3 research/check.py --offline` | Schema of every `research/data/*.json` against `BRIEF.md` (phase, therapeutic area, origin, modality, watch keys, bilingual objects). `null` is accepted wherever the brief allows it. Exit 1 on errors. |
| `python3 research/check.py` | The same plus every source URL (4xx/5xx fail, except 403/429 from bot blocking). Needs network, takes minutes. |
| `node research/page_audit.js` | Page-level counts (companies, deals, product rows, unverified LOE rows) and en/zh parity. Also warns about `research/prod` rows whose brand matches no product on the page (they would be silently ignored). |

Run `make` before committing. When you change counts that the Method page quotes (e.g. "13 of 379 product rows"), take the numbers from `page_audit.js`.

## Known gaps (December 2026)

- 1 product row still has an unverified LOE region (Jazz Rylaze / Enrylaze; listed by `page_audit.js` and on the Method page).
- 16 companies disclose no product-level revenue (mostly Indian generics makers and plasma companies); left blank.
- Pipeline fields not yet filled: `next` milestone for 200 of 640 assets (mostly Phase 1 and filings without a stated decision date), `origin` for 51, `modality` for 7 (December 2026). ClinicalTrials.gov primary-completion estimates are used for Phase 2/3 items only and are labelled as estimates.

## Quarterly refresh

On the 8th of March, June, September and December a scheduled job clones the repo, runs `BRIEF_REFRESH.md` over all companies with parallel agents (change logs in `research/refresh/<YYYY-MM>/`), runs the Chinese pass and `make`, and opens a PR for review. It never merges.
