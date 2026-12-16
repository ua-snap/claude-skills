#!/usr/bin/env bash
# Turn the filled-in report into a PDF: render-pdf.sh report.html report.pdf
# Uses the first of Chrome/Chromium/Edge, WeasyPrint or wkhtmltopdf it finds.
set -eu

[ $# -eq 2 ] || { echo "Usage: $0 report.html report.pdf" >&2; exit 2; }
[ -f "$1" ] || { echo "No such file: $1" >&2; exit 2; }
IN=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
OUT=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")

if sed -e 's/<!--.*-->//' -e '/<!--/,/-->/d' "$IN" | grep -n '{{'; then
  echo "The report still has the placeholders above. Fill them in first." >&2
  echo "If one is real server text, write it as &#123;&#123;." >&2; exit 1
fi

umask 077
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
cp "$IN" "$TMP/report.html"   # a plain path, so the file URL needs no escaping

find_browser() {
  local b
  for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium" \
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"; do
    command -v "$b" 2>/dev/null && return
  done
  return 1
}

if B=$(find_browser); then
  "$B" --headless=new --disable-gpu --no-first-run --user-data-dir="$TMP/profile" \
    --no-pdf-header-footer --print-to-pdf="$TMP/out.pdf" "file://$TMP/report.html" 2>"$TMP/err" || true
elif command -v weasyprint >/dev/null; then weasyprint "$TMP/report.html" "$TMP/out.pdf" 2>"$TMP/err" || true
elif command -v wkhtmltopdf >/dev/null; then wkhtmltopdf -q "$TMP/report.html" "$TMP/out.pdf" 2>"$TMP/err" || true
else
  echo "Needs Chrome, Chromium, Edge, WeasyPrint or wkhtmltopdf. Or open the HTML in any browser and print to PDF." >&2; exit 1
fi

[ -s "$TMP/out.pdf" ] || { echo "Rendering failed:" >&2; cat "$TMP/err" >&2; exit 1; }
mv "$TMP/out.pdf" "$OUT"
echo "Wrote $OUT"
