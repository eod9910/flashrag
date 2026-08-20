"""
Reports what structure Docling actually recovers from a PDF.

Written to settle one question before any ingestion work is done: the Markdown
currently produced for every document in this repo contains H2 headings and
nothing else, and it matters a great deal whether that is Docling flattening a
hierarchy it can see, or the PDFs genuinely having no sub-headings. Section-level
flashcard scoping is buildable in the first case and impossible in the second,
so guessing would risk building against a structure that is not there.

Also reports whether per-element page numbers survive in `export_to_dict()`.
Those are returned to the Node backend today and then discarded, so the only way
to know what is being thrown away is to look.

Mirrors the converter settings in server.py exactly. A probe run with different
options would answer a question nobody asked.

Usage:
    python probe_structure.py <path-to-pdf>
"""

import json
import sys
from collections import Counter
from pathlib import Path

from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions


def describe(pdf_path: str) -> None:
    converter = DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(pipeline_options=PdfPipelineOptions(do_ocr=False))
        }
    )

    print(f"Converting {pdf_path} ...")
    result = converter.convert(pdf_path)
    doc = result.document

    markdown = doc.export_to_markdown()
    as_dict = doc.export_to_dict()

    print("\n=== markdown heading levels ===")
    levels = Counter()
    for line in markdown.splitlines():
        stripped = line.lstrip()
        if stripped.startswith("#"):
            depth = len(stripped) - len(stripped.lstrip("#"))
            if depth <= 6 and stripped[depth : depth + 1] == " ":
                levels[depth] += 1
    for depth in sorted(levels):
        print(f"  {'#' * depth} x{levels[depth]}")
    print(f"  markdown characters: {len(markdown)}")

    print("\n=== item labels in export_to_dict() ===")
    texts = as_dict.get("texts", [])
    label_counts = Counter(item.get("label", "?") for item in texts)
    for label, count in label_counts.most_common():
        print(f"  {label}: {count}")
    print(f"  total text items: {len(texts)}")
    print(f"  top-level keys: {sorted(as_dict.keys())}")

    print("\n=== do section headers carry a level? ===")
    headers = [item for item in texts if item.get("label") == "section_header"]
    header_levels = Counter(item.get("level", "<absent>") for item in headers)
    for level, count in header_levels.most_common():
        print(f"  level={level}: {count}")
    if not headers:
        print("  no section_header items at all")

    print("\n=== is page provenance present? ===")
    with_prov = [item for item in texts if item.get("prov")]
    print(f"  items carrying prov: {len(with_prov)} of {len(texts)}")
    pages = set()
    for item in with_prov:
        for entry in item["prov"]:
            if "page_no" in entry:
                pages.add(entry["page_no"])
    print(f"  distinct page numbers seen: {len(pages)}")
    if pages:
        print(f"  page range: {min(pages)}..{max(pages)}")

    if with_prov:
        print("\n  example prov entry:")
        print("   ", json.dumps(with_prov[0]["prov"][0], default=str)[:400])

    print("\n=== first 15 headers, in document order ===")
    for item in headers[:15]:
        page = "?"
        if item.get("prov"):
            page = item["prov"][0].get("page_no", "?")
        text = (item.get("text") or "").strip()[:70]
        print(f"  p{page:>4}  level={item.get('level', '-')}  {text}")

    print("\n=== body-text provenance, a sample ===")
    body = [item for item in texts if item.get("label") == "text" and item.get("prov")][:5]
    for item in body:
        entry = item["prov"][0]
        text = (item.get("text") or "").strip()[:60]
        print(f"  p{entry.get('page_no', '?'):>4}  {text}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)

    target = Path(sys.argv[1])
    if not target.exists():
        print(f"No such file: {target}")
        sys.exit(1)

    describe(str(target))
