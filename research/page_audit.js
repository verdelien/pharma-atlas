#!/usr/bin/env node
// Audit the data embedded in index.html (English) and zh.html (Chinese).
//   node research/page_audit.js          -> prints stats for both pages and a parity report
//   node research/page_audit.js --json   -> same, as JSON
//   node research/page_audit.js --todo research/todo_products3.json
//                                        -> also writes the next product to-do list (rows still lacking
//                                           FY2025 revenue or with a "to be verified" LOE region)
// Exit code 1 if the two pages are out of step (different companies, deals, products, profiles,
// events, competitor pairs or Method/Primer section counts). Run it after editing either page.
//
// How it works: the inline <script> of each page starts with plain data (const D, SUP, OWN, DEALS,
// PROF, PROD, EVENTS, ...) followed by the PRODFIX merge, and only then the UI code, which begins at
// the "/* ---------- theme ---------- */" marker. We run that data prefix in a sandbox with
// pipeline.js and prodfix.js loaded, exactly as the browser would, and read the results.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.dirname(__dirname);
const MARK = "/* ---------- theme ---------- */";
const NAMES = ["D", "SUP", "OWN", "DEALS", "PROF", "PROD", "EVENTS", "PSRC", "COMP", "HIST", "STOCK"];

function load(file) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const start = html.indexOf("<script>\n(function(){");
  const end = html.indexOf(MARK, start);
  if (start < 0 || end < 0) throw new Error(file + ": cannot find the inline data script or the theme marker");
  let body = html.slice(start + "<script>\n(function(){".length, end);
  const exportList = NAMES.map(n => `${n}:typeof ${n}==="undefined"?undefined:${n}`).join(",");
  const lang = /<html[^>]*lang="zh/.test(html) ? "zh" : "en";
  const win = {};
  const ctx = { window: win, document: { documentElement: { lang } }, console };
  vm.createContext(ctx);
  for (const f of ["pipeline.js", "prodfix.js", "primer.js"]) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx);
  Object.assign(ctx, win);
  vm.runInContext(`(function(){${body}\n;window.__DATA={${exportList}};})();`, ctx);
  const sections = (html.match(/<section[^>]*id="view-method"[\s\S]*?<\/section>/) || [""])[0];
  return { file, lang, html, data: win.__DATA, prodfix: win.PRODFIX, methodH2: (sections.match(/<h2>/g) || []).length };
}

const isTbv = s => /verif|核实/i.test(String(s || ""));
function stats(p) {
  const { D, SUP, DEALS, PROF, PROD, EVENTS, COMP } = p.data;
  const prodRows = Object.values(PROD || {}).flat();
  const unverLoe = prodRows.filter(r => (r.loe || []).some(l => isTbv(l[1])));
  const noRev = prodRows.filter(r => r.v == null);
  return {
    file: p.file,
    companies: D.length, supporting_nodes: SUP.length, deals: DEALS.length,
    profiles: Object.keys(PROF || {}).length,
    product_rows: prodRows.length,
    product_rows_with_unverified_loe: unverLoe.length,
    product_rows_without_revenue: noRev.length,
    companies_with_events: Object.keys(EVENTS || {}).length,
    competitor_pairs: (COMP || []).length,
    method_sections: p.methodH2,
    unverified_loe_rows: unverLoe.map(r => r.b),
    // research/prod rows whose brand does not match any product on the page are silently ignored by
    // the page, so list them here (the brand in research/prod/<id>.json must equal PROD[id][].b).
    unmatched_prodfix_rows: Object.entries(p.prodfix || {}).flatMap(([id, f]) =>
      (f.rows || []).filter(r => !(PROD[id] || []).some(x => x.b === r.b)).map(r => id + ": " + r.b)),
  };
}

