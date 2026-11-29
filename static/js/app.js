// Mentora - Application State
let currentUser = null;
let systemConfig = null;
let onboardSkills = [];
let onboardInterests = [];
let authMode = "login"; // 'login' or 'signup'
let activeTimelineProjectId = null;

document.addEventListener("DOMContentLoaded", async () => {
  await loadSystemConfig();
  await checkCurrentUser();

  // Character counter
  const descEl = document.getElementById("studio-idea-description");
  if (descEl) {
    descEl.addEventListener("input", (e) => {
      const counter = document.getElementById("studio-char-counter");
      if (counter) counter.innerText = `${e.target.value.length} / 400 chars`;
    });
  }
  const skillsSearch = document.getElementById("onboard-skills-search");
  if (skillsSearch) skillsSearch.addEventListener("input", renderOnboardSkillsGrid);
});

// Load System Config (domains, preset skills)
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

  select.innerHTML = "";
  systemConfig.domains.forEach(d => {
    const opt = document.createElement("option");
    opt.value = d;
    opt.innerText = d;
    select.appendChild(opt);
  });
}

// Check Current Logged-in User
async function checkCurrentUser() {
  try {
    const res = await fetch("/api/auth/current-user");
    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
    } else {
      currentUser = null;
    }
    renderApplicationView();
  } catch (err) {
    console.error("User check error:", err);
    currentUser = null;
    renderApplicationView();
  }
}

// Router & View Renderer
function renderApplicationView() {
  const landingView = document.getElementById("view-landing");
  const onboardingView = document.getElementById("view-onboarding");
  const studentStudioView = document.getElementById("view-student-studio");
  const facultyView = document.getElementById("view-faculty-workspace");

  const navLoggedOut = document.getElementById("nav-logged-out");
  const navLoggedIn = document.getElementById("nav-logged-in");
  const assessmentPrompt = document.getElementById("skill-assessment-prompt");

  // Hide all main views first
  landingView.classList.add("hidden");
  onboardingView.classList.add("hidden");
  studentStudioView.classList.add("hidden");
  facultyView.classList.add("hidden");

  if (!currentUser) {
    // 1. Not logged in: Show public landing page
    landingView.classList.remove("hidden");
    navLoggedOut.classList.remove("hidden");
    navLoggedIn.classList.add("hidden");
    if (assessmentPrompt) {
      assessmentPrompt.classList.add("hidden");
      assessmentPrompt.classList.remove("flex");
    }
    return;
  }

  // 2. Logged in: Update navbar
  navLoggedOut.classList.add("hidden");
  navLoggedIn.classList.remove("hidden");
  
  const displayName = currentUser.name.split(" ")[0] || currentUser.name;
  document.getElementById("nav-user-display-name").innerText = displayName;
  document.getElementById("nav-user-avatar").innerText = currentUser.name.charAt(0).toUpperCase();
  document.getElementById("nav-user-role-badge").innerText = currentUser.role === "faculty" ? "Faculty Advisor" : "Student";

  // Check role and onboarding state
  if (currentUser.role === "faculty") {
    // Faculty space
    facultyView.classList.remove("hidden");
    if (assessmentPrompt) {
      assessmentPrompt.classList.add("hidden");
      assessmentPrompt.classList.remove("flex");
    }
    loadFacultyData();
  } else {
    // Student
    if (!currentUser.profile_completed) {
      // Step: Must complete profile first
      onboardingView.classList.remove("hidden");
      initOnboardingForm();
      if (assessmentPrompt) {
        assessmentPrompt.classList.add("hidden");
        assessmentPrompt.classList.remove("flex");
      }
    } else {
      // Student Studio
      studentStudioView.classList.remove("hidden");
      initStudentStudio();
      if (assessmentPrompt) {
        if (!currentUser.skill_assessment_completed) {
          assessmentPrompt.classList.remove("hidden");
          assessmentPrompt.classList.add("flex");
        } else {
          assessmentPrompt.classList.add("hidden");
          assessmentPrompt.classList.remove("flex");
        }
      }
    }
  }
}

function startSkillAssessment() {
  window.location.href = "/skill-assessment";
}

// --- Auth Modal Logic ---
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
    // Sign up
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
    renderApplicationView();
  } catch (err) {
    console.error(err);
  }
}

// --- Onboarding Flow ---
function initOnboardingForm() {
  if (!currentUser) return;

  document.getElementById("onboard-name").value = currentUser.name || "";
  document.getElementById("onboard-degree").value = currentUser.degree || "";
  document.getElementById("onboard-dept").value = currentUser.department || "";
  document.getElementById("onboard-semester").value = currentUser.semester || "";
  document.getElementById("onboard-roll").value = currentUser.roll_number || "";
  document.getElementById("onboard-achievements").value = currentUser.achievements || "";

  const allowedSkills = (systemConfig && systemConfig.common_skills) || [];
  onboardSkills = (currentUser.skills || [])
    .filter(skill => allowedSkills.includes(skill))
    .slice(0, 8);
  onboardInterests = [...(currentUser.interests || [])];

  renderOnboardSkillsGrid();
  renderOnboardInterestsGrid();
}

