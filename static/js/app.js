









// Mentora - Application State
let currentUser = null;
let systemConfig = null;
let onboardInterests = [];
let editProfileInterests = [];
let authMode = "login"; // 'login' or 'signup'

let activeWorkspaceTab = "dashboard"; // 'dashboard' | 'skills' | 'studio' | 'profile'
let activeAgentTab = "feasibility"; // 'feasibility' | 'techstack' | 'scope' | 'timeline' | 'risk'
let studentProjects = [];
let activeProjectId = null;

const SKILL_CATEGORIES = ["languages", "frameworks", "tools", "technologies"];
const HUB_PRESETS = {
  languages: ["Python", "Java", "JavaScript", "TypeScript", "C", "C++", "SQL"],
  frameworks: ["Flask", "FastAPI", "Django", "React", "Node.js", "PyTorch", "TensorFlow", "Scikit-Learn", "OpenCV"],
  tools: ["Git", "Docker", "PostgreSQL", "MongoDB", "SQLite", "Linux"],
  technologies: ["Machine Learning", "Deep Learning", "LangChain", "Vector Databases", "REST APIs", "Prompt Engineering", "IoT"]
};
let skillHubState = {
  languages: [],
  frameworks: [],
  tools: [],
  technologies: [],
  notes: ""
};

document.addEventListener("DOMContentLoaded", async () => {
  await loadSystemConfig();
  await checkCurrentUser();

  const descEl = document.getElementById("studio-idea-description");
  if (descEl) {
    descEl.addEventListener("input", (e) => {
      const counter = document.getElementById("studio-char-counter");
      if (counter) counter.innerText = `${e.target.value.length} / 400 chars`;
    });
  }

  SKILL_CATEGORIES.forEach((cat) => {
    const input = document.getElementById(`hub-input-${cat}`);
    if (input) {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addHubSkill(cat);
        }
      });
    }
  });
});

// --- System Config ---
async function loadSystemConfig() {
  try {
    const res = await fetch("/api/config");
    systemConfig = await res.json();
    populateDomainDropdowns();
  } catch (err) {
    console.error("Failed to load config:", err);
  }
}

function populateDomainDropdowns() {
  if (!systemConfig || !systemConfig.domains) return;
  const select = document.getElementById("studio-idea-domain");
  if (!select) return;

  select.replaceChildren();
  systemConfig.domains.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d;
    opt.innerText = d;
    select.appendChild(opt);
  });
}

// --- Session & Main View Routing ---
async function checkCurrentUser() {
  try {
    const res = await fetch("/api/auth/current-user");
    const data = await res.json();
    currentUser = data.success && data.user ? data.user : null;
  } catch (err) {
    console.error("User check error:", err);
    currentUser = null;
  }
  renderApplicationView();
}

function renderApplicationView() {
  if (typeof refreshMentorInbox === "function") refreshMentorInbox();
  const landingView = document.getElementById("view-landing");
  const onboardingView = document.getElementById("view-onboarding");
  const studentStudioView = document.getElementById("view-student-studio");
  const facultyView = document.getElementById("view-faculty-workspace");

  const navLandingLinks = document.getElementById("nav-landing-links");
  const navLoggedOut = document.getElementById("nav-logged-out");
  const navLoggedIn = document.getElementById("nav-logged-in");

  landingView.classList.add("hidden");
  onboardingView.classList.add("hidden");
  studentStudioView.classList.add("hidden");
  facultyView.classList.add("hidden");

  if (!currentUser) {
    landingView.classList.remove("hidden");
    navLoggedOut.classList.remove("hidden");
    navLoggedIn.classList.add("hidden");
    if (navLandingLinks) navLandingLinks.classList.remove("hidden");
    return;
  }

  navLoggedOut.classList.add("hidden");
  navLoggedIn.classList.remove("hidden");
  if (navLandingLinks) navLandingLinks.classList.add("hidden");

  const displayName = currentUser.name.split(" ")[0] || currentUser.name;
  document.getElementById("nav-user-display-name").innerText = displayName;
  document.getElementById("nav-user-avatar").innerText = currentUser.name.charAt(0).toUpperCase();
  document.getElementById("nav-user-role-badge").innerText =
    currentUser.role === "faculty" ? "Faculty Advisor" : "Student";

  if (currentUser.role === "faculty") {
    facultyView.classList.remove("hidden");
    loadFacultyData();
    return;
  }

  if (!currentUser.profile_completed) {
    onboardingView.classList.remove("hidden");
    initOnboardingForm();
    return;
  }

  studentStudioView.classList.remove("hidden");
  initStudentWorkspace();
}

// --- Auth Modal ---
function openAuthModal(mode = "login") {
  authMode = mode;
  switchAuthTab(mode);
  document.getElementById("auth-modal").classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("auth-modal").classList.add("hidden");
}

function switchAuthTab(mode) {
  authMode = mode;
  const tabLogin = document.getElementById("auth-tab-login");
  const tabSignup = document.getElementById("auth-tab-signup");
  const nameBox = document.getElementById("auth-name-container");
  const roleBox = document.getElementById("auth-role-container");
  const title = document.getElementById("auth-modal-title");
  const submitBtn = document.getElementById("auth-submit-btn");

  if (mode === "login") {
    tabLogin.className = "flex-1 py-2 rounded-lg text-white bg-brand-600 transition-all";
    tabSignup.className = "flex-1 py-2 rounded-lg text-slate-400 hover:text-white transition-all";
    nameBox.classList.add("hidden");
    roleBox.classList.add("hidden");
    title.innerText = "Sign In to Mentora";
    submitBtn.innerText = "Sign In";
  } else {
    tabSignup.className = "flex-1 py-2 rounded-lg text-white bg-brand-600 transition-all";
    tabLogin.className = "flex-1 py-2 rounded-lg text-slate-400 hover:text-white transition-all";
    nameBox.classList.remove("hidden");
    roleBox.classList.remove("hidden");
    title.innerText = "Create Your Account";
    submitBtn.innerText = "Create Account";
  }
}

function handleRoleRadioChange() {
  const roleVal = document.querySelector('input[name="auth-role"]:checked').value;
  const labelStudent = document.getElementById("role-label-student");
  const labelFaculty = document.getElementById("role-label-faculty");

  if (roleVal === "student") {
    labelStudent.className = "flex items-center space-x-2 p-2.5 rounded-xl border border-brand-500/40 bg-brand-500/10 text-white cursor-pointer";
    labelFaculty.className = "flex items-center space-x-2 p-2.5 rounded-xl border border-surface-border bg-surface-input text-slate-400 cursor-pointer";
  } else {
    labelFaculty.className = "flex items-center space-x-2 p-2.5 rounded-xl border border-brand-500/40 bg-brand-500/10 text-white cursor-pointer";
    labelStudent.className = "flex items-center space-x-2 p-2.5 rounded-xl border border-surface-border bg-surface-input text-slate-400 cursor-pointer";
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value.trim();

  if (authMode === "login") {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.success) {
        currentUser = data.user;
        closeAuthModal();
        renderApplicationView();
      } else {
        alert(data.error || "Login failed.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error logging in.");
    }
  } else {
    const name = document.getElementById("auth-name").value.trim();
    const role = document.querySelector('input[name="auth-role"]:checked').value;

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role })
      });
      const data = await res.json();
      if (data.success) {
        currentUser = data.user;
        closeAuthModal();
        renderApplicationView();
      } else {
        alert(data.error || "Registration failed.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error registering.");
    }
  }
}

async function handleLogout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
    currentUser = null;
    studentProjects = [];
    activeProjectId = null;
    activeWorkspaceTab = "dashboard";
    renderApplicationView();
  } catch (err) {
    console.error(err);
  }
}

// --- Immediate Academic & Personal Onboarding ---
function initOnboardingForm() {
  if (!currentUser) return;
  document.getElementById("onboard-name").value = currentUser.name || "";
  document.getElementById("onboard-degree").value = currentUser.degree || "";
  document.getElementById("onboard-dept").value = currentUser.department || "";
  document.getElementById("onboard-semester").value = currentUser.semester || "";
  document.getElementById("onboard-institution").value = currentUser.institution || "";
  document.getElementById("onboard-roll").value = currentUser.roll_number || "";
  document.getElementById("onboard-achievements").value = currentUser.achievements || "";

  onboardInterests = [...(currentUser.interests || [])];
  renderInterestCheckboxes("onboard-interests-grid", onboardInterests, (domain) => {
    onboardInterests = toggleInList(onboardInterests, domain);
    initOnboardingInterestsOnly();
  });
}

function initOnboardingInterestsOnly() {
  renderInterestCheckboxes("onboard-interests-grid", onboardInterests, (domain) => {
    onboardInterests = toggleInList(onboardInterests, domain);
    initOnboardingInterestsOnly();
  });
}

function renderInterestCheckboxes(containerId, selectedList, onToggle) {
  const grid = document.getElementById(containerId);
  if (!grid || !systemConfig) return;
  grid.replaceChildren();

  (systemConfig.domains || []).forEach((domain) => {
    const isChecked = selectedList.includes(domain);
    const label = document.createElement("label");
    label.className = `flex items-center space-x-2 p-2.5 rounded-xl border transition-all cursor-pointer ${isChecked
      ? "bg-brand-500/15 border-brand-500/40 text-brand-200"
      : "bg-surface-input border-surface-border text-slate-400 hover:border-slate-700"
      }`;

    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = domain;
    input.checked = isChecked;
    input.className = "rounded border-slate-700 text-brand-500 focus:ring-0";
    input.addEventListener("change", () => onToggle(domain));

    const span = document.createElement("span");
    span.className = "truncate text-[11px] font-medium";
    span.innerText = domain;

    label.append(input, span);
    grid.appendChild(label);
  });
}

function toggleInList(list, item) {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

async function handleOnboardingSubmit(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById("onboard-name").value.trim(),
    degree: document.getElementById("onboard-degree").value.trim(),
    department: document.getElementById("onboard-dept").value.trim(),
    semester: document.getElementById("onboard-semester").value.trim(),
    institution: document.getElementById("onboard-institution").value.trim(),
    roll_number: document.getElementById("onboard-roll").value.trim(),
    achievements: document.getElementById("onboard-achievements").value.trim(),
    interests: onboardInterests
  };

  try {
    const res = await fetch("/api/user/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      activeWorkspaceTab = "dashboard";
      renderApplicationView();
    } else {
      alert(data.error || "Failed to save profile.");
    }
  } catch (err) {
    console.error(err);
    alert("Network error saving profile.");
  }
}

