const ROLES = {
  dev: "I am a software dev.",
  golfer: "I am a golfer.",
  racing: "I am a semi-professional racing driver.",
  memes: "I am a meme lord.",
};

const ROLE_ORDER = ["dev", "golfer", "racing", "memes"];

const WEATHER_ICONS = {
  "clear-day": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  "clear-night": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/></svg>`,
  "partly-cloudy-day": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v1.5M17.5 6.5l1-1M6.5 6.5l-1-1"/><path d="M9.5 11a3.5 3.5 0 0 1 6.55-1.7"/><path d="M7 19h10.5a3.5 3.5 0 0 0 .4-6.98A4.75 4.75 0 0 0 8.8 11.4 3.25 3.25 0 0 0 7 19Z"/></svg>`,
  "partly-cloudy-night": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 4.5a4 4 0 0 0 3.7 5.5 4.5 4.5 0 0 1-3.7-5.5Z"/><path d="M7 19h10.5a3.5 3.5 0 0 0 .4-6.98A4.75 4.75 0 0 0 8.8 11.4 3.25 3.25 0 0 0 7 19Z"/></svg>`,
  cloudy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 18h11a3.75 3.75 0 0 0 .6-7.45A5.25 5.25 0 0 0 7.9 9.7 3.75 3.75 0 0 0 6.5 18Z"/></svg>`,
  fog: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16M3 14h18M6 18h12"/></svg>`,
  drizzle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 15h11a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 7.2 3.5 3.5 0 0 0 6.5 15Z"/><path d="M9.5 18.5l-.7 1.5M14.5 18.5l-.7 1.5"/></svg>`,
  rain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 15h11a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 7.2 3.5 3.5 0 0 0 6.5 15Z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/></svg>`,
  snow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 15h11a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 7.2 3.5 3.5 0 0 0 6.5 15Z"/><path d="M9 19h.01M12.5 20h.01M16 19h.01"/></svg>`,
  thunderstorm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14.5h11a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.2 6.7 3.5 3.5 0 0 0 6.5 14.5Z"/><path d="M13 14.5l-2.5 4h2.5l-1.5 3.5"/></svg>`,
};

function setupThemeToggle() {
  const toggleBtn = document.getElementById("theme-toggle");
  const themeLabel = document.getElementById("theme-label");
  if (!toggleBtn || !themeLabel) return;

  function syncThemeUI(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = theme;
    themeLabel.textContent = isDark ? "Light" : "Dark";
    toggleBtn.setAttribute("aria-pressed", String(isDark));
    toggleBtn.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  const initial = document.documentElement.dataset.theme || "light";
  syncThemeUI(initial);

  toggleBtn.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("mts-theme", next);
    } catch {
      // Ignore storage failures in private browsing
    }
    syncThemeUI(next);
  });
}

function setupRoleDeck() {
  const tabs = Array.from(document.querySelectorAll(".role-tab"));
  const panel = document.getElementById("role-panel");
  const headline = document.getElementById("role-headline");
  const deck = document.querySelector(".role-deck");

  if (!tabs.length || !panel || !headline) return;

  let activeIndex = 0;
  let userInteracted = false;
  let paused = false;
  let timerId = null;

  function selectRole(roleKey, moveFocus = false) {
    const text = ROLES[roleKey];
    if (!text) return;

    activeIndex = ROLE_ORDER.indexOf(roleKey);

    for (const tab of tabs) {
      const isSelected = tab.dataset.role === roleKey;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      if (isSelected) {
        panel.setAttribute("aria-labelledby", tab.id);
        if (moveFocus) tab.focus();
      }
    }

    headline.textContent = text;
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      userInteracted = true;
      if (timerId) clearInterval(timerId);
      selectRole(tab.dataset.role);
    });

    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      userInteracted = true;
      if (timerId) clearInterval(timerId);
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (activeIndex + delta + ROLE_ORDER.length) % ROLE_ORDER.length;
      selectRole(ROLE_ORDER[nextIndex], true);
    });
  }

  if (deck) {
    deck.addEventListener("mouseenter", () => {
      paused = true;
    });
    deck.addEventListener("mouseleave", () => {
      paused = false;
    });
    deck.addEventListener("focusin", () => {
      paused = true;
    });
    deck.addEventListener("focusout", () => {
      paused = false;
    });
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  selectRole("dev");

  if (!prefersReducedMotion) {
    timerId = window.setInterval(() => {
      if (userInteracted || paused) return;
      const nextIndex = (activeIndex + 1) % ROLE_ORDER.length;
      selectRole(ROLE_ORDER[nextIndex]);
    }, 3600);
  }
}

async function setupHeaderWeather() {
  const container = document.getElementById("header-weather");
  const iconEl = document.getElementById("weather-icon");
  const tempEl = document.getElementById("weather-temp");
  if (!container || !iconEl || !tempEl) return;

  try {
    const response = await fetch("/api/weather", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;

    const data = await response.json();
    if (typeof data.temperature !== "number" || !Number.isFinite(data.temperature)) {
      return;
    }

    const iconMarkup = WEATHER_ICONS[data.condition] || WEATHER_ICONS["partly-cloudy-day"];
    const label = typeof data.label === "string" && data.label ? data.label : "Weather";
    const city = typeof data.city === "string" && data.city ? data.city : "";
    const tempText = `${data.temperature}°C`;
    const description = city ? `${tempText}, ${label} in ${city}` : `${tempText}, ${label}`;

    iconEl.innerHTML = iconMarkup;
    tempEl.textContent = tempText;
    container.title = description;
    container.setAttribute("aria-label", `Current weather: ${description}`);
    container.hidden = false;

    requestAnimationFrame(() => {
      container.classList.add("is-ready");
    });
  } catch {
    // Keep weather readout hidden if unavailable
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupThemeToggle();
  setupRoleDeck();
  setupHeaderWeather();
});
