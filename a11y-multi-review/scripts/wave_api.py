#!/usr/bin/env python3
"""Run the WebAIM WAVE API over the PUBLIC pages in targets.json.

The WAVE API fetches pages from WebAIM's servers, so it cannot see pages behind
a session login (use the WAVE browser extension for those; see SKILL.md).

Usage:
  WAVE_API_KEY=... python3 wave_api.py --targets ../targets.json --out ../results [--reporttype 4] [--viewport 1200]
  python3 wave_api.py --fetch-docs --out ../results   # cache WAVE item -> WCAG mapping (no key needed)

Credits: reporttype 1 = 1 credit, 2 = 2, 3 or 4 = 3 credits per page.
"""
import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request

API = "https://wave.webaim.org/api/request"
DOCS = "https://wave.webaim.org/api/docs"


def get_json(url, timeout=120):
    req = urllib.request.Request(url, headers={"User-Agent": "a11y-multi-review/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--targets", default="targets.json")
    ap.add_argument("--out", default="results")
    ap.add_argument("--reporttype", type=int, default=4, choices=[1, 2, 3, 4])
    ap.add_argument("--viewport", type=int, default=1200)
    ap.add_argument("--evaldelay", type=int, default=1500, help="ms to wait after render (max 10000)")
    ap.add_argument("--delay", type=float, default=2.0, help="seconds between requests")
    ap.add_argument("--fetch-docs", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    if a.fetch_docs:
        docs = get_json(DOCS)
        path = os.path.join(a.out, "wave-docs.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(docs, f, indent=1)
        print(f"[a11y] Saved WAVE item definitions to {path}")
        return

    key = os.environ.get("WAVE_API_KEY")
    if not key:
        sys.exit("[a11y] Set WAVE_API_KEY (never put it in targets.json or commit it).")

    with open(a.targets, encoding="utf-8") as f:
        t = json.load(f)
    pages = [p for p in t.get("pages", []) if not p.get("auth")]
    skipped = [p["name"] for p in t.get("pages", []) if p.get("auth")]
    if skipped:
        print(f"[a11y] Skipping signed-in pages (WAVE API cannot reach them): {', '.join(skipped)}")

    results = []
    for i, p in enumerate(pages):
        q = urllib.parse.urlencode({
            "key": key, "url": p["url"], "reporttype": a.reporttype,
            "viewportwidth": a.viewport, "evaldelay": a.evaldelay, "format": "json",
        })
        try:
            data = get_json(f"{API}?{q}")
            ok = data.get("status", {}).get("success")
            stats = data.get("statistics", {})
            print(f"[a11y] WAVE {p['name']}: success={ok} AIM={stats.get('aimscore', 'n/a')} "
                  f"credits left={stats.get('creditsremaining', '?')}")
            results.append({"name": p["name"], "url": p["url"], "response": data})
        except Exception as e:  # keep going; record the error for the report
            print(f"[a11y] WAVE {p['name']} failed: {e}")
            results.append({"name": p["name"], "url": p["url"], "error": str(e)})
        if i < len(pages) - 1:
            time.sleep(a.delay)

    path = os.path.join(a.out, "wave-api.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"tool": "wave-api", "reporttype": a.reporttype, "viewport": a.viewport,
                   "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                   "results": results}, f, indent=1)
    print(f"[a11y] Wrote {path}")


if __name__ == "__main__":
    main()
