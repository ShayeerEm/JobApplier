"""
Resume parsing and PDF generation service.

Handles:
- Extracting text from PDF / DOCX / TXT resume files
- Generating tailored PDF resumes via reportlab
- Reading stored document text
"""
from __future__ import annotations

import io
import os
import textwrap
from pathlib import Path
from typing import Any

# PDF parsing
try:
    import PyPDF2
    HAS_PYPDF2 = True
except ImportError:
    HAS_PYPDF2 = False

# DOCX parsing
try:
    from docx import Document as DocxDocument
    HAS_DOCX = True
except ImportError:
    HAS_DOCX = False

# PDF generation
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from models.database import Document


# ─────────────────────────────────────────────
# Text extraction
# ─────────────────────────────────────────────


def parse_resume(file_path: str) -> str:
    """
    Extract plain text from a PDF, DOCX, or TXT resume file.

    Args:
        file_path: Absolute path to the resume file.

    Returns:
        Extracted text as a UTF-8 string.

    Raises:
        ValueError: If the file type is unsupported.
        FileNotFoundError: If the file does not exist.
    """
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Resume file not found: {file_path}")

    suffix = path.suffix.lower()

    if suffix == ".pdf":
        return _extract_pdf(path)
    elif suffix in (".docx", ".doc"):
        return _extract_docx(path)
    elif suffix in (".txt", ".md"):
        return path.read_text(encoding="utf-8", errors="replace")
    else:
        raise ValueError(f"Unsupported resume file type: {suffix}")


def _extract_pdf(path: Path) -> str:
    """Extract text from a PDF using PyPDF2."""
    if not HAS_PYPDF2:
        raise RuntimeError("PyPDF2 is not installed. Run: pip install PyPDF2")

    parts: list[str] = []
    with open(path, "rb") as fh:
        reader = PyPDF2.PdfReader(fh)
        for page in reader.pages:
            text = page.extract_text() or ""
            parts.append(text)
    return "\n".join(parts)


def _extract_docx(path: Path) -> str:
    """Extract text from a DOCX file using python-docx."""
    if not HAS_DOCX:
        raise RuntimeError("python-docx is not installed. Run: pip install python-docx")

    doc = DocxDocument(str(path))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    return "\n".join(paragraphs)


def get_resume_text(document: Document) -> str:
    """
    Read resume text from a stored Document model instance.

    Args:
        document: A Document ORM object with a valid file_path.

    Returns:
        Extracted text string.
    """
    return parse_resume(document.file_path)


class ResumeService:
    """
    Stateless service class wrapping the module-level resume helpers.

    Provided for dependency injection in the agent and scrapers.
    All methods are async-safe (synchronous I/O, not blocking the event loop
    for large files — callers should run_in_executor if needed).
    """

    def parse_resume(self, file_path: str) -> str:
        """Extract text from a resume file. See module-level parse_resume."""
        return parse_resume(file_path)

    async def get_resume_text(self, document_dict: dict) -> str:
        """
        Return extracted text from a document dict (output of Document.to_dict()).

        Args:
            document_dict: Must contain a 'file_path' key.

        Returns:
            Extracted resume text.
        """
        file_path = document_dict.get("file_path", "")
        if not file_path:
            return ""
        return parse_resume(file_path)

    def create_tailored_pdf(
        self, base_path: str, changes: list, output_path: str
    ) -> str:
        """Generate a tailored PDF. See module-level create_tailored_pdf."""
        return create_tailored_pdf(base_path, changes, output_path)

    def create_cover_letter_pdf(self, content: str, output_path: str) -> str:
        """Render a cover letter as PDF. See module-level create_cover_letter_pdf."""
        return create_cover_letter_pdf(content, output_path)


# ─────────────────────────────────────────────
# PDF generation
# ─────────────────────────────────────────────

_ACCENT_COLOR = colors.HexColor("#1a56db")
_DARK_COLOR = colors.HexColor("#1e293b")
_MUTED_COLOR = colors.HexColor("#64748b")
_DIVIDER_COLOR = colors.HexColor("#cbd5e1")


def _build_styles() -> dict[str, ParagraphStyle]:
    """Return a dict of named paragraph styles for the resume PDF."""
    base = getSampleStyleSheet()
    styles: dict[str, ParagraphStyle] = {}

    styles["name"] = ParagraphStyle(
        "name",
        parent=base["Normal"],
        fontSize=22,
        textColor=_DARK_COLOR,
        spaceAfter=2,
        fontName="Helvetica-Bold",
        alignment=TA_CENTER,
    )
    styles["contact"] = ParagraphStyle(
        "contact",
        parent=base["Normal"],
        fontSize=9,
        textColor=_MUTED_COLOR,
        spaceAfter=6,
        alignment=TA_CENTER,
    )
    styles["section_heading"] = ParagraphStyle(
        "section_heading",
        parent=base["Normal"],
        fontSize=11,
        textColor=_ACCENT_COLOR,
        spaceBefore=10,
        spaceAfter=2,
        fontName="Helvetica-Bold",
    )
    styles["body"] = ParagraphStyle(
        "body",
        parent=base["Normal"],
        fontSize=9.5,
        textColor=_DARK_COLOR,
        spaceAfter=3,
        leading=14,
        alignment=TA_JUSTIFY,
    )
    styles["bullet"] = ParagraphStyle(
        "bullet",
        parent=styles["body"],
        leftIndent=12,
        bulletIndent=0,
        spaceAfter=2,
    )
    styles["job_title"] = ParagraphStyle(
        "job_title",
        parent=base["Normal"],
        fontSize=10,
        fontName="Helvetica-Bold",
        textColor=_DARK_COLOR,
        spaceAfter=0,
    )
    styles["job_meta"] = ParagraphStyle(
        "job_meta",
        parent=base["Normal"],
        fontSize=9,
        textColor=_MUTED_COLOR,
        spaceAfter=2,
    )
    return styles


