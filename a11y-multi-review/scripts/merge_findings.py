#!/usr/bin/env python3
"""Merge WAVE, pa11y-ci (HTML_CodeSniffer + axe), in-browser axe and expert
findings into one deduplicated issue log.

An "issue" is one canonical concept (see references/concept-map.json) on one
page, e.g. "Text has insufficient color contrast" on "Home". Every raw hit
behind it is kept in issue-elements.csv.

Usage:
  python3 merge_findings.py --in ../results --out ../report [--targets ../targets.json] [--refs ../references]

Inputs read from --in (all optional, use whatever exists):
  pa11y-results.json   from run-pa11y.js
  wave-api.json        from wave_api.py           (+ wave-docs.json for WAVE's own WCAG mapping)
  wave-manual.csv      WAVE online report / extension, recorded by hand or by the agent
  axe-*.json           from scripts/browser/axe-run.js
  expert-findings.csv  expert heuristic review
"""
import argparse
import csv
import glob
import json
import os
import re
import sys
from collections import OrderedDict, defaultdict

SEV_ORDER = ["Critical", "Major", "Minor", "Needs review"]
SEV_RANK = {s: i for i, s in enumerate(SEV_ORDER)}
PRINCIPLES = {"1": "Perceivable", "2": "Operable", "3": "Understandable", "4": "Robust"}
ENGINE_LABEL = {"wave": "WAVE", "htmlcs": "HTML_CodeSniffer (pa11y)", "axe": "axe-core", "expert": "Expert review"}


# ---------------------------------------------------------------- helpers

def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [{(k or "").strip(): (v or "").strip() for k, v in row.items()} for row in csv.DictReader(f)]


def norm_sev(s):
    s = (s or "").strip().lower()
    for name in SEV_ORDER:
        if s == name.lower():
            return name
    return {"high": "Critical", "blocker": "Critical", "serious": "Major", "medium": "Major",
            "low": "Minor", "moderate": "Minor", "review": "Needs review"}.get(s, "")


def worst(sevs):
    sevs = [s for s in sevs if s in SEV_RANK]
    return min(sevs, key=lambda s: SEV_RANK[s]) if sevs else "Needs review"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")[:40] or "item"


EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
LONGNUM = re.compile(r"(?<![\w#.-])\+?\d[\d ().-]{6,}\d(?![\w-])")
VALUE_ATTR = re.compile(r'(\svalue=)("[^"]*"|\'[^\']*\')', re.I)
SECRET_QS = re.compile(r"([?&](?:token|session|sid|key|auth|code|access_token|id_token)=)[^&\"'\s>]+", re.I)


def redact(s, limit=200):
    if not s:
        return ""
    s = re.sub(r"\s+", " ", str(s))
    s = EMAIL.sub("[email]", s)
    s = SECRET_QS.sub(r"\1[redacted]", s)
    s = VALUE_ATTR.sub(r'\1"[redacted]"', s)
    s = LONGNUM.sub("[number]", s)
    return s[:limit]


def wcag_from_axe_tags(tags):
    out = []
    for t in tags or []:
        m = re.fullmatch(r"wcag(\d)(\d)(\d+)", t)
        if m:
            out.append(f"{m.group(1)}.{m.group(2)}.{m.group(3)}")
    return out


def htmlcs_criterion(code):
    m = re.search(r"Guideline\d_\d+\.(\d+)_(\d+)_(\d+)", code or "")
    return f"{m.group(1)}.{m.group(2)}.{m.group(3)}" if m else ""


# ---------------------------------------------------------------- mapping

