document.addEventListener("DOMContentLoaded", loadProjectTimeline);

async function loadProjectTimeline() {
  const projectId = document.getElementById("timeline-page").dataset.projectId;
  const status = document.getElementById("timeline-status");
  const spinner = document.getElementById("timeline-spinner");

  spinner.classList.remove("hidden");

  try {
    let response = await fetch(`/api/project/${projectId}/timeline`);
    let data = await response.json();

    if (!response.ok && response.status === 404) {
      status.textContent = "Your AI mentor is preparing your project timeline…";
      response = await fetch(`/api/project/${projectId}/timeline`, {
        method: "POST"
      });
      data = await response.json();
    }

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not load the timeline.");
    }

    renderTimeline(data.timeline);
    status.textContent = "Your project timeline is ready and saved.";
  } catch (error) {
    status.textContent = error.message || "Unable to load the timeline.";
  } finally {
    spinner.classList.add("hidden");
  }
}

function renderTimeline(timeline) {
  const durationWeeks = timeline.duration_weeks || timeline.weeks.length;
  document.getElementById("timeline-duration").textContent =
    `${durationWeeks}-week execution plan`;

  document.getElementById("timeline-summary").classList.remove("hidden");
  document.getElementById("timeline-summary-text").textContent = timeline.summary;

  const assumptions = document.getElementById("timeline-assumptions");
  assumptions.textContent = timeline.assumptions?.length
    ? `Planning assumptions: ${timeline.assumptions.join(" ")}`
    : "";

  const weeks = document.getElementById("timeline-weeks");
  weeks.replaceChildren();

  timeline.weeks.forEach((week) => {
    const card = document.createElement("article");
    card.className =
      "rounded-2xl border border-surface-border bg-surface-card p-5 space-y-3";

    const title = document.createElement("h2");
    title.className = "font-display text-lg font-bold text-brand-200";
    title.textContent = `Week ${week.week_number}: ${week.title}`;
    card.appendChild(title);

    const details = document.createElement("p");
    details.className = "text-xs text-slate-400";
    details.textContent =
      `Estimated effort: ${week.duration_days} days` +
      (week.dependencies.length
        ? ` · Depends on week(s): ${week.dependencies.join(", ")}`
        : " · No prerequisites");
    card.appendChild(details);

    [["Tasks", week.tasks], ["Deliverables", week.deliverables]].forEach(
      ([label, items]) => {
        const section = document.createElement("div");

        const heading = document.createElement("h3");
        heading.className = "text-xs font-semibold text-white mb-1";
        heading.textContent = label;
        section.appendChild(heading);

        const list = document.createElement("ul");
        list.className = "list-disc pl-5 space-y-1 text-xs text-slate-300";

        items.forEach((value) => {
          const item = document.createElement("li");
          item.textContent = value;
          list.appendChild(item);
        });

        section.appendChild(list);
        card.appendChild(section);
      }
    );

    weeks.appendChild(card);
  });
}
