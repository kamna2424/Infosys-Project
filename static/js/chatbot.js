
const projectId = document.body.dataset.projectId;

const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const typingIndicator = document.getElementById("typingIndicator");
const welcomeMessage = document.getElementById("welcomeMessage");

const apiUrl = `/api/project/${projectId}/chat`;

let isSending = false;
let isLoadingHistory = false;
// Lightweight visual chat sessions

const newChatButton = document.getElementById("newChatButton");
const chatHistoryButton = document.getElementById("chatHistoryButton");
const chatSessionList = document.getElementById("chatSessionList");

let activeSession = 0;
let savedHistory = [];

let chatSessions = [
    {
        title: "Previous conversation",
        startId: 0
    }
];

function renderSessionList() {

    chatSessionList.replaceChildren();

    chatSessions.forEach((session, index) => {

        const button = document.createElement("button");

        button.type = "button";

        button.textContent =
            (index === activeSession ? "● " : "") +
            session.title;

        button.addEventListener("click", async () => {

            if (isSending || isLoadingHistory) return;

            activeSession = index;

            await loadHistory();

            renderSessionList();

            chatSessionList.hidden = true;
        });

        chatSessionList.appendChild(button);
    });
}

chatHistoryButton.addEventListener("click", () => {

    renderSessionList();

    chatSessionList.hidden = !chatSessionList.hidden;
});

newChatButton.addEventListener("click", async () => {

    if (isSending || isLoadingHistory) return;

    const loaded = await loadHistory();

    if (!loaded) return;

    const latestId = savedHistory.reduce(
        (max, message) =>
            Math.max(max, Number(message.id) || 0),
        0
    );

    const lastSession = chatSessions[chatSessions.length - 1];

    if (lastSession.startId !== latestId + 1) {

        chatSessions.push({
            title: "Conversation " + (chatSessions.length + 1),
            startId: latestId + 1
        });
    }

    activeSession = chatSessions.length - 1;

    chatMessages.querySelectorAll(".message")
        .forEach(message => message.remove());

    welcomeMessage.hidden = false;

    chatSessionList.hidden = true;

    renderSessionList();

    messageInput.focus();
});
// Voice-to-text functionality

const micButton = document.getElementById("micButton");

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (micButton && SpeechRecognition) {

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    let isRecording = false;
    let existingText = "";
    const micIcon = micButton.innerHTML;

    micButton.addEventListener("click", () => {

        if (isRecording) {
            recognition.stop();
            return;
        }

        existingText = messageInput.value.trim();

        try {
            recognition.start();
        } catch (error) {
            console.error("Voice input error:", error);
        }
    });

    recognition.onstart = () => {

        isRecording = true;

        micButton.classList.add("recording");
        micButton.textContent = "■";
        micButton.title = "Stop voice input";
        micButton.setAttribute("aria-label", "Stop voice input");
        micButton.setAttribute("aria-pressed", "true");

        messageInput.placeholder = "Listening...";
    };

    recognition.onresult = (event) => {

        let transcript = "";

        for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript + " ";
        }

        messageInput.value = (
            existingText + " " + transcript
        ).trim().slice(0, 5000);

        messageInput.dispatchEvent(
            new Event("input", { bubbles: true })
        );
    };

    recognition.onend = () => {

        isRecording = false;

        micButton.classList.remove("recording");
        micButton.innerHTML = micIcon;
        micButton.title = "Start voice input";
        micButton.setAttribute("aria-label", "Start voice input");
        micButton.setAttribute("aria-pressed", "false");

        messageInput.placeholder = "Ask your AI mentor...";
    };

    recognition.onerror = (event) => {

        console.error("Speech recognition:", event.error);

        if (event.error === "not-allowed") {
            alert("Please allow microphone access.");
        } else if (event.error !== "aborted") {
            alert("Voice input failed. Please try again.");
        }
    };

    chatForm.addEventListener("submit", () => {
        if (isRecording) {
            recognition.abort();
        }
    }, true);

} else if (micButton) {

    micButton.disabled = true;
    micButton.title = "Voice input is not supported in this browser";
}