class Mapper:
    def __init__(self, refs_dir, in_dir):
        self.cm = load_json(os.path.join(refs_dir, "concept-map.json"))
        axe_map_path = os.path.join(refs_dir, "axe-rule-map.json")
        self.axe_rules = load_json(axe_map_path)["rules"] if os.path.exists(axe_map_path) else {}
        self.wave_wcag = {}
        docs = os.path.join(in_dir, "wave-docs.json")
        if os.path.exists(docs):
            try:
                for item in load_json(docs):
                    crit = sorted(set(re.findall(r"\b[1-4]\.\d{1,2}\.\d{1,2}\b", json.dumps(item.get("guidelines", "")))))
                    self.wave_wcag[item.get("name")] = {"wcag": crit, "title": item.get("title", "")}
            except Exception as e:  # docs format changed; fall back to the concept map
                print(f"[a11y] Could not parse wave-docs.json ({e}); using built-in WAVE mapping.")

    def concept(self, key):
        return self.cm["concepts"].get(key)

    def axe_concept(self, rule):
        c = self.cm["axe"].get(rule)
        if not c:
            for prefix, val in self.cm["axePrefix"].items():
                if rule.startswith(prefix):
                    c = val
                    break
        return c or f"axe:{rule}"

    def axe_wcag(self, rule, tags=None):
        w = wcag_from_axe_tags(tags) if tags else []
        return w or self.axe_rules.get(rule, {}).get("wcag", [])

    def axe_title(self, rule):
        return self.axe_rules.get(rule, {}).get("help", rule)

    def htmlcs_concept(self, code):
        crit = htmlcs_criterion(code)
        for rule in self.cm["htmlcs"]:
            if rule["criterion"] == crit and (not rule.get("match") or rule["match"] in code):
                return rule["concept"], crit
        return (f"sc:{crit}" if crit else f"htmlcs:{code}"), crit

    def wave_concept(self, item_id):
        return self.cm["wave"].get(item_id) or f"wave:{item_id}"

    def wave_info(self, item_id):
        return self.wave_wcag.get(item_id, {})


# ---------------------------------------------------------------- collectors

def finding(**kw):
    base = dict(page="", url="", state="page load", viewport="", source="", engine="", rule="",
                wcag=[], native="", needs_review=False, message="", selector="", snippet="",
                help_url="", concept="", count=1, title="", recommendation="", users="", evidence="")
    base.update(kw)
    return base


def axe_native(impact):
    return {"critical": "Critical", "serious": "Major", "moderate": "Minor", "minor": "Minor"}.get(impact or "", "Minor")


def collect_pa11y(path, M, out, errors, coverage):
    data = load_json(path)
    for rec in data.get("records", []):
        page = rec.get("name") or rec.get("url")
        coverage[page].add("htmlcs")
        coverage[page].add("axe")
        for i in rec.get("issues", []):
            if i.get("runner") == "axe":
                rule = i.get("code", "")
                review = i.get("type") != "error" or bool(i.get("needsReview"))
                out.append(finding(page=page, url=rec.get("url"), state=rec.get("state"), viewport=rec.get("viewport"),
                                   source="pa11y-axe", engine="axe", rule=rule, wcag=M.axe_wcag(rule),
                                   native="Needs review" if review else axe_native(i.get("impact")), needs_review=review,
                                   message=i.get("message", ""), selector=i.get("selector", ""), snippet=i.get("context", ""),
                                   help_url=i.get("helpUrl", ""), concept=M.axe_concept(rule), title=M.axe_title(rule)))
            else:
                code = i.get("code", "")
                concept, crit = M.htmlcs_concept(code)
                review = i.get("type") != "error"
                out.append(finding(page=page, url=rec.get("url"), state=rec.get("state"), viewport=rec.get("viewport"),
                                   source="pa11y-htmlcs", engine="htmlcs", rule=code, wcag=[crit] if crit else [],
                                   native="Needs review" if review else "Major", needs_review=review,
                                   message=i.get("message", ""), selector=i.get("selector", ""), snippet=i.get("context", ""),
                                   concept=concept, title=i.get("message", "")[:90]))
    for e in data.get("errors", []):
        errors.append({"source": "pa11y-ci", "page": e.get("name") or e.get("url"), "state": e.get("state"),
                       "viewport": e.get("viewport"), "message": redact(e.get("message"), 300)})


