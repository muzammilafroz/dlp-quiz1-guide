"""Build the GitHub Pages copy of the Quiz 1 guide from ../quiz1-guide (the source of truth).

The guide's index.html is a page fragment: the artifact host adds the document skeleton
(doctype, charset, viewport, <body>). Here that skeleton is added explicitly; every other
file is already a full document and is copied unchanged.

Update the site:  python -I build.py   then  git add -A && git commit -m "..." && git push
"""
import pathlib
import re
import shutil

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE.parent / "quiz1-guide"
COPY = [
    "guide.css", "guide.js",
    "foundations.html", "week1-datasets.html", "week2-tokenization.html",
    "week3-lm-gpt.html", "week4-adaptation.html", "formula-sheet.html",
]

for name in COPY:
    shutil.copy2(SRC / name, HERE / name)

# gap-repair.html (the owner's own Quiz 1 answers) is not published, so drop its tab from the site's nav.
js = (HERE / "guide.js").read_text(encoding="utf-8")
js = re.sub(r',\s*\{\s*id:\s*"repair"[^}]*\}', "", js)
assert "gap-repair" not in js, "guide.js still links to the unpublished repair page"
(HERE / "guide.js").write_text(js, encoding="utf-8", newline="\n")

fragment = (SRC / "index.html").read_text(encoding="utf-8")
assert fragment.count("<main") == 1 and "<body" not in fragment, "index.html is no longer a fragment"
head, body = fragment.split("<main", 1)
page = (
    "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n"
    + head.rstrip() + "\n</head>\n<body>\n<main" + body.rstrip() + "\n</body>\n</html>\n"
)
(HERE / "index.html").write_text(page, encoding="utf-8", newline="\n")
(HERE / ".nojekyll").write_text("", encoding="utf-8")
print("built", len(COPY) + 1, "pages/assets from", SRC)