// Scroll to the latest message

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}


// Display a message

function addMessage(role, content) {

    welcomeMessage.hidden = true;

    const message = document.createElement("div");

    message.className = role === "student"
        ? "message student"
        : "message assistant";

    const label = document.createElement("div");
    label.className = "message-label";

    label.textContent = role === "student"
        ? "You"
        : "Mentora AI";

    const body = document.createElement("div");
    body.className = "message-content";

    if (
        role === "assistant" &&
        window.marked &&
        window.DOMPurify
    ) {
        body.innerHTML = DOMPurify.sanitize(
            marked.parse(content),
            {
                FORBID_TAGS: ["img", "iframe", "form", "style"],
                FORBID_ATTR: ["style"]
            }
        );
    } else {
        body.textContent = content;
        body.style.whiteSpace = "pre-wrap";
    }

        if (role === "assistant") {

        const sourceHeading = Array.from(
            body.querySelectorAll("h1, h2, h3, h4, h5, h6")
        ).find(element =>
            /^sources\s*:?\s*$/i.test(
                element.textContent.trim()
            )
        );

        if (sourceHeading) {

            const details = document.createElement("details");
            details.className = "chat-sources";

            const summary = document.createElement("summary");
            summary.textContent = "View sources";

            details.appendChild(summary);

            let next = sourceHeading.nextSibling;

            while (next) {
                const current = next;
                next = next.nextSibling;
                details.appendChild(current);
            }

            sourceHeading.replaceWith(details);
        }
    }

    message.appendChild(label);
    message.appendChild(body);

    chatMessages.appendChild(message);

    scrollToBottom();

    return message;
}


function createActionButton(label) {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;

    button.style.cssText = `
        padding: 10px 16px;
        margin: 8px 8px 0 0;
        border: none;
        border-radius: 8px;
        background: #4f46e5;
        color: white;
        cursor: pointer;
        font-weight: 600;
    `;

    return button;
}


function formatReport(value, depth = 0) {

    const formatTitle = (key) =>
        key.replace(/_/g, " ")
            .replace(/\b\w/g, char => char.toUpperCase());

    if (value === null || value === undefined) {
        return "";
    }

    if (Array.isArray(value)) {

        return value.map(item => {

            if (typeof item === "object" && item !== null) {
                return formatReport(item, depth + 1);
            }

            return "- " + String(item);

        }).filter(Boolean).join("\n");
    }

    if (typeof value === "object") {

        // Specialized timeline formatting
        if (Array.isArray(value.weeks)) {

            const sections = [];

            sections.push(
                "### Project Timeline\n\n" +
                "**Duration:** " + value.duration_weeks +
                " weeks"
            );

            if (value.summary) {
                sections.push(value.summary);
            }

            for (const week of value.weeks) {

                const lines = [
                    "### Week " + week.week_number +
                    " — " + week.title
                ];

                if (week.duration_days) {
                    lines.push(
                        "**Duration:** " +
                        week.duration_days + " days"
                    );
                }

                if (week.tasks?.length) {
                    lines.push(
                        "**Tasks**\n" +
                        week.tasks.map(task =>
                            "- " + task
                        ).join("\n")
                    );
                }

                if (week.deliverables?.length) {
                    lines.push(
                        "**Deliverables**\n" +
                        week.deliverables.map(item =>
                            "- " + item
                        ).join("\n")
                    );
                }

                if (week.dependencies?.length) {
                    lines.push(
                        "**Depends on weeks:** " +
                        week.dependencies.join(", ")
                    );
                }

                sections.push(lines.join("\n\n"));
            }

            if (value.assumptions?.length) {
                sections.push(
                    "### Assumptions\n\n" +
                    formatReport(value.assumptions)
                );
            }

            return sections.join("\n\n---\n\n");
        }

        // Compact formatting for other reports
        return Object.entries(value)

            .filter(([key, item]) =>
                ![
                    "generated_by",
                    "generated_at",
                    "model",
                    "reasoning_trace"
                ].includes(key) &&
                item !== null &&
                item !== undefined &&
                item !== "" &&
                !(Array.isArray(item) && !item.length)
            )

            .map(([key, item]) => {

                const title = formatTitle(key);

                if (typeof item !== "object") {
                    return "**" + title + ":** " +
                        String(item);
                }

                const content = formatReport(
                    item, depth + 1
                );

                return content
                    ? "**" + title + "**\n\n" + content
                    : "";

            }).filter(Boolean).join("\n\n");
    }

    return String(value);
}


