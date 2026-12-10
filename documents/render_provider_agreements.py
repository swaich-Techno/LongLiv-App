from __future__ import annotations

import argparse
import html
import re
from pathlib import Path

from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer


EMERALD = colors.HexColor("#06483E")
TEAL = colors.HexColor("#087F68")
GOLD = colors.HexColor("#D9A441")
IVORY = colors.HexColor("#FAF8F2")
TEXT = colors.HexColor("#183C35")


def register_fonts(font_dir: Path) -> None:
    pdfmetrics.registerFont(TTFont("Agreement", str(font_dir / "Nirmala.ttf"), shapable=True))
    pdfmetrics.registerFont(TTFont("Agreement-Bold", str(font_dir / "NirmalaB.ttf"), shapable=True))
    pdfmetrics.registerFontFamily(
        "Agreement", normal="Agreement", bold="Agreement-Bold", italic="Agreement", boldItalic="Agreement-Bold"
    )


def styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    common = dict(fontName="Agreement", textColor=TEXT, shaping=True, allowWidows=0, allowOrphans=0)
    return {
        "title": ParagraphStyle(
            "AgreementTitle", parent=base["Title"], fontName="Agreement-Bold", fontSize=23,
            leading=29, textColor=EMERALD, alignment=TA_CENTER, spaceAfter=7 * mm, shaping=True,
        ),
        "notice": ParagraphStyle(
            "AgreementNotice", parent=base["BodyText"], fontName="Agreement-Bold", fontSize=9.5,
            leading=14, textColor=EMERALD, backColor=IVORY, borderColor=GOLD, borderWidth=0.8,
            borderPadding=8, alignment=TA_CENTER, spaceAfter=7 * mm, shaping=True,
        ),
        "h2": ParagraphStyle(
            "AgreementH2", parent=base["Heading2"], fontName="Agreement-Bold", fontSize=13.2,
            leading=17, textColor=EMERALD, spaceBefore=5 * mm, spaceAfter=2 * mm, keepWithNext=True,
            shaping=True,
        ),
        "body": ParagraphStyle(
            "AgreementBody", parent=base["BodyText"], **common, fontSize=9.6, leading=14.2,
            alignment=TA_LEFT, spaceAfter=3.2 * mm,
        ),
        "signature": ParagraphStyle(
            "AgreementSignature", parent=base["BodyText"], **common, fontSize=9.4, leading=16,
            spaceBefore=1.5 * mm, spaceAfter=2.5 * mm,
        ),
    }


def markup(text: str) -> str:
    value = html.escape(text.strip())
    value = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", value)
    return value


def parse_markdown(source: Path) -> list[tuple[str, str]]:
    blocks: list[tuple[str, str]] = []
    paragraph: list[str] = []

    def flush() -> None:
        if paragraph:
            blocks.append(("body", " ".join(paragraph)))
            paragraph.clear()

    for raw in source.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line:
            flush()
        elif line.startswith("# "):
            flush()
            blocks.append(("title", line[2:]))
        elif line.startswith("## "):
            flush()
            blocks.append(("h2", line[3:]))
        elif line.startswith("**") and line.endswith("**"):
            flush()
            blocks.append(("notice", line[2:-2]))
        elif "____________________" in line:
            flush()
            blocks.append(("signature", line))
        else:
            paragraph.append(line)
    flush()
    return blocks


def page_decor(canvas, doc, short_title: str) -> None:
    width, height = A4
    canvas.saveState()
    canvas.setFillColor(EMERALD)
    canvas.rect(0, height - 13 * mm, width, 13 * mm, fill=1, stroke=0)
    canvas.setFillColor(GOLD)
    canvas.rect(0, height - 13 * mm, 40 * mm, 2.2 * mm, fill=1, stroke=0)
    canvas.setFont("Agreement-Bold", 8.2)
    canvas.setFillColor(colors.white)
    canvas.drawString(18 * mm, height - 8.2 * mm, "LONGLIV ASSIST")
    canvas.setFont("Agreement", 7.5)
    canvas.drawRightString(width - 18 * mm, height - 8.2 * mm, short_title)
    canvas.setStrokeColor(colors.HexColor("#D5E2DD"))
    canvas.line(18 * mm, 13 * mm, width - 18 * mm, 13 * mm)
    canvas.setFont("Agreement", 7.2)
    canvas.setFillColor(colors.HexColor("#566E68"))
    canvas.drawString(18 * mm, 8.5 * mm, "v0.4.0 | Development draft | Legal review required")
    canvas.drawRightString(width - 18 * mm, 8.5 * mm, f"Page {doc.page}")
    canvas.restoreState()


def render(source: Path, output: Path, font_dir: Path, language: str) -> None:
    register_fonts(font_dir)
    style = styles()
    story = [Spacer(1, 7 * mm)]
    for kind, text in parse_markdown(source):
        story.append(Paragraph(markup(text), style[kind]))
        if kind == "notice":
            story.append(Spacer(1, 1 * mm))
    output.parent.mkdir(parents=True, exist_ok=True)
    # Keep the small canvas header in Latin text. Complex-script shaping is
    # handled correctly by Platypus in the document body, while canvas text
    # can clip tall Gurmukhi marks in some PDF viewers.
    short_title = "PROVIDER AGREEMENT - EN" if language == "en" else "PROVIDER AGREEMENT - PA"
    doc = SimpleDocTemplate(
        str(output), pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm,
        topMargin=20 * mm, bottomMargin=18 * mm, title="LongLiv Assist Service Provider Agreement",
        author="LongLiv Assist", subject="Version 0.4.0 development agreement",
    )
    doc.build(story, onFirstPage=lambda c, d: page_decor(c, d, short_title),
              onLaterPages=lambda c, d: page_decor(c, d, short_title))
    reader = PdfReader(str(output))
    if not reader.pages or output.stat().st_size < 10_000:
        raise RuntimeError(f"PDF validation failed: {output}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--font-dir", type=Path, required=True)
    args = parser.parse_args()
    render(args.root / "documents" / "PROVIDER_AGREEMENT_EN.md",
           args.root / "outputs" / "PROVIDER_AGREEMENT_EN.pdf", args.font_dir, "en")
    render(args.root / "documents" / "PROVIDER_AGREEMENT_PA.md",
           args.root / "outputs" / "PROVIDER_AGREEMENT_PA.pdf", args.font_dir, "pa")


if __name__ == "__main__":
    main()
