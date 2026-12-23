"""Render generated academic document drafts as downloadable PDFs."""

import re
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer


def render_document_pdf(*, title: str, document_type: str, project_title: str, markdown: str, diagrams=None) -> bytes:
    """Render a Markdown draft as a paginated PDF and return its bytes."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=22 * mm,
        leftMargin=22 * mm,
        topMargin=22 * mm,
        bottomMargin=20 * mm,
        title=title,
        author="Mentora Academic Project Studio",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DocumentTitle", parent=styles["Title"], fontName="Times-Bold",
        fontSize=21, leading=26, textColor=colors.HexColor("#16244A"),
        alignment=TA_CENTER, spaceAfter=8 * mm,
    )
    meta_style = ParagraphStyle(
        "DocumentMeta", parent=styles["Normal"], fontSize=9,
        leading=13, textColor=colors.HexColor("#53627A"),
        alignment=TA_CENTER, spaceAfter=2 * mm,
    )
    heading_one = ParagraphStyle(
        "SectionHeading", parent=styles["Heading1"], fontName="Times-Bold",
        fontSize=15, leading=19, textColor=colors.HexColor("#173B73"),
        spaceBefore=5 * mm, spaceAfter=2 * mm, keepWithNext=True,
    )
    heading_two = ParagraphStyle(
        "SubsectionHeading", parent=styles["Heading2"], fontName="Times-Bold",
        fontSize=12, leading=15, textColor=colors.HexColor("#245B86"),
        spaceBefore=3 * mm, spaceAfter=1.5 * mm, keepWithNext=True,
    )
    body = ParagraphStyle(
        "DocumentBody", parent=styles["BodyText"], fontName="Times-Roman",
        fontSize=12, leading=18, textColor=colors.HexColor("#202938"),
        spaceAfter=2.5 * mm, alignment=4,
    )
    bullet_style = ParagraphStyle(
        "DocumentBullet", parent=body, leftIndent=12, firstLineIndent=-8,
        spaceAfter=1.5 * mm,
    )

    story = [
        Paragraph(escape(title), title_style),
        Paragraph(escape(project_title), meta_style),
        Paragraph(escape(document_type.replace("_", " ").title() + " · Generated draft"), meta_style),
        Spacer(1, 5 * mm),
    ]

    for raw_line in (markdown or "").splitlines():
        line = raw_line.strip()
        if not line:
            story.append(Spacer(1, 1.5 * mm))
        elif line.startswith("### "):
            story.append(Paragraph(escape(line[4:]), heading_two))
        elif line.startswith("## "):
            story.append(Paragraph(escape(line[3:]), heading_one))
        elif line.startswith("# "):
            story.append(Paragraph(escape(line[2:]), heading_one))
        elif line.startswith(("- ", "* ")):
            story.append(Paragraph("&bull; " + escape(line[2:]), bullet_style))
        elif re.match(r"^\d+[.)]\s+", line):
            story.append(Paragraph(escape(line), bullet_style))
        else:
            # Escape model-produced text so it cannot be interpreted as ReportLab markup.
            story.append(Paragraph(escape(line), body))

    if diagrams:
        from agents.document_diagrams import diagram_image, diagram_connections
        for number, diagram in enumerate(diagrams[:3], 1):
            if not isinstance(diagram, dict):
                continue
            image = diagram_image(diagram)
            if image is None:
                continue
            story.append(Paragraph(escape(f"Figure {number}. {diagram.get('title', 'Project diagram')}"), heading_one))
            story.append(Image(image, width=165 * mm, height=165 * mm * 0.65, kind="proportional"))
            for connection in diagram_connections(diagram):
                story.append(Paragraph("&bull; " + escape(connection), bullet_style))
            if diagram.get("note"):
                story.append(Paragraph(escape("Note. " + str(diagram["note"])), body))

    def add_page_number(canvas, document):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#D8E0EB"))
        canvas.line(22 * mm, 15 * mm, A4[0] - 22 * mm, 15 * mm)
        canvas.setFont("Times-Roman", 8)
        canvas.setFillColor(colors.HexColor("#667085"))
        canvas.drawString(22 * mm, 10 * mm, "Mentora · Academic document draft")
        canvas.drawRightString(A4[0] - 22 * mm, 10 * mm, f"Page {document.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=add_page_number, onLaterPages=add_page_number)
    return buffer.getvalue()