function parity(a, b) {
  const out = [];
  const keys = (x, f) => new Set(f(x.data));
  const cmp = (label, f) => {
    const A = keys(a, f), B = keys(b, f);
    const onlyA = [...A].filter(k => !B.has(k)), onlyB = [...B].filter(k => !A.has(k));
    if (onlyA.length || onlyB.length) out.push(`${label}: only in ${a.file}: ${onlyA.slice(0, 10).join(", ") || "-"}; only in ${b.file}: ${onlyB.slice(0, 10).join(", ") || "-"}`);
  };
  cmp("companies", d => d.D.map(x => x.id));
  cmp("supporting nodes", d => d.SUP.map(x => x.id));
  cmp("deals", d => d.DEALS.map(x => x.id));
  cmp("deal years", d => d.DEALS.map(x => x.id + ":" + x.y));
  cmp("profiles", d => Object.keys(d.PROF));
  cmp("founding years", d => Object.entries(d.PROF).map(([k, v]) => k + ":" + String(v.f).slice(0, 4)));
  cmp("product brands", d => Object.entries(d.PROD).flatMap(([k, l]) => l.map(r => k + ":" + r.b)));
  cmp("product revenue", d => Object.entries(d.PROD).flatMap(([k, l]) => l.map(r => k + ":" + r.b + ":" + r.v)));
  cmp("event dates", d => Object.entries(d.EVENTS).flatMap(([k, l]) => l.map(e => k + ":" + e.d)));
  cmp("competitor pairs", d => (d.COMP || []).map(c => c.a + "|" + c.b));
  if (a.methodH2 !== b.methodH2) out.push(`Method sections: ${a.file} has ${a.methodH2}, ${b.file} has ${b.methodH2}`);
  const P = globalPRIMER;
  if (P && P.en && P.zh && P.en.sections.length !== P.zh.sections.length) out.push(`primer.js: en has ${P.en.sections.length} sections, zh has ${P.zh.sections.length}`);
  if (P && P.en && P.zh) P.en.sections.forEach((s, i) => { if (P.zh.sections[i] && P.zh.sections[i].id !== s.id) out.push(`primer.js: section ${i + 1} id ${s.id} vs ${P.zh.sections[i].id}`); });
  return out;
}
let globalPRIMER = null;

const en = load("index.html"), zh = load("zh.html");
{ const c = { window: {} }; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(root, "primer.js"), "utf8"), c); globalPRIMER = c.window.PRIMER; }
const res = { en: stats(en), zh: stats(zh), parity: parity(en, zh) };

// --todo <file>: write the next product to-do list (same shape as research/todo_products2.json):
// every product row on the English page that still lacks FY2025 revenue or has a "to be verified" LOE region.
const ti = process.argv.indexOf("--todo");
if (ti > 0) {
  const out = { generated: new Date().toISOString().slice(0, 10), rows: {} };
  for (const [id, list] of Object.entries(en.data.PROD)) {
    for (const r of list) {
      const need = [];
      if (r.v == null) need.push("v");
      const regs = (r.loe || []).filter(l => isTbv(l[1])).map(l => l[0]);
      if (regs.length) need.push("loe:" + regs.join(" / "));
      if (need.length) (out.rows[id] = out.rows[id] || []).push({ b: r.b, g: r.g, v: r.v, loe: (r.loe || []).map(l => l.slice(0, 3)), need });
    }
  }
  fs.writeFileSync(process.argv[ti + 1], JSON.stringify(out, null, 1) + "\n");
  console.log(`to-do written to ${process.argv[ti + 1]}: ${Object.values(out.rows).flat().length} rows in ${Object.keys(out.rows).length} companies`);
}
if (process.argv.includes("--json")) console.log(JSON.stringify(res, null, 1));
else {
  for (const k of ["en", "zh"]) {
    const s = res[k];
    console.log(`${s.file}: ${s.companies} companies, ${s.supporting_nodes} supporting nodes, ${s.deals} deals, ${s.profiles} profiles, ` +
      `${s.product_rows} product rows (${s.product_rows_with_unverified_loe} with an unverified LOE region, ${s.product_rows_without_revenue} without FY2025 revenue), ` +
      `${s.companies_with_events} companies with events, ${s.competitor_pairs} competitor pairs, ${s.method_sections} Method sections`);
  }
  console.log("unverified LOE rows (en): " + res.en.unverified_loe_rows.join("; "));
  if (res.en.unmatched_prodfix_rows.length) console.log("WARNING research/prod rows not matching any page product: " + res.en.unmatched_prodfix_rows.join("; "));
  console.log(res.parity.length ? "PARITY PROBLEMS:\n  " + res.parity.join("\n  ") : "parity: OK (index.html and zh.html carry the same data)");
}
process.exit(res.parity.length ? 1 : 0);
