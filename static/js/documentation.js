let savedDocuments = {};
let activeDocument = null;
let selectedType = "synopsis";

function docIcon(name) {
  const icons = {
    documents: ["M7 3h8l5 5v13H7zM15 3v6h5M10 13h7M10 17h7"],
    grid: ["M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
    synopsis: ["M6 3h12v18H6zM9 7h6M9 11h6M9 15h6"],
    project_proposal: ["M5 20V5l7-2v17M12 7l7 2v11M3 21h18"],
    methodology: ["M9 3h6M10 3v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"],
    srs: ["M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12l2 2 5-5M8 17h8"],
    system_design: ["M3 4h7v6H3zM14 14h7v6h-7zM10 7h7v7M7 10v7h7"],
    test_plan: ["M9 3h6M10 3v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M8 16l3 2 5-5"],
    progress_report: ["M3 20h18M6 16v-4M11 16V8M16 16V4"],
    final_report: ["M6 3h12v18H6zM9 8h6M9 14l2 2 5-5"],
    folder: ["M3 6h7l2 2h9v12H3z"],
    settings: ["M4 7h16M4 12h16M4 17h16M8 5v4M16 10v4M10 15v4"],
    sparkle: ["M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"],
    close: ["M6 6l12 12M18 6L6 18"],
    save: ["M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-8h8v8"],
    copy: ["M8 8h12v13H8zM4 16V3h12"],
    download: ["M12 3v12M7 10l5 5 5-5M4 17v4h16v-4"],
    risk: ["M12 3l10 18H2zM12 9v5M12 17h.01"]
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "doc-svg");
  (icons[name] || icons.documents).forEach((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.7");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
  });
  return svg;
}

function fillDocIcons(root = document) {
  root.querySelectorAll("[data-doc-icon]").forEach((slot) => {
    slot.replaceChildren(docIcon(slot.dataset.docIcon));
  });
}

function chooseDocument(type) {
  const buttons = [...document.querySelectorAll(".choose-document")];
  const chosen = buttons.find((button) => button.dataset.type === type);
  if (!chosen) return;
  selectedType = type;
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === chosen)));
  document.getElementById("selected-document-name").textContent = chosen.dataset.label;
  document.getElementById("selected-document-description").textContent = chosen.dataset.description;
  document.getElementById("selected-document-icon").replaceChildren(docIcon(type));
  document.querySelector(".generate-document").dataset.documentType = type;
}

document.addEventListener("DOMContentLoaded", initializeDocumentationPage);

async function initializeDocumentationPage() {
  const root = document.getElementById("documentation-page");
  const projectId = root.dataset.projectId;
  fillDocIcons();
  chooseDocument(selectedType);
  document.querySelectorAll(".choose-document").forEach((button) => {
    button.addEventListener("click", () => chooseDocument(button.dataset.type));
  });
  document.querySelector(".generate-document").addEventListener("click", (event) => {
    generateDocument(projectId, event.currentTarget);
  });
  document.getElementById("save-document").addEventListener("click", () => saveDocument(projectId));
  document.getElementById("copy-document").addEventListener("click", copyDocument);
  document.getElementById("download-word-document").addEventListener("click", downloadWordDocument);
  document.getElementById("edit-document").addEventListener("click", toggleDocumentEdit);
  document.getElementById("download-pdf-document").addEventListener("click", downloadPdfDocument);
  document.getElementById("close-document").addEventListener("click", () => {
    if (!canLeaveDraft()) return;
    document.getElementById("document-output").classList.add("hidden");
    activeDocument = null;
  });
  try {
    const response = await fetch("/api/project/" + projectId + "/documentation");
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Could not load saved drafts.");
    savedDocuments = data.documents || {};
    updateDocumentCards();
    setStatus("Select a document type to create a draft, or open a saved draft.");
  } catch (error) { setStatus(error.message || "Could not load saved drafts.", true); }
}