def collect_axe(paths, M, out, errors, coverage, vp_names=None):
    for path in paths:
        try:
            d = load_json(path)
        except Exception as e:
            errors.append({"source": "axe", "page": os.path.basename(path), "message": f"unreadable JSON: {e}"})
            continue
        page = d.get("page") or d.get("url") or os.path.basename(path)
        if d.get("blocked"):
            errors.append({"source": "axe", "page": page, "state": d.get("state"), "message": d.get("reason", "blocked")})
            continue
        coverage[page].add("axe")
        vp = d.get("viewport") or {}
        vp_label = f"{vp.get('width')}x{vp.get('height')}" if vp else ""
        if vp and vp_names:  # label by the nearest viewport defined in targets.json
            near = min(vp_names, key=lambda w: abs(w - int(vp.get("width") or 0)))
            if abs(near - int(vp.get("width") or 0)) <= 120:
                vp_label = vp_names[near]
        for kind, review in (("violations", False), ("incomplete", True)):
            for r in d.get(kind, []):
                rule = r.get("id", "")
                nodes = r.get("nodes") or [{}]
                for n in nodes:
                    out.append(finding(page=page, url=d.get("url"), state=d.get("state") or "page load", viewport=vp_label,
                                       source="axe-browser", engine="axe", rule=rule, wcag=M.axe_wcag(rule, r.get("tags")),
                                       native="Needs review" if review else axe_native(r.get("impact")), needs_review=review,
                                       message=n.get("summary") or r.get("help", ""), selector=n.get("target", ""),
                                       snippet=n.get("html", ""), help_url=r.get("helpUrl", ""),
                                       concept=M.axe_concept(rule), title=r.get("help") or M.axe_title(rule)))
                # nodes beyond the compact limit still count toward the element total
                extra = int(r.get("nodeCount") or 0) - len(r.get("nodes") or [])
                if extra > 0:
                    out[-1]["count"] += extra


WAVE_CATEGORY = {"error": ("Major", False), "contrast": ("Major", False), "alert": ("Needs review", True)}


def wave_item(page, url, category, item_id, description, count, selectors, M, source):
    native, review = WAVE_CATEGORY[category]
    concept = "contrast" if category == "contrast" else M.wave_concept(item_id)
    info = M.wave_info(item_id)
    c = M.concept(concept) or {}
    wcag = info.get("wcag") or c.get("wcag", [])
    rows = []
    sels = selectors or [""]
    for k, sel in enumerate(sels):
        rows.append(finding(page=page, url=url, source=source, engine="wave", rule=item_id, wcag=wcag,
                            native=native, needs_review=review, message=description or info.get("title", ""),
                            selector=sel, concept=concept, title=info.get("title") or description or item_id,
                            count=1 if selectors else max(int(count or 1), 1)))
    # if WAVE reported more instances than selectors, carry the remainder on the last row
    if selectors and int(count or 0) > len(selectors):
        rows[-1]["count"] += int(count) - len(selectors)
    return rows


def collect_wave_api(path, M, out, errors, coverage, aim):
    d = load_json(path)
    for r in d.get("results", []):
        page = r.get("name") or r.get("url")
        if r.get("error"):
            errors.append({"source": "wave-api", "page": page, "message": redact(r["error"], 300)})
            continue
        resp = r.get("response", {})
        if not resp.get("status", {}).get("success"):
            errors.append({"source": "wave-api", "page": page, "message": f"WAVE status: {json.dumps(resp.get('status'))[:200]}"})
            continue
        coverage[page].add("wave")
        stats = resp.get("statistics", {})
        if "aimscore" in stats:
            aim[page] = stats.get("aimscore")
        for cat, cdata in (resp.get("categories") or {}).items():
            if cat not in WAVE_CATEGORY:
                continue
            for item_id, item in (cdata.get("items") or {}).items():
                sels = item.get("selectors") or item.get("xpaths") or []
                out.extend(wave_item(page, r.get("url"), cat, item_id, item.get("description"), item.get("count", 1),
                                     sels, M, "wave-api"))