function addPreview(container, title, content) {

    const details = document.createElement("details");
    details.style.marginTop = "12px";

    const summary = document.createElement("summary");
    summary.textContent = title;
    summary.style.cursor = "pointer";
    summary.style.fontWeight = "600";

    const body = document.createElement("div");
    body.className = "chatbot-report-preview";

    body.style.cssText = `
        max-height: 350px;
        overflow-y: auto;
        padding: 12px;
        overflow-wrap: anywhere;
    `;

    if (window.marked && window.DOMPurify) {

        body.innerHTML = DOMPurify.sanitize(
            marked.parse(content),
            {
                FORBID_TAGS: ["img", "iframe", "form", "style"],
                FORBID_ATTR: ["style"]
            }
        );

    } else {

        body.textContent = content;
        body.style.whiteSpace = "pre-wrap";

    }

    details.appendChild(summary);
    details.appendChild(body);

    container.appendChild(details);

    return details;
}


function renderConfirmation(container, data) {

    const reportNames = {
        timeline: "Timeline",
        scope_report: "Project Scope",
        technology_stack_report: "Technology Stack",
        feasibility_report: "Feasibility Assessment",
        skill_assessment: "Skill Assessment",
        risk_assessment: "Risk Assessment",
        learning_path: "Learning Path",
        reopen_tasks: "Reopen Completed Tasks"
    };

    const getReportName = (name) =>
        reportNames[name] || name;

    addPreview(
        container,
        "Requested revision: " +
            getReportName(data.report_type),
        formatReport(data.preview)
    ).open = true;

    const relatedReports = data.related_reports || {};
    const impact = data.impact_analysis || {};

    if (impact.summary) {

        addPreview(
            container,
            "Impact analysis",
            impact.summary
        ).open = true;
    }

    for (const [name, report] of Object.entries(
        relatedReports
    )) {

        addPreview(
            container,
            "Related revision: " + getReportName(name),
            formatReport(report)
        );
    }

    if (
        data.report_type === "timeline" ||
        Object.prototype.hasOwnProperty.call(
            relatedReports, "timeline"
        )
    ) {

        addPreview(
            container,
            "Progress tracker changes",
            "The progress tracker will synchronize with " +
            "the revised timeline after confirmation. " +
            "Completed tasks will be preserved. " +
            "Affected pending tasks may be replaced, " +
            "and new tasks may be added."
        );
    }

    const pendingReviews = impact.pending_reviews || [];

    if (pendingReviews.length > 0) {

        addPreview(
            container,
            "Components requiring further review",
            pendingReviews.map(item =>
                "- " + getReportName(item.report_type) +
                ": " + item.reason
            ).join("\n\n")
        ).open = true;
    }

    const optionalReviews = impact.optional_reviews || [];

    if (optionalReviews.length > 0) {

        addPreview(
            container,
            "Optional recommendations",
            optionalReviews.map(item =>
                "- " + getReportName(item.report_type) +
                ": " + item.reason
            ).join("\n\n")
        );
    }

    const confirmButton = createActionButton("Confirm changes");
    const cancelButton = createActionButton("Cancel");

    cancelButton.style.background = "#64748b";
    if (!data.requires_confirmation) {
        return;
    }
    container.appendChild(confirmButton);
    container.appendChild(cancelButton);

    async function resolveRevision(approved) {

        if (isSending) return;

        isSending = true;

        confirmButton.disabled = true;
        cancelButton.disabled = true;
        sendButton.disabled = true;

        let resolved = false;

        try {

            const response = await fetch(apiUrl, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    message: approved
                        ? "Confirm revision"
                        : "Cancel revision",
                    confirmation_id: data.confirmation_id,
                    approved: approved
                })

            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.error || "Revision failed"
                );
            }

            resolved = true;

            addMessage(
                "student",
                approved
                    ? "Confirm revision"
                    : "Cancel revision"
            );

            addMessage("assistant", result.response);

            confirmButton.remove();
            cancelButton.remove();

            const status = document.createElement("p");

            status.textContent = approved
                ? "Revision confirmed"
                : "Revision cancelled";

            status.style.fontWeight = "600";
            status.style.marginTop = "10px";

            container.appendChild(status);

        } catch (error) {

            alert(error.message);

        } finally {

            isSending = false;
            sendButton.disabled = false;

            if (!resolved) {
                confirmButton.disabled = false;
                cancelButton.disabled = false;
            }

            scrollToBottom();
        }
    }

    confirmButton.addEventListener("click", () => {
        resolveRevision(true);
    });

    cancelButton.addEventListener("click", () => {
        resolveRevision(false);
    });
}