// --- 4-Option Student Workspace ---
async function initStudentWorkspace() {
  if (!currentUser) return;
  syncSkillHubFromUser();
  initProfileForm();
  await loadUserIdeas();
  const pageParams = new URLSearchParams(window.location.search);

  if (pageParams.get("workspace") === "studio") {
    activeWorkspaceTab = "studio";

    const requestedProjectId = Number(pageParams.get("project_id"));
    if (
      Number.isInteger(requestedProjectId) &&
      studentProjects.some((project) => project.id === requestedProjectId)
    ) {
      activeProjectId = requestedProjectId;
    }
  }
  switchWorkspaceTab(activeWorkspaceTab);
}

function switchWorkspaceTab(tab) {
  activeWorkspaceTab = tab;
  const tabs = ["dashboard", "skills", "studio", "profile"];
  tabs.forEach((name) => {
    const btn = document.getElementById(`ws-nav-${name}`);
    const panel = document.getElementById(`ws-panel-${name}`);
    const isActive = name === tab;
    if (panel) panel.classList.toggle("hidden", !isActive);
    if (btn) {
      btn.className = isActive
        ? "flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/20 transition-all"
        : "flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold text-slate-300 bg-surface-input/60 hover:bg-slate-800 hover:text-white border border-surface-border transition-all";
    }
  });

  if (tab === "dashboard") {
    renderDashboard();
  } else if (tab === "skills") {
    renderSkillHub();
  } else if (tab === "studio") {
    renderBlueprintStudio();
  } else if (tab === "profile") {
    initProfileForm();
  }
}

function openProfileSection() {
  if (currentUser && currentUser.role === "student" && currentUser.profile_completed) {
    switchWorkspaceTab("profile");
  }
}

// --- OPTION 1: Dashboard ---
let dashboardProjectPage = 0;
function renderDashboard() {
  if (!currentUser) return;
  document.getElementById("dash-student-name").innerText = currentUser.name;
  document.getElementById("dash-student-meta").innerText = [
    currentUser.degree || "Degree Program",
    currentUser.department || "Department",
    currentUser.semester || "Semester",
    currentUser.institution || "Institution",
    currentUser.roll_number ? `ID: ${currentUser.roll_number}` : ""
  ].filter(Boolean).join(" • ");

  const totalProjects = studentProjects.length;
  const avgFeasibility = totalProjects > 0
    ? `${Math.round(studentProjects.reduce((acc, p) => acc + (p.feasibility_score || 0), 0) / totalProjects)}%`
    : "--";
  const totalSkills = (currentUser.skills || []).length;
  const report = currentUser.skill_report || {};
  const hasReport = Boolean(report && report.readiness_level);

  document.getElementById("dash-stat-projects").innerText = String(totalProjects);
  document.getElementById("dash-stat-avg-feasibility").innerText = avgFeasibility;
  document.getElementById("dash-stat-skills-count").innerText = String(totalSkills);
  document.getElementById("dash-stat-readiness").innerText = hasReport ? `${report.readiness_score}%` : "Pending";
  document.getElementById("dash-stat-readiness-label").innerText = hasReport
    ? report.readiness_level
    : "Generate report in Skill Hub";

  // Skills Summary Panel
  const skillsSummary = document.getElementById("dash-skills-summary");
  skillsSummary.replaceChildren();

  const catSummary = document.createElement("div");
  catSummary.className = "grid grid-cols-2 gap-2";
  [
    ["Languages", skillHubState.languages.length],
    ["Frameworks", skillHubState.frameworks.length],
    ["Tools", skillHubState.tools.length],
    ["Technologies", skillHubState.technologies.length]
  ].forEach(([label, count]) => {
    const box = document.createElement("div");
    box.className = "p-3 rounded-xl bg-surface-input border border-surface-border flex items-center justify-between";
    const l = document.createElement("span");
    l.className = "text-slate-400";
    l.innerText = label;
    const c = document.createElement("span");
    c.className = "font-mono font-bold text-white";
    c.innerText = String(count);
    box.append(l, c);
    catSummary.appendChild(box);
  });
  skillsSummary.appendChild(catSummary);

  if (hasReport) {
    const summaryBox = document.createElement("div");
    summaryBox.className = "p-3.5 rounded-xl bg-surface-input border border-surface-border space-y-2";
    const exec = document.createElement("p");
    exec.className = "text-slate-200 leading-relaxed";
    exec.innerText = report.executive_summary || "";
    summaryBox.appendChild(exec);
    if (Array.isArray(report.skill_gaps) && report.skill_gaps.length) {
      const gap = document.createElement("p");
      gap.className = "text-[11px] text-amber-300";
      gap.innerText = `Top focus area: ${report.skill_gaps[0]}`;
      summaryBox.appendChild(gap);
    }
    skillsSummary.appendChild(summaryBox);
  } else {
    const promptBox = document.createElement("p");
    promptBox.className = "text-slate-400 p-3 rounded-xl bg-surface-input border border-dashed border-surface-border";
    promptBox.innerText = "No AI skill report generated yet. Add your stack in Skill Assessment Hub to evaluate your readiness.";
    skillsSummary.appendChild(promptBox);
  }

  // Projects Summary List
  const projContainer = document.getElementById("dash-projects-list");
  projContainer.replaceChildren();

  if (studentProjects.length === 0) {
    const empty = document.createElement("div");
    empty.className = "text-center py-8 space-y-3";
    const msg = document.createElement("p");
    msg.className = "text-xs text-slate-400";
    msg.innerText = "You haven't submitted any project ideas yet.";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-xs font-bold text-white";
    btn.innerText = "Create Your First Idea";
    btn.addEventListener("click", openNewIdeaInStudio);
    empty.append(msg, btn);
    projContainer.appendChild(empty);
    return;
  }

  const pageCount = Math.ceil(studentProjects.length / 3);
  dashboardProjectPage = Math.min(dashboardProjectPage, Math.max(0, pageCount - 1));
  studentProjects.slice(dashboardProjectPage * 3, (dashboardProjectPage + 1) * 3).forEach((proj) => {
    const card = document.createElement("div");
    card.className = "dashboard-project-card bg-surface-input border border-surface-border";

    const left = document.createElement("div");
    left.className = "space-y-1 min-w-0";
    const title = document.createElement("h4");
    title.className = "text-sm font-bold text-white truncate";
    title.innerText = proj.title;
    const meta = document.createElement("p");
    meta.className = "text-[11px] text-slate-400";
    meta.innerText = `${proj.domain} · ${proj.created_at}`;

    const badges = document.createElement("div");
    badges.className = "flex flex-wrap gap-1.5 pt-1";
    badges.appendChild(makeStatusBadge(`Feasibility: ${proj.feasibility_score}%`, "teal"));
    badges.appendChild(makeStatusBadge(proj.scope ? "Scope Ready" : "Scope Pending", proj.scope ? "emerald" : "slate"));
    badges.appendChild(makeStatusBadge(
      proj.timeline ? `Timeline: ${proj.timeline.duration_weeks}w` : "Timeline Pending",
      proj.timeline ? "indigo" : "slate"
    ));

    left.append(title, meta, badges);

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "shrink-0 px-3.5 py-2 rounded-xl bg-brand-600/20 hover:bg-brand-600 border border-brand-500/30 text-xs font-semibold text-brand-200 hover:text-white transition-colors";
    openBtn.innerText = "Open in Studio →";
    openBtn.addEventListener("click", () => openProjectInStudio(proj.id));

    card.append(left, openBtn);
    projContainer.appendChild(card);
  });
  if (pageCount > 1) {
    const nav = document.createElement("div");
    nav.className = "dashboard-project-pages";
    const previous = document.createElement("button");
    const next = document.createElement("button");
    previous.type = next.type = "button";
    previous.textContent = "←"; next.textContent = "→";
    previous.setAttribute("aria-label", "Previous projects");
    next.setAttribute("aria-label", "Next projects");
    previous.disabled = dashboardProjectPage === 0;
    next.disabled = dashboardProjectPage === pageCount - 1;
    previous.onclick = () => { dashboardProjectPage--; renderDashboard(); };
    next.onclick = () => { dashboardProjectPage++; renderDashboard(); };
    const label = document.createElement("span");
    label.textContent = (dashboardProjectPage + 1) + " / " + pageCount;
    nav.append(previous, label, next); projContainer.append(nav);
  }
}

function makeStatusBadge(text, color) {
  const palette = {
    teal: "bg-teal-500/10 text-teal-300 border-teal-500/20",
    emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
    indigo: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20",
    slate: "bg-slate-800 text-slate-400 border-slate-700"
  };
  const span = document.createElement("span");
  span.className = `px-2 py-0.5 rounded text-[10px] font-semibold border ${palette[color] || palette.slate}`;
  span.innerText = text;
  return span;
}

// --- OPTION 2: Skill Assessment Hub ---
function syncSkillHubFromUser() {
  const sp = (currentUser && currentUser.skill_profile) || {};
  const hasCategorized = SKILL_CATEGORIES.some((c) => Array.isArray(sp[c]) && sp[c].length > 0);
  if (hasCategorized) {
    skillHubState = {
      languages: [...(sp.languages || [])],
      frameworks: [...(sp.frameworks || [])],
      tools: [...(sp.tools || [])],
      technologies: [...(sp.technologies || [])],
      notes: sp.notes || ""
    };
  } else {
    // Seed from flat user.skills if created before categorized profile existed
    const flat = (currentUser && currentUser.skills) || [];
    skillHubState = { languages: [], frameworks: [], tools: [], technologies: [], notes: sp.notes || "" };
    flat.forEach((s) => {
      const lower = s.toLowerCase();
      if (HUB_PRESETS.languages.some((p) => p.toLowerCase() === lower)) skillHubState.languages.push(s);
      else if (HUB_PRESETS.frameworks.some((p) => p.toLowerCase() === lower)) skillHubState.frameworks.push(s);
      else if (HUB_PRESETS.tools.some((p) => p.toLowerCase() === lower)) skillHubState.tools.push(s);
      else skillHubState.technologies.push(s);
    });
  }
}

function renderSkillHub() {
  SKILL_CATEGORIES.forEach((cat) => {
    renderHubCategoryBag(cat);
    renderHubCategoryPresets(cat);
  });
  const notesEl = document.getElementById("hub-notes");
  if (notesEl) notesEl.value = skillHubState.notes || "";

  const total = SKILL_CATEGORIES.reduce((sum, c) => sum + skillHubState[c].length, 0);
  const badge = document.getElementById("hub-total-skills-badge");
  if (badge) badge.innerText = `${total} skill${total === 1 ? "" : "s"}`;

  renderSkillReport((currentUser && currentUser.skill_report) || null);
}