def collect_wave_manual(path, M, out, coverage, aim):
    for row in read_csv(path):
        page = row.get("page") or row.get("url")
        if not page:
            continue
        coverage[page].add("wave")
        if row.get("aim_score"):
            aim[page] = row["aim_score"]
        cat = (row.get("category") or "").lower()
        if cat not in WAVE_CATEGORY or not row.get("item_id"):
            continue
        sels = [s.strip() for s in (row.get("selectors") or "").split("|") if s.strip()]
        out.extend(wave_item(page, row.get("url"), cat, row["item_id"], row.get("description"), row.get("count") or 1,
                             sels, M, "wave-manual"))


def collect_expert(path, M, out, coverage):
    for row in read_csv(path):
        page = row.get("page") or row.get("url")
        if not page or not (row.get("description") or row.get("concept")):
            continue
        coverage[page].add("expert")
        concept = row.get("concept", "")
        if concept and not M.concept(concept):
            print(f"[a11y] Expert row uses unknown concept '{concept}'; keeping it as its own issue.")
            concept = f"expert:{slug(concept)}"
        if not concept:
            concept = f"expert:{slug(row.get('description'))}"
        crit = [c.strip() for c in re.split(r"[,;| ]+", row.get("criterion", "")) if re.fullmatch(r"\d\.\d{1,2}\.\d{1,2}", c.strip())]
        sev = norm_sev(row.get("severity")) or (M.concept(concept) or {}).get("severity", "Major")
        out.append(finding(page=page, url=row.get("url"), state=row.get("state") or "page load", source="expert",
                           engine="expert", rule="expert", wcag=crit or (M.concept(concept) or {}).get("wcag", []),
                           native=sev, needs_review=(sev == "Needs review"), message=row.get("description", ""),
                           selector=row.get("element", ""), concept=concept, title=row.get("description", "")[:90],
                           recommendation=row.get("recommendation", ""), users=row.get("affected_users", ""),
                           evidence=row.get("evidence", "")))


# ---------------------------------------------------------------- merge

