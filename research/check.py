#!/usr/bin/env python3
"""Validate pipeline JSON files (research/data/*.json) against research/BRIEF.md and check source URLs.
usage: python3 research/check.py [--offline] [<dir> ...]     (default dir: research/data)
  --offline   skip the URL checks (schema only; fast, no network)
Prints one JSON line per file and exits 1 if any file has schema errors or (online) a URL that
returns 4xx/5xx other than 403/429 (bot blocking, accepted by the brief).
Null is allowed where BRIEF.md allows it: phase (undisclosed), origin (not stated by a source),
target, next, counts. Missing is better than invented."""
import json, sys, os, re, subprocess, concurrent.futures as cf

PH = {"1", "2", "3", "reg"}
TA = {"Oncology","Immunology","Neuroscience","Metabolic","Cardiovascular","Infectious disease","Vaccines",
      "Rare disease","Hematology","Respiratory","Ophthalmology","Women's health","Bone","Other"}
OR = {"internal","licensed","acquired","co-developed"}
MOD = {"small molecule","antibody","ADC","bispecific","trispecific","peptide","siRNA","cell therapy","gene therapy","vaccine","radioligand","other"}
WK = {"catalyst","loe","concentration","deal","policy","balance","other"}
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"

def same(a, b):
    n = lambda s: re.sub(r"\s+", "", s).replace("alpha", "α").replace("beta", "β").lower()
    return n(a) == n(b)

def bi(x):
    # zh may be null (Chinese pass pending), Chinese text, or identical to en for names that are not
    # translated (targets such as "HER2", indications such as "COVID-19").
    return isinstance(x, dict) and isinstance(x.get("en"), str) and x["en"].strip() and (
        x.get("zh") is None or (isinstance(x.get("zh"), str) and (re.search(r"[\u4e00-\u9fff]", x["zh"]) or same(x["zh"], x["en"]))))

def status(u):
    try:
        out = subprocess.run(["curl", "-sS", "-L", "-o", "/dev/null", "-w", "%{http_code}", "-m", "20", "-A", UA, u],
                             capture_output=True, text=True, timeout=30).stdout.strip()
        return out or "ERR"
    except Exception:
        return "ERR"

def check(path, offline=False):
    errs, urls = [], set()
    try:
        d = json.load(open(path))
    except Exception as e:
        return {"file": path, "fatal": f"invalid JSON: {e}"}
    for k in ["id","asof","summary","counts","items","watch","sources","gaps"]:
        if k not in d: errs.append(f"missing {k}")
    if not bi(d.get("summary")): errs.append("summary not bilingual")
    items = d.get("items") or []
    nosrc = 0
    for i, it in enumerate(items):
        p = f"item{i}({it.get('name')})"
        if it.get("phase") is not None and it.get("phase") not in PH: errs.append(f"{p} bad phase {it.get('phase')!r}")
        if it.get("ta") not in TA: errs.append(f"{p} bad ta {it.get('ta')!r}")
        if it.get("origin") is not None and it.get("origin") not in OR: errs.append(f"{p} bad origin {it.get('origin')!r}")
        if it.get("modality") is not None and it.get("modality") not in MOD: errs.append(f"{p} bad modality {it.get('modality')!r}")
        if not bi(it.get("ind")): errs.append(f"{p} ind not bilingual")
        if it.get("target") is not None and not bi(it.get("target")): errs.append(f"{p} target not bilingual")
        n = it.get("next")
        if n is not None and not bi(n): errs.append(f"{p} next not bilingual")
        if isinstance(it.get("src"), str) and it["src"].startswith("http"): urls.add(it["src"])
        else: nosrc += 1
    for i, w in enumerate(d.get("watch") or []):
        if w.get("k") not in WK: errs.append(f"watch{i} bad k {w.get('k')!r}")
        if not (isinstance(w.get("en"), str) and (w.get("zh") is None or isinstance(w.get("zh"), str))): errs.append(f"watch{i} not bilingual")
        if isinstance(w.get("src"), str) and w["src"].startswith("http"): urls.add(w["src"])
    for s in d.get("sources") or []:
        if isinstance(s, list) and len(s) == 2 and str(s[1]).startswith("http"): urls.add(s[1])
    if offline:
        bad = {}
    else:
        with cf.ThreadPoolExecutor(8) as ex:
            st = dict(zip(urls, ex.map(status, urls)))
        bad = {u: c for u, c in st.items() if not c.startswith(("2", "3")) and c not in ("403", "429")}
    phases = {}
    for it in items: phases[it.get("phase")] = phases.get(it.get("phase"), 0) + 1
    return {"file": os.path.relpath(path), "items": len(items), "phases": phases, "watch": len(d.get("watch") or []),
            "gaps": len(d.get("gaps") or []), "items_without_src": nosrc, "urls": len(urls), "bad_urls": bad, "schema_errors": errs}

if __name__ == "__main__":
    args = sys.argv[1:]
    offline = "--offline" in args
    dirs = [a for a in args if a != "--offline"] or [os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")]
    failed = 0
    for dd in dirs:
        for f in sorted(os.listdir(dd)):
            if f.endswith(".json"):
                r = check(os.path.join(dd, f), offline)
                if r.get("fatal") or r.get("schema_errors") or r.get("bad_urls"): failed += 1
                print(json.dumps(r, ensure_ascii=False))
    print(f"{failed} file(s) with problems", file=sys.stderr)
    sys.exit(1 if failed else 0)