function renderHubCategoryBag(cat) {
  const bag = document.getElementById(`hub-bag-${cat}`);
  if (!bag) return;
  bag.replaceChildren();

  const items = skillHubState[cat] || [];
  if (items.length === 0) {
    const empty = document.createElement("span");
    empty.className = "text-[11px] text-slate-500 py-0.5 px-1";
    empty.innerText = "No entries yet. Type above or click a quick-add tag below.";
    bag.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const chip = document.createElement("div");
    chip.className = "inline-flex items-center gap-1.5 bg-brand-500/15 border border-brand-500/30 text-brand-200 px-2.5 py-1 rounded-lg text-xs font-medium";
    const span = document.createElement("span");
    span.innerText = item;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "text-brand-300 hover:text-white";
    btn.innerHTML = `<i class="fa-solid fa-xmark text-[10px]"></i>`;
    btn.addEventListener("click", () => {
      skillHubState[cat] = skillHubState[cat].filter((x) => x !== item);
      renderSkillHub();
    });
    chip.append(span, btn);
    bag.appendChild(chip);
  });
}

function renderHubCategoryPresets(cat) {
  const container = document.getElementById(`hub-presets-${cat}`);
  if (!container) return;
  container.replaceChildren();

  (HUB_PRESETS[cat] || []).forEach((preset) => {
    const exists = skillHubState[cat].some((x) => x.toLowerCase() === preset.toLowerCase());
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = exists
      ? "px-2 py-0.5 rounded bg-brand-600/30 text-brand-200 border border-brand-500/40 cursor-default"
      : "px-2 py-0.5 rounded bg-surface-border hover:bg-slate-700 text-slate-300 transition-colors";
    btn.innerText = exists ? `✓ ${preset}` : `+ ${preset}`;
    if (!exists) {
      btn.addEventListener("click", () => {
        skillHubState[cat].push(preset);
        renderSkillHub();
      });
    }
    container.appendChild(btn);
  });
}

function addHubSkill(cat) {
  const input = document.getElementById(`hub-input-${cat}`);
  if (!input) return;
  const raw = input.value.trim();
  if (!raw) return;

  raw.split(",").map((s) => s.trim()).filter(Boolean).forEach((val) => {
    if (!skillHubState[cat].some((x) => x.toLowerCase() === val.toLowerCase())) {
      skillHubState[cat].push(val);
    }
  });
  input.value = "";
  renderSkillHub();
}

function collectSkillHubPayload() {
  skillHubState.notes = (document.getElementById("hub-notes")?.value || "").trim();
  return { ...skillHubState };
}

async function saveHubSkillsOnly() {
  const statusEl = document.getElementById("hub-status-msg");
  statusEl.className = "text-xs text-slate-300";
  statusEl.innerText = "Saving skills…";
  statusEl.classList.remove("hidden");

  try {
    const res = await fetch("/api/skills/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(collectSkillHubPayload())
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      statusEl.className = "text-xs text-emerald-300";
      statusEl.innerText = "Skills saved and synced with all project agents.";
    } else {
      statusEl.className = "text-xs text-rose-300";
      statusEl.innerText = data.error || "Could not save skills.";
    }
  } catch (err) {
    console.error(err);
    statusEl.className = "text-xs text-rose-300";
    statusEl.innerText = "Network error saving skills.";
  }
}

async function generateSkillReport() {
  const payload = collectSkillHubPayload();
  const total = SKILL_CATEGORIES.reduce((sum, c) => sum + payload[c].length, 0);
  const statusEl = document.getElementById("hub-status-msg");

  if (total === 0) {
    statusEl.className = "text-xs text-rose-300";
    statusEl.innerText = "Add at least one language, framework, tool, or technology first.";
    statusEl.classList.remove("hidden");
    return;
  }

  const genBtn = document.getElementById("btn-hub-generate-report");
  genBtn.disabled = true;
  genBtn.classList.add("opacity-50");
  document.getElementById("hub-report-empty").classList.add("hidden");
  document.getElementById("hub-report-content").classList.add("hidden");
  document.getElementById("hub-report-loading").classList.remove("hidden");
  statusEl.classList.add("hidden");

  try {
    const res = await fetch("/api/skills/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      renderSkillReport(data.skill_report);
      statusEl.className = "text-xs text-emerald-300";
      statusEl.innerText = "Skill report generated and saved.";
      statusEl.classList.remove("hidden");
    } else {
      document.getElementById("hub-report-empty").classList.remove("hidden");
      statusEl.className = "text-xs text-rose-300";
      statusEl.innerText = data.error || "Unable to generate skill report.";
      statusEl.classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    document.getElementById("hub-report-empty").classList.remove("hidden");
    statusEl.className = "text-xs text-rose-300";
    statusEl.innerText = "Network error generating skill report.";
    statusEl.classList.remove("hidden");
  } finally {
    document.getElementById("hub-report-loading").classList.add("hidden");
    genBtn.disabled = false;
    genBtn.classList.remove("opacity-50");
  }
}

function renderSkillReport(report) {
  const empty = document.getElementById("hub-report-empty");
  const container = document.getElementById("hub-report-content");
  const modelEl = document.getElementById("hub-report-model");

  if (!report || !report.readiness_level) {
    empty.classList.remove("hidden");
    container.classList.add("hidden");
    if (modelEl) modelEl.innerText = "";
    return;
  }

  empty.classList.add("hidden");
  container.classList.remove("hidden");
  container.replaceChildren();
  if (modelEl) modelEl.innerText = report.generated_by ? `${report.generated_by} · ${report.model || ""}` : "";

  // Score Header
  const header = document.createElement("div");
  header.className = "p-4 rounded-xl bg-gradient-to-r from-teal-950/60 to-indigo-950/50 border border-teal-500/30 flex items-center justify-between gap-4";
  const hLeft = document.createElement("div");
  const lvlLabel = document.createElement("p");
  lvlLabel.className = "text-[10px] uppercase tracking-wider text-teal-300 font-bold";
  lvlLabel.innerText = "Readiness Level";
  const lvlVal = document.createElement("h4");
  lvlVal.className = "text-lg font-display font-bold text-white";
  lvlVal.innerText = report.readiness_level;
  hLeft.append(lvlLabel, lvlVal);

  const scoreBox = document.createElement("div");
  scoreBox.className = "text-right";
  const scVal = document.createElement("p");
  scVal.className = "text-2xl font-display font-extrabold text-teal-300 font-mono";
  scVal.innerText = `${report.readiness_score}/100`;
  scoreBox.appendChild(scVal);
  header.append(hLeft, scoreBox);
  container.appendChild(header);

  // Executive Summary
  const exec = document.createElement("p");
  exec.className = "text-xs text-slate-200 leading-relaxed p-3.5 rounded-xl bg-surface-input border border-surface-border";
  exec.innerText = report.executive_summary || "";
  container.appendChild(exec);

  // Category Breakdown
  if (Array.isArray(report.category_breakdown) && report.category_breakdown.length) {
    const grid = document.createElement("div");
    grid.className = "grid grid-cols-1 sm:grid-cols-2 gap-2.5";
    report.category_breakdown.forEach((cb) => {
      const card = document.createElement("div");
      card.className = "p-3 rounded-xl bg-surface-input border border-surface-border space-y-1";
      const top = document.createElement("div");
      top.className = "flex items-center justify-between text-[11px] font-bold text-white";
      const cat = document.createElement("span");
      cat.innerText = cb.category;
      const cnt = document.createElement("span");
      cnt.className = "text-teal-300 font-mono";
      cnt.innerText = String(cb.count);
      top.append(cat, cnt);
      const desc = document.createElement("p");
      desc.className = "text-[11px] text-slate-400 leading-snug";
      desc.innerText = cb.assessment;
      card.append(top, desc);
      grid.appendChild(card);
    });
    container.appendChild(grid);
  }

  // Strengths, Gaps, Recommended Next Skills, Action Plan
  container.appendChild(makeReportListSection("Core Strengths", report.core_strengths, "text-emerald-300"));
  container.appendChild(makeReportListSection("Identified Skill Gaps", report.skill_gaps, "text-amber-300"));
  container.appendChild(makeReportChipsSection("Recommended Skills to Learn Next", report.recommended_next_skills));
  container.appendChild(makeReportChipsSection("Suitable Project Domains", report.suitable_project_domains));
  container.appendChild(makeReportListSection("Recommended Action Plan", report.action_plan, "text-brand-200", true));
}

function makeReportListSection(title, items, titleColor, ordered = false) {
  const box = document.createElement("div");
  box.className = "p-3.5 rounded-xl bg-surface-input border border-surface-border space-y-2";
  const h = document.createElement("h4");
  h.className = `text-xs font-bold ${titleColor}`;
  h.innerText = title;
  box.appendChild(h);

  const list = document.createElement(ordered ? "ol" : "ul");
  list.className = `${ordered ? "list-decimal" : "list-disc"} pl-5 space-y-1 text-xs text-slate-300`;
  (items || []).forEach((item) => {
    const li = document.createElement("li");
    li.innerText = item;
    list.appendChild(li);
  });
  box.appendChild(list);
  return box;
}

function makeReportChipsSection(title, items) {
  const box = document.createElement("div");
  box.className = "p-3.5 rounded-xl bg-surface-input border border-surface-border space-y-2";
  const h = document.createElement("h4");
  h.className = "text-xs font-bold text-white";
  h.innerText = title;
  box.appendChild(h);

  const wrap = document.createElement("div");
  wrap.className = "flex flex-wrap gap-1.5";
  (items || []).forEach((item) => {
    const chip = document.createElement("span");
    chip.className = "px-2.5 py-1 rounded-lg bg-brand-500/10 border border-brand-500/25 text-[11px] text-brand-200 font-medium";
    chip.innerText = item;
    wrap.appendChild(chip);
  });
  box.appendChild(wrap);
  return box;
}

// --- OPTION 3: Idea & Blueprint Studio (4 Agent Tabs) ---
async function loadUserIdeas() {
  try {
    const res = await fetch("/api/project/my-ideas");
    const data = await res.json();
    if (data.success) {
      studentProjects = data.ideas || [];
      if (activeProjectId && !studentProjects.some((p) => p.id === activeProjectId)) {
        activeProjectId = null;
      }
      if (!activeProjectId && studentProjects.length > 0) {
        activeProjectId = studentProjects[0].id;
      }
    }
  } catch (err) {
    console.error(err);
  }
}

function getActiveProject() {
  return studentProjects.find((p) => p.id === activeProjectId) || null;
}
function openDocumentationForActiveProject() {
  const project = getActiveProject();

  if (!project) {
    alert("Select a submitted project first.");
    return;
  }

  window.location.href = `/project/${project.id}/documentation`;
}
function openChatbotForActiveProject() {
  const project = getActiveProject();

  if (!project) {
    alert("Select a submitted project first.");
    return;
  }

  window.location.href = `/project/${project.id}/chatbot`;
}

function openProjectInStudio(projectId) {
  activeProjectId = projectId;
  activeAgentTab = "feasibility";
  switchWorkspaceTab("studio");
}

function openNewIdeaInStudio() {
  activeProjectId = null;
  activeAgentTab = "feasibility";
  switchWorkspaceTab("studio");
}

function handleStudioProjectSelect(val) {
  activeProjectId = val ? Number(val) : null;
  renderBlueprintStudio();
}

function renderBlueprintStudio() {
  const selector = document.getElementById("studio-project-selector");
  selector.replaceChildren();

  const newOpt = document.createElement("option");
  newOpt.value = "";
  newOpt.innerText = "+ New Project Idea";
  selector.appendChild(newOpt);

  studentProjects.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = String(p.id);
    opt.innerText = `${p.title} (${p.feasibility_score}%)`;
    selector.appendChild(opt);
  });
  selector.value = activeProjectId ? String(activeProjectId) : "";

  const active = getActiveProject();
  const heading = document.getElementById("studio-active-heading");
  const sub = document.getElementById("studio-active-sub");
  if (active) {
    heading.innerText = active.title;
    sub.innerText = `${active.domain} · Feasibility ${active.feasibility_score}% · ${active.created_at}`;
  } else {
    heading.innerText = "New Project Idea";
    sub.innerText = "Submit a 2–3 line concept in the Feasibility tab to unlock Scope & Timeline generation.";
  }

  switchAgentTab(activeAgentTab);
}

