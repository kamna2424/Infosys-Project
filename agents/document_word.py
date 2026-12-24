"""Export academic drafts as formatted Word documents."""

import re
from io import BytesIO


def render_document_word(*, title, document_type, project_title, markdown, diagrams=None):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Inches, Pt, RGBColor
    from agents.document_diagrams import diagram_image, diagram_connections

    doc = Document()
    section = doc.sections[0]
    section.top_margin = section.bottom_margin = Inches(1)
    section.left_margin = section.right_margin = Inches(1)
    for style in doc.styles:
        if style.type in (1, 2):
            style.font.name = "Times New Roman"
            style.font.size = Pt(12)
            fonts = style.element.get_or_add_rPr().rFonts
            if fonts is not None:
                for attr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                    fonts.attrib.pop(qn("w:" + attr), None)
                for attr in ("ascii", "hAnsi", "eastAsia", "cs"):
                    fonts.set(qn("w:" + attr), "Times New Roman")
    normal = doc.styles["Normal"]
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.5
    for name, size in [("Title", 18), ("Heading 1", 16), ("Heading 2", 14), ("Heading 3", 12)]:
        style = doc.styles[name]
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string("182338")
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.space_after = Pt(6)
    p = doc.add_paragraph(title, style="Title")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p = doc.add_paragraph(project_title + " | " + document_type.replace("_", " ").title())
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(18)

    def add_inline(paragraph, text):
        for part in re.split(r"(\*\*.+?\*\*|(?<!\*)\*[^*]+\*)", text):
            if part.startswith("**") and part.endswith("**") and len(part) > 4:
                paragraph.add_run(part[2:-2]).bold = True
            elif part.startswith("*") and part.endswith("*") and len(part) > 2:
                paragraph.add_run(part[1:-1]).italic = True
            elif part:
                paragraph.add_run(part)

    for raw in (markdown or "").splitlines():
        line = raw.strip()
        if not line:
            continue
        heading = re.match(r"^(#{1,6})\s+(.+)$", line)
        if heading:
            paragraph = doc.add_paragraph(style="Heading " + str(min(3, len(heading.group(1)))))
            add_inline(paragraph, heading.group(2))
        elif line.startswith(("- ", "* ")):
            add_inline(doc.add_paragraph(style="List Bullet"), line[2:])
        elif re.match(r"^\d+[.)]\s+", line):
            add_inline(doc.add_paragraph(), line)
        else:
            add_inline(doc.add_paragraph(), line)

    for number, diagram in enumerate((diagrams or [])[:3], 1):
        if not isinstance(diagram, dict):
            continue
        image = diagram_image(diagram)
        if image is None:
            continue
        doc.add_heading("Figures and diagrams", level=1) if number == 1 else None
        doc.add_picture(image, width=Inches(6))
        caption = doc.add_paragraph(f"Figure {number}. {diagram.get('title', 'Project diagram')}")
        caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
        for connection in diagram_connections(diagram):
            doc.add_paragraph(connection, style="List Bullet")
        if diagram.get("note"):
            doc.add_paragraph("Note. " + str(diagram["note"]))

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    footer.add_run("Mentora | Page ")
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    footer._p.append(field)
    buffer = BytesIO()
    doc.save(buffer)
    return buffer.getvalue()