def merge(findings, M, page_order):
    groups = OrderedDict()
    for f in findings:
        groups.setdefault((f["page"], f["concept"]), []).append(f)

    pages_per_concept = defaultdict(set)
    for (page, concept) in groups:
        pages_per_concept[concept].add(page)

    users_vocab = M.cm["users"]
    issues = []
    for (page, concept), items in groups.items():
        c = M.concept(concept) or {}
        experts = [i for i in items if i["engine"] == "expert"]
        confirmed = [i for i in items if not i["needs_review"]]
        if experts:
            severity = worst([i["native"] for i in experts])
        elif confirmed:
            default = c.get("severity")
            severity = default if default and default != "Needs review" else worst([i["native"] for i in confirmed])
        else:
            severity = "Needs review"

        engines = sorted({i["engine"] for i in items}, key=list(ENGINE_LABEL).index)
        confirming_auto = sorted({i["engine"] for i in confirmed if i["engine"] != "expert"})
        # Tools write selectors differently, so count unique elements per source
        # (same tool, same selector style) and report the largest count.
        per_source = defaultdict(int)
        seen = defaultdict(set)
        for i in (confirmed or items):  # don't inflate counts with review-only hits
            key = i["selector"] or f"#{len(seen[i['source']])}"
            if key not in seen[i["source"]]:
                seen[i["source"]].add(key)
                per_source[i["source"]] += i["count"]
        elements = max(per_source.values()) if per_source else 0

        wcag = sorted({w for i in items for w in i["wcag"] if w} | set(c.get("wcag", [])),
                      key=lambda w: [int(x) for x in w.split(".")])
        principle = PRINCIPLES.get(wcag[0].split(".")[0], "Best practice") if wcag else "Best practice"
        if c.get("users"):
            users = "; ".join(users_vocab.get(u, u) for u in c["users"])
        else:
            users = "; ".join(sorted({i["users"] for i in items if i["users"]}))
        title = c.get("title") or next((i["title"] for i in items if i["title"]), concept)
        recommendation = next((i["recommendation"] for i in experts if i["recommendation"]), "") or c.get("fix", "")
        messages = list(OrderedDict.fromkeys(redact(i["message"], 160) for i in items if i["message"]))[:2]
        selectors = list(OrderedDict.fromkeys(redact(i["selector"], 120) for i in items if i["selector"]))[:5]

        issues.append({
            "issue_id": "",
            "severity": severity,
            "page": page,
            "url": next((i["url"] for i in items if i["url"]), ""),
            "principle": principle,
            "wcag": ", ".join(wcag),
            "concept": concept,
            "title": title,
            "affected_users": users,
            "sources": ", ".join(ENGINE_LABEL[e] for e in engines),
            "engines_agreeing": len(confirming_auto),
            "elements": elements,
            "states": ", ".join(OrderedDict.fromkeys(i["state"] for i in items if i["state"])),
            "viewports": ", ".join(OrderedDict.fromkeys(i["viewport"] for i in items if i["viewport"])),
            "example_selectors": " | ".join(selectors),
            "details": " || ".join(messages),
            "recommendation": recommendation,
            "expert_notes": " || ".join(redact(i["message"], 300) for i in experts),
            "evidence": " | ".join(i["evidence"] for i in experts if i["evidence"]),
            "help_url": next((i["help_url"] for i in items if i["help_url"]), ""),
            "pages_with_same_issue": len(pages_per_concept[concept]),
            "status": "Needs review" if severity == "Needs review" else "Open",
            "_items": items,
        })

    order = {p: n for n, p in enumerate(page_order)}
    issues.sort(key=lambda x: (SEV_RANK[x["severity"]], -x["pages_with_same_issue"], -x["engines_agreeing"],
                               order.get(x["page"], 999), x["title"]))
    for n, iss in enumerate(issues, 1):
        iss["issue_id"] = f"A11Y-{n:03d}"
    return issues


# ---------------------------------------------------------------- output

ISSUE_COLS = ["issue_id", "severity", "status", "page", "url", "principle", "wcag", "title", "affected_users",
              "sources", "engines_agreeing", "elements", "pages_with_same_issue", "states", "viewports",
              "example_selectors", "details", "recommendation", "expert_notes", "evidence", "help_url", "concept"]
ELEMENT_COLS = ["issue_id", "page", "state", "viewport", "source", "rule", "wcag", "native_severity", "needs_review",
                "selector", "snippet", "message", "count"]


def write_csv(path, cols, rows):
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def build_summary(issues, findings, errors, coverage, aim, page_order):
    def count_by(key, rows):
        d = OrderedDict()
        for r in rows:
            d[r[key]] = d.get(r[key], 0) + 1
        return d

    by_sev = OrderedDict((s, sum(1 for i in issues if i["severity"] == s)) for s in SEV_ORDER)
    pages = list(OrderedDict.fromkeys(page_order + [i["page"] for i in issues] + list(coverage)))
    by_page = OrderedDict()
    for p in pages:
        by_page[p] = OrderedDict((s, sum(1 for i in issues if i["page"] == p and i["severity"] == s)) for s in SEV_ORDER)
    by_principle = count_by("principle", [i for i in issues if i["severity"] != "Needs review"])
    raw_by_source = count_by("source", findings)
    issues_by_engine = OrderedDict((ENGINE_LABEL[e], sum(1 for i in issues if ENGINE_LABEL[e] in i["sources"])) for e in ENGINE_LABEL)
    only_one = OrderedDict()
    for e in ENGINE_LABEL:
        only_one[ENGINE_LABEL[e]] = sum(1 for i in issues if i["sources"] == ENGINE_LABEL[e] and i["severity"] != "Needs review")
    multi = [i for i in issues if i["engines_agreeing"] >= 2]

    sitewide = defaultdict(lambda: {"pages": set(), "severity": "Needs review", "title": "", "wcag": ""})
    for i in issues:
        s = sitewide[i["concept"]]
        s["pages"].add(i["page"])
        s["severity"] = worst([s["severity"], i["severity"]])
        s["title"], s["wcag"] = i["title"], i["wcag"]
    sitewide_list = sorted(
        [{"concept": k, "title": v["title"], "wcag": v["wcag"], "severity": v["severity"], "pages": sorted(v["pages"])}
         for k, v in sitewide.items() if len(v["pages"]) >= 2 and v["severity"] != "Needs review"],
        key=lambda x: (SEV_RANK[x["severity"]], -len(x["pages"])))

    cov = OrderedDict((p, {ENGINE_LABEL[e]: (e in coverage.get(p, set())) for e in ENGINE_LABEL}) for p in pages)
    return OrderedDict([
        ("issues_total", len(issues)),
        ("issues_confirmed", sum(v for k, v in by_sev.items() if k != "Needs review")),
        ("by_severity", by_sev),
        ("by_principle", by_principle),
        ("by_page", by_page),
        ("issues_by_perspective", issues_by_engine),
        ("confirmed_issues_found_by_only_one_perspective", only_one),
        ("raw_hits_by_source", raw_by_source),
        ("issues_found_by_2plus_engines", [i["issue_id"] for i in multi]),
        ("sitewide_issues", sitewide_list),
        ("coverage", cov),
        ("wave_aim_scores", aim),
        ("run_errors", errors),
    ])