function switchAgentTab(tab) {
  activeAgentTab = tab;

  const tabs = ["feasibility", "techstack", "scope", "timeline", "risk"];

  tabs.forEach((name) => {
    const btn = document.getElementById(`agent-tab-${name}`);
    const panel = document.getElementById(`agent-panel-${name}`);
    const isActive = name === tab;

    if (panel) {
      panel.classList.toggle("hidden", !isActive);
    }

    if (btn) {
      btn.className = isActive
        ? "px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 bg-teal-500/15 text-teal-300 border border-teal-500/40 transition-all"
        : "px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 text-slate-400 hover:text-white bg-surface-input/60 border border-surface-border transition-all";
    }
  });

  if (tab === "feasibility") renderFeasibilityTab();
  if (tab === "techstack") renderTechnologyStackTab();
  if (tab === "scope") renderScopeTab();
  if (tab === "timeline") renderTimelineTab();
  if (tab === "risk") renderRiskAssessmentTab();
}

function loadStudioPreset(presetId) {
  const titleInput = document.getElementById("studio-idea-title");
  const domainSelect = document.getElementById("studio-idea-domain");
  const descInput = document.getElementById("studio-idea-description");

  if (presetId === 1) {
    titleInput.value = "Edge Computer Vision Smart Attendance & Engagement Tracker";
    domainSelect.value = "Computer Vision & Deep Learning";
    descInput.value = "We propose an automated attendance and student lecture engagement monitoring system using edge computer vision cameras. It detects faces with YOLO, tracks attentiveness through head pose, and logs attendance directly into the college database.";
  } else if (presetId === 2) {
    titleInput.value = "JurisAI - Campus Policy RAG Assistant";
    domainSelect.value = "Natural Language Processing & LLMs";
    descInput.value = "We want to build a Retrieval-Augmented Generation (RAG) assistant for university students to query academic bylaws, grading rules, and grievance procedures. It indexes PDFs with ChromaDB and answers queries with strict citations.";
  } else if (presetId === 3) {
    titleInput.value = "Smart Microgrid Fault Predictor with IoT Edge Nodes";
    domainSelect.value = "Internet of Things (IoT) & Embedded Systems";
    descInput.value = "We aim to construct an intelligent campus microgrid monitor using ESP32 edge sensors measuring harmonic distortion and voltage fluctuations. An onboard lightweight ML model predicts transformer overload before failures occur.";
  }
  descInput.dispatchEvent(new Event("input"));
}

async function handleStudioIdeaSubmit(e) {
  e.preventDefault();
  const title = document.getElementById("studio-idea-title").value.trim();
  const domain = document.getElementById("studio-idea-domain").value;
  const ideaText = document.getElementById("studio-idea-description").value.trim();
  if (!ideaText) return;

  const submitBtn = document.getElementById("btn-studio-submit-idea");
  const status = document.getElementById("studio-submit-status");
  submitBtn.disabled = true;
  submitBtn.classList.add("opacity-50");
  status.className = "mt-3 text-xs text-slate-300";
  status.innerText = "Running Feasibility Agent…";
  status.classList.remove("hidden");

  try {
    const res = await fetch("/api/project/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, domain, idea_text: ideaText })
    });
    const data = await res.json();
    if (data.success && data.project) {
      studentProjects.unshift(data.project);
      activeProjectId = data.project.id;
      document.getElementById("studio-idea-form").reset();
      document.getElementById("studio-char-counter").innerText = "0 / 400 chars";
      status.classList.add("hidden");
      renderBlueprintStudio();
    } else {
      status.className = "mt-3 text-xs text-rose-300";
      status.innerText = data.error || "Could not evaluate this project idea.";
    }
  } catch (err) {
    console.error(err);
    status.className = "mt-3 text-xs text-rose-300";
    status.innerText = "Network error communicating with Feasibility Agent.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove("opacity-50");
  }
}

// --- Tab 1: Feasibility Renderer ---
function renderFeasibilityTab() {
  const formCard = document.getElementById("studio-new-idea-card");
  const resultEl = document.getElementById("studio-feasibility-result");
  const active = getActiveProject();

  if (!active) {
    formCard.classList.remove("hidden");
    resultEl.classList.add("hidden");
    resultEl.replaceChildren();
    return;
  }

  formCard.classList.add("hidden");
  resultEl.classList.remove("hidden");
  resultEl.replaceChildren();

  const report = active.feasibility_report || {};

  // Kickoff & Score Banner
  const banner = document.createElement("div");
  banner.className = "rounded-2xl border border-brand-500/30 bg-gradient-to-r from-teal-950/70 to-indigo-950/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4";
  const bLeft = document.createElement("div");
  const bEyebrow = document.createElement("p");
  bEyebrow.className = "text-[10px] uppercase tracking-widest text-teal-300 font-bold";
  bEyebrow.innerText = "Feasibility Analysis Agent";
  const bTitle = document.createElement("h3");
  bTitle.className = "font-display text-2xl font-extrabold text-white mt-1";
  bTitle.innerText = report.welcome_banner || "Let's start working on it!";
  const bDesc = document.createElement("p");
  bDesc.className = "text-xs text-slate-300 mt-1";
  bDesc.innerText = active.raw_description;
  bLeft.append(bEyebrow, bTitle, bDesc);

  const bScore = document.createElement("div");
  bScore.className = "rounded-xl border border-teal-400/30 bg-teal-500/10 px-5 py-3 text-right shrink-0";
  const scLabel = document.createElement("p");
  scLabel.className = "text-[10px] uppercase text-slate-400";
  scLabel.innerText = "Feasibility Score";
  const scNum = document.createElement("p");
  scNum.className = "text-2xl font-display font-extrabold text-teal-300";
  scNum.innerText = `${active.feasibility_score}%`;
  const scVerdict = document.createElement("p");
  scVerdict.className = "text-[11px] text-slate-300";
  scVerdict.innerText = report.feasibility_verdict || "Evaluated";
  bScore.append(scLabel, scNum, scVerdict);
  banner.append(bLeft, bScore);
  resultEl.appendChild(banner);

  // Problem Formulation
  const probCard = document.createElement("div");
  probCard.className = "rounded-2xl border border-surface-border bg-surface-card p-5 space-y-2";
  const probH = document.createElement("h4");
  probH.className = "text-xs font-bold uppercase tracking-wider text-brand-200";
  probH.innerText = "Academic Problem Formulation";
  const probP = document.createElement("p");
  probP.className = "text-sm text-slate-200 leading-relaxed";
  probP.innerText = report.problem_formulation || active.raw_description;
  probCard.append(probH, probP);
  resultEl.appendChild(probCard);

  // Skills Alignment
  const skillsGrid = document.createElement("div");
  skillsGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";
  skillsGrid.appendChild(makeReportChipsSection("Your Applicable Skills", report.matched_skills || []));
  skillsGrid.appendChild(makeReportChipsSection("Recommended Skills to Learn", report.recommended_skills_to_learn || []));
  resultEl.appendChild(skillsGrid);

  // Constraints & Action Items
  const detailGrid = document.createElement("div");
  detailGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";
  detailGrid.appendChild(makeReportListSection("Key Assumptions & Constraints", report.key_assumptions_and_constraints || [], "text-white"));
  detailGrid.appendChild(makeReportListSection("Immediate Action Items", report.immediate_action_items || [], "text-white", true));
  resultEl.appendChild(detailGrid);

  // Reasoning Trace + Quick Actions
  if (report.reasoning_trace) {
    const details = document.createElement("details");
    details.className = "rounded-2xl border border-surface-border bg-surface-card p-4 text-xs text-slate-300";
    const summary = document.createElement("summary");
    summary.className = "cursor-pointer font-semibold text-brand-200";
    summary.innerText = "View Agent Reasoning Trace";
    const pre = document.createElement("pre");
    pre.className = "mt-3 whitespace-pre-wrap text-[11px] text-slate-400 font-mono";
    pre.innerText = report.reasoning_trace;
    details.append(summary, pre);
    resultEl.appendChild(details);
  }
}

