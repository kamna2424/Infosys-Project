// Mentora - Application State
let currentUser = null;
let systemConfig = null;
let onboardSkills = [];
let onboardInterests = [];
let authMode = "login"; // 'login' or 'signup'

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

  // Custom skill input on enter
  const skillInput = document.getElementById("onboard-custom-skill");
  if (skillInput) {
    skillInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addOnboardSkill();
      }
    });
  }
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
    loadFacultyData();
  } else {
    // Student
    if (!currentUser.profile_completed) {
      // Step: Must complete profile first
      onboardingView.classList.remove("hidden");
      initOnboardingForm();
    } else {
      // Student Studio
      studentStudioView.classList.remove("hidden");
      initStudentStudio();
    }
  }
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

  onboardSkills = [...(currentUser.skills || [])];
  onboardInterests = [...(currentUser.interests || [])];

  renderOnboardSkillsChips();
  renderOnboardInterestsGrid();
}

function renderOnboardSkillsChips() {
  const bag = document.getElementById("onboard-skills-bag");
  if (!bag) return;
  bag.innerHTML = "";

  if (onboardSkills.length === 0) {
    bag.innerHTML = `<span class="text-xs text-slate-500 py-1">No skills selected yet. Click quick add or type above.</span>`;
    return;
  }

  onboardSkills.forEach(s => {
    const chip = document.createElement("div");
    chip.className = "skill-tag inline-flex items-center space-x-1.5 bg-brand-500/10 border border-brand-500/30 text-brand-300 px-2.5 py-1 rounded-lg text-xs font-medium";
    chip.innerHTML = `
      <span>${s}</span>
      <button type="button" onclick="removeOnboardSkill('${s}')" class="text-brand-400 hover:text-white">
        <i class="fa-solid fa-xmark text-[10px]"></i>
      </button>
    `;
    bag.appendChild(chip);
  });
}

function addOnboardSkill() {
  const input = document.getElementById("onboard-custom-skill");
  const val = input.value.trim();
  if (val && !onboardSkills.includes(val)) {
    onboardSkills.push(val);
    renderOnboardSkillsChips();
    input.value = "";
  }
}

function toggleOnboardPresetSkill(s) {
  if (!onboardSkills.includes(s)) {
    onboardSkills.push(s);
    renderOnboardSkillsChips();
  }
}

