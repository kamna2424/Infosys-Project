(() => {
  const defaults = { theme: "dark", size: "standard", font: "modern", density: "compact" };
  const choices = {
    theme: ["dark", "light", "system"], size: ["small", "standard", "large"],
    font: ["modern", "system", "serif"], density: ["compact", "comfortable"]
  };
  const systemTheme = window.matchMedia("(prefers-color-scheme: light)");
  let settings = { ...defaults };
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem("mentoraAppearance") || "{}");
      settings = { ...defaults };
      Object.keys(defaults).forEach(key => {
        if (choices[key].includes(saved[key])) settings[key] = saved[key];
      });
    } catch { settings = { ...defaults }; }
  }
  function apply() {
    const root = document.documentElement;
    root.dataset.theme = settings.theme === "system" ? (systemTheme.matches ? "light" : "dark") : settings.theme;
    root.dataset.size = settings.size;
    root.dataset.font = settings.font;
    root.dataset.density = settings.density;
    document.querySelectorAll("[data-appearance]").forEach(control => {
      control.value = settings[control.dataset.appearance];
    });
  }
  read();
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.querySelectorAll("[data-appearance]").forEach(control => {
      control.addEventListener("change", () => {
        const key = control.dataset.appearance;
        if (!choices[key]?.includes(control.value)) return;
        settings[key] = control.value;
        try { localStorage.setItem("mentoraAppearance", JSON.stringify(settings)); } catch {}
        apply();
      });
    });
    document.addEventListener("click", event => {
      document.querySelectorAll(".appearance-settings[open]").forEach(panel => {
        if (!panel.contains(event.target)) panel.removeAttribute("open");
      });
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") document.querySelectorAll(".appearance-settings[open]").forEach(panel => panel.removeAttribute("open"));
    });
  });
  window.addEventListener("storage", event => {
    if (event.key === "mentoraAppearance") { read(); apply(); }
  });
  systemTheme.addEventListener("change", apply);
})();