// --- Tab 3: Scope Definition Renderer ---
function renderScopeTab() {
  const btn = document.getElementById("btn-generate-scope");
  const status = document.getElementById("scope-status-msg");
  const container = document.getElementById("studio-scope-content");
  status.classList.add("hidden");
  container.replaceChildren();

  const active = getActiveProject();
  if (!active) {
    btn.disabled = true;
    btn.innerText = "Submit an Idea First";
    container.appendChild(makeEmptyAgentBox("No Active Project Selected", "Create or select a project idea in the Feasibility tab first, then generate its Scope Definition here."));
    return;
  }

  btn.disabled = false;
  btn.innerText = active.scope ? "Regenerate Project Scope" : "Generate Project Scope";

  if (!active.scope) {
    container.appendChild(makeEmptyAgentBox("Scope Not Generated Yet", "Click 'Generate Project Scope' above to invoke the Scope Definition Agent for this project."));
    return;
  }

  const s = active.scope;
  const wrap = document.createElement("div");
  wrap.className = "space-y-4";

  // Summary card
  const head = document.createElement("div");
  head.className = "rounded-2xl border border-surface-border bg-surface-card p-5 space-y-3";
  const title = document.createElement("h4");
  title.className = "text-lg font-display font-bold text-white";
  title.innerText = s.project_title || active.title;
  const stmt = document.createElement("p");
  stmt.className = "text-xs text-slate-300 leading-relaxed";
  stmt.innerText = s.problem_statement || "";
  const scopeBox = document.createElement("div");
  scopeBox.className = "p-3.5 rounded-xl bg-surface-input border border-surface-border text-xs text-slate-200 leading-relaxed";
  scopeBox.innerText = s.project_scope || "";
  head.append(title, stmt, scopeBox);
  wrap.appendChild(head);

  // Objectives
  wrap.appendChild(makeReportListSection("Project Objectives", s.objectives || [], "text-teal-300", true));

  // In-Scope vs Out-of-Scope
  const scopeGrid = document.createElement("div");
  scopeGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";
  scopeGrid.appendChild(makeReportListSection("In-Scope Features", s.in_scope || [], "text-emerald-300"));
  scopeGrid.appendChild(makeReportListSection("Out-of-Scope Exclusions", s.out_of_scope || [], "text-rose-300"));
  wrap.appendChild(scopeGrid);

  // Functional & Non-Functional Requirements
  const reqGrid = document.createElement("div");
  reqGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";
  reqGrid.appendChild(makeReportListSection("Functional Requirements", s.functional_requirements || [], "text-brand-200", true));
  reqGrid.appendChild(makeReportListSection("Non-Functional Requirements", s.non_functional_requirements || [], "text-indigo-300"));
  wrap.appendChild(reqGrid);

  // Assumptions, Limitations, Expected Outcomes
  const miscGrid = document.createElement("div");
  miscGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-4";
  miscGrid.appendChild(makeReportListSection("Assumptions", s.assumptions || [], "text-amber-300"));
  miscGrid.appendChild(makeReportListSection("Limitations", s.limitations || [], "text-slate-300"));
  wrap.appendChild(miscGrid);

  wrap.appendChild(makeReportListSection("Expected Outcomes & Deliverables", s.expected_outcomes || [], "text-teal-300"));
  container.appendChild(wrap);
}

