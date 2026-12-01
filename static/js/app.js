// ============================================================
// MENTORA - APPLICATION STATE
// ============================================================

let currentUser = null;
let systemConfig = null;
let onboardSkills = [];
let onboardInterests = [];
let authMode = "login";

// ============================================================
// ANIMATED FEASIBILITY SCORE RING
// ============================================================

function createFeasibilityScoreRing(value, size = "standard") {
    const numeric = Number(value);
    const score = Number.isFinite(numeric) ? Math.max(0, Math.min(100, numeric)) : 0;

    const wrapper = document.createElement("div");
    wrapper.className = `feasibility-score-ring ${size}`;
    wrapper.setAttribute("role", "img");
    wrapper.setAttribute("aria-label", `Feasibility score: ${Math.round(score)} percent`);
    wrapper.innerHTML = `
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <circle class="score-ring-track" cx="50" cy="50" r="43"></circle>
            <circle class="score-ring-value" cx="50" cy="50" r="43"></circle>
        </svg>
        <span class="score-ring-number">0%</span>
    `;

    const ring = wrapper.querySelector(".score-ring-value");
    const label = wrapper.querySelector(".score-ring-number");
    const circumference = 2 * Math.PI * 43;
    ring.style.strokeDasharray = `${circumference}`;
    ring.style.strokeDashoffset = `${circumference}`;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion ? 0 : 1250;
    const startTime = performance.now();

    function animate(now) {
        const progress = duration === 0 ? 1 : Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = score * eased;
        ring.style.strokeDashoffset = `${circumference * (1 - current / 100)}`;
        label.textContent = `${Math.round(current)}%`;

        if (progress < 1) requestAnimationFrame(animate);
        else label.textContent = `${Math.round(score)}%`;
    }

    requestAnimationFrame(animate);
    return wrapper;
}

function renderFeasibilityScoreRing(container, value, size = "standard") {
    if (!container) return;
    container.innerHTML = "";
    container.appendChild(createFeasibilityScoreRing(value, size));
}

// ============================================================
// INITIALIZATION
// ============================================================