function renderDocument(container, data) {

    const documentData = data.document;

    addPreview(
        container,
        "View generated document",
        documentData.content_markdown || ""
    );

    const downloadButton = createActionButton("Download PDF");

    container.appendChild(downloadButton);

    downloadButton.addEventListener("click", async () => {

        downloadButton.disabled = true;
        downloadButton.textContent = "Generating PDF...";

        try {

            const response = await fetch(data.pdf_url, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    title: documentData.title,
                    content_markdown:
                        documentData.content_markdown
                })

            });

            if (!response.ok) {

                const errorData = await response.json()
                    .catch(() => ({}));

                throw new Error(
                    errorData.error || "PDF download failed"
                );
            }

            const blob = await response.blob();

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;

            link.download =
                `${data.document_type || "project_document"}.pdf`;

            document.body.appendChild(link);

            link.click();
            link.remove();

            setTimeout(() => {
                URL.revokeObjectURL(url);
            }, 1000);

        } catch (error) {

            alert(error.message);

        } finally {

            downloadButton.disabled = false;
            downloadButton.textContent = "Download PDF";

        }
    });
}


function renderChatActions(container, data) {

    if (
        data.confirmation_id &&
        data.preview
    ) {

        renderConfirmation(container, data);

    }

    if (data.document && data.pdf_url) {

        renderDocument(container, data);

    }

    scrollToBottom();
}

// Load saved conversation history

async function requestWeeklyCheckin() {

    try {

        const response = await fetch(
            `${apiUrl}/weekly-checkin`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        const data = await response.json();

        if (response.ok && data.success && data.generated) {
            await loadHistory();
        }

    } catch (error) {

        console.error(
            "Weekly check-in failed:",
            error
        );

    }
}
async function loadHistory() {

    if (isSending || isLoadingHistory) return;

    isLoadingHistory = true;
    sendButton.disabled = true;

    try {

        const response = await fetch(
            `${apiUrl}/history`,
            { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to load history"
            );
        }
        chatMessages.querySelectorAll(".message")
            .forEach(message => message.remove());

                savedHistory = data.history;

        const session = chatSessions[activeSession];
        const nextSession = chatSessions[activeSession + 1];

        const visibleHistory = savedHistory.filter(message => {

            const id = Number(message.id);

            return id >= session.startId &&
                (!nextSession || id < nextSession.startId);
        });

        welcomeMessage.hidden = visibleHistory.length > 0;

        visibleHistory.forEach(message => {

            const element = addMessage(
                message.role,
                message.content
            );

            if (message.actions) {

                renderChatActions(
                    element,
                    message.actions
                );

                if (message.actions.revision_status) {

                    const status = document.createElement("p");

                    status.textContent =
                        message.actions.revision_status;

                    status.style.fontWeight = "600";

                    element.appendChild(status);
                }

            }

        });

        return true;

    } catch (error) {

        console.error(error);

        alert("Unable to load previous conversations.");

    } finally {

        isLoadingHistory = false;
        sendButton.disabled = isSending;

    }
}
// Send a message to the chatbot

async function sendMessage() {

    const question = messageInput.value.trim();

    if (!question || isSending || sendButton.disabled) {
        return;
    }

    if (activeSession !== chatSessions.length - 1) {

        activeSession = chatSessions.length - 1;

        const loaded = await loadHistory();

        if (!loaded) return;

        renderSessionList();
    }

    isSending = true;

    const studentMessage = addMessage("student", question);

    messageInput.value = "";
    messageInput.style.height = "auto";

    sendButton.disabled = true;
    messageInput.disabled = true;

    typingIndicator.hidden = false;

    scrollToBottom();

    try {

        const response = await fetch(apiUrl, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: question
            })

        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to get a response"
            );
        }

        const assistantMessage = addMessage(
    "assistant",
    data.response
);