function renderOnboardSkillsGrid() {
  const grid = document.getElementById("onboard-skills-grid");
  if (!grid || !systemConfig) return;
  grid.replaceChildren();

  const query = (document.getElementById("onboard-skills-search")?.value || "").trim().toLowerCase();
  (systemConfig.common_skills || []).filter(skill => skill.toLowerCase().includes(query)).forEach(skill => {
    const checked = onboardSkills.includes(skill);
    const label = document.createElement("label");
    label.className = `flex items-center gap-2 p-2.5 rounded-xl border transition-colors cursor-pointer ${
      checked
        ? "bg-brand-500/15 border-brand-500/40 text-brand-200"
        : "bg-surface-input border-surface-border text-slate-400 hover:border-slate-700"
    }`;

    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = skill;
    input.checked = checked;
    input.className = "rounded border-slate-700 text-brand-500 focus:ring-0";
    input.addEventListener("change", () => toggleOnboardSkill(skill));

    const text = document.createElement("span");
    text.className = "text-xs font-medium";
    text.innerText = skill;

    label.append(input, text);
    grid.appendChild(label);
  });

  const count = document.getElementById("onboard-skills-count");
  if (count) {
    count.innerText = `${onboardSkills.length} of 8 topics selected. Choose at least one.`;
  }
}

function toggleOnboardSkill(skill) {
  if (onboardSkills.includes(skill)) {
    onboardSkills = onboardSkills.filter(item => item !== skill);
  } else if (onboardSkills.length < 8) {
    onboardSkills.push(skill);
  } else {
    alert("Choose no more than eight topics for one assessment.");
  }
  renderOnboardSkillsGrid();
}

function renderOnboardInterestsGrid() {
  const grid = document.getElementById("onboard-interests-grid");
  if (!grid || !systemConfig) return;
  grid.innerHTML = "";

  systemConfig.domains.forEach(d => {
    const isChecked = onboardInterests.includes(d);
    const label = document.createElement("label");
    label.className = `flex items-center space-x-2 p-2.5 rounded-xl border transition-all cursor-pointer ${
      isChecked 
        ? "bg-brand-500/15 border-brand-500/40 text-brand-200" 
        : "bg-surface-input border-surface-border text-slate-400 hover:border-slate-700"
    }`;
    label.innerHTML = `
      <input type="checkbox" value="${d}" ${isChecked ? 'checked' : ''} onchange="toggleOnboardInterest('${d}')" class="rounded border-slate-700 text-brand-500 focus:ring-0">
      <span class="truncate text-[11px] font-medium">${d}</span>
    `;
    grid.appendChild(label);
  });
}

function toggleOnboardInterest(d) {
  if (onboardInterests.includes(d)) {
    onboardInterests = onboardInterests.filter(item => item !== d);
  } else {
    onboardInterests.push(d);
  }
  renderOnboardInterestsGrid();
}

async function handleOnboardingSubmit(e) {
  e.preventDefault();

  const payload = {
    name: document.getElementById("onboard-name").value.trim(),
    degree: document.getElementById("onboard-degree").value.trim(),
    department: document.getElementById("onboard-dept").value.trim(),
    semester: document.getElementById("onboard-semester").value.trim(),
    roll_number: document.getElementById("onboard-roll").value.trim(),
    achievements: document.getElementById("onboard-achievements").value.trim(),
    skills: onboardSkills,
    interests: onboardInterests
  };

  if (onboardSkills.length === 0) {
    alert("Choose at least one technical skill to assess.");
    return;
  }

  try {
    const res = await fetch("/api/user/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      renderApplicationView();
    } else {
      alert(data.error || "Failed to save profile.");
    }
  } catch (err) {
    console.error(err);
    alert("Network error saving profile.");
  }
}