document.addEventListener("DOMContentLoaded", async () => {
    await loadSystemConfig();
    await checkCurrentUser();

    // Project description character counter
    const descEl = document.getElementById("studio-idea-description");

    if (descEl) {
        descEl.addEventListener("input", (e) => {
            const counter = document.getElementById("studio-char-counter");

            if (counter) {
                counter.innerText = `${e.target.value.length} / 400 chars`;
            }
        });
    }

    // Custom skill input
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

// ============================================================
// SYSTEM CONFIGURATION
// ============================================================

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

    systemConfig.domains.forEach(domain => {
        const option = document.createElement("option");

        option.value = domain;
        option.innerText = domain;

        select.appendChild(option);
    });
}

// ============================================================
// AUTHENTICATION AND USER SESSION
// ============================================================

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

// ============================================================
// MAIN APPLICATION VIEW
// ============================================================

function renderApplicationView() {
    const landingView = document.getElementById("view-landing");
    const onboardingView = document.getElementById("view-onboarding");
    const studentStudioView = document.getElementById("view-student-studio");
    const facultyView = document.getElementById("view-faculty-workspace");

    const navLoggedOut = document.getElementById("nav-logged-out");
    const navLoggedIn = document.getElementById("nav-logged-in");

    // Hide all main views
    landingView?.classList.add("hidden");
    onboardingView?.classList.add("hidden");
    studentStudioView?.classList.add("hidden");
    facultyView?.classList.add("hidden");

    if (!currentUser) {
        landingView?.classList.remove("hidden");

        navLoggedOut?.classList.remove("hidden");
        navLoggedIn?.classList.add("hidden");

        return;
    }

    // Update navigation
    navLoggedOut?.classList.add("hidden");
    navLoggedIn?.classList.remove("hidden");

    const displayName = (currentUser.name || "User").split(" ")[0];

    const navName = document.getElementById("nav-user-display-name");
    const navAvatar = document.getElementById("nav-user-avatar");
    const navRole = document.getElementById("nav-user-role-badge");

    if (navName) navName.innerText = displayName;

    if (navAvatar) {
        navAvatar.innerText = (currentUser.name || "U").charAt(0).toUpperCase();
    }

    if (navRole) {
        navRole.innerText =
            currentUser.role === "faculty" ? "Faculty Advisor" : "Student";
    }

    // Faculty workspace
    if (currentUser.role === "faculty") {
        facultyView?.classList.remove("hidden");
        loadFacultyData();
        return;
    }

    // Student workspace
    if (!currentUser.profile_completed) {
        onboardingView?.classList.remove("hidden");
        initOnboardingForm();
    } else {
        studentStudioView?.classList.remove("hidden");
        initStudentStudio();
    }
}

// ============================================================
// AUTH MODAL
// ============================================================

function openAuthModal(mode = "login") {
    authMode = mode;

    switchAuthTab(mode);

    document.getElementById("auth-modal")?.classList.remove("hidden");
}

function closeAuthModal() {
    document.getElementById("auth-modal")?.classList.add("hidden");
}

function switchAuthTab(mode) {
    authMode = mode;

    const tabLogin = document.getElementById("auth-tab-login");
    const tabSignup = document.getElementById("auth-tab-signup");

    const nameBox = document.getElementById("auth-name-container");
    const roleBox = document.getElementById("auth-role-container");

    const title = document.getElementById("auth-modal-title");
    const submitBtn = document.getElementById("auth-submit-btn");

    if (
        !tabLogin ||
        !tabSignup ||
        !nameBox ||
        !roleBox ||
        !title ||
        !submitBtn
    ) return;

    if (mode === "login") {
        tabLogin.className =
            "flex-1 py-2 rounded-lg text-white bg-brand-600 transition-all";

        tabSignup.className =
            "flex-1 py-2 rounded-lg text-slate-400 hover:text-white transition-all";

        nameBox.classList.add("hidden");
        roleBox.classList.add("hidden");

        title.innerText = "Sign In to Mentora";
        submitBtn.innerText = "Sign In";

    } else {
        tabSignup.className =
            "flex-1 py-2 rounded-lg text-white bg-brand-600 transition-all";

        tabLogin.className =
            "flex-1 py-2 rounded-lg text-slate-400 hover:text-white transition-all";

        nameBox.classList.remove("hidden");
        roleBox.classList.remove("hidden");

        title.innerText = "Create Your Account";
        submitBtn.innerText = "Create Account";
    }
}

function handleRoleRadioChange() {
    const selectedRole = document.querySelector(
        'input[name="auth-role"]:checked'
    );

    if (!selectedRole) return;

    const labelStudent = document.getElementById("role-label-student");
    const labelFaculty = document.getElementById("role-label-faculty");

    if (!labelStudent || !labelFaculty) return;

    if (selectedRole.value === "student") {
        labelStudent.className =
            "flex items-center space-x-2 p-2.5 rounded-xl border border-brand-500/40 bg-brand-500/10 text-white cursor-pointer";

        labelFaculty.className =
            "flex items-center space-x-2 p-2.5 rounded-xl border border-surface-border bg-surface-input text-slate-400 cursor-pointer";

    } else {
        labelFaculty.className =
            "flex items-center space-x-2 p-2.5 rounded-xl border border-brand-500/40 bg-brand-500/10 text-white cursor-pointer";

        labelStudent.className =
            "flex items-center space-x-2 p-2.5 rounded-xl border border-surface-border bg-surface-input text-slate-400 cursor-pointer";
    }
}

// ============================================================
// LOGIN AND REGISTRATION
// ============================================================

async function handleAuthSubmit(e) {
    e.preventDefault();

    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value.trim();

    if (authMode === "login") {
        try {
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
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

        const selectedRole = document.querySelector(
            'input[name="auth-role"]:checked'
        );

        if (!selectedRole) {
            alert("Please select an account role.");
            return;
        }

        const role = selectedRole.value;

        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    email,
                    password,
                    role
                })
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

// ============================================================
// LOGOUT
// ============================================================

async function handleLogout() {
    try {
        await fetch("/api/auth/logout", {
            method: "POST"
        });

        currentUser = null;

        renderApplicationView();

    } catch (err) {
        console.error(err);
        alert("Unable to logout. Please try again.");
    }
}

// ============================================================
// STUDENT ONBOARDING
// ============================================================

function initOnboardingForm() {
    if (!currentUser) return;

    document.getElementById("onboard-name").value =
        currentUser.name || "";

    document.getElementById("onboard-degree").value =
        currentUser.degree || "";

    document.getElementById("onboard-dept").value =
        currentUser.department || "";

    document.getElementById("onboard-semester").value =
        currentUser.semester || "";

    document.getElementById("onboard-roll").value =
        currentUser.roll_number || "";

    document.getElementById("onboard-achievements").value =
        currentUser.achievements || "";

    onboardSkills = [...(currentUser.skills || [])];

    onboardInterests = [...(currentUser.interests || [])];

    renderOnboardSkillsChips();
    renderOnboardInterestsGrid();
}

// ============================================================
// ONBOARDING SKILLS
// ============================================================

function renderOnboardSkillsChips() {
    const bag = document.getElementById("onboard-skills-bag");

    if (!bag) return;

    bag.innerHTML = "";

    if (onboardSkills.length === 0) {
        bag.innerHTML = `
            <span class="text-xs text-slate-500 py-1">
                No skills selected yet. Click quick add or type above.
            </span>
        `;

        return;
    }

    onboardSkills.forEach(skill => {
        const chip = document.createElement("div");

        chip.className =
            "skill-tag inline-flex items-center space-x-1.5 bg-brand-500/10 border border-brand-500/30 text-brand-300 px-2.5 py-1 rounded-lg text-xs font-medium";

        const label = document.createElement("span");
        label.innerText = skill;

        const button = document.createElement("button");

        button.type = "button";
        button.className = "text-brand-400 hover:text-white";
        button.innerHTML = '<i class="fa-solid fa-xmark text-[10px]"></i>';

        button.addEventListener("click", () => {
            removeOnboardSkill(skill);
        });

        chip.appendChild(label);
        chip.appendChild(button);

        bag.appendChild(chip);
    });
}

function addOnboardSkill() {
    const input = document.getElementById("onboard-custom-skill");

    if (!input) return;

    const value = input.value.trim();

    if (value && !onboardSkills.includes(value)) {
        onboardSkills.push(value);

        renderOnboardSkillsChips();

        input.value = "";
    }
}

function toggleOnboardPresetSkill(skill) {
    if (!onboardSkills.includes(skill)) {
        onboardSkills.push(skill);
        renderOnboardSkillsChips();
    }
}

function removeOnboardSkill(skill) {
    onboardSkills = onboardSkills.filter(
        item => item !== skill
    );

    renderOnboardSkillsChips();
}

// ============================================================
// ONBOARDING INTERESTS
// ============================================================

function renderOnboardInterestsGrid() {
    const grid = document.getElementById("onboard-interests-grid");

    if (!grid || !systemConfig || !systemConfig.domains) return;

    grid.innerHTML = "";

    systemConfig.domains.forEach(domain => {
        const isChecked = onboardInterests.includes(domain);

        const label = document.createElement("label");

        label.className = `
            flex items-center space-x-2 p-2.5 rounded-xl border
            transition-all cursor-pointer
            ${
                isChecked
                    ? "bg-brand-500/15 border-brand-500/40 text-brand-200"
                    : "bg-surface-input border-surface-border text-slate-400 hover:border-slate-700"
            }
        `;

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.value = domain;
        checkbox.checked = isChecked;

        checkbox.className =
            "rounded border-slate-700 text-brand-500 focus:ring-0";

        checkbox.addEventListener("change", () => {
            toggleOnboardInterest(domain);
        });

        const span = document.createElement("span");

        span.className = "truncate text-[11px] font-medium";
        span.innerText = domain;

        label.appendChild(checkbox);
        label.appendChild(span);

        grid.appendChild(label);
    });
}

function toggleOnboardInterest(domain) {
    if (onboardInterests.includes(domain)) {
        onboardInterests = onboardInterests.filter(
            item => item !== domain
        );
    } else {
        onboardInterests.push(domain);
    }

    renderOnboardInterestsGrid();
}

// ============================================================
// SAVE ONBOARDING PROFILE
// ============================================================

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
            headers: {
                "Content-Type": "application/json"
            },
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

// ============================================================
// STUDENT DASHBOARD INITIALIZATION
// ============================================================

function initStudentStudio() {
    if (!currentUser) return;

    const studentName = currentUser.name || "Student";

    const nameEl = document.getElementById("studio-student-name");
    const degreeLine = document.getElementById(
        "studio-student-degree-line"
    );

    if (nameEl) {
        nameEl.innerText = studentName;
    }

    if (degreeLine) {
        degreeLine.innerText =
            `${currentUser.degree || "Degree Program"} • ` +
            `${currentUser.department || "Department"} • ` +
            `${currentUser.roll_number || "Student"}`;
    }

    renderStudentProfile();
    renderStudentSkills();

    // Dashboard heading
    setStudentSectionHeading("Dashboard");

    // Default dashboard section
    switchStudentSection("dashboard");

    // Load project data
    loadUserIdeas();
}

// ============================================================
// STUDENT PROFILE RENDERING
// ============================================================

function renderStudentProfile() {
    if (!currentUser) return;

    const sidebarName = document.getElementById("sidebar-student-name");

    const profileFields = {
        "profile-display-name": currentUser.name,
        "profile-degree": currentUser.degree,
        "profile-department": currentUser.department,
        "profile-semester": currentUser.semester,
        "profile-institution": currentUser.institution,
        "profile-roll-number": currentUser.roll_number,
        "profile-about-me": currentUser.about_me,
        "profile-achievements": currentUser.achievements
    };

    if (sidebarName) {
        sidebarName.innerText = currentUser.name || "Student";
    }

    Object.entries(profileFields).forEach(([id, value]) => {
        const element = document.getElementById(id);

        if (element) {
            element.innerText = value || "Not provided";
        }
    });

    const sidebarAvatar = document.getElementById("sidebar-user-avatar");

    if (sidebarAvatar) {
        sidebarAvatar.innerText =
            (currentUser.name || "S").charAt(0).toUpperCase();
    }

    const semester = document.getElementById("dashboard-semester");

    if (semester) {
        semester.innerText = currentUser.semester || "—";
    }

    const degreeShort = document.getElementById("dashboard-degree-short");

    if (degreeShort) {
        degreeShort.innerText =
            currentUser.degree || "Your study program";
    }
}

// ============================================================
// STUDENT SKILLS RENDERING
// ============================================================

function renderStudentSkills() {
    if (!currentUser) return;

    const skills = currentUser.skills || [];

    const skillCount = document.getElementById("dashboard-skill-count");

    if (skillCount) {
        skillCount.innerText = skills.length;
    }

    const skillsContainer = document.getElementById(
        "studio-skills-summary"
    );

    if (skillsContainer) {
        skillsContainer.innerHTML = "";

        if (skills.length > 0) {
            skills.forEach(skill => {
                const chip = document.createElement("span");

                chip.className =
                    "px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-500/10 text-brand-300 border border-brand-500/20";

                chip.innerText = skill;

                skillsContainer.appendChild(chip);
            });

        } else {
            skillsContainer.innerHTML = `
                <span class="text-[10px] text-slate-500">
                    No skills added yet. Click Update Profile.
                </span>
            `;
        }
    }

    const skillsList = document.getElementById("student-skills-list");

    if (skillsList) {
        skillsList.innerHTML = "";

        if (skills.length === 0) {
            skillsList.innerHTML = `
                <p class="text-sm text-slate-400">
                    No skills added yet.
                </p>
            `;
        } else {
            skills.forEach(skill => {
                const item = document.createElement("span");

                item.className = "student-skill-chip";

                item.innerText = skill;

                skillsList.appendChild(item);
            });
        }
    }
}

// ============================================================
// STUDENT DASHBOARD STATISTICS
// ============================================================

function updateStudentDashboard(ideas = []) {
    const projectCount = document.getElementById(
        "dashboard-project-count"
    );

    const skillCount = document.getElementById(
        "dashboard-skill-count"
    );

    const assessmentStatus = document.getElementById(
        "dashboard-assessment-status"
    );

    const progress = document.getElementById(
        "dashboard-progress"
    );

    if (projectCount) {
        projectCount.innerText = ideas.length;
    }

    if (skillCount) {
        skillCount.innerText =
            (currentUser?.skills || []).length;
    }

    if (assessmentStatus) {
        assessmentStatus.innerText = "Pending";
    }

    if (progress) {
        progress.innerText = "0%";
    }

    // Recent projects
    const recentContainer = document.getElementById(
        "dashboard-recent-projects"
    );

    if (!recentContainer) return;

    recentContainer.innerHTML = "";

    if (ideas.length === 0) {
        recentContainer.innerHTML = `
            <div class="text-center py-6 text-sm text-slate-400">
                No projects yet. Start by submitting your first idea.
            </div>
        `;

        return;
    }

    ideas.slice(0, 3).forEach(idea => {
        const item = document.createElement("div");

        item.className =
            "p-3 rounded-xl bg-surface-input/70 border border-surface-border";

        const title = document.createElement("h4");

        title.className = "text-sm font-semibold text-white";
        title.innerText = idea.title || "Untitled Project";

        const description = document.createElement("p");

        description.className =
            "text-xs text-slate-400 mt-1";

        description.innerText =
            idea.raw_description || "";

        const scoreRow = document.createElement("div");
        scoreRow.className = "recent-project-score-row";

        const scoreCaption = document.createElement("span");
        scoreCaption.className = "text-xs text-slate-400";
        scoreCaption.innerText = "Feasibility";

        const score = createFeasibilityScoreRing(idea.feasibility_score ?? 0, "compact");
        scoreRow.append(scoreCaption, score);

        item.appendChild(title);
        item.appendChild(description);
        item.appendChild(scoreRow);

        recentContainer.appendChild(item);
    });
}

// ============================================================
// STUDENT DASHBOARD NAVIGATION
// ============================================================

function switchStudentSection(sectionName) {
    const sections = document.querySelectorAll(".student-section");

    sections.forEach(section => {
        section.classList.add("hidden");
        section.classList.remove("active");
    });

    const navLinks = document.querySelectorAll(
        "[data-section]"
    );

    navLinks.forEach(link => {
        link.classList.remove("active");

        if (link.dataset.section === sectionName) {
            link.classList.add("active");
        }
    });

    const targetSection = document.getElementById(
        `student-section-${sectionName}`
    );

    if (targetSection) {
        targetSection.classList.remove("hidden");
        targetSection.classList.add("active");
    }

    const titles = {
        dashboard: "Dashboard",
        projects: "My Projects",
        "submit-idea": "Submit Project Idea",
        profile: "My Profile",
        skills: "Technical Skills",
        assessment: "Skill Assessment",
        blueprint: "Project Blueprint",
        timeline: "Project Timeline",
        mentor: "AI Mentor",
        documentation: "Documentation"
    };

    const pageTitle = titles[sectionName] || "Dashboard";
    setStudentSectionHeading(pageTitle);

    const welcomeHeading = document.getElementById("student-welcome-heading");
    const sectionHeading = document.getElementById("student-section-heading");
    const degreeLine = document.getElementById("studio-student-degree-line");
    const isMainDashboard = sectionName === "dashboard";

    welcomeHeading?.classList.toggle("hidden", !isMainDashboard);
    sectionHeading?.classList.toggle("hidden", isMainDashboard);
    degreeLine?.classList.toggle("hidden", !isMainDashboard);

    const currentPage = document.getElementById(
        "student-current-page"
    );

    if (currentPage) {
        currentPage.innerText =
            titles[sectionName] || "Dashboard";
    }

    // Close mobile sidebar after navigation
    toggleStudentSidebar(false);

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// ============================================================
// STUDENT SECTION HEADING
// ============================================================

function setStudentSectionHeading(title) {
    const heading = document.getElementById(
        "student-section-heading"
    );

    if (heading) {
        heading.innerText = title;
    }
}

// ============================================================
// MOBILE SIDEBAR
// ============================================================

function toggleStudentSidebar(forceOpen) {
    const sidebar = document.getElementById("student-sidebar");

    const backdrop = document.getElementById(
        "student-sidebar-backdrop"
    );

    if (!sidebar || !backdrop) return;

    const shouldOpen =
        typeof forceOpen === "boolean"
            ? forceOpen
            : !sidebar.classList.contains("is-open");

    sidebar.classList.toggle("is-open", shouldOpen);

    backdrop.classList.toggle("is-visible", shouldOpen);
}

// ============================================================
// STUDENT NOTIFICATION
// ============================================================

function showStudentNotice(message) {
    let notice = document.getElementById(
        "student-dashboard-notice"
    );

    if (!notice) {
        notice = document.createElement("div");

        notice.id = "student-dashboard-notice";
        notice.className = "student-dashboard-notice";

        document.body.appendChild(notice);
    }

    notice.innerText = message;

    notice.classList.add("visible");

    window.clearTimeout(showStudentNotice.timeout);

    showStudentNotice.timeout = window.setTimeout(() => {
        notice.classList.remove("visible");
    }, 2800);
}

// ============================================================
// PROJECT FORM PRESETS
// ============================================================

function loadStudioPreset(presetId) {
    const titleInput = document.getElementById(
        "studio-idea-title"
    );

    const domainSelect = document.getElementById(
        "studio-idea-domain"
    );

    const descInput = document.getElementById(
        "studio-idea-description"
    );

    if (!titleInput || !domainSelect || !descInput) return;

    if (presetId === 1) {
        titleInput.value =
            "Edge Computer Vision Smart Attendance & Engagement Tracker";

        domainSelect.value =
            "Computer Vision & Deep Learning";

        descInput.value =
            "We propose an automated attendance and student lecture engagement monitoring system using edge computer vision cameras. It detects faces with YOLO, tracks attentiveness through head pose, and logs attendance directly into the college database.";

    } else if (presetId === 2) {
        titleInput.value =
            "JurisAI - Campus Policy RAG Assistant";

        domainSelect.value =
            "Natural Language Processing & LLMs";

        descInput.value =
            "We want to build a Retrieval-Augmented Generation (RAG) assistant for university students to query academic bylaws, grading rules, and grievance procedures. It indexes PDFs with ChromaDB and answers queries with strict citations.";

    } else if (presetId === 3) {
        titleInput.value =
            "Smart Microgrid Fault Predictor with IoT Edge Nodes";

        domainSelect.value =
            "Internet of Things (IoT) & Embedded Systems";

        descInput.value =
            "We aim to construct an intelligent campus microgrid monitor using ESP32 edge sensors measuring harmonic distortion and voltage fluctuations. An onboard lightweight ML model predicts transformer overload before failures occur.";
    }

    descInput.dispatchEvent(new Event("input"));
}

// ============================================================
// PROJECT IDEA SUBMISSION
// ============================================================

async function handleStudioIdeaSubmit(e) {
    e.preventDefault();

    const title = document.getElementById(
        "studio-idea-title"
    ).value.trim();

    const domain = document.getElementById(
        "studio-idea-domain"
    ).value;

    const ideaText = document.getElementById(
        "studio-idea-description"
    ).value.trim();

    const projectConstraints = {
        available_duration: document.getElementById("studio-constraint-duration")?.value.trim() || "",
        weekly_hours: document.getElementById("studio-constraint-weekly-hours")?.value.trim() || "",
        budget_inr: document.getElementById("studio-constraint-budget")?.value.trim() || "",
        hardware: document.getElementById("studio-constraint-hardware")?.value.trim() || "",
        additional_constraints: document.getElementById("studio-constraint-additional")?.value.trim() || ""
    };

    if (!ideaText) {
        alert("Please enter your project description.");
        return;
    }

    const emptyState = document.getElementById(
        "studio-mentor-empty"
    );

    const mentorCard = document.getElementById(
        "studio-mentor-card"
    );

    const thinking = document.getElementById(
        "studio-mentor-thinking"
    );

    const submitBtn = document.getElementById(
        "btn-studio-submit-idea"
    );

    emptyState?.classList.add("hidden");
    mentorCard?.classList.add("hidden");
    thinking?.classList.remove("hidden");

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add("opacity-50");
    }

    try {
        const res = await fetch("/api/project/submit", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                title,
                domain,
                idea_text: ideaText,
                project_constraints: projectConstraints
            })
        });

        const data = await res.json();

        if (data.success && data.evaluation) {
            switchStudentSection("mentor");

            renderMentorResponse(
                data.evaluation,
                data.project
            );

            await loadUserIdeas();

        } else {
            alert(
                "Error reviewing idea: " +
                (data.error || "Unknown error")
            );

            emptyState?.classList.remove("hidden");
        }

    } catch (err) {
        console.error(err);

        alert("Network error communicating with the mentor.");

        emptyState?.classList.remove("hidden");

    } finally {
        thinking?.classList.add("hidden");

        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove("opacity-50");
        }
    }
}

