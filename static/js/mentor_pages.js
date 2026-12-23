const mp = (id) => document.getElementById(id);
const mpRole = document.body.dataset.role;
const mpView = document.body.dataset.view;
let mpContacts = [];
let mpSelected = null;
let mpSupervision = null;
let mpLastMessages = "";

function mpEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

async function mpApi(url, method = "GET", body) {
  const multipart = body instanceof FormData;
  const response = await fetch(url, {
    method, headers: body && !multipart ? { "Content-Type": "application/json" } : {},
    body: multipart ? body : body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || "Unable to complete the request.");
  return data;
}

function mpStatus(text) { mp("mp-status").textContent = text; }
function mpButton(text, action, className = "") {
  const button = mpEl("button", className, text);
  button.type = "button";
  button.addEventListener("click", action);
  return button;
}

function mpRenderContacts() {
  const list = mp("mp-contact-list");
  const query = mp("mp-contact-search").value.trim().toLowerCase();
  list.replaceChildren();
  const matches = mpContacts.filter((p) => p.name.toLowerCase().includes(query));
  if (!matches.length) list.append(mpEl("p", "mp-empty", "No conversations yet. Manage supervision to connect."));
  matches.forEach((person) => {
    const button = mpButton("", () => mpOpen(person.id), "mp-contact");
    button.setAttribute("aria-pressed", String(person.id === mpSelected));
    const avatar = mpEl("span", "mp-avatar", person.name.charAt(0).toUpperCase());
    const text = mpEl("span", "mp-contact-text");
    text.append(mpEl("strong", "", person.name), mpEl("small", "", person.preview || person.department || "New conversation"));
    button.append(avatar, text);
    if (person.unread) button.append(mpEl("span", "mp-unread", String(person.unread)));
    list.append(button);
  });
}

async function mpLoadContacts() {
  mpContacts = (await mpApi("/api/mentoring/conversations")).contacts;
  mpRenderContacts();
}

async function mpMessages() {
  if (mpSelected === null) return;
  const selected = mpSelected;
  const data = await mpApi(`/api/mentoring/conversations/${selected}`);
  if (selected !== mpSelected) return;
  const signature = JSON.stringify(data.messages);
  const box = mp("mp-messages");
  if (signature !== mpLastMessages) {
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.replaceChildren();
    if (!data.messages.length) box.append(mpEl("p", "mp-empty", "Start the conversation with a message."));
    data.messages.forEach((message) => {
      const item = mpEl("article", "mp-message");
      item.dataset.own = String(message.sender_role === mpRole);
      const kind = message.kind.replaceAll("_", " ");
      if (message.kind !== "reply" && message.kind !== "guidance")
        item.append(mpEl("small", "mp-message-kind", kind));
      item.append(mpEl("p", "", message.body));
      if (message.attachment) {
        const link = mpEl("a", "mp-message-attachment", "▤ " + message.attachment.filename);
        link.href = message.attachment.url;
        item.append(link);
      }
      item.append(mpEl("small", "mp-message-time", new Date(message.created_at).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"})));
      box.append(item);
    });
    if (atBottom || !mpLastMessages) box.scrollTop = box.scrollHeight;
    mpLastMessages = signature;
  }
  const unread = data.messages.filter((m) => m.sender_role !== mpRole && !m.read).map((m) => m.id);
  if (unread.length) {
    await mpApi("/api/mentoring/read", "POST", { ids: unread });
    await mpLoadContacts();
  }
}

async function mpOpen(id) {
  const person = mpContacts.find((p) => p.id === id);
  if (!person) return;
  mpSelected = id;
  mpLastMessages = "";
  mp("mp-chat-header").replaceChildren(mpEl("span", "mp-avatar", person.name.charAt(0).toUpperCase()),
    mpEl("strong", "", person.name));
  if (mpRole === "faculty") {
    const link = mpEl("a", "mp-profile-link", "Student profile");
    link.href = `/faculty/students/${id}`;
    mp("mp-chat-header").append(link);
  }
  mp("mp-compose").hidden = false;
  mp("mp-suggestions").hidden = true;
  mp("mp-body").value = "";
  if (mp("mp-attachment")) mp("mp-attachment").value = "";
  if (mp("mp-file-name")) mp("mp-file-name").hidden = true;
  mp("mp-messages").replaceChildren(mpEl("p", "mp-empty", "Loading conversation…"));
  const url = new URL(location.href);
  url.searchParams.set("person", id);
  history.replaceState(null, "", url);
  mpRenderContacts();
  try { await mpMessages(); } catch (error) { mpStatus(error.message); }
}

async function mpInitMessages() {
  const kinds = mpRole === "faculty"
    ? [["guidance", "Guidance or idea"], ["meeting_note", "Meeting note"], ["document_request", "Request a report or document"]]
    : [["help_request", "Request help"], ["reply", "Reply"]];
  kinds.forEach(([value, label]) => {
    const option = mpEl("option", "", label);
    option.value = value;
    mp("mp-kind").append(option);
  });
  mp("mp-contact-search").addEventListener("input", mpRenderContacts);
  mp("mp-attachment")?.addEventListener("change", () => {
    const file = mp("mp-attachment").files[0];
    const label = mp("mp-file-name");
    label.hidden = !file;
    label.textContent = file ? "Attached · " + file.name + " (remove)" : "";
  });
  mp("mp-file-name")?.addEventListener("click", () => {
    if (mp("mp-attachment")) mp("mp-attachment").value = "";
    mp("mp-file-name").hidden = true;
  });
  mp("mp-kind").addEventListener("change", () => {
    if (mp("mp-kind").value === "document_request" && !mp("mp-body").value.trim())
      mp("mp-body").value = "Please share your project report or document here.";
  });
  mp("mp-suggest")?.addEventListener("click", async () => {
    if (mpSelected === null) return;
    const area = mp("mp-suggestions");
    area.hidden = false;
    area.replaceChildren(mpEl("p", "mp-empty", "Preparing suggestions…"));
    try {
      const data = await mpApi(`/api/mentoring/students/${mpSelected}/suggestions`);
      area.replaceChildren(mpEl("small", "", "Choose a suggestion to edit before sending."));
      data.suggestions.forEach((item) => area.append(mpButton(item.title, () => {
        mp("mp-body").value = item.message;
        mp("mp-kind").value = "guidance";
        area.hidden = true;
        mp("mp-body").focus();
      }, "mp-suggestion")));
    } catch (error) { area.textContent = error.message; }
  });
  mp("mp-compose").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (mpSelected === null) return;
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      const file = mp("mp-attachment")?.files[0];
      const message = { recipient_id: mpSelected, kind: mp("mp-kind").value, body: mp("mp-body").value };
      let payload = message;
      if (file) {
        payload = new FormData();
        Object.entries(message).forEach(([key, value]) => payload.append(key, value));
        payload.append("attachment", file);
      }
      await mpApi("/api/mentoring/messages", "POST", payload);
      if (mp("mp-attachment")) mp("mp-attachment").value = "";
      if (mp("mp-file-name")) mp("mp-file-name").hidden = true;
      mp("mp-body").value = "";
      mp("mp-suggestions").hidden = true;
      mpStatus("Message sent.");
      await mpLoadContacts();
      await mpMessages();
    } catch (error) { mpStatus(error.message); }
    finally { if (button) button.disabled = false; }
  });
  await mpLoadContacts();
  const requested = Number(new URLSearchParams(location.search).get("person"));
  const first = mpContacts.find((p) => p.id === requested) || mpContacts[0];
  if (first) await mpOpen(first.id);
  window.setInterval(async () => {
    if (document.hidden) return;
    try { await mpLoadContacts(); await mpMessages(); } catch (error) { mpStatus(error.message); }
  }, 15000);
}

