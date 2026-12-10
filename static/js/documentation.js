document.addEventListener("DOMContentLoaded", initializeDocumentationPage);

let savedDocuments = {};
let activeDocument = null;

async function initializeDocumentationPage() {
  const root = document.getElementById("documentation-page");
  const projectId = root.dataset.projectId;
  document.querySelectorAll(".generate-document").forEach((button) => {
    button.addEventListener("click", () => generateDocument(projectId, button));
  });
  document.querySelectorAll(".select-document").forEach((button) => {
    button.addEventListener("click", () => selectDocument(button.dataset.selectDocument));
  });
  document.getElementById("save-document").addEventListener("click", () => saveDocument(projectId));
  document.getElementById("copy-document").addEventListener("click", copyDocument);
  document.getElementById("download-document").addEventListener("click", downloadDocument);
  document.getElementById("download-pdf-document").addEventListener("click", downloadPdfDocument);
  try {
    const response = await fetch(`/api/project/${projectId}/documentation`);
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Could not load saved drafts.");
    savedDocuments = data.documents || {};
    updateDocumentCards();
    const firstSaved = ["synopsis", "methodology", "progress_report"].find((type) => savedDocuments[type]);
    if (firstSaved) selectDocument(firstSaved);
    else setStatus("Choose a document type, then generate its first draft.");
  } catch (error) {
    setStatus(error.message || "Could not load saved drafts.", true);
  }
}

function updateDocumentCards() {
  document.querySelectorAll("[data-document-status]").forEach((label) => {
    const type = label.dataset.documentStatus;
    const button = document.querySelector(`.generate-document[data-document-type="${type}"]`);
    if (savedDocuments[type]) {
      label.textContent = "Saved draft available · click the title to open it";
      button.textContent = `Regenerate ${type.replaceAll("_", " ")}`;
    } else {
      label.textContent = "No saved draft yet";
      button.textContent = `Generate ${type.replaceAll("_", " ")}`;
    }
  });
}

function selectDocument(documentType) {
  const documentData = savedDocuments[documentType];
  if (!documentData) {
    activeDocument = null;
    document.getElementById("document-output").classList.add("hidden");
    if (documentType === "progress_report") {
      document.getElementById("progress-notes-panel").classList.remove("hidden");
    }
    setStatus(`No saved ${documentType.replaceAll("_", " ")} draft yet. Use Generate to create one.`);
    return;
  }
  showDocument(documentData);
  document.getElementById("progress-notes-panel").classList.toggle("hidden", documentType !== "progress_report");
  setStatus(`Showing your saved ${documentType.replaceAll("_", " ")} draft. Click Save edits to keep changes, or Regenerate to request a new draft.`);
}

async function generateDocument(projectId, button) {
  const documentType = button.dataset.documentType;
  const status = document.getElementById("documentation-status");
  const progressNotes = document.getElementById("progress-notes").value.trim();
  if (documentType === "progress_report" && !progressNotes) {
    document.getElementById("progress-notes-panel").classList.remove("hidden");
    document.getElementById("progress-notes").focus();
    setStatus("Add your progress notes first so the report reflects your actual work.", true);
    return;
  }

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Generating…";
  status.textContent = "The documentation agent is preparing your draft…";
  status.classList.remove("text-rose-300");
  try {
    const response = await fetch(`/api/project/${projectId}/documentation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_type: documentType,
        progress_notes: documentType === "progress_report" ? progressNotes : "",
        revision_instructions: document.getElementById("revision-instructions").value.trim(),
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Document generation failed.");
    savedDocuments[documentType] = data.document;
    updateDocumentCards();
    showDocument(data.document);
    setStatus("Draft generated and saved. Review and edit it before submitting it as academic work.");
  } catch (error) {
    setStatus(error.message || "Document generation failed.", true);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function saveDocument(projectId) {
  if (!activeDocument) return;
  const button = document.getElementById("save-document");
  button.disabled = true;
  setStatus("Saving your edits…");
  try {
    const response = await fetch(`/api/project/${projectId}/documentation`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_type: activeDocument.document_type,
        title: document.getElementById("document-title").textContent,
        content_markdown: document.getElementById("document-content").value,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Could not save your edits.");
    savedDocuments[activeDocument.document_type] = data.document;
    activeDocument = data.document;
    setStatus("Your edits are saved. You can reopen this draft later.");
  } catch (error) {
    setStatus(error.message || "Could not save your edits.", true);
  } finally {
    button.disabled = false;
  }
}

function showDocument(documentData) {
  activeDocument = documentData;
  document.getElementById("document-output").classList.remove("hidden");
  document.getElementById("document-title").textContent = documentData.title || "Project document draft";
  document.getElementById("document-meta").textContent = `${documentData.document_type.replaceAll("_", " ")} · ${documentData.generated_by} · ${documentData.model}`;
  document.getElementById("document-content").value = documentData.content_markdown || "";

  const missing = Array.isArray(documentData.missing_information) ? documentData.missing_information : [];
  const panel = document.getElementById("missing-information");
  const list = document.getElementById("missing-information-list");
  list.replaceChildren();
  missing.forEach((detail) => {
    const item = document.createElement("li");
    item.textContent = detail;
    list.appendChild(item);
  });
  panel.classList.toggle("hidden", missing.length === 0);
}

async function copyDocument() {
  const content = document.getElementById("document-content").value;
  try {
    await navigator.clipboard.writeText(content);
    setStatus("Draft copied to clipboard.");
  } catch {
    setStatus("Clipboard access was blocked by the browser. Select and copy the draft text instead.", true);
  }
}

function downloadDocument() {
  if (!activeDocument) return;
  const content = document.getElementById("document-content").value;
  const fileName = (activeDocument.document_type || "project-document").replaceAll("_", "-");
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${fileName}.md`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function downloadPdfDocument() {
  if (!activeDocument) return;

  const root = document.getElementById("documentation-page");
  const projectId = root.dataset.projectId;
  const button = document.getElementById("download-pdf-document");
  button.disabled = true;
  setStatus("Preparing your PDF…");

  try {
    const response = await fetch(
      `/api/project/${projectId}/documentation/${activeDocument.document_type}/pdf`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: document.getElementById("document-title").textContent,
          content_markdown: document.getElementById("document-content").value,
        }),
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Could not create the PDF.");
    }

    const pdfBlob = await response.blob();
    const link = document.createElement("a");
    const projectName = root.querySelector("h1").textContent
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "project";
    link.href = URL.createObjectURL(pdfBlob);
    link.download = `${projectName}-${activeDocument.document_type.replaceAll("_", "-")}.pdf`;
    link.click();
    URL.revokeObjectURL(link.href);
    setStatus("PDF downloaded. Review it before submitting it as academic work.");
  } catch (error) {
    setStatus(error.message || "Could not create the PDF.", true);
  } finally {
    button.disabled = false;
  }
}

function setStatus(message, isError = false) {
  const status = document.getElementById("documentation-status");
  status.textContent = message;
  status.classList.toggle("text-rose-300", isError);
  status.classList.toggle("text-slate-300", !isError);
}