// ============================================================
// AI MENTOR RESPONSE
// ============================================================

function renderMentorResponse(evaluation, project) {
    if (!evaluation || !project) return;

    const report = evaluation.feasibility_report || {};

    const banner = document.getElementById(
        "studio-banner-text"
    );

    const verdictBadge = document.getElementById(
        "studio-verdict-badge"
    );

    const responseTitle = document.getElementById(
        "studio-response-title"
    );

    const responseDomain = document.getElementById(
        "studio-response-domain"
    );

    const responseScore = document.getElementById(
        "studio-response-score"
    );

    const responseProblem = document.getElementById(
        "studio-response-problem"
    );

    if (banner) {
        banner.innerText =
            evaluation.welcome_banner ||
            "Let's start working on it!";
    }

    if (verdictBadge) {
        verdictBadge.innerText =
            evaluation.feasibility_verdict || "Evaluated";
    }

    if (responseTitle) {
        responseTitle.innerText =
            project.title || "Untitled Project";
    }

    if (responseDomain) {
        responseDomain.innerText =
            `Academic Discipline: ${project.domain || "Not specified"}`;
    }

    if (responseScore) {
        renderFeasibilityScoreRing(responseScore, evaluation.feasibility_score ?? 0, "large");
    }

    if (responseProblem) {
        responseProblem.innerText =
            report.problem_formulation ||
            project.raw_description ||
            "No problem formulation available.";
    }

    // Matched skills
    const matchedContainer = document.getElementById(
        "studio-matched-skills"
    );

    if (matchedContainer) {
        matchedContainer.innerHTML = "";

        const matchedSkills = report.matched_skills || [];

        if (matchedSkills.length > 0) {
            matchedSkills.forEach(skill => {
                const chip = document.createElement("span");

                chip.className =
                    "px-2 py-0.5 rounded text-[11px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20";

                chip.innerText = skill;

                matchedContainer.appendChild(chip);
            });

        } else {
            matchedContainer.innerHTML = `
                <span class="text-[11px] text-slate-500">
                    None detected from profile.
                </span>
            `;
        }
    }

    // Recommended skills
    const recContainer = document.getElementById(
        "studio-recommended-skills"
    );

    if (recContainer) {
        recContainer.innerHTML = "";

        const recommendedSkills =
            report.recommended_skills_to_learn || [];

        if (recommendedSkills.length > 0) {
            recommendedSkills.forEach(skill => {
                const chip = document.createElement("span");

                chip.className =
                    "px-2 py-0.5 rounded text-[11px] bg-amber-500/10 text-amber-300 border border-amber-500/20";

                chip.innerText = skill;

                recContainer.appendChild(chip);
            });

        } else {
            recContainer.innerHTML = `
                <span class="text-[11px] text-slate-500">
                    Testing & Benchmarking recommended.
                </span>
            `;
        }
    }

    // Constraints
    const constContainer = document.getElementById(
        "studio-response-constraints"
    );

    if (constContainer) {
        constContainer.innerHTML = "";

        (report.key_assumptions_and_constraints || [])
            .forEach(constraint => {
                const li = document.createElement("li");

                li.innerText = constraint;

                constContainer.appendChild(li);
            });
    }

    // Action items
    const actContainer = document.getElementById(
        "studio-response-actions"
    );

    if (actContainer) {
        actContainer.innerHTML = "";

        (report.immediate_action_items || [])
            .forEach((item, index) => {
                const div = document.createElement("div");

                div.className =
                    "flex items-start space-x-2.5 p-2.5 rounded-xl bg-surface-input border border-surface-border text-xs text-slate-300";

                const number = document.createElement("span");

                number.className =
                    "w-5 h-5 rounded-md bg-brand-500/20 text-brand-300 font-mono text-[10px] flex items-center justify-center shrink-0 mt-0.5";

                number.innerText = index + 1;

                const text = document.createElement("span");

                text.className = "leading-relaxed";
                text.innerText = item;

                div.appendChild(number);
                div.appendChild(text);

                actContainer.appendChild(div);
            });
    }

    // Render the Scope Definition Agent output alongside the feasibility report.
    renderScopeDefinitionReport(
        evaluation.scope_definition_report || project.scope_definition_report || null
    );

    mentorCardShow();

    function mentorCardShow() {
        const card = document.getElementById(
            "studio-mentor-card"
        );

        if (card) {
            card.classList.remove("hidden");

            card.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }
}


// ============================================================
// SCOPE DEFINITION REPORT RENDERING
// ============================================================

function renderScopeDefinitionReport(scope) {
    const container = document.getElementById("studio-scope-report-content");
    const status = document.getElementById("studio-scope-status");

    if (!container) return;

    container.innerHTML = "";

    if (!scope || typeof scope !== "object") {
        if (status) {
            status.innerText = "Not available";
            status.className = "px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold";
        }

        const message = document.createElement("p");
        message.className = "text-sm text-slate-400";
        message.innerText = "A scope report is not available for this saved project. Submit a new project idea to generate one.";
        container.appendChild(message);
        return;
    }

    if (status) {
        status.innerText = "Completed";
        status.className = "px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold";
    }

    const addTextBlock = (title, value) => {
        if (!value) return;

        const section = document.createElement("section");
        section.className = "p-4 rounded-xl bg-surface-input border border-surface-border";

        const heading = document.createElement("h4");
        heading.className = "text-sm font-bold text-white mb-2";
        heading.innerText = title;

        const body = document.createElement("p");
        body.className = "text-sm text-slate-300 leading-relaxed whitespace-pre-line";
        body.innerText = value;

        section.append(heading, body);
        container.appendChild(section);
    };

    const addListSection = (title, items) => {
        if (!Array.isArray(items) || items.length === 0) return;

        const section = document.createElement("section");
        section.className = "p-4 rounded-xl bg-surface-input border border-surface-border";

        const heading = document.createElement("h4");
        heading.className = "text-sm font-bold text-white mb-3";
        heading.innerText = title;

        const list = document.createElement("ul");
        list.className = "space-y-2";

        items.forEach(item => {
            const li = document.createElement("li");
            li.className = "flex items-start gap-2 text-sm text-slate-300 leading-relaxed";

            const bullet = document.createElement("span");
            bullet.className = "text-teal-400 mt-0.5";
            bullet.innerText = "•";

            const text = document.createElement("span");
            text.innerText = typeof item === "string" ? item : JSON.stringify(item);

            li.append(bullet, text);
            list.appendChild(li);
        });

        section.append(heading, list);
        container.appendChild(section);
    };

    const addModuleSection = modules => {
        if (!Array.isArray(modules) || modules.length === 0) return;

        const section = document.createElement("section");
        section.className = "space-y-3";

        const heading = document.createElement("h4");
        heading.className = "text-sm font-bold text-white";
        heading.innerText = "Project Modules";
        section.appendChild(heading);

        modules.forEach(module => {
            const card = document.createElement("div");
            card.className = "p-4 rounded-xl bg-surface-input border border-surface-border";

            const name = document.createElement("h5");
            name.className = "text-sm font-semibold text-teal-300";
            name.innerText = module.module_name || "Project Module";

            const description = document.createElement("p");
            description.className = "text-sm text-slate-300 mt-2 leading-relaxed";
            description.innerText = module.description || "";

            card.append(name, description);

            if (Array.isArray(module.key_features) && module.key_features.length) {
                const features = document.createElement("ul");
                features.className = "mt-3 space-y-1";

                module.key_features.forEach(feature => {
                    const li = document.createElement("li");
                    li.className = "text-xs text-slate-400";
                    li.innerText = `• ${feature}`;
                    features.appendChild(li);
                });

                card.appendChild(features);
            }

            section.appendChild(card);
        });

        container.appendChild(section);
    };

    const addPrioritizationSection = items => {
        if (!Array.isArray(items) || items.length === 0) return;

        const section = document.createElement("section");
        section.className = "space-y-3";

        const heading = document.createElement("h4");
        heading.className = "text-sm font-bold text-white";
        heading.innerText = "Feature Prioritization";
        section.appendChild(heading);

        const grid = document.createElement("div");
        grid.className = "grid grid-cols-1 md:grid-cols-2 gap-3";

        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "p-4 rounded-xl bg-surface-input border border-surface-border";

            const feature = document.createElement("p");
            feature.className = "text-sm font-semibold text-white";
            feature.innerText = item.feature || "Feature";

            const priority = document.createElement("span");
            const priorityValue = item.priority || "Unspecified";
            const priorityClass = priorityValue === "Essential"
                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                : priorityValue === "Recommended"
                    ? "bg-blue-500/10 text-blue-300 border-blue-500/20"
                    : "bg-amber-500/10 text-amber-300 border-amber-500/20";
            priority.className = `inline-flex mt-2 px-2 py-1 rounded-md border text-[10px] font-bold ${priorityClass}`;
            priority.innerText = priorityValue;

            const rationale = document.createElement("p");
            rationale.className = "text-xs text-slate-400 mt-2 leading-relaxed";
            rationale.innerText = item.rationale || "";

            card.append(feature, priority, rationale);
            grid.appendChild(card);
        });

        section.appendChild(grid);
        container.appendChild(section);
    };

    addTextBlock("Problem Statement", scope.problem_statement);
    addTextBlock("Project Aim", scope.project_aim);
    addListSection("Project Objectives", scope.project_objectives);
    addListSection("Included Features", scope.included_features);
    addListSection("Excluded Features", scope.excluded_features);
    addListSection("Minimum Viable Product (MVP)", scope.mvp_features);
    addPrioritizationSection(scope.feature_prioritization);
    addListSection("Functional Requirements", scope.functional_requirements);
    addListSection("Non-Functional Requirements", scope.non_functional_requirements);
    addModuleSection(scope.project_modules);
    addListSection("Future Enhancements", scope.future_enhancements);
    addListSection("Technical Dependencies", scope.technical_dependencies);
    addListSection("Project Deliverables", scope.project_deliverables);
    addListSection("Assumptions & Constraints", scope.assumptions_and_constraints);
}