async function mpSupervisionAction(url, method, body) {
  try {
    await mpApi(url, method, body);
    mpStatus("Supervision updated.");
    await mpLoadSupervision();
  } catch (error) { mpStatus(error.message); }
}

function mpRenderDirectory() {
  const list = mp("mp-directory");
  if (!list) return;
  const query = mp("mp-directory-search").value.trim().toLowerCase();
  const pending = new Set(mpSupervision.requests.filter((r) => r.status === "pending").map((r) => r.other_id));
  list.replaceChildren();
  const people = mpSupervision.directory.filter((p) => !pending.has(p.id) &&
    [p.name, p.department].some((value) => value.toLowerCase().includes(query)));
  if (!people.length) list.append(mpEl("p", "mp-empty", "No matching people available."));
  people.forEach((person) => {
    const row = mpEl("div", "mp-row");
    row.append(mpEl("span", "", person.name), mpButton("Send request", () =>
      mpSupervisionAction("/api/supervision/requests", "POST", { other_id: person.id })));
    list.append(row);
  });
}

async function mpLoadSupervision() {
  mpSupervision = await mpApi("/api/supervision");
  const requests = mp("mp-requests");
  const relationships = mp("mp-relationships");
  requests.replaceChildren();
  relationships.replaceChildren();
  if (!mpSupervision.requests.length) requests.append(mpEl("p", "mp-empty", "No requests yet."));
  mpSupervision.requests.forEach((req) => {
    const row = mpEl("div", "mp-row");
    const info = mpEl("div", "");
    info.append(mpEl("strong", "", req.name), mpEl("small", "", `${req.incoming ? "Incoming" : "Outgoing"} · ${req.status}`));
    row.append(info);
    if (req.status === "pending") {
      const actions = mpEl("div", "mp-row-actions");
      const choices = mpRole === "faculty"
        ? (req.incoming ? [["Accept", "accepted"], ["Decline", "declined"]] : [["Cancel", "cancelled"]])
        : (req.incoming ? [] : [["Cancel", "cancelled"]]);
      choices.forEach(([label, action]) => actions.append(mpButton(label, () =>
        mpSupervisionAction(`/api/supervision/requests/${req.id}`, "POST", { action }))));
      row.append(actions);
    }
    requests.append(row);
  });
  if (!mpSupervision.relationships.length) relationships.append(mpEl("p", "mp-empty", "No active supervision yet."));
  mpSupervision.relationships.forEach((person) => {
    const row = mpEl("div", "mp-row");
    row.append(mpEl("strong", "", person.name), mpButton("End", () => {
      if (confirm("End this supervision relationship?")) {
        mpSupervisionAction(`/api/supervision/relationships/${person.id}`, "DELETE");
      }
    }));
    relationships.append(row);
  });
  mpRenderDirectory();
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    if (mpView === "messages") await mpInitMessages();
    if (mpView === "supervision") {
      mp("mp-directory-search")?.addEventListener("input", mpRenderDirectory);
      await mpLoadSupervision();
    }
  } catch (error) { mpStatus(error.message); }
});