function updateDocumentCards() {
  const grid = document.getElementById("saved-document-cards");
  const entries = Object.entries(savedDocuments).filter(([, doc]) => doc);
  grid.replaceChildren();
  document.getElementById("saved-count").textContent = String(entries.length);
  document.getElementById("saved-empty").hidden = entries.length > 0;
  entries.forEach(([type, doc]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "doc-saved-card";
    const icon = document.createElement("span");
    icon.className = "doc-type-icon";
    icon.append(docIcon(type));
    const text = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = doc.title || type.replaceAll("_", " ");
    const label = document.createElement("small");
    label.textContent = "Open draft";
    text.append(title, label);
    card.append(icon, text);
    card.addEventListener("click", () => selectDocument(type));
    grid.append(card);
  });
}

function canLeaveDraft() {
  if (!activeDocument) return true;
  const changed = document.getElementById("document-content").value !== (activeDocument.content_markdown || "");
  return !changed || window.confirm("Discard your unsaved edits?");
}

function selectDocument(documentType) {
  const documentData = savedDocuments[documentType];
  if (!documentData) {
    activeDocument = null;
    document.getElementById("document-output").classList.add("hidden");
    setStatus(`No saved ${documentType.replaceAll("_", " ")} draft yet. Use Generate to create one.`);
    return;
  }
  if (!canLeaveDraft()) return;
  showDocument(documentData);
  setStatus(`Showing your saved ${documentType.replaceAll("_", " ")} draft. Click Save edits to keep changes, or Regenerate to request a new draft.`);
}