renderChatActions(assistantMessage, data);

    } catch (error) {

        console.error(error);

        studentMessage.remove();

        messageInput.value = question;

        alert(
            "Unable to confirm your message was saved. " +
            "Refresh to check history before retrying."
        );

    } finally {

        isSending = false;

        typingIndicator.hidden = true;

        sendButton.disabled = false;
        messageInput.disabled = false;

        messageInput.focus();

        scrollToBottom();

    }
}


// Send button

chatForm.addEventListener("submit", function (event) {

    event.preventDefault();

    sendMessage();

});


// Enter to send, Shift + Enter for a new line

messageInput.addEventListener("keydown", function (event) {

    if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing
    ) {

        event.preventDefault();

        sendMessage();

    }

});


// Automatically resize the input box

messageInput.addEventListener("input", function () {

    this.style.height = "auto";

    this.style.height = Math.min(
        this.scrollHeight,
        150
    ) + "px";

});


// Suggested questions

document.querySelectorAll(".suggestion").forEach(button => {

    button.addEventListener("click", function () {

        if (isSending || sendButton.disabled) {
            return;
        }

        messageInput.value = this.textContent.trim();

        sendMessage();

    });

});


// Load conversations when the page opens

async function initializeChatbot() {

    await loadHistory();

    await requestWeeklyCheckin();

}

initializeChatbot();
window.addEventListener("message", event => {

    if (event.origin !== window.location.origin) return;

    if (
        event.data?.type === "MENTOR_REFRESH_HISTORY" &&
        String(event.data.projectId) === String(projectId)
    ) {
        loadHistory();
    }
});

window.addEventListener("focus", () => {
    loadHistory();
});

window.addEventListener("pageshow", event => {
    if (event.persisted) {
        loadHistory();
    }
});

const attachButton = document.getElementById("attachButton");
const pdfInput = document.getElementById("pdfInput");

attachButton.addEventListener("click", () => {
    pdfInput.click();
});

pdfInput.addEventListener("change", async () => {

    const file = pdfInput.files[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
        alert("Please select a PDF file.");
        pdfInput.value = "";
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert("Maximum PDF size is 10 MB.");
        pdfInput.value = "";
        return;
    }

    if (!confirm(
        "Relevant text from this PDF may be processed by Gemini AI. Continue?"
    )) {
        pdfInput.value = "";
        return;
    }

    const formData = new FormData();
    formData.append("file", file);

    attachButton.disabled = true;
    attachButton.textContent = "⏳";

    try {

        const response = await fetch(`${apiUrl}/upload`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Upload failed");
        }

        alert(
            `PDF uploaded successfully!\n` +
            `File: ${data.document.filename}\n` +
            `Pages: ${data.document.pages}`
        );

        messageInput.placeholder = "Ask a question about your PDF...";
        messageInput.focus();

    } catch (error) {

        alert(error.message);

    } finally {

        attachButton.disabled = false;
        attachButton.textContent = "📎";
        pdfInput.value = "";

    }
});