async function generateActiveProjectScope() {
  const active = getActiveProject();
  if (!active) return;

  const btn = document.getElementById("btn-generate-scope");
  const status = document.getElementById("scope-status-msg");
  const container = document.getElementById("studio-scope-content");
  btn.disabled = true;
  btn.classList.add("opacity-50");
  status.className = "text-xs text-slate-300";
  status.innerText = "Scope Definition Agent is analyzing your project…";
  status.classList.remove("hidden");
  container.replaceChildren(makeLoadingAgentBox("Generating Project Scope…", "Defining objectives, boundaries, and requirements."));

  try {
    const res = await fetch(`/api/project/${active.id}/scope`, { method: "POST" });
    const data = await res.json();
    if (data.success && data.scope) {
      active.scope = data.scope;
      renderScopeTab();
      status.className = "text-xs text-emerald-300";
      status.innerText = "Project scope generated and saved.";
      status.classList.remove("hidden");
    } else {
      renderScopeTab();
      status.className = "text-xs text-rose-300";
      status.innerText = data.error || "Failed to generate project scope.";
      status.classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    renderScopeTab();
    status.className = "text-xs text-rose-300";
    status.innerText = "Network error invoking Scope Definition Agent.";
    status.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.classList.remove("opacity-50");
  }
}

// --- Tab 4: Timeline Agent Renderer ---
function renderTimelineTab() {
  const btn = document.getElementById("btn-generate-timeline");
  const fullLink = document.getElementById("link-standalone-timeline");
  const status = document.getElementById("timeline-tab-status");
  const container = document.getElementById("studio-timeline-content");
  status.classList.add("hidden");
  container.replaceChildren();

  const active = getActiveProject();
  if (!active) {
    btn.disabled = true;
    btn.innerText = "Submit an Idea First";
    fullLink.classList.add("hidden");
    container.appendChild(makeEmptyAgentBox("No Active Project Selected", "Create or select a project idea in the Feasibility tab first, then generate its Timeline here."));
    return;
  }

  btn.disabled = false;
  btn.innerText = active.timeline ? "Regenerate Timeline" : "Generate Timeline";
  fullLink.href = `/project/${active.id}/timeline`;
  fullLink.classList.remove("hidden");

  const tl = active.timeline;
  if (!tl || !Array.isArray(tl.weeks)) {
    container.appendChild(makeEmptyAgentBox("Timeline Not Generated Yet", "Click 'Generate Timeline' above to create a 4–16 week execution plan using the Timeline Agent."));
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "space-y-4";

  // Compact live progress card shown directly in the embedded Timeline tab.
  const progressCard = document.createElement("section");
  progressCard.className = "rounded-2xl border border-brand-500/25 bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 p-5 sm:p-6";
  progressCard.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
      <div>
        <p class="text-[10px] uppercase tracking-[.2em] font-bold text-teal-300">Live project progress</p>
        <h4 class="mt-1 text-base font-bold text-white">Execution at a glance</h4>
        <p id="embedded-progress-caption-${active.id}" class="mt-1 text-xs text-slate-400">Loading your task progress…</p>
      </div>
      <div class="flex items-center gap-4">
        <div class="relative h-24 w-24 shrink-0" role="img" aria-label="Project completion progress">
          <svg viewBox="0 0 120 120" class="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="49" fill="none" stroke="rgba(148,163,184,.18)" stroke-width="9"></circle>
            <circle id="embedded-progress-ring-${active.id}" cx="60" cy="60" r="49" fill="none" stroke="url(#embeddedRingGradient${active.id})" stroke-width="9" stroke-linecap="round" stroke-dasharray="307.88" stroke-dashoffset="307.88" style="transition:stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)"></circle>
            <defs><linearGradient id="embeddedRingGradient${active.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#60A5FA"></stop><stop offset="55%" stop-color="#818CF8"></stop><stop offset="100%" stop-color="#2DD4BF"></stop></linearGradient></defs>
          </svg>
          <div class="absolute inset-0 grid place-content-center text-center">
            <span id="embedded-progress-percent-${active.id}" class="font-display text-2xl font-extrabold text-white">0%</span>
            <span class="text-[9px] uppercase tracking-wider text-slate-500">done</span>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3 text-center">
          <div><p id="embedded-completed-${active.id}" class="text-xl font-bold text-emerald-300">—</p><p class="text-[10px] text-slate-500">Completed</p></div>
          <div><p id="embedded-active-${active.id}" class="text-xl font-bold text-amber-300">—</p><p class="text-[10px] text-slate-500">In progress</p></div>
          <div><p id="embedded-pending-${active.id}" class="text-xl font-bold text-slate-300">—</p><p class="text-[10px] text-slate-500">Pending</p></div>
        </div>
      </div>
    </div>`;
  wrap.appendChild(progressCard);
  loadEmbeddedProjectProgress(active.id);

  const summaryCard = document.createElement("div");
  summaryCard.className = "rounded-2xl border border-surface-border bg-surface-card p-5 space-y-2";
  const heading = document.createElement("h4");
  heading.className = "text-base font-bold text-white";
  heading.innerText = `${tl.duration_weeks || tl.weeks.length}-Week Execution Roadmap`;
  const summaryText = document.createElement("p");
  summaryText.className = "text-xs text-slate-300 leading-relaxed";
  summaryText.innerText = tl.summary || "";
  summaryCard.append(heading, summaryText);
  if (tl.assumptions && tl.assumptions.length) {
    const assump = document.createElement("p");
    assump.className = "text-[11px] text-slate-400";
    assump.innerText = `Assumptions: ${tl.assumptions.join(" ")}`;
    summaryCard.appendChild(assump);
  }
  wrap.appendChild(summaryCard);

  const weeksGrid = document.createElement("div");
  weeksGrid.className = "grid grid-cols-1 lg:grid-cols-2 gap-4";
  tl.weeks.forEach((week) => {
    const card = document.createElement("article");
    card.className = "rounded-2xl border border-surface-border bg-surface-card p-5 space-y-3";

    const title = document.createElement("h5");
    title.className = "font-display text-base font-bold text-brand-200";
    title.innerText = `Week ${week.week_number}: ${week.title}`;
    card.appendChild(title);

    const details = document.createElement("p");
    details.className = "text-[11px] text-slate-400";
    details.innerText =
      `Effort: ${week.duration_days} days` +
      (week.dependencies && week.dependencies.length
        ? ` · Depends on week(s): ${week.dependencies.join(", ")}`
        : " · No prerequisites");
    card.appendChild(details);

    [["Tasks", week.tasks], ["Deliverables", week.deliverables]].forEach(([label, items]) => {
      const sec = document.createElement("div");
      const h = document.createElement("h6");
      h.className = "text-xs font-semibold text-white mb-1";
      h.innerText = label;
      const ul = document.createElement("ul");
      ul.className = "list-disc pl-5 space-y-1 text-xs text-slate-300";
      (items || []).forEach((val) => {
        const li = document.createElement("li");
        li.innerText = val;
        ul.appendChild(li);
      });
      sec.append(h, ul);
      card.appendChild(sec);
    });
    weeksGrid.appendChild(card);
  });

  wrap.appendChild(weeksGrid);
  container.appendChild(wrap);
}

function animateEmbeddedProgressRing(ring, label, targetPercent, radius, duration = 1500) {
  const circumference = 2 * Math.PI * radius;
  const target = Math.max(0, Math.min(100, Number(targetPercent) || 0));
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  ring.style.strokeDasharray = String(circumference);
  if (reducedMotion) {
    ring.style.strokeDashoffset = String(circumference * (1 - target / 100));
    label.textContent = `${target.toFixed(2)}%`;
    return;
  }
  ring.style.transition = "none";
  ring.style.strokeDashoffset = String(circumference);
  label.textContent = "0.00%";
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ring.style.transition = `stroke-dashoffset ${duration}ms cubic-bezier(.2,.8,.2,1)`;
    ring.style.strokeDashoffset = String(circumference * (1 - target / 100));
    const start = performance.now();
    const tick = (now) => {
      const raw = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      label.textContent = `${(target * eased).toFixed(2)}%`;
      if (raw < 1) requestAnimationFrame(tick);
      else label.textContent = `${target.toFixed(2)}%`;
    };
    requestAnimationFrame(tick);
  }));
}

async function loadEmbeddedProjectProgress(projectId) {
  try {
    const response = await fetch(`/api/project/${projectId}/progress`, { credentials: "same-origin" });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Unable to load progress.");
    const progress = data.progress || {};
    const percentage = Math.max(0, Math.min(100, Number(progress.completion_percentage) || 0));
    const percentEl = document.getElementById(`embedded-progress-percent-${projectId}`);
    const ring = document.getElementById(`embedded-progress-ring-${projectId}`);
    if (!percentEl || !ring) return; // Project selection changed while the request was running.
    animateEmbeddedProgressRing(ring, percentEl, percentage, 49, 1500);
    document.getElementById(`embedded-completed-${projectId}`).textContent = progress.completed_tasks ?? 0;
    document.getElementById(`embedded-active-${projectId}`).textContent = progress.in_progress_tasks ?? 0;
    document.getElementById(`embedded-pending-${projectId}`).textContent = progress.pending_tasks ?? 0;
    document.getElementById(`embedded-progress-caption-${projectId}`).textContent =
      `${progress.completed_tasks ?? 0} of ${progress.total_tasks ?? 0} tasks completed`;
  } catch (error) {
    const caption = document.getElementById(`embedded-progress-caption-${projectId}`);
    if (caption) caption.textContent = error.message || "Progress is temporarily unavailable.";
  }
}

async function generateActiveProjectTimeline() {
  const active = getActiveProject();
  if (!active) return;

  const btn = document.getElementById("btn-generate-timeline");
  const status = document.getElementById("timeline-tab-status");
  const container = document.getElementById("studio-timeline-content");
  btn.disabled = true;
  btn.classList.add("opacity-50");
  status.className = "text-xs text-slate-300";
  status.innerText = "Timeline Agent is building your week-by-week plan…";
  status.classList.remove("hidden");
  container.replaceChildren(makeLoadingAgentBox("Generating Adaptive Timeline…", "Planning sequential milestones, tasks, and deliverables."));

  try {
    const res = await fetch(`/api/project/${active.id}/timeline`, { method: "POST" });
    const data = await res.json();
    if (data.success && data.timeline) {
      active.timeline = data.timeline;
      renderTimelineTab();
      status.className = "text-xs text-emerald-300";
      status.innerText = "Timeline generated and saved.";
      status.classList.remove("hidden");
    } else {
      renderTimelineTab();
      status.className = "text-xs text-rose-300";
      status.innerText = data.error || "Unable to generate timeline.";
      status.classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    renderTimelineTab();
    status.className = "text-xs text-rose-300";
    status.innerText = "Network error invoking Timeline Agent.";
    status.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.classList.remove("opacity-50");
  }
}

function makeLoadingAgentBox(title, message) {
  const box = document.createElement("div");
  box.className = "rounded-2xl border border-brand-500/30 bg-surface-card p-10 text-center space-y-3";
  const spinner = document.createElement("span");
  spinner.className = "inline-block h-7 w-7 animate-spin rounded-full border-2 border-teal-400 border-t-transparent";
  const h = document.createElement("h4");
  h.className = "text-sm font-bold text-white";
  h.innerText = title;
  const p = document.createElement("p");
  p.className = "text-xs text-slate-400 max-w-md mx-auto";
  p.innerText = message;
  box.append(spinner, h, p);
  return box;
}

function makeEmptyAgentBox(title, message) {
  const box = document.createElement("div");
  box.className = "rounded-2xl border border-dashed border-surface-border bg-surface-card/60 p-10 text-center space-y-2";
  const h = document.createElement("h4");
  h.className = "text-sm font-bold text-slate-200";
  h.innerText = title;
  const p = document.createElement("p");
  p.className = "text-xs text-slate-400 max-w-md mx-auto";
  p.innerText = message;
  box.append(h, p);
  return box;
}

// --- OPTION 4: Academic Profile Editor ---
function initProfileForm() {
  if (!currentUser) return;
  document.getElementById("edit-prof-name").value = currentUser.name || "";
  document.getElementById("edit-prof-degree").value = currentUser.degree || "";
  document.getElementById("edit-prof-dept").value = currentUser.department || "";
  document.getElementById("edit-prof-semester").value = currentUser.semester || "";
  document.getElementById("edit-prof-institution").value = currentUser.institution || "";
  document.getElementById("edit-prof-roll").value = currentUser.roll_number || "";
  document.getElementById("edit-prof-achievements").value = currentUser.achievements || "";

  editProfileInterests = [...(currentUser.interests || [])];
  renderEditProfileInterests();
}

function renderEditProfileInterests() {
  renderInterestCheckboxes("edit-prof-interests-grid", editProfileInterests, (domain) => {
    editProfileInterests = toggleInList(editProfileInterests, domain);
    renderEditProfileInterests();
  });
}

async function handleEditProfileSubmit(e) {
  e.preventDefault();
  const status = document.getElementById("edit-prof-status");
  status.className = "text-xs text-slate-300";
  status.innerText = "Saving…";

  const payload = {
    name: document.getElementById("edit-prof-name").value.trim(),
    degree: document.getElementById("edit-prof-degree").value.trim(),
    department: document.getElementById("edit-prof-dept").value.trim(),
    semester: document.getElementById("edit-prof-semester").value.trim(),
    institution: document.getElementById("edit-prof-institution").value.trim(),
    roll_number: document.getElementById("edit-prof-roll").value.trim(),
    achievements: document.getElementById("edit-prof-achievements").value.trim(),
    interests: editProfileInterests
  };

  try {
    const res = await fetch("/api/user/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      status.className = "text-xs text-emerald-300";
      status.innerText = "Profile updated!";
      const displayName = currentUser.name.split(" ")[0] || currentUser.name;
      document.getElementById("nav-user-display-name").innerText = displayName;
    } else {
      status.className = "text-xs text-rose-300";
      status.innerText = data.error || "Failed to update profile.";
    }
  } catch (err) {
    console.error(err);
    status.className = "text-xs text-rose-300";
    status.innerText = "Network error updating profile.";
  }
}

// ==========================================
// TECHNOLOGY STACK AGENT
// ==========================================

const technologyStackPending = new Set();

// ==========================================
// TECHNOLOGY STACK REPORT RENDERING
// ==========================================

function renderTechnologyStackReport(report) {

  const container = document.getElementById("techstack-result");

  if (!container || !report) return;

  container.replaceChildren();

  // Helper: Create HTML elements safely
  function createElement(tag, className, text = "") {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== "") {
      element.textContent = text;
    }

    return element;
  }

  // Helper: Create a report section
  function createSection(title, content) {

    const section = createElement(
      "div",
      "bg-surface-card border border-surface-border rounded-2xl p-5 space-y-3"
    );

    section.appendChild(
      createElement(
        "h3",
        "text-base font-bold text-white",
        title
      )
    );

    section.appendChild(content);

    return section;
  }

  // Helper: Create a list
  function createList(items) {

    const list = createElement(
      "ul",
      "space-y-2"
    );

    (items || []).forEach(item => {

      const li = createElement(
        "li",
        "flex items-start gap-2 text-sm text-slate-300"
      );

      const bullet = createElement(
        "span",
        "text-blue-400",
        "•"
      );

      const text = createElement(
        "span",
        "",
        String(item)
      );

      li.append(bullet, text);
      list.appendChild(li);

    });

    if (!items || items.length === 0) {
      list.appendChild(
        createElement(
          "li",
          "text-sm text-slate-400",
          "No information available."
        )
      );
    }

    return list;
  }


  // ==========================================
  // PROJECT SUMMARY
  // ==========================================

  container.appendChild(
    createSection(
      "Project Summary",
      createElement(
        "p",
        "text-sm text-slate-300 leading-relaxed",
        report.project_summary || "No project summary available."
      )
    )
  );


  // ==========================================
  // COMPLEXITY
  // ==========================================

  const complexityCard = createElement(
    "div",
    "bg-surface-card border border-surface-border rounded-2xl p-5"
  );

  complexityCard.appendChild(
    createElement(
      "p",
      "text-sm text-slate-400",
      "Estimated Project Complexity"
    )
  );

  complexityCard.appendChild(
    createElement(
      "p",
      "text-2xl font-bold text-blue-400 mt-2",
      report.estimated_complexity || "Not specified"
    )
  );

  container.appendChild(complexityCard);


  // ==========================================
  // RECOMMENDED TECHNOLOGY STACK
  // ==========================================

  const stackSection = createElement(
    "div",
    "bg-surface-card border border-surface-border rounded-2xl p-5 space-y-4"
  );

  stackSection.appendChild(
    createElement(
      "h3",
      "text-base font-bold text-white",
      "Recommended Technology Stack"
    )
  );

  const stackGrid = createElement(
    "div",
    "grid grid-cols-1 md:grid-cols-2 gap-4"
  );

  (report.recommended_stack || []).forEach(item => {

    const card = createElement(
      "div",
      "bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-3"
    );

    card.appendChild(
      createElement(
        "p",
        "text-xs font-semibold uppercase tracking-wide text-blue-400",
        item.component || "Technology"
      )
    );

    card.appendChild(
      createElement(
        "h4",
        "text-lg font-bold text-white",
        item.technology || "Not specified"
      )
    );

    card.appendChild(
      createElement(
        "p",
        "text-sm text-slate-300 leading-relaxed",
        item.reason || "No explanation provided."
      )
    );

    // Difficulty badge
    const difficulty = createElement(
      "span",
      "inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-300",
      item.difficulty || "Not specified"
    );

    card.appendChild(difficulty);

    // Alternatives
    const alternatives = createElement(
      "div",
      "pt-2 border-t border-slate-700"
    );

    alternatives.appendChild(
      createElement(
        "p",
        "text-xs font-semibold text-slate-400 mb-2",
        "Alternatives"
      )
    );

    alternatives.appendChild(
      createList(item.alternatives || [])
    );

    card.appendChild(alternatives);

    stackGrid.appendChild(card);

  });

  stackSection.appendChild(stackGrid);
  container.appendChild(stackSection);


  // ==========================================
  // SKILL ANALYSIS
  // ==========================================

  const skillGrid = createElement(
    "div",
    "grid grid-cols-1 md:grid-cols-2 gap-4"
  );

  skillGrid.appendChild(
    createSection(
      "Matched Skills",
      createList(report.matched_skills || [])
    )
  );

  skillGrid.appendChild(
    createSection(
      "Skills to Learn",
      createList(report.skill_gaps || [])
    )
  );

  container.appendChild(skillGrid);


  // ==========================================
  // LEARNING RESOURCES
  // ==========================================

  container.appendChild(
    createSection(
      "Recommended Learning Resources",
      createList(report.learning_resources || [])
    )
  );


  // ==========================================
  // COMPATIBILITY NOTES
  // ==========================================

  container.appendChild(
    createSection(
      "Technology Compatibility Notes",
      createList(report.compatibility_notes || [])
    )
  );


  // ==========================================
  // OVERALL REASONING
  // ==========================================

  container.appendChild(
    createSection(
      "AI Recommendation Reasoning",
      createElement(
        "p",
        "text-sm text-slate-300 leading-relaxed",
        report.overall_reasoning || "No additional reasoning available."
      )
    )
  );

}

function renderTechnologyStackTab() {
  const active = getActiveProject();

  const btn = document.getElementById("btn-generate-techstack");
  const empty = document.getElementById("techstack-empty");
  const loading = document.getElementById("techstack-loading");
  const error = document.getElementById("techstack-error");
  const result = document.getElementById("techstack-result");

  loading.classList.add("hidden");
  error.classList.add("hidden");
  result.classList.add("hidden");
  empty.classList.remove("hidden");
  result.replaceChildren();

  if (!active) {
    btn.disabled = true;
    btn.innerText = "Submit an Idea First";
    return;
  }

  if (technologyStackPending.has(active.id)) {
    btn.disabled = true;
    btn.innerText = "Generating...";
    empty.classList.add("hidden");
    loading.classList.remove("hidden");
    return;
  }

  btn.disabled = false;

  const report = active.technology_stack_report;

  if (report && Object.keys(report).length > 0) {
    btn.innerText = "Regenerate Technology Stack";
    empty.classList.add("hidden");
    result.classList.remove("hidden");

    renderTechnologyStackReport(report);
  } else {
    btn.innerText = "Generate Technology Stack";
  }
}


async function generateActiveProjectTechnologyStack() {
  const active = getActiveProject();

  if (!active || technologyStackPending.has(active.id)) return;

  const projectId = active.id;
  let errorMessage = "";

  technologyStackPending.add(projectId);
  renderTechnologyStackTab();

  try {
    const res = await fetch(
      `/api/project/${projectId}/technology-stack`,
      { method: "POST" }
    );

    const data = await res.json();

    if (!res.ok || !data.success || !data.technology_stack_report) {
      throw new Error(
        data.error || "Technology stack generation failed."
      );
    }

    const project = studentProjects.find(
      (p) => p.id === projectId
    );

    if (project) {
      project.technology_stack_report =
        data.technology_stack_report;

      project.technology_stack_status =
        data.technology_stack_status;
    }

  } catch (err) {
    console.error(err);

    errorMessage =
      err.message || "Unable to generate technology stack.";

  } finally {
    technologyStackPending.delete(projectId);

    if (getActiveProject()?.id === projectId &&
      activeAgentTab === "techstack") {

      renderTechnologyStackTab();

      if (errorMessage) {
        const error = document.getElementById("techstack-error");
        error.textContent = errorMessage;
        error.classList.remove("hidden");
      }
    }
  }
}


// ==========================================
// RISK ASSESSMENT AGENT
// ==========================================

function renderRiskAssessmentTab() {
  const btn = document.getElementById("btn-generate-risk");
  const status = document.getElementById("risk-tab-status");
  const container = document.getElementById("studio-risk-content");

  status.classList.add("hidden");
  container.replaceChildren();

  const active = getActiveProject();

  if (!active) {
    btn.disabled = true;
    btn.innerText = "Submit an Idea First";

    container.appendChild(
      makeEmptyAgentBox(
        "No Active Project Selected",
        "Create or select a project idea first."
      )
    );
    return;
  }

  btn.disabled = false;

  if (active.risk_assessment) {
    btn.innerText = "Regenerate Risk Assessment";
    renderRiskAssessmentReport(active.risk_assessment);
    return;
  }

  btn.innerText = "Generate Risk Assessment";
  container.appendChild(
    makeEmptyAgentBox(
      "Risk Assessment Not Generated Yet",
      "Click Generate Risk Assessment to identify project risks and mitigation strategies."
    )
  );
}


async function generateActiveProjectRiskAssessment() {
  const active = getActiveProject();
  if (!active) return;

  const btn = document.getElementById("btn-generate-risk");
  const status = document.getElementById("risk-tab-status");
  const container = document.getElementById("studio-risk-content");

  btn.disabled = true;
  btn.classList.add("opacity-50");

  status.className = "text-xs text-slate-300";
  status.innerText = "Risk Assessment Agent is analyzing your project...";
  status.classList.remove("hidden");

  container.replaceChildren(
    makeLoadingAgentBox(
      "Generating Risk Assessment...",
      "Identifying project risks and evaluating their likelihood, impact, and mitigation strategies."
    )
  );

  try {
    const res = await fetch(
      `/api/project/${active.id}/risk-assessment`,
      { method: "POST" }
    );

    const data = await res.json();

    if (!res.ok || !data.success || !data.risk_assessment) {
      throw new Error(data.error || "Risk assessment generation failed.");
    }

    active.risk_assessment = data.risk_assessment;

    renderRiskAssessmentReport(data.risk_assessment);

    status.className = "text-xs text-emerald-300";
    status.innerText = "Risk assessment generated and saved.";
    status.classList.remove("hidden");

  } catch (err) {
    console.error(err);

    container.replaceChildren(
      makeEmptyAgentBox(
        "Risk Assessment Failed",
        err.message || "Unable to generate risk assessment."
      )
    );

    status.className = "text-xs text-rose-300";
    status.innerText = err.message || "Unable to generate risk assessment.";
    status.classList.remove("hidden");

  } finally {
    btn.disabled = false;
    btn.classList.remove("opacity-50");
  }
}

function renderRiskAssessmentReport(report) {
  const container = document.getElementById("studio-risk-content");
  container.replaceChildren();

  const risks = Array.isArray(report.identified_risks)
    ? report.identified_risks
    : [];

  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined && text !== null) {
      element.textContent = text;
    }
    return element;
  };

  const priorityStyles = {
    critical: {
      text: "text-rose-300",
      badge: "bg-rose-500/10 text-rose-300 border-rose-500/30",
      bar: "bg-rose-500",
      cell: "bg-rose-500/20"
    },
    high: {
      text: "text-orange-300",
      badge: "bg-orange-500/10 text-orange-300 border-orange-500/30",
      bar: "bg-orange-500",
      cell: "bg-orange-500/20"
    },
    medium: {
      text: "text-amber-300",
      badge: "bg-amber-500/10 text-amber-300 border-amber-500/30",
      bar: "bg-amber-500",
      cell: "bg-amber-500/20"
    },
    low: {
      text: "text-emerald-300",
      badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
      bar: "bg-emerald-500",
      cell: "bg-emerald-500/20"
    }
  };

  const priority = value => String(value || "").toLowerCase();
  const styleFor = value => priorityStyles[priority(value)] || {
    text: "text-slate-300",
    badge: "bg-slate-700/40 text-slate-300 border-slate-600",
    bar: "bg-slate-500",
    cell: "bg-slate-700/40"
  };

  const count = level =>
    risks.filter(risk => priority(risk.priority) === level).length;

  const panel = "bg-surface-card border border-surface-border rounded-xl p-3 sm:p-4";
  const heading = "text-sm font-semibold text-white";
  const muted = "text-xs text-slate-400";
  const body = "text-sm text-slate-300 leading-relaxed";

  // Compact report header
  const header = createElement("div", `${panel} space-y-1.5`);
  header.append(
    createElement("p", "text-[10px] font-semibold uppercase tracking-wider text-indigo-300",
      "Mentora Project Intelligence"),
    createElement("h2", "text-lg font-semibold text-white",
      report.project_name || "Project Risk Assessment"),
    createElement("p", muted, "Project risk analysis and mitigation report")
  );

  const metadata = createElement("div", "flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400");
  metadata.appendChild(createElement("span", "",
    `Generated by ${report.generated_by || "Risk Assessment Agent"}`));

  if (report.generated_at) {
    const date = new Date(report.generated_at);
    const formatted = Number.isNaN(date.getTime())
      ? report.generated_at
      : date.toLocaleString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit"
      });
    metadata.appendChild(createElement("span", "", formatted));
  }

  header.appendChild(metadata);
  container.appendChild(header);

  // Small summary cards
  const summaryGrid = createElement("div", "grid grid-cols-2 xl:grid-cols-4 gap-2");
  const cards = [
    {
      label: "Overall Risk", value: report.overall_risk_level || "N/A",
      icon: "●", color: styleFor(report.overall_risk_level).text
    },
    { label: "Total Risks", value: risks.length, icon: "#", color: "text-indigo-300" },
    {
      label: "High Priority", value: count("high") + count("critical"),
      icon: "▲", color: "text-orange-300"
    },
    { label: "Medium Priority", value: count("medium"), icon: "●", color: "text-amber-300" }
  ];

  cards.forEach(item => {
    const card = createElement("div",
      "bg-surface-card border border-surface-border rounded-xl p-3");
    const top = createElement("div", "flex items-center justify-between gap-1");
    top.append(
      createElement("span", "text-[11px] text-slate-400", item.label),
      createElement("span",
        `w-6 h-6 shrink-0 rounded-md bg-slate-800 flex items-center justify-center text-xs ${item.color}`,
        item.icon)
    );
    card.append(top, createElement("p",
      `text-xl font-semibold mt-1 ${item.color}`, String(item.value)));
    summaryGrid.appendChild(card);
  });
  container.appendChild(summaryGrid);

  const overview = createElement("div", `${panel} space-y-1`);
  overview.append(
    createElement("h3", heading, "Risk Overview"),
    createElement("p", body, report.risk_summary || "No risk summary available.")
  );
  container.appendChild(overview);

  // Compact distribution and matrix
  const charts = createElement("div", "grid grid-cols-1 md:grid-cols-2 gap-3 items-start");
  const distribution = createElement("div", `${panel} space-y-3`);
  distribution.appendChild(createElement("h3", heading, "Risk Priority Distribution"));

  ["critical", "high", "medium", "low"].forEach(level => {
    const row = createElement("div", "space-y-1");
    const labels = createElement("div", "flex justify-between text-xs text-slate-300");
    labels.append(
      createElement("span", "capitalize", level),
      createElement("span", "font-medium", String(count(level)))
    );
    const track = createElement("div", "h-1.5 bg-slate-700/60 rounded-full overflow-hidden");
    const bar = createElement("div", `${styleFor(level).bar} h-full rounded-full`);
    bar.style.width = risks.length ? `${count(level) / risks.length * 100}%` : "0%";
    track.appendChild(bar);
    row.append(labels, track);
    distribution.appendChild(row);
  });

  const matrixSection = createElement("div", `${panel} space-y-2`);
  matrixSection.append(
    createElement("h3", heading, "Risk Assessment Matrix"),
    createElement("p", "text-[11px] text-slate-400", "Likelihood × impact")
  );

  const table = createElement("table", "w-full table-fixed text-center text-[11px] border-collapse");
  const headerRow = document.createElement("tr");
  ["L / I", "Low", "Medium", "High"].forEach(label => {
    headerRow.appendChild(createElement("th", "p-1 font-medium text-slate-400", label));
  });
  table.appendChild(headerRow);

  const numeric = { Low: 1, Medium: 2, High: 3 };
  ["High", "Medium", "Low"].forEach(likelihood => {
    const row = document.createElement("tr");
    row.appendChild(createElement("th", "p-1 font-medium text-slate-400", likelihood));

    ["Low", "Medium", "High"].forEach(impact => {
      const score = numeric[likelihood] * numeric[impact];
      const severity = score > 6 ? "critical" : score > 4 ? "high"
        : score > 2 ? "medium" : "low";
      const matches = risks.filter(risk =>
        priority(risk.likelihood) === priority(likelihood) &&
        priority(risk.impact) === priority(impact)
      ).length;
      const td = createElement("td", "p-0.5");
      const cell = createElement("div", `rounded-md py-1 ${styleFor(severity).cell}`);
      cell.append(
        createElement("p", "font-semibold text-white", String(matches)),
        createElement("p", "text-[10px] text-slate-300 capitalize", severity)
      );
      td.appendChild(cell);
      row.appendChild(td);
    });
    table.appendChild(row);
  });

  matrixSection.appendChild(table);
  charts.append(distribution, matrixSection);
  container.appendChild(charts);

  // Compact individual risk cards
  const risksSection = createElement("div", "space-y-3");
  const risksHeading = createElement("div", "flex items-center justify-between gap-2");
  risksHeading.append(
    createElement("h3", "text-lg font-semibold text-white", "Identified Project Risks"),
    createElement("span", muted, `${risks.length} risks identified`)
  );
  risksSection.appendChild(risksHeading);

  if (!risks.length) {
    risksSection.appendChild(createElement("p", `${panel} ${muted}`,
      "No individual risks were identified."));
  }

  risks.forEach((risk, index) => {
    const style = styleFor(risk.priority);
    const card = createElement("div",
      "bg-surface-card border border-surface-border rounded-xl overflow-hidden");
    card.appendChild(createElement("div", `h-0.5 ${style.bar}`));
    const content = createElement("div", "p-3 sm:p-4 space-y-3");
    const top = createElement("div", "flex flex-wrap items-center justify-between gap-2");
    const title = createElement("div", "space-y-0.5");
    title.append(
      createElement("p", "text-[10px] uppercase tracking-wide text-slate-400",
        risk.risk_id || `RISK-${String(index + 1).padStart(3, "0")}`),
      createElement("h4", heading, risk.risk_category || "General Risk")
    );
    top.append(
      title,
      createElement("span", `px-2 py-0.5 rounded-full border text-[11px] font-medium ${style.badge}`,
        `${risk.priority || "Unspecified"} Priority`)
    );
    content.append(
      top,
      createElement("p", body, risk.risk_description || "No description available.")
    );

    const metrics = createElement("div", "grid grid-cols-3 gap-2");
    [
      ["Likelihood", risk.likelihood],
      ["Impact", risk.impact],
      ["Risk Score", risk.risk_score]
    ].forEach(([label, value]) => {
      const metric = createElement("div", "bg-slate-800/60 rounded-lg px-2 py-1.5");
      metric.append(
        createElement("p", "text-[10px] text-slate-400", label),
        createElement("p", "text-sm font-semibold text-white", String(value ?? "N/A"))
      );
      metrics.appendChild(metric);
    });
    content.appendChild(metrics);

    [
      ["Mitigation Strategy", risk.mitigation_strategy, "emerald"],
      ["Contingency Plan", risk.contingency_plan, "indigo"]
    ].forEach(([label, text, color]) => {
      const box = createElement("div",
        `rounded-lg bg-${color}-500/5 border border-${color}-500/20 p-2.5 space-y-1`);
      box.append(
        createElement("p", `text-xs font-semibold text-${color}-300`, label),
        createElement("p", "text-xs text-slate-300 leading-relaxed", text || "Not specified.")
      );
      content.appendChild(box);
    });

    if (risk.status) {
      content.appendChild(createElement("p", muted, `Status: ${risk.status}`));
    }
    card.appendChild(content);
    risksSection.appendChild(card);
  });
  container.appendChild(risksSection);

  // Compact action plan
  if (Array.isArray(report.recommendations) && report.recommendations.length) {
    const section = createElement("div", `${panel} space-y-2`);
    const title = createElement("div", "flex items-center gap-2");
    title.append(
      createElement("span",
        "w-6 h-6 rounded-md bg-teal-500/10 text-teal-300 flex items-center justify-center text-xs",
        "✓"),
      createElement("h3", heading, "Risk Management Action Plan")
    );
    section.appendChild(title);

    report.recommendations.forEach((recommendation, index) => {
      const item = createElement("div", "flex items-start gap-2 rounded-lg bg-slate-800/50 p-2");
      const text = typeof recommendation === "string" ? recommendation
        : recommendation?.recommendation || recommendation?.description || JSON.stringify(recommendation);
      item.append(
        createElement("span",
          "w-6 h-6 shrink-0 rounded-md bg-teal-500/10 text-teal-300 flex items-center justify-center text-[10px]",
          String(index + 1).padStart(2, "0")),
        createElement("p", "text-xs text-slate-300 leading-relaxed", text)
      );
      section.appendChild(item);
    });
    container.appendChild(section);
  }
}

function toggleMentorWidget() {
  const popup = document.getElementById("mentor-popup");
  const frame = document.getElementById("mentor-frame");

  if (!popup.hidden) {
    popup.hidden = true;
    return;
  }

  const project = getActiveProject();

  if (!project) {
    alert("Please select a submitted project in the Idea & Blueprint Studio first.");
    return;
  }

  const chatbotUrl =
    `/project/${project.id}/chatbot?embedded=1`;

  if (frame.getAttribute("src") !== chatbotUrl) {
    frame.src = chatbotUrl;
  }

  popup.hidden = false;

  frame.contentWindow?.postMessage(
    {
      type: "MENTOR_REFRESH_HISTORY",
      projectId: String(project.id)
    },
    window.location.origin
  );
}

function updateMentorWidgetVisibility() {
  const workspace = document.getElementById("view-student-studio");
  const widget = document.getElementById("floating-mentor");

  const visible = !workspace.classList.contains("hidden");

  widget.classList.toggle("hidden", !visible);

  if (!visible) {
    document.getElementById("mentor-popup").hidden = true;
    document.getElementById("mentor-frame").removeAttribute("src");
  }
}

const mentorWorkspaceObserver = new MutationObserver(
  updateMentorWidgetVisibility
);

mentorWorkspaceObserver.observe(
  document.getElementById("view-student-studio"),
  {
    attributes: true,
    attributeFilter: ["class"]
  }
);

updateMentorWidgetVisibility();

function renderTechnologyStackReport(report) {
  const container = document.getElementById("techstack-result");

  container.replaceChildren();

  function element(tag, classes, content) {
    const el = document.createElement(tag);
    el.className = classes;

    if (content !== undefined && content !== null) {
      el.textContent = String(content);
    }

    return el;
  }

  function card(title) {
    const box = element(
      "div",
      "bg-surface-card border border-surface-border rounded-2xl p-5 space-y-3"
    );

    box.appendChild(
      element("h4", "text-sm font-bold text-teal-300", title)
    );

    return box;
  }

  function listCard(title, items) {
    const box = card(title);

    const list = element(
      "ul",
      "list-disc pl-5 space-y-2 text-xs text-slate-300"
    );

    if (Array.isArray(items) && items.length) {
      items.forEach(item => {
        list.appendChild(element("li", "", item));
      });
    } else {
      list.appendChild(element("li", "", "None reported."));
    }

    box.appendChild(list);
    return box;
  }

  // Project summary
  const summary = card("Project Overview");

  summary.appendChild(
    element(
      "p",
      "text-sm text-slate-300 leading-relaxed",
      report.project_summary || ""
    )
  );

  summary.appendChild(
    element(
      "p",
      "text-xs font-bold text-amber-300",
      `Estimated Complexity: ${report.estimated_complexity || "Not specified"}`
    )
  );

  container.appendChild(summary);

  // Recommended technologies
  const stack = card("Recommended Technology Stack");

  const grid = element(
    "div",
    "grid grid-cols-1 md:grid-cols-2 gap-3"
  );

  (report.recommended_stack || []).forEach(item => {

    const tech = element(
      "div",
      "bg-surface-input border border-surface-border rounded-xl p-4 space-y-2"
    );

    tech.appendChild(
      element("p", "text-xs uppercase text-slate-400", item.component)
    );

    tech.appendChild(
      element("h5", "text-base font-bold text-white", item.technology)
    );

    tech.appendChild(
      element("p", "text-xs text-slate-300 leading-relaxed", item.reason)
    );

    tech.appendChild(
      element(
        "p",
        "text-xs text-amber-300",
        `Difficulty: ${item.difficulty || "Not specified"}`
      )
    );

    if (item.alternatives?.length) {
      tech.appendChild(
        element(
          "p",
          "text-xs text-slate-400",
          `Alternatives: ${item.alternatives.join(", ")}`
        )
      );
    }

    grid.appendChild(tech);
  });

  stack.appendChild(grid);
  container.appendChild(stack);

  // Skill analysis
  const skills = element(
    "div",
    "grid grid-cols-1 md:grid-cols-2 gap-4"
  );

  skills.appendChild(
    listCard("Matched Skills", report.matched_skills)
  );

  skills.appendChild(
    listCard("Skill Gaps", report.skill_gaps)
  );

  container.appendChild(skills);

  // Learning and compatibility
  container.appendChild(
    listCard("Learning Resources", report.learning_resources)
  );

  container.appendChild(
    listCard("Compatibility Notes", report.compatibility_notes)
  );

  // Overall reasoning
  const reasoning = card("Overall Recommendation");

  reasoning.appendChild(
    element(
      "p",
      "text-xs text-slate-300 leading-relaxed",
      report.overall_reasoning || ""
    )
  );

  container.appendChild(reasoning);
}
