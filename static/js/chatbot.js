
const projectId = document.body.dataset.projectId;

const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const typingIndicator = document.getElementById("typingIndicator");
const welcomeMessage = document.getElementById("welcomeMessage");

const apiUrl = `/api/project/${projectId}/chat`;

let isSending = false;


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

    message.appendChild(label);
    message.appendChild(body);

    chatMessages.appendChild(message);

    scrollToBottom();

    return message;
}


// Load saved conversation history

async function loadHistory() {

    sendButton.disabled = true;

    try {

        const response = await fetch(`${apiUrl}/history`);

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to load history"
            );
        }

        data.history.forEach(message => {
            addMessage(message.role, message.content);
        });

    } catch (error) {

        console.error(error);

        alert("Unable to load previous conversations.");

    } finally {

        sendButton.disabled = false;

    }
}


// Send a message to the chatbot

async function sendMessage() {

    const question = messageInput.value.trim();

    if (!question || isSending || sendButton.disabled) {
        return;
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

        addMessage("assistant", data.response);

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

loadHistory();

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