def write_summary_md(path, summary, issues):
    L = ["# Accessibility review: merge summary", ""]
    s = summary["by_severity"]
    L.append(f"**Issues:** {summary['issues_total']} ({summary['issues_confirmed']} confirmed) | "
             + " | ".join(f"**{k}:** {v}" for k, v in s.items()))
    L += ["", "## Coverage (which perspective ran on which page)", "",
          "| Page | " + " | ".join(ENGINE_LABEL.values()) + " |",
          "|---|" + "---|" * len(ENGINE_LABEL)]
    for p, row in summary["coverage"].items():
        L.append(f"| {p} | " + " | ".join("yes" if v else "**no**" for v in row.values()) + " |")
    L += ["", "## Issues by page", "", "| Page | " + " | ".join(SEV_ORDER) + " |", "|---|" + "---|" * len(SEV_ORDER)]
    for p, row in summary["by_page"].items():
        L.append(f"| {p} | " + " | ".join(str(v) for v in row.values()) + " |")
    L += ["", "## Site-wide issues (same problem on 2+ pages; fix once in shared templates/components)", ""]
    for x in summary["sitewide_issues"] or []:
        L.append(f"- **{x['severity']}** {x['title']} (WCAG {x['wcag'] or 'n/a'}): {len(x['pages'])} pages")
    if not summary["sitewide_issues"]:
        L.append("- none")
    L += ["", "## Top issues", "", "| ID | Severity | Page | WCAG | Issue | Sources | Elements |", "|---|---|---|---|---|---|---|"]
    for i in [x for x in issues if x["severity"] != "Needs review"][:15]:
        L.append(f"| {i['issue_id']} | {i['severity']} | {i['page']} | {i['wcag']} | {i['title']} | {i['sources']} | {i['elements']} |")
    L += ["", "## Perspectives", ""]
    for k, v in summary["issues_by_perspective"].items():
        L.append(f"- {k}: flagged {v} issues; {summary['confirmed_issues_found_by_only_one_perspective'][k]} confirmed issues found by this perspective alone")
    if summary["wave_aim_scores"]:
        L += ["", "## WAVE AIM scores", ""] + [f"- {p}: {v}" for p, v in summary["wave_aim_scores"].items()]
    if summary["run_errors"]:
        L += ["", "## Run errors and gaps (report these; do not hide them)", ""]
        for e in summary["run_errors"]:
            L.append(f"- [{e.get('source')}] {e.get('page')} {('/ ' + e['state']) if e.get('state') else ''}: {e.get('message')}")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="in_dir", default="results")
    ap.add_argument("--out", default="report")
    ap.add_argument("--targets", default=None)
    ap.add_argument("--refs", default=None, help="folder with concept-map.json (default: ../references next to this script)")
    a = ap.parse_args()

    refs = a.refs
    if not refs:
        for cand in (os.path.join(here, "..", "references"), os.path.join(here, "references"), here):
            if os.path.exists(os.path.join(cand, "concept-map.json")):
                refs = cand
                break
    if not refs or not os.path.exists(os.path.join(refs, "concept-map.json")):
        sys.exit("[a11y] concept-map.json not found; pass --refs <skill>/references")

    M = Mapper(refs, a.in_dir)
    page_order, vp_names = [], {}
    if a.targets and os.path.exists(a.targets):
        t = load_json(a.targets)
        page_order = [p["name"] for p in t.get("pages", [])]
        vp_names = {int(v["width"]): v.get("name") or f"{v['width']}x{v['height']}" for v in t.get("viewports", []) if v.get("width")}

    findings, errors, aim = [], [], OrderedDict()
    coverage = defaultdict(set)
    p = lambda name: os.path.join(a.in_dir, name)
    used = []
    if os.path.exists(p("pa11y-results.json")):
        collect_pa11y(p("pa11y-results.json"), M, findings, errors, coverage); used.append("pa11y-results.json")
    axe_files = sorted(glob.glob(p("axe-*.json")))
    if axe_files:
        collect_axe(axe_files, M, findings, errors, coverage, vp_names); used.append(f"{len(axe_files)} axe file(s)")
    if os.path.exists(p("wave-api.json")):
        collect_wave_api(p("wave-api.json"), M, findings, errors, coverage, aim); used.append("wave-api.json")
    if os.path.exists(p("wave-manual.csv")):
        collect_wave_manual(p("wave-manual.csv"), M, findings, coverage, aim); used.append("wave-manual.csv")
    if os.path.exists(p("expert-findings.csv")):
        collect_expert(p("expert-findings.csv"), M, findings, coverage); used.append("expert-findings.csv")
    if not used:
        sys.exit(f"[a11y] No input files found in {a.in_dir}")

    issues = merge(findings, M, page_order)
    os.makedirs(a.out, exist_ok=True)
    write_csv(os.path.join(a.out, "issue-log.csv"), ISSUE_COLS, issues)

    element_rows = []
    for iss in issues:
        for f in iss["_items"]:
            element_rows.append({"issue_id": iss["issue_id"], "page": f["page"], "state": f["state"], "viewport": f["viewport"],
                                 "source": f["source"], "rule": f["rule"], "wcag": ", ".join(f["wcag"]),
                                 "native_severity": f["native"], "needs_review": "yes" if f["needs_review"] else "",
                                 "selector": redact(f["selector"], 200), "snippet": redact(f["snippet"]),
                                 "message": redact(f["message"], 300), "count": f["count"]})
    write_csv(os.path.join(a.out, "issue-elements.csv"), ELEMENT_COLS, element_rows)

    clean = [{k: v for k, v in i.items() if k != "_items"} for i in issues]
    with open(os.path.join(a.out, "issue-log.json"), "w", encoding="utf-8") as f:
        json.dump(clean, f, indent=1)
    summary = build_summary(issues, findings, errors, coverage, aim, page_order)
    with open(os.path.join(a.out, "summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=1)
    write_summary_md(os.path.join(a.out, "summary.md"), summary, issues)

    print(f"[a11y] Inputs: {', '.join(used)}")
    print(f"[a11y] {len(findings)} raw hits -> {len(issues)} issues "
          + ", ".join(f"{k}: {v}" for k, v in summary["by_severity"].items()))
    if errors:
        print(f"[a11y] {len(errors)} run error(s)/gap(s) listed in summary.md")
    print(f"[a11y] Wrote issue-log.csv, issue-elements.csv, issue-log.json, summary.json, summary.md to {a.out}")


if __name__ == "__main__":
    main()
