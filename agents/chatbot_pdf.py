
import json
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from pypdf import PdfReader
from werkzeug.utils import secure_filename


class ChatbotPDF:

    MAX_FILE_SIZE = 10 * 1024 * 1024
    MAX_PAGES = 100
    MAX_DOCUMENTS = 5
    MAX_CHARACTERS = 200000

    def __init__(self):
        self.storage = (
            Path(__file__).resolve().parent.parent
            / "chatbot_uploads"
        )

    def get_folder(self, user_id, project_id):
        return self.storage / str(int(user_id)) / str(int(project_id))

    def process_pdf(self, file, user_id, project_id):

        filename = secure_filename(file.filename or "")

        if not filename.lower().endswith(".pdf"):
            raise ValueError("Only PDF files are supported.")

        folder = self.get_folder(user_id, project_id)
        folder.mkdir(parents=True, exist_ok=True)

        if len(list(folder.glob("*.json"))) >= self.MAX_DOCUMENTS:
            raise ValueError("Maximum 5 PDFs per project.")

        raw_data = file.read(self.MAX_FILE_SIZE + 1)

        if len(raw_data) > self.MAX_FILE_SIZE:
            raise ValueError("PDF must be smaller than 10 MB.")

        if not raw_data.startswith(b"%PDF-"):
            raise ValueError("Invalid PDF file.")

        try:
            reader = PdfReader(BytesIO(raw_data))

            if reader.is_encrypted:
                raise ValueError("Password-protected PDFs are not supported.")

            if len(reader.pages) > self.MAX_PAGES:
                raise ValueError("PDF must contain at most 100 pages.")

            documents = []
            total_characters = 0

            for page_number, page in enumerate(reader.pages, start=1):

                text = page.extract_text() or ""

                total_characters += len(text)

                if total_characters > self.MAX_CHARACTERS:
                    raise ValueError("PDF contains too much text.")

                words = text.split()

                for start in range(0, len(words), 170):

                    chunk = words[start:start + 200]

                    if chunk:
                        documents.append({
                            "source": (
                                f"Uploaded PDF: {filename}, "
                                f"Page {page_number}"
                            ),
                            "content": " ".join(chunk)
                        })

                    if start + 200 >= len(words):
                        break

            if not documents:
                raise ValueError(
                    "No readable text found. Scanned PDFs are not supported."
                )

        except ValueError:
            raise

        except Exception as error:
            raise ValueError("Unable to read this PDF.") from error

        document_id = uuid4().hex

        record = {
            "id": document_id,
            "filename": filename,
            "pages": len(reader.pages),
            "documents": documents
        }

        output_path = folder / f"{document_id}.json"

        output_path.write_text(
            json.dumps(record, ensure_ascii=False),
            encoding="utf-8"
        )

        return {
            "id": document_id,
            "filename": filename,
            "pages": len(reader.pages),
            "chunks": len(documents)
        }

    def load_documents(self, user_id, project_id):

        folder = self.get_folder(user_id, project_id)

        if not folder.exists():
            return []

        documents = []

        for path in sorted(folder.glob("*.json")):

            record = json.loads(
                path.read_text(encoding="utf-8")
            )

            documents.extend(record.get("documents", []))

        return documents
