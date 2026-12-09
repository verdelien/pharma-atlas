# Pharma Atlas

An interactive graph of the top ~100 pharma companies: R&D pipelines with a "What to watch" box per company, an investing primer for beginners, collaboration deals (each deal is a clickable link) with a time slider that can follow signing year or company founding year, company profiles, top products with revenue and loss-of-exclusivity (LOE) dates, curated events, 5-year stock charts, a competitor layer, side-by-side comparison, and a historical Top 100 timeline (c.2000–2025).

Live page: https://verdelien.github.io/pharma-atlas/

## Notes
- Static site: `index.html` (English) / `zh.html` (Chinese) plus three data files they load: `pipeline.js` (generated from `research/data/*.json` by `research/build.py`), `prodfix.js` (verified product revenue and LOE, generated from `research/prod/*.json` by `research/build_prod.py`) and `primer.js` (the Primer tab text). Loads d3 v7 from cdnjs.
- Pipelines (as of December 2026, 101 companies, 635 assets; refreshed quarterly per `research/BRIEF_REFRESH.md`) come from company pipeline pages, results releases, exchange filings and clinicaltrials.gov; every item links to its source and unverifiable fields are left blank.
- Principle: missing is better than invented. Anything not verified from a primary source is marked 待核实 (to be verified) or left blank.
- Sources include company 10-K / 20-F filings, company results releases and, for stock charts, Digrin monthly adjusted prices (local currency, quarter-end samples).
- Open data gaps (December 2026): 13 of 379 product rows still have an unverified LOE region (mainly J&J Tremfya and Erleada in the EU, Daiichi Sankyo Lixiana, Sun Ilumya, and segment-level rows at private companies); 16 companies, mostly Indian generics makers, publish no product-level revenue; Eurofarma has no pipeline yet.

## Rebuilding and checking

```bash
make          # rebuild pipeline.js + prodfix.js, schema-check pipeline data, audit both pages
make serve    # preview at http://localhost:8000
```

Needs only `python3` and `node`. See [`research/README.md`](research/README.md) for where each piece of data lives, the research briefs, the Chinese translation pass and the checks.

**Informational only, not investment advice. Data may contain errors.**

## Languages

- English (default): `index.html`
- 中文: `zh.html`

The Chinese page was written first and the English page was translated from it once; since then the two are maintained in parallel. Make every change in both files and run `node research/page_audit.js`, which fails if their data differ. Use the **How to read** button in the page for a short guide.