// ============================================================
// LOAD STUDENT PROJECTS
// ============================================================

async function loadUserIdeas() {
    try {
        const res = await fetch("/api/project/my-ideas");

        const data = await res.json();

        if (!data.success) return;

        const ideas = data.ideas || [];

        updateStudentDashboard(ideas);

        const countEl = document.getElementById(
            "studio-ideas-count"
        );

        const listEl = document.getElementById(
            "studio-ideas-list"
        );

        if (countEl) {
            countEl.innerText = ideas.length;
        }

        if (!listEl) return;

        listEl.innerHTML = "";

        if (ideas.length === 0) {
            listEl.innerHTML = `
                <div class="text-center py-6 text-xs text-slate-500">
                    You haven't submitted any ideas yet.
                    Write your first concept above!
                </div>
            `;

            return;
        }

        ideas.forEach(idea => {
            const item = document.createElement("div");

            item.className =
                "p-3 rounded-xl bg-surface-input/70 border border-surface-border hover:border-brand-500/40 transition-all cursor-pointer";

            item.addEventListener("click", () => {
                if (idea.feasibility_report) {
                    switchStudentSection("mentor");

                    renderMentorResponse({
                        welcome_banner: "Let's start working on it!",
                        feasibility_score: idea.feasibility_score,
                        feasibility_verdict:
                            idea.feasibility_report.feasibility_verdict ||
                            "Evaluated",
                        feasibility_report: idea.feasibility_report
                    }, idea);
                }
            });

            const topRow = document.createElement("div");

            topRow.className =
                "flex items-center justify-between";

            const heading = document.createElement("h5");

            heading.className =
                "text-xs font-semibold text-white truncate max-w-[200px]";

            heading.innerText = idea.title || "Untitled Project";

            const score = createFeasibilityScoreRing(idea.feasibility_score ?? 0, "compact");

            topRow.appendChild(heading);
            topRow.appendChild(score);

            const description = document.createElement("p");

            description.className =
                "text-[11px] text-slate-400 truncate mt-1";

            description.innerText =
                idea.raw_description || "";

            const bottomRow = document.createElement("div");

            bottomRow.className =
                "flex items-center justify-between text-[10px] text-slate-500 mt-2";

            const domain = document.createElement("span");

            domain.innerText = idea.domain || "";

            const date = document.createElement("span");

            date.innerText = idea.created_at || "";

            bottomRow.appendChild(domain);
            bottomRow.appendChild(date);

            item.appendChild(topRow);
            item.appendChild(description);
            item.appendChild(bottomRow);

            listEl.appendChild(item);
        });

    } catch (err) {
        console.error("Failed to load projects:", err);
    }
}

