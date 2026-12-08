# Quarterly pipeline refresh (pharma-atlas)

Read `research/BRIEF.md` first. The same rules apply: only cite sources you actually opened, copy URLs exactly and never build them; missing is better than invented; English only, with `"zh": null` on any object you add or change; downloads go only in the temp dir you are given and are deleted afterwards.

Goal: bring each assigned `research/data/<id>.json` up to date with what the company has disclosed since the file's last check. That is the `asof` month; the November 2026 files were last rechecked on 2026-11-18. Most items will not have changed. Report only real changes.

## For each company
1. Open the company's **current** pipeline page, its latest quarterly or half-year results (presentation or release) and its press releases since the last check. Also search the news for "<company> phase 3", "<company> approval", "<company> discontinue" in that window.
2. For every item, check:
   - **Approved** for the indication in the item. Remove the item. If it is an important label expansion programme still running, keep it as that programme instead. Note the approval in `gaps` as "approved <date>: <name> (<indication>), removed".
   - **Discontinued, failed or returned to the partner.** Remove the item and note it in `gaps`.
   - **Phase change** (e.g. 2 → 3, 3 → reg). Update `phase` and point `src` to a source that shows the new phase.
   - **`next`**: update it if the milestone has happened or the company has given a new one. `when` must be as the company states it.
   - **`origin` / `modality` / `target`** if a source now states them.
3. **New items**: add one only if it is clearly among the company's most important late-stage assets: a new Phase 3 start, a filing, or a major in-licence or acquisition. Keep the total at 10 items or fewer. When over the limit, drop the least important early item.
4. **Watch**: update a watch point if it is now out of date (a catalyst that has passed, a deal that has closed).
5. Set `asof` to the current month (e.g. `"2026-12"`). Update `counts` only if the company republished them.

`modality` is one of: small molecule, antibody, ADC, bispecific, trispecific, peptide, siRNA, cell therapy, gene therapy, vaccine, radioligand, other. Use `bispecific` / `trispecific` for antibodies with 2 / 3 binding arms. INN names ending in **-mig** are multispecific antibodies; check which kind.

## Change log
Also write `research/refresh/<YYYY-MM>/<id>.json`:

```json
{"id": "pfizer", "checked": "2026-12-08", "changed": true,
 "changes": [{"item": "vepdegestrant", "field": "phase", "from": "reg", "to": "approved (removed)", "src": "https://..."}],
 "no_change_note": null}
```

If nothing changed, write `"changed": false` and a one-line `no_change_note` saying what you checked (e.g. "Q3 2026 pipeline page and press releases to 2026-12-08, no changes").

## Before finishing
- Run `python3 research/check.py --offline research/data` on your files. Fix any schema error in the files you touched.
- Check each new URL with `curl -sSIL -o /dev/null -w '%{http_code}' -A 'Mozilla/5.0' <url>`. Replace any 404.
- Do not run git, do not edit any other file, and do not touch companies you were not assigned.