// --- Student Studio Logic ---
function initStudentStudio() {
  if (!currentUser) return;

  document.getElementById("studio-student-name").innerText = currentUser.name;
  document.getElementById("studio-student-degree-line").innerText = 
    `${currentUser.degree || 'Degree Program'} • ${currentUser.department || 'Department'} • ${currentUser.institution || 'Institution'}`;

  const assessmentSummary = document.getElementById("studio-skills-summary");
  if (assessmentSummary) {
    const assessment = currentUser.skill_assessment || {};
    assessmentSummary.innerText = currentUser.skill_assessment_completed
      ? `Assessment complete · ${assessment.score_percent || 0}% overall · ${(assessment.topics || []).join(", ")}`
      : "Skill assessment required before submitting project ideas.";
  }

  loadUserIdeas();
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
  status.classList.remove("text-rose-300");
  status.innerText = "Your project is being reviewed. This page will open the results when they are ready…";
  status.classList.remove("hidden");

  try {
    const res = await fetch("/api/project/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, domain, idea_text: ideaText })
    });

    const data = await res.json();
    if (data.success && data.project?.id) {
      window.location.href = `/project/${data.project.id}/review`;
      return;
    } else {
      status.innerText = data.error || "Could not submit this project idea. Please try again.";
      status.classList.add("text-rose-300");
    }
  } catch (err) {
    console.error(err);
    status.innerText = "Network error. Check that the app is running, then try again.";
    status.classList.add("text-rose-300");
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove("opacity-50");
  }
}

function renderMentorResponse(evaluation, project) {
  const report = evaluation.feasibility_report;

  document.getElementById("studio-banner-text").innerText = evaluation.welcome_banner || "Let's start working on it!";
  
  const verdictBadge = document.getElementById("studio-verdict-badge");
  verdictBadge.innerText = evaluation.feasibility_verdict || "Evaluated";

  document.getElementById("studio-response-title").innerText = project.title;

activeTimelineProjectId = project.id || null;
const timelineButton = document.getElementById("studio-generate-timeline");
timelineButton.disabled = !activeTimelineProjectId;
timelineButton.innerText = activeTimelineProjectId
  ? "Open Project Timeline"
  : "Submit this project to create a timeline";

document.getElementById("studio-response-domain").innerText =
  `Academic Discipline: ${project.domain}`;
document.getElementById("studio-response-score").innerText =
  `${evaluation.feasibility_score}%`;
document.getElementById("studio-response-problem").innerText =
  report.problem_formulation || project.raw_description;
  // Matched Skills
  const matchedContainer = document.getElementById("studio-matched-skills");
  matchedContainer.innerHTML = "";
  if (report.matched_skills && report.matched_skills.length > 0) {
    report.matched_skills.forEach(s => {
      const chip = document.createElement("span");
      chip.className = "px-2 py-0.5 rounded text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20";
      chip.innerText = s;
      matchedContainer.appendChild(chip);
    });
  } else {
    matchedContainer.innerHTML = `<span class="text-[11px] text-slate-500">No assessed skill match for this project yet.</span>`;
  }

  // Recommended Skills to learn
  const recContainer = document.getElementById("studio-recommended-skills");
  recContainer.innerHTML = "";
  if (report.recommended_skills_to_learn && report.recommended_skills_to_learn.length > 0) {
    report.recommended_skills_to_learn.forEach(s => {
      const chip = document.createElement("span");
      chip.className = "px-2 py-0.5 rounded text-[11px] bg-amber-500/10 text-amber-300 border border-amber-500/20";
      chip.innerText = s;
      recContainer.appendChild(chip);
    });
  } else {
    recContainer.innerHTML = `<span class="text-[11px] text-slate-500">Testing & Benchmarking recommended.</span>`;
  }

  // Constraints
  const constContainer = document.getElementById("studio-response-constraints");
  constContainer.innerHTML = "";
  (report.key_assumptions_and_constraints || []).forEach(c => {
    const li = document.createElement("li");
    li.innerText = c;
    constContainer.appendChild(li);
  });

  // Action Items
  const actContainer = document.getElementById("studio-response-actions");
  actContainer.innerHTML = "";
  (report.immediate_action_items || []).forEach((item, idx) => {
    const div = document.createElement("div");
    div.className = "flex items-start space-x-2.5 p-2.5 rounded-xl bg-surface-input border border-surface-border text-xs text-slate-300";
    div.innerHTML = `
      <span class="w-5 h-5 rounded-md bg-brand-500/20 text-brand-300 font-mono text-[10px] flex items-center justify-center shrink-0 mt-0.5">${idx+1}</span>
      <span class="leading-relaxed">${item}</span>
    `;
    actContainer.appendChild(div);
  });

  document.getElementById("studio-mentor-card").classList.remove("hidden");
  document.getElementById("studio-mentor-card").scrollIntoView({ behavior: "smooth" });
}

function openProjectTimeline() {
  if (!activeTimelineProjectId) return;

  window.location.href = `/project/${activeTimelineProjectId}/timeline`;
}