// ============================================================
// EDIT PROFILE MODAL
// ============================================================

function openProfileModal() {
    if (!currentUser) return;

    const fields = {
        "edit-prof-name": currentUser.name,
        "edit-prof-degree": currentUser.degree,
        "edit-prof-dept": currentUser.department,
        "edit-prof-semester": currentUser.semester,
        "edit-prof-institution": currentUser.institution,
        "edit-prof-roll": currentUser.roll_number,
        "edit-prof-about": currentUser.about_me,
        "edit-prof-achievements": currentUser.achievements
    };

    Object.entries(fields).forEach(([id, value]) => {
        const input = document.getElementById(id);
        if (input) input.value = value || "";
    });

    const modal = document.getElementById("profile-modal");
    modal?.classList.remove("hidden");
    modal?.classList.add("flex");
}

function closeProfileModal() {
    const modal = document.getElementById("profile-modal");
    modal?.classList.add("hidden");
    modal?.classList.remove("flex");
}

async function handleEditProfileSubmit(e) {
    e.preventDefault();

    // Only personal / academic fields are sent from this form.
    const payload = {
        name: document.getElementById("edit-prof-name").value.trim(),
        degree: document.getElementById("edit-prof-degree").value.trim(),
        department: document.getElementById("edit-prof-dept").value.trim(),
        semester: document.getElementById("edit-prof-semester").value.trim(),
        institution: document.getElementById("edit-prof-institution").value.trim(),
        roll_number: document.getElementById("edit-prof-roll").value.trim(),
        about_me: document.getElementById("edit-prof-about").value.trim(),
        achievements: document.getElementById("edit-prof-achievements").value.trim()
    };

    try {
        const res = await fetch("/api/user/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            alert(data.error || "Failed to update profile.");
            return;
        }

        currentUser = data.user;
        closeProfileModal();
        renderStudentProfile();
        showStudentNotice("Academic profile updated successfully.");
    } catch (err) {
        console.error("Profile update failed:", err);
        alert("Unable to update your profile. Please try again.");
    }
}