function removeOnboardSkill(s) {
  onboardSkills = onboardSkills.filter(item => item !== s);
  renderOnboardSkillsChips();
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

  try {
    const res = await fetch("/api/user/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data.user;
      renderApplicationView(); // Transitions directly to Studio!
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

  // Render skills chips on student card
  const skillsContainer = document.getElementById("studio-skills-summary");
  skillsContainer.innerHTML = "";
  if (currentUser.skills && currentUser.skills.length > 0) {
    currentUser.skills.forEach(s => {
      const chip = document.createElement("span");
      chip.className = "px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-500/10 text-brand-300 border border-brand-500/20";
      chip.innerText = s;
      skillsContainer.appendChild(chip);
    });
  } else {
    skillsContainer.innerHTML = `<span class="text-[10px] text-slate-500">No skills added yet. Click Update Profile.</span>`;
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

  // Show thinking state
  document.getElementById("studio-mentor-empty").classList.add("hidden");
  document.getElementById("studio-mentor-card").classList.add("hidden");
  document.getElementById("studio-mentor-thinking").classList.remove("hidden");

  const submitBtn = document.getElementById("btn-studio-submit-idea");
  submitBtn.disabled = true;
  submitBtn.classList.add("opacity-50");

  try {
    const res = await fetch("/api/project/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, domain, idea_text: ideaText })
    });

    const data = await res.json();
    if (data.success && data.evaluation) {
      renderMentorResponse(data.evaluation, data.project);
      await loadUserIdeas();
    } else {
      alert("Error reviewing idea: " + (data.error || "Unknown error"));
      document.getElementById("studio-mentor-empty").classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    alert("Network error communicating with the mentor.");
    document.getElementById("studio-mentor-empty").classList.remove("hidden");
  } finally {
    document.getElementById("studio-mentor-thinking").classList.add("hidden");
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
  document.getElementById("studio-response-domain").innerText = `Academic Discipline: ${project.domain}`;
  document.getElementById("studio-response-score").innerText = `${evaluation.feasibility_score}%`;
  document.getElementById("studio-response-problem").innerText = report.problem_formulation || project.raw_description;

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
    matchedContainer.innerHTML = `<span class="text-[11px] text-slate-500">None detected from profile.</span>`;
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
    renderTechnologyStack(
    evaluation.technology_stack_report ||
    project.technology_stack_report,
    evaluation.technology_stack_status
  );

  document.getElementById("studio-mentor-card").classList.remove("hidden");
  document.getElementById("studio-mentor-card").scrollIntoView({ behavior: "smooth" });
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

      listEl.innerHTML = "";
      if (data.ideas.length === 0) {
        listEl.innerHTML = `<div class="text-center py-6 text-xs text-slate-500">You haven't submitted any ideas yet. Write your first concept above!</div>`;
        return;
      }

      data.ideas.forEach(idea => {
        const item = document.createElement("div");
        item.className = "p-3 rounded-xl bg-surface-input/70 border border-surface-border hover:border-brand-500/40 transition-all cursor-pointer";
        item.onclick = () => {
          if (idea.feasibility_report) {
            renderMentorResponse({
              welcome_banner: "Let's start working on it!",
              feasibility_score: idea.feasibility_score,
              feasibility_verdict: idea.feasibility_report.feasibility_verdict || "Evaluated",
              feasibility_report: idea.feasibility_report
            }, idea);
          }
        };
        item.innerHTML = `
          <div class="flex items-center justify-between">
            <h5 class="text-xs font-semibold text-white truncate max-w-[200px]">${idea.title}</h5>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-400 font-bold">${idea.feasibility_score}%</span>
          </div>
          <p class="text-[11px] text-slate-400 truncate mt-1">${idea.raw_description}</p>
          <div class="flex items-center justify-between text-[10px] text-slate-500 mt-2">
            <span>${idea.domain}</span>
            <span>${idea.created_at}</span>
          </div>
        `;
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
    skills: currentUser.skills,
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

// --- Agent 3: Technology Stack Recommendation ---

function renderTechnologyStack(report, status) {
  const mentorCard = document.getElementById("studio-mentor-card");

  if (!mentorCard) return;

  // Remove previous technology stack results
  const previous = document.getElementById("studio-technology-stack");

  if (previous) previous.remove();

  const section = document.createElement("section");

  section.id = "studio-technology-stack";
  section.className =
    "mt-6 p-5 rounded-2xl bg-surface-card border border-surface-border space-y-5";

  // Safely render AI-generated content
  function addText(parent, tag, value, className) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = value || "";
    parent.appendChild(element);
    return element;
  }

  addText(
    section,
    "h3",
    "Technology Stack Recommendation",
    "text-lg font-bold text-teal-400 font-display"
  );

  addText(
    section,
    "p",
    "Agent 3 | Personalized AI-powered technology recommendations",
    "text-xs text-slate-400"
  );

  if (!report || !report.recommended_stack?.length) {
    addText(
      section,
      "p",
      status === "failed"
        ? "Technology recommendation could not be generated. Please try again later."
        : "No technology stack report is available for this project.",
      "text-sm text-amber-400"
    );

    mentorCard.appendChild(section);
    return;
  }

  addText(
    section,
    "p",
    report.project_summary,
    "text-sm text-slate-300 leading-relaxed"
  );

  // Project complexity
  addText(
    section,
    "p",
    "Estimated Complexity: " + report.estimated_complexity,
    "text-xs font-semibold text-amber-300"
  );

  // Recommended technologies
  const grid = document.createElement("div");

  grid.className = "grid grid-cols-1 sm:grid-cols-2 gap-3";

  report.recommended_stack.forEach(item => {
    const card = document.createElement("div");

    card.className =
      "p-4 rounded-xl bg-surface-input border border-surface-border space-y-2";

    addText(
      card, "p", item.component,
      "text-[11px] font-semibold text-teal-400 uppercase"
    );

    addText(
      card, "h4", item.technology,
      "text-base font-bold text-white"
    );

    addText(
      card, "p", item.reason,
      "text-xs text-slate-300 leading-relaxed"
    );

    addText(
      card, "p", "Difficulty: " + item.difficulty,
      "text-xs font-semibold " + (
        /beginner|easy|low/i.test(item.difficulty || "") ? "text-emerald-400" :
        /advanced|hard|high/i.test(item.difficulty || "") ? "text-rose-400" :
        "text-amber-300"
      )
    );

    if (item.alternatives?.length) {
      addText(
        card,
        "p",
        "Alternatives: " + item.alternatives.join(", "),
        "text-xs text-slate-400"
      );
    }

    grid.appendChild(card);
  });

  section.appendChild(grid);

  // Compact technical readiness cards
  const skillsGrid = document.createElement("div");
  skillsGrid.className = "grid grid-cols-1 md:grid-cols-2 gap-3";
  function addSkills(title, items, color, chipStyle) {
    const values = Array.isArray(items) ? items : [];
    const card = document.createElement("div");
    card.className = "p-4 rounded-xl bg-surface-input border border-surface-border space-y-3";
    addText(card, "h4", title + " (" + values.length + ")", "text-sm font-bold " + color);
    const chips = document.createElement("div");
    chips.className = "flex flex-wrap gap-2";
    values.forEach(value => addText(chips, "span", value,
      "px-2.5 py-1 rounded-lg border text-xs " + chipStyle));
    if (!values.length) addText(chips, "p", "None reported", "text-xs text-slate-400");
    card.appendChild(chips);
    skillsGrid.appendChild(card);
  }
  addText(section, "h3", "Technical Readiness", "text-base font-bold text-white");
  addSkills("Matched Skills", report.matched_skills, "text-emerald-400",
    "bg-emerald-500/10 border-emerald-500/20 text-emerald-300");
  addSkills("Skills to Learn", report.skill_gaps, "text-amber-400",
    "bg-amber-500/10 border-amber-500/20 text-amber-300");
  section.appendChild(skillsGrid);
  addText(section, "p", "Skill matches are based on your reported profile, not a proficiency assessment.", "text-xs text-slate-400");

  function addDetails(title, items) {
    const values = Array.isArray(items) ? items : (items ? [items] : []);
    const details = document.createElement("details");
    details.className = "p-4 rounded-xl bg-surface-input border border-surface-border";
    addText(details, "summary", title, "cursor-pointer text-sm font-semibold text-teal-300");
    const list = document.createElement("ul");
    list.className = "mt-3 pl-5 list-disc space-y-2 text-xs text-slate-300";
    values.forEach(value => addText(list, "li", value, "leading-relaxed"));
    if (!values.length) addText(list, "li", "No information reported.", "text-slate-400");
    details.appendChild(list);
    section.appendChild(details);
  }
  addDetails("Learning Resources", report.learning_resources);
  addDetails("Technology Compatibility", report.compatibility_notes);
  addDetails("Overall Recommendation Reasoning", report.overall_reasoning);

  mentorCard.appendChild(section);
}