def _section_divider() -> HRFlowable:
    return HRFlowable(
        width="100%",
        thickness=0.5,
        color=_DIVIDER_COLOR,
        spaceAfter=4,
        spaceBefore=0,
    )


def create_tailored_pdf(
    base_path: str,
    changes: list[dict[str, str]],
    output_path: str,
) -> str:
    """
    Generate a tailored resume PDF.

    Applies the AI-generated ``changes`` list to the base resume text extracted
    from ``base_path``, then renders the result as a clean PDF to ``output_path``.

    The original ``base_path`` file is *never* modified.

    Args:
        base_path:   Path to the original (base) resume file.
        changes:     List of dicts with keys {section, base, tailored}.
        output_path: Destination path for the generated PDF.

    Returns:
        The absolute output path string.
    """
    # 1. Extract base text
    base_text = parse_resume(base_path)

    # 2. Apply changes: substitute every "base" snippet with "tailored"
    tailored_text = base_text
    for change in changes:
        base_snippet = change.get("base", "")
        tailored_snippet = change.get("tailored", "")
        if base_snippet and tailored_snippet:
            tailored_text = tailored_text.replace(base_snippet, tailored_snippet, 1)

    # 3. Render to PDF
    _render_text_as_pdf(tailored_text, output_path)
    return output_path


def _render_text_as_pdf(text: str, output_path: str) -> None:
    """
    Render plain-text resume content as a formatted PDF.

    The renderer does a best-effort parse of common resume sections
    (EXPERIENCE, EDUCATION, SKILLS, SUMMARY, etc.) to apply styling.
    Lines that look like section headings are bolded; bullet points
    (•, -, *) get indented; everything else is body text.
    """
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)

    styles = _build_styles()
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=1.5 * cm,
        bottomMargin=1.5 * cm,
    )

    SECTION_KEYWORDS = {
        "EXPERIENCE", "WORK EXPERIENCE", "EMPLOYMENT", "PROFESSIONAL EXPERIENCE",
        "EDUCATION", "QUALIFICATIONS", "SKILLS", "TECHNICAL SKILLS",
        "SUMMARY", "PROFILE", "OBJECTIVE", "ABOUT",
        "PROJECTS", "CERTIFICATIONS", "AWARDS", "PUBLICATIONS",
        "VOLUNTEER", "LANGUAGES", "INTERESTS", "REFERENCES",
    }

    story: list[Any] = []
    lines = text.splitlines()

    i = 0
    # Try to detect a name on the first non-empty line
    while i < len(lines) and not lines[i].strip():
        i += 1

    if i < len(lines):
        name_line = lines[i].strip()
        # Heuristic: short first line without numbers = candidate name
        if name_line and len(name_line.split()) <= 5 and not any(c.isdigit() for c in name_line):
            story.append(Paragraph(name_line, styles["name"]))
            i += 1
            # Collect contact lines (short lines following the name)
            contact_parts = []
            while i < len(lines) and len(lines[i].strip()) < 100:
                stripped = lines[i].strip()
                if not stripped:
                    break
                # Stop if it looks like a section heading
                if stripped.upper() in SECTION_KEYWORDS:
                    break
                contact_parts.append(stripped)
                i += 1
            if contact_parts:
                story.append(Paragraph("  |  ".join(contact_parts), styles["contact"]))
            story.append(_section_divider())

    # Process remaining lines
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            story.append(Spacer(1, 3))
            i += 1
            continue

        upper = stripped.upper()
        # Section heading detection
        if upper in SECTION_KEYWORDS or (
            stripped.isupper() and len(stripped) > 3 and len(stripped.split()) <= 5
        ):
            story.append(Paragraph(stripped, styles["section_heading"]))
            story.append(_section_divider())
            i += 1
            continue

        # Bullet detection
        if stripped.startswith(("•", "–", "-", "*", "▪", "›")):
            bullet_text = stripped.lstrip("•–-*▪› ").strip()
            story.append(Paragraph(f"• {bullet_text}", styles["bullet"]))
            i += 1
            continue

        # Bold lines (ALL CAPS short line = sub-heading / job title)
        if stripped.isupper() and 2 <= len(stripped.split()) <= 8:
            story.append(Paragraph(stripped.title(), styles["job_title"]))
            i += 1
            continue

        # Default: body paragraph
        story.append(Paragraph(stripped, styles["body"]))
        i += 1

    doc.build(story)


def create_cover_letter_pdf(content: str, output_path: str) -> str:
    """
    Render a cover letter string as a clean A4 PDF.

    Args:
        content:     Plain text cover letter content.
        output_path: Destination path for the PDF.

    Returns:
        The absolute output path string.
    """
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)

    styles = _build_styles()
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=2.5 * cm,
        rightMargin=2.5 * cm,
        topMargin=3.0 * cm,
        bottomMargin=2.5 * cm,
    )

    story: list[Any] = []
    for para in content.split("\n\n"):
        para = para.strip()
        if not para:
            story.append(Spacer(1, 6))
            continue
        story.append(Paragraph(para.replace("\n", " "), styles["body"]))
        story.append(Spacer(1, 8))

    doc.build(story)
    return output_path