// ============================================================
// TECHNICAL SKILLS EDITOR
// Updates only the skills field; profile details remain untouched.
// ============================================================

const MENTORA_SKILL_OPTIONS = [
    "Python", "Java", "C", "C++", "JavaScript", "TypeScript", "HTML", "CSS",
    "React", "Next.js", "Node.js", "Flask", "Django", "FastAPI",
    "SQL", "MySQL", "PostgreSQL", "MongoDB", "SQLite",
    "Data Structures", "Algorithms", "Object-Oriented Programming",
    "Machine Learning", "Deep Learning", "Artificial Intelligence",
    "Data Science", "Data Analysis", "Pandas", "NumPy", "Scikit-learn",
    "TensorFlow", "PyTorch", "Keras", "Natural Language Processing (NLP)",
    "Computer Vision", "Generative AI", "Large Language Models (LLMs)",
    "Prompt Engineering", "LangChain", "RAG", "Agentic AI",
    "Git", "GitHub", "Docker", "Linux", "REST APIs",
    "AWS", "Microsoft Azure", "Google Cloud", "Firebase", "Supabase",
    "Power BI", "Tableau", "Excel", "Statistics", "Probability",
    "UI/UX Design", "Figma", "Cybersecurity", "IoT", "Arduino"
];

let selectedTechnicalSkills = [];