// Load Student's Submitted Ideas
async function loadUserIdeas() {
  try {
    const res = await fetch("/api/project/my-ideas");
    const data = await res.json();
    if (data.success) {
      const countEl = document.getElementById("studio-ideas-count");
      const listEl = document.getElementById("studio-ideas-list");
      if (countEl) countEl.innerText = data.ideas.length;
      if (!listEl) return;

      listEl.replaceChildren();
      if (data.ideas.length === 0) {
        const empty = document.createElement("div");
        empty.className = "text-center py-6 text-xs text-slate-500";
        empty.innerText = "You haven't submitted any ideas yet. Start with the form beside this list.";
        listEl.appendChild(empty);
        return;
      }

      data.ideas.forEach(idea => {
        const item = document.createElement("a");
        item.href = `/project/${idea.id}/review`;
        item.className = "block p-3 rounded-xl bg-surface-input/70 border border-surface-border hover:border-brand-500/50 hover:bg-surface-input transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500";

        const heading = document.createElement("div");
        heading.className = "flex items-start justify-between gap-2";
        const title = document.createElement("h4");
        title.className = "text-xs font-semibold text-white leading-snug break-words";
        title.innerText = idea.title;
        const score = document.createElement("span");
        score.className = "shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-300 font-bold";
        score.innerText = `${idea.feasibility_score}%`;
        heading.append(title, score);

        const description = document.createElement("p");
        description.className = "text-[11px] text-slate-400 line-clamp-2 mt-2";
        description.innerText = idea.raw_description;
        const meta = document.createElement("p");
        meta.className = "text-[10px] text-slate-500 mt-2";
        meta.innerText = `${idea.domain} · ${idea.created_at}`;
        const open = document.createElement("span");
        open.className = "mt-2 block text-[10px] font-semibold text-brand-200";
        open.innerText = "Open latest results →";

        item.append(heading, description, meta, open);
        listEl.appendChild(item);
      });
    }
  } catch (err) {
    console.error(err);
  }
}

// Edit Profile Modal inside Studio
function openProfileModal() {
  if (!currentUser) return;

  document.getElementById("edit-prof-name").value = currentUser.name || "";
  document.getElementById("edit-prof-degree").value = currentUser.degree || "";
  document.getElementById("edit-prof-dept").value = currentUser.department || "";
  document.getElementById("edit-prof-semester").value = currentUser.semester || "";
  document.getElementById("edit-prof-roll").value = currentUser.roll_number || "";
  document.getElementById("edit-prof-achievements").value = currentUser.achievements || "";

  document.getElementById("profile-modal").classList.remove("hidden");
}

function closeProfileModal() {
  document.getElementById("profile-modal").classList.add("hidden");
}

async function handleEditProfileSubmit(e) {
  e.preventDefault();

  const payload = {
    name: document.getElementById("edit-prof-name").value.trim(),
    degree: document.getElementById("edit-prof-degree").value.trim(),
    department: document.getElementById("edit-prof-dept").value.trim(),
    semester: document.getElementById("edit-prof-semester").value.trim(),
    roll_number: document.getElementById("edit-prof-roll").value.trim(),
    achievements: document.getElementById("edit-prof-achievements").value.trim(),
    interests: currentUser.interests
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
      closeProfileModal();
      renderApplicationView();
      alert("Academic Profile updated!");
    }
  } catch (err) {
    console.error(err);
    alert("Failed to update profile.");
  }
}

// --- Faculty Supervision Logic ---
async function loadFacultyData() {
  try {
    const res = await fetch("/api/faculty/overview");
    const data = await res.json();
    if (data.success) {
      document.getElementById("fac-stat-total").innerText = data.metrics.total_projects;
      document.getElementById("fac-stat-students").innerText = data.metrics.total_students;
      document.getElementById("fac-stat-avg-feasibility").innerText = `${data.metrics.average_feasibility}%`;
      document.getElementById("fac-stat-ready").innerText = data.metrics.ready_for_phase2;

      const tbody = document.getElementById("fac-proposals-tbody");
      tbody.innerHTML = "";
      if (data.recent_projects.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-6 text-center text-slate-500">No student proposals submitted yet.</td></tr>`;
        return;
      }

      data.recent_projects.forEach(p => {
        const tr = document.createElement("tr");
        tr.className = "hover:bg-slate-800/40 transition-all";
        tr.innerHTML = `
          <td class="px-5 py-3 font-medium">
            <div class="text-white font-semibold">${p.student_name}</div>
            <div class="text-[10px] text-slate-400 font-mono">${p.student_roll || "ID"} • ${p.student_dept || "Dept"}</div>
          </td>
          <td class="px-5 py-3">
            <div class="text-white font-medium truncate max-w-xs">${p.title}</div>
            <div class="text-[10px] text-teal-400">${p.domain}</div>
          </td>
          <td class="px-5 py-3 font-mono font-bold ${p.feasibility_score >= 80 ? 'text-teal-400' : 'text-amber-400'}">
            ${p.feasibility_score}%
          </td>
          <td class="px-5 py-3">
            <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Feasibility Reviewed
            </span>
          </td>
          <td class="px-5 py-3 text-slate-400 text-[11px]">
            ${p.created_at}
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
  } catch (err) {
    console.error(err);
  }
}
