
from pathlib import Path
from pypdf import PdfReader
import logging


logger = logging.getLogger(__name__)


class AcademicKnowledge:

    def __init__(self):

        self.folder = (
            Path(__file__).resolve().parent.parent
            / "knowledge_base"
            / "academic"
        )

    def load_documents(self):

        documents = []

        if not self.folder.exists():
            return documents

        for pdf_file in sorted(self.folder.glob("*.pdf")):

            try:

                reader = PdfReader(pdf_file)

                for page_number, page in enumerate(
                    reader.pages, start=1
                ):

                    text = page.extract_text() or ""

                    if not text.strip():
                        continue

                    chunks = self.split_text(text)

                    for chunk_number, chunk in enumerate(
                        chunks, start=1
                    ):

                        documents.append({
                            "source": (
                                f"Academic PDF: {pdf_file.name}, "
                                f"Page {page_number}, "
                                f"Chunk {chunk_number}"
                            ),
                            "content": chunk
                        })

            except Exception as e:

                logger.warning(
                    "Unable to read %s: %s",
                    pdf_file.name,
                    type(e).__name__
                )

        return documents

    def split_text(self, text, chunk_size=200, overlap=30):

        words = text.split()

        chunks = []

        step = chunk_size - overlap

        for start in range(0, len(words), step):

            chunk = words[start:start + chunk_size]

            if chunk:
                chunks.append(" ".join(chunk))

            if start + chunk_size >= len(words):
                break

        return chunks