function openSkillsModal() {
    if (!currentUser) return;
    selectedTechnicalSkills = [...(currentUser.skills || [])];

    const search = document.getElementById("edit-prof-skills-search");
    if (search) search.value = "";

    renderSkillsEditorPreview();
    renderSkillSuggestions("");

    const modal = document.getElementById("skills-modal");
    modal?.classList.remove("hidden");
    modal?.classList.add("flex");
    setTimeout(() => search?.focus(), 80);
}

function closeSkillsModal() {
    const modal = document.getElementById("skills-modal");
    modal?.classList.add("hidden");
    modal?.classList.remove("flex");
    document.getElementById("skills-suggestions")?.classList.add("hidden");
}

function addTechnicalSkill(skill) {
    const cleanSkill = (skill || "").trim();
    if (!cleanSkill) return;

    if (!selectedTechnicalSkills.some(item => item.toLowerCase() === cleanSkill.toLowerCase())) {
        selectedTechnicalSkills.push(cleanSkill);
    }

    const search = document.getElementById("edit-prof-skills-search");
    if (search) search.value = "";

    renderSkillsEditorPreview();
    renderSkillSuggestions("");
    search?.focus();
}

function removeTechnicalSkill(skill) {
    selectedTechnicalSkills = selectedTechnicalSkills.filter(
        item => item.toLowerCase() !== skill.toLowerCase()
    );
    renderSkillsEditorPreview();
    renderSkillSuggestions(document.getElementById("edit-prof-skills-search")?.value || "");
}

function renderSkillsEditorPreview() {
    const preview = document.getElementById("edit-skills-preview");
    const count = document.getElementById("edit-skills-count");
    if (!preview) return;

    preview.innerHTML = "";
    if (count) count.innerText = `${selectedTechnicalSkills.length} skill${selectedTechnicalSkills.length === 1 ? "" : "s"}`;

    if (!selectedTechnicalSkills.length) {
        preview.innerHTML = '<span class="text-xs text-slate-500">No skills selected yet.</span>';
        return;
    }

    selectedTechnicalSkills.forEach(skill => {
        const chip = document.createElement("span");
        chip.className = "skill-selected-chip";

        const label = document.createElement("span");
        label.innerText = skill;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute("aria-label", `Remove ${skill}`);
        remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        remove.addEventListener("click", () => removeTechnicalSkill(skill));

        chip.append(label, remove);
        preview.appendChild(chip);
    });
}

function renderSkillSuggestions(query = "") {
    const list = document.getElementById("skills-suggestions");
    if (!list) return;

    const normalized = query.trim().toLowerCase();
    const available = MENTORA_SKILL_OPTIONS.filter(skill =>
        !selectedTechnicalSkills.some(item => item.toLowerCase() === skill.toLowerCase())
    );
    const matches = (normalized
        ? available.filter(skill => skill.toLowerCase().includes(normalized))
        : available
    ).slice(0, 9);

    list.innerHTML = "";

    matches.forEach(skill => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "skills-suggestion-option";
        option.setAttribute("role", "option");

        const label = document.createElement("span");
        label.innerText = skill;
        const icon = document.createElement("i");
        icon.className = "fa-solid fa-plus";

        option.append(label, icon);
        option.addEventListener("click", () => addTechnicalSkill(skill));
        list.appendChild(option);
    });

    const customAlreadySelected = selectedTechnicalSkills.some(
        skill => skill.toLowerCase() === normalized
    );
    if (normalized && !customAlreadySelected) {
        const custom = document.createElement("button");
        custom.type = "button";
        custom.className = "skills-suggestion-option skills-custom-option";

        const label = document.createElement("span");
        label.textContent = `Add custom skill: ${query.trim()}`;
        const icon = document.createElement("i");
        icon.className = "fa-solid fa-plus";

        custom.append(label, icon);
        custom.addEventListener("click", () => addTechnicalSkill(query));
        list.appendChild(custom);
    }

    list.classList.toggle("hidden", list.children.length === 0);
}

async function handleEditSkillsSubmit(e) {
    e.preventDefault();
    const skills = [...new Set(selectedTechnicalSkills.map(s => s.trim()).filter(Boolean))];

    try {
        const res = await fetch("/api/user/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ skills })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            alert(data.error || "Failed to update technical skills.");
            return;
        }

        currentUser = data.user;
        closeSkillsModal();
        renderStudentSkills();
        showStudentNotice("Technical skills updated successfully.");
    } catch (err) {
        console.error("Skills update failed:", err);
        alert("Unable to update technical skills. Please try again.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const search = document.getElementById("edit-prof-skills-search");
    const suggestions = document.getElementById("skills-suggestions");

    search?.addEventListener("input", () => renderSkillSuggestions(search.value));
    search?.addEventListener("focus", () => renderSkillSuggestions(search.value));

    search?.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            const value = search.value.trim();
            if (!value) return;
            const first = suggestions?.querySelector(".skills-suggestion-option");
            if (first) first.click();
            else addTechnicalSkill(value);
        }
        if (event.key === "Escape") suggestions?.classList.add("hidden");
    });

    document.addEventListener("click", event => {
        if (!event.target.closest(".skills-combobox")) {
            suggestions?.classList.add("hidden");
        }
    });
});

// ============================================================
// FACULTY DASHBOARD
// Existing functionality preserved
// ============================================================