async function generateDocument(projectId, button) {
  const documentType = button.dataset.documentType;
  if (!canLeaveDraft()) return;
  if (savedDocuments[documentType] && !window.confirm("Generate a new draft and replace the saved version?")) return;
  const status = document.getElementById("documentation-status");

  const label = button.querySelector(".generate-label");
  button.disabled = true;
  label.textContent = "Generating…";
  status.textContent = "The documentation agent is preparing your draft…";
  status.classList.remove("text-rose-300");
  try {
    const response = await fetch(`/api/project/${projectId}/documentation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_type: documentType,
        revision_instructions: document.getElementById("revision-instructions").value.trim(),
        diagram_request: document.getElementById("diagram-request").value,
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
    label.textContent = "Generate draft";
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
    renderDocumentPreview();
    setDocumentEditing(false);
    updateDocumentCards();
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
  document.getElementById("document-meta").textContent =
    (documentData.document_type || "document").replaceAll("_", " ") + " · Saved draft";
  document.getElementById("document-content").value = documentData.content_markdown || "";
  setDocumentEditing(false);
  renderDocumentPreview();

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
  document.getElementById("document-output").scrollIntoView({ behavior: "smooth", block: "start" });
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

function setDocumentEditing(editing) {
  document.getElementById("document-content").hidden = !editing;
  document.querySelector('label[for="document-content"]').hidden = !editing;
  document.getElementById("document-preview").hidden = editing;
  document.getElementById("edit-document").lastChild.textContent = editing ? " Preview" : " Edit draft";
}

function toggleDocumentEdit() {
  const editing = document.getElementById("document-content").hidden;
  if (!editing) renderDocumentPreview();
  setDocumentEditing(editing);
  if (editing) document.getElementById("document-content").focus();
}

function renderDocumentPreview() {
  const preview = document.getElementById("document-preview");
  preview.replaceChildren();
  const content = document.getElementById("document-content").value;
  let list = null;
  content.split("\n").forEach(raw => {
    const line = raw.trim();
    if (!line) { list = null; return; }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    const bullet = line.match(/^[-*]\s+(.+)$/);
    let element;
    let value;
    if (bullet) {
      if (!list) { list = document.createElement("ul"); preview.append(list); }
      element = document.createElement("li"); list.append(element); value = bullet[1];
    } else {
      list = null;
      element = document.createElement(heading ? "h" + Math.min(4, heading[1].length + 1) : "p");
      preview.append(element); value = heading ? heading[2] : line;
    }
    value.split(/(\*\*.+?\*\*)/).forEach(part => {
      if (part.startsWith("**") && part.endsWith("**")) {
        const strong = document.createElement("strong"); strong.textContent = part.slice(2, -2); element.append(strong);
      } else element.append(document.createTextNode(part));
    });
  });
  (activeDocument?.diagrams || []).slice(0, 3).forEach((diagram, index) => {
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    caption.textContent = `Figure ${index + 1}. ${diagram.title || "Project diagram"}`;
    figure.append(caption);
    figure.append(drawDocumentDiagram(diagram, index));
    const list = document.createElement("ul");
    (diagram.edges || []).slice(0, 16).forEach(edge => {
      const item = document.createElement("li");
      item.textContent = edge.source + " → " + edge.target + (edge.label ? " · " + edge.label : "");
      list.append(item);
    });
    figure.append(list);
    if (diagram.note) { const note = document.createElement("p"); note.textContent = "Note. " + diagram.note; figure.append(note); }
    preview.append(figure);
  });
}

function drawDocumentDiagram(diagram, index) {
  const ns = "http://www.w3.org/2000/svg";
  const make = (tag, attrs = {}) => {
    const element = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  };
  const nodes = [...new Set((diagram.nodes || []).slice(0, 8))];
  const height = Math.ceil(nodes.length / 2) * 140 + 36;
  const svg = make("svg", { viewBox: "0 0 900 " + height, role: "img", "aria-label": diagram.title || "Project diagram" });
  const defs = make("defs");
  const marker = make("marker", { id: "diagram-arrow-" + index, markerWidth: 9, markerHeight: 9, refX: 8, refY: 4, orient: "auto" });
  marker.append(make("path", { d: "M0 0 L8 4 L0 8 Z", fill: "#64748b" }));
  defs.append(marker); svg.append(defs);
  const positions = new Map(nodes.map((name, i) => [name, [35 + (i % 2) * 455, 25 + Math.floor(i / 2) * 140]]));
  (diagram.edges || []).slice(0, 16).forEach(edge => {
    const a = positions.get(edge.source), b = positions.get(edge.target);
    if (!a || !b || edge.source === edge.target) return;
    const x = a[0] + 187.5, y = a[1] + 45, tx = b[0] + 187.5, ty = b[1] + 45;
    const dx = tx - x, dy = ty - y;
    const scale = Math.min(dx ? 187.5 / Math.abs(dx) : Infinity, dy ? 45 / Math.abs(dy) : Infinity);
    svg.append(make("line", { x1: x + dx * scale, y1: y + dy * scale, x2: tx - dx * scale, y2: ty - dy * scale,
      stroke: "#64748b", "stroke-width": 4, "marker-end": "url(#diagram-arrow-" + index + ")" }));
  });
  positions.forEach(([x, y], name) => {
    const process = diagram.kind === "data_flow" && name.toLowerCase().startsWith("process:");
    svg.append(process ? make("ellipse", { cx: x + 187.5, cy: y + 45, rx: 187.5, ry: 45, fill: "#eef4fb", stroke: "#315780", "stroke-width": 3 })
      : make("rect", { x, y, width: 375, height: 90, rx: name.toLowerCase().startsWith("entity:") ? 3 : 14, fill: "#eef4fb", stroke: "#315780", "stroke-width": 3 }));
    const text = make("text", { x: x + 187.5, y: y + 50, "text-anchor": "middle", fill: "#182338", "font-size": 24, "font-family": "Times New Roman, serif" });
    text.textContent = name.length > 32 ? name.slice(0, 30) + "…" : name;
    svg.append(text);
  });
  return svg;
}

async function downloadWordDocument() {
  if (!activeDocument) return;
  const button = document.getElementById("download-word-document");
  button.disabled = true;
  setStatus("Preparing your Word document…");
  try {
    const projectId = document.getElementById("documentation-page").dataset.projectId;
    const response = await fetch(`/api/project/${projectId}/documentation/${activeDocument.document_type}/word`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: document.getElementById("document-title").textContent,
        content_markdown: document.getElementById("document-content").value,
        diagrams: activeDocument.diagrams || []
      })
    });
    if (!response.ok) throw new Error((await response.json()).error || "Could not create the Word document.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await response.blob());
    link.download = activeDocument.document_type.replaceAll("_", "-") + ".docx";
    link.click();
    URL.revokeObjectURL(link.href);
    setStatus("Word document downloaded.");
  } catch (error) { setStatus(error.message || "Could not create the Word document.", true); }
  finally { button.disabled = false; }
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
          diagrams: activeDocument.diagrams || [],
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
