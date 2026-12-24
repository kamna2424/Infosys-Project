function notificationIcon(kind) {
  const paths = {
    message: ["M4 5h16v11H9l-5 4V5z", "M8 9h8M8 12h5"],
    request: ["M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM20 8v6M17 11h6"],
    chatbot: ["M6 8h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z", "M12 8V4M10 4h4M8 13h.01M16 13h.01M9 17h6"],
    progress: ["M4 19h16M7 15v-4M12 15V7M17 15V4"]
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "notification-icon");
  (paths[kind] || paths.message).forEach((d) => {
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

let dashboardCheckinUser = null;

async function requestDashboardCheckins() {
  if (!document.getElementById("view-landing") ||
      typeof currentUser === "undefined" || !currentUser ||
      currentUser.role !== "student" || !currentUser.profile_completed ||
      dashboardCheckinUser === currentUser.id) return;
  dashboardCheckinUser = currentUser.id;
  try {
    const response = await fetch("/api/notifications/checkins", { method: "POST" });
    if (response.ok) await refreshMentorInbox();
  } catch (error) {
    console.error("Could not request weekly check-in", error);
  }
}

async function refreshMentorInbox() {
  requestDashboardCheckins();
  const center = document.getElementById("notification-center");
  if (!center) return;
  const role = document.body.dataset.role ||
    (typeof currentUser !== "undefined" && currentUser ? currentUser.role : null);
  center.hidden = !["student", "faculty"].includes(role);
  if (center.hidden) return;
  try {
    const response = await fetch("/api/notifications");
    const data = await response.json();
    if (!response.ok || !data.success) return;
    const badge = document.getElementById("notification-badge");
    badge.hidden = !data.unread_messages;
    badge.textContent = data.unread_messages > 99 ? "99+" : String(data.unread_messages);
    document.getElementById("notification-request-dot").hidden = !data.unread_requests && !data.unread_activities;
    center.querySelector("summary").setAttribute("aria-label",
      `Notifications, ${data.unread_messages} unread messages, ${data.unread_requests} request updates · ${data.unread_activities || 0} project updates`);
    document.getElementById("notification-summary").textContent =
      `${data.unread_messages} unread messages · ${data.unread_requests} request updates · ${data.unread_activities || 0} project updates`;
    const list = document.getElementById("notification-list");
    list.replaceChildren();
    if (!data.items.length) {
      const empty = document.createElement("p");
      empty.className = "notification-empty";
      empty.textContent = "You're all caught up.";
      list.append(empty);
    }
    data.items.slice(0, 5).forEach((item) => {
      const link = document.createElement("a");
      link.className = "notification-item";
      link.href = item.href;
      const title = document.createElement("strong");
      title.textContent = item.title;
      const preview = document.createElement("small");
      preview.textContent = item.preview;
      const content = document.createElement("span");
      content.className = "notification-item-text";
      content.append(title);
      if (item.preview) content.append(preview);
      link.append(notificationIcon(item.icon || item.type), content);
      if (item.type === "request" || item.type === "activity") {
        link.addEventListener("click", async (event) => {
          event.preventDefault();
          try {
            await fetch("/api/notifications/seen", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ key: item.key })
            });
          } finally { location.href = item.href; }
        });
      }
      list.append(link);
    });
  } catch (error) {
    console.error("Could not refresh notifications", error);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  refreshMentorInbox();
  window.setInterval(refreshMentorInbox, 20000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshMentorInbox();
  });
  document.querySelectorAll("[data-notification-icon]").forEach((slot) => {
    slot.replaceChildren(notificationIcon(slot.dataset.notificationIcon));
  });
  document.querySelectorAll(".history-item").forEach((link) => {
    link.addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          !["request", "activity"].includes(link.dataset.eventType)) return;
      event.preventDefault();
      try {
        await fetch("/api/notifications/seen", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: link.dataset.eventKey })
        });
      } finally { location.href = link.href; }
    });
  });
  document.addEventListener("click", (event) => {
    const menu = document.getElementById("notification-menu");
    if (menu && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    const menu = document.getElementById("notification-menu");
    if (event.key === "Escape" && menu?.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
});