async function loadFacultyData() {
    try {
        const res = await fetch("/api/faculty/overview");

        const data = await res.json();

        if (!data.success) return;

        const total = document.getElementById("fac-stat-total");
        const students = document.getElementById("fac-stat-students");
        const average = document.getElementById("fac-stat-avg-feasibility");
        const ready = document.getElementById("fac-stat-ready");

        if (total) {
            total.innerText = data.metrics.total_projects;
        }

        if (students) {
            students.innerText = data.metrics.total_students;
        }

        if (average) {
            average.innerText =
                `${data.metrics.average_feasibility}%`;
        }

        if (ready) {
            ready.innerText = data.metrics.ready_for_phase2;
        }

        const tbody = document.getElementById(
            "fac-proposals-tbody"
        );

        if (!tbody) return;

        tbody.innerHTML = "";

        if (data.recent_projects.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-5 py-6 text-center text-slate-500">
                        No student proposals submitted yet.
                    </td>
                </tr>
            `;

            return;
        }

        data.recent_projects.forEach(project => {
            const tr = document.createElement("tr");

            tr.className =
                "hover:bg-slate-800/40 transition-all";

            const studentCell = document.createElement("td");

            studentCell.className =
                "px-5 py-3 font-medium";

            const studentName = document.createElement("div");

            studentName.className =
                "text-white font-semibold";

            studentName.innerText =
                project.student_name || "Student";

            const studentInfo = document.createElement("div");

            studentInfo.className =
                "text-[10px] text-slate-400 font-mono";

            studentInfo.innerText =
                `${project.student_roll || "ID"} • ${project.student_dept || "Dept"}`;

            studentCell.appendChild(studentName);
            studentCell.appendChild(studentInfo);

            const projectCell = document.createElement("td");

            projectCell.className = "px-5 py-3";

            const projectTitle = document.createElement("div");

            projectTitle.className =
                "text-white font-medium truncate max-w-xs";

            projectTitle.innerText =
                project.title || "Untitled Project";

            const projectDomain = document.createElement("div");

            projectDomain.className =
                "text-[10px] text-teal-400";

            projectDomain.innerText = project.domain || "";

            projectCell.appendChild(projectTitle);
            projectCell.appendChild(projectDomain);

            const scoreCell = document.createElement("td");

            scoreCell.className = "px-5 py-3";
            scoreCell.appendChild(
                createFeasibilityScoreRing(project.feasibility_score ?? 0, "compact")
            );

            const statusCell = document.createElement("td");

            statusCell.className = "px-5 py-3";

            const status = document.createElement("span");

            status.className =
                "px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";

            status.innerText = "Feasibility Reviewed";

            statusCell.appendChild(status);

            const dateCell = document.createElement("td");

            dateCell.className =
                "px-5 py-3 text-slate-400 text-[11px]";

            dateCell.innerText = project.created_at || "";

            tr.appendChild(studentCell);
            tr.appendChild(projectCell);
            tr.appendChild(scoreCell);
            tr.appendChild(statusCell);
            tr.appendChild(dateCell);

            tbody.appendChild(tr);
        });

    } catch (err) {
        console.error("Faculty dashboard error:", err);
    }
}


// ============================================================
// MENTORA FLOATING ASSISTANT - FRONTEND INTERACTIONS
// NOTE: This provides workspace navigation/help prompts.
// Connect the team's Conversational Mentor API for real AI replies.
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
    const chatName = document.getElementById("mentora-chat-name");
    if (chatName && currentUser?.name) {
        chatName.textContent = `, ${currentUser.name.split(" ")[0]}`;
    }

    const chatInput = document.getElementById("mentora-chat-input");
    if (chatInput) {
        chatInput.addEventListener("keydown", (event) => {
            if (event.key === "Escape") toggleMentoraChat(false);
        });
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") toggleMentoraChat(false);
    });
});

function toggleMentoraChat(forceState) {
    const panel = document.getElementById("mentora-chat-panel");
    const launcher = document.getElementById("mentora-chat-launcher");
    if (!panel || !launcher) return;

    const open = typeof forceState === "boolean"
        ? forceState
        : !panel.classList.contains("is-open");

    panel.classList.toggle("is-open", open);
    panel.setAttribute("aria-hidden", String(!open));
    launcher.setAttribute("aria-expanded", String(open));

    if (open) {
        dismissMentoraGreeting();
        window.setTimeout(() => {
            document.getElementById("mentora-chat-input")?.focus();
        }, 180);
    }
}

function dismissMentoraGreeting() {
    document.getElementById("mentora-chat-greeting")?.classList.add("is-dismissed");
}

function handleMentoraChatSubmit(event) {
    event.preventDefault();
    const input = document.getElementById("mentora-chat-input");
    if (!input) return;
    const message = input.value.trim();
    if (!message) return;

    appendMentoraChatMessage(message, "user");
    input.value = "";

    window.setTimeout(() => {
        appendMentoraChatMessage(getMentoraWorkspaceReply(message), "assistant");
    }, 420);
}

function sendMentoraPrompt(prompt) {
    const input = document.getElementById("mentora-chat-input");
    if (!input) return;
    input.value = prompt;
    document.getElementById("mentora-chat-form")?.requestSubmit();
}

function appendMentoraChatMessage(message, role) {
    const container = document.getElementById("mentora-chat-messages");
    if (!container) return;

    const row = document.createElement("div");
    row.className = `chat-message-row ${role === "user" ? "user-row" : "assistant-row"}`;

    if (role !== "user") {
        const avatar = document.createElement("div");
        avatar.className = "chat-message-avatar";
        avatar.textContent = "M";
        row.appendChild(avatar);
    }

    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;

    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    bubble.appendChild(paragraph);

    const time = document.createElement("time");
    time.textContent = role === "user" ? "You · Just now" : "Workspace guide · Just now";
    bubble.appendChild(time);

    row.appendChild(bubble);
    container.appendChild(row);
    container.scrollTop = container.scrollHeight;
}

function getMentoraWorkspaceReply(message) {
    const text = message.toLowerCase();

    if (/(scope|objective|feature|module)/.test(text)) {
        return "To define a clear project scope, start with: (1) the problem you are solving, (2) the target users, (3) 3–5 measurable objectives, (4) core features for the first version, and (5) what is explicitly out of scope. Open Project Blueprint when the Scope Definition Agent is connected.";
    }

    if (/(stack|technology|framework|language|database)/.test(text)) {
        return "Choose technologies based on your team's skills, project requirements, available time, deployment constraints and maintenance needs. Separate the stack into frontend, backend, database, AI/ML and deployment. Your Technology Stack Recommendation Agent should provide project-specific recommendations.";
    }

    if (/(timeline|plan|week|milestone|deadline)/.test(text)) {
        return "Break the project into small weekly deliverables: requirements and research, design, core implementation, integration, testing, and documentation. Give each milestone a clear output and owner. The Timeline section will display the generated plan once your planning agent is integrated.";
    }

    if (/(feasibility|score|evaluation|report)/.test(text)) {
        return "Your feasibility evaluation is available in the AI Mentor section after you submit a project idea. Review the readiness verdict, matched skills, recommended skills, constraints and immediate action items before finalising your scope.";
    }

    if (/(project|idea|submit)/.test(text)) {
        return "You can submit a project idea from the Submit Project Idea section. Describe the problem, who experiences it, your proposed solution and the main outcome. A focused 2–3 paragraph description is a good starting point.";
    }

    if (/(profile|skill)/.test(text)) {
        return "Keep your profile and technical skills updated. The project evaluation uses your recorded skills to identify strengths and learning gaps. Open Personal Details or Technical Skills from the sidebar.";
    }

    if (/(hello|hi|hey)/.test(text)) {
        return "Hello! I can guide you around project submission, feasibility results, scope planning, technology choices and milestones. What are you working on today?";
    }

    return "I can currently guide you through the Mentora workspace and its project-planning workflow. For a project-specific AI conversation, the team's Conversational Mentor API needs to be connected. Try asking about project scope, feasibility, technology stack or timeline.";
}












