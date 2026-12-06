const ROLES = {
  dev: {
    headline: "I am a software dev.",
    detail:
      "Shipping dependable web apps, automation bots, and tidy codebases that stay fast without babysitting.",
  },
  golfer: {
    headline: "I am a golfer.",
    detail:
      "Hitting standard golf shots, chasing fairways on weekends, and writing bots to settle group scorecards.",
  },
  racing: {
    headline: "I am a semi-professional racing driver.",
    detail:
      "Chasing clean apexes, shaving tenths off lap times, and treating corner exits as a serious engineering problem.",
  },
  memes: {
    headline: "I am a meme lord.",
    detail:
      "Curating high-craft internet humour and keeping every project minimalist, useful, and slightly cheeky.",
  },
};

const ROLE_ORDER = ["dev", "golfer", "racing", "memes"];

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
  const detail = document.getElementById("role-detail");
  const deck = document.querySelector(".role-deck");

  if (!tabs.length || !panel || !headline || !detail) return;

  let activeIndex = 0;
  let userInteracted = false;
  let paused = false;
  let timerId = null;

  function selectRole(roleKey, moveFocus = false) {
    const data = ROLES[roleKey];
    if (!data) return;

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

    headline.textContent = data.headline;
    detail.textContent = data.detail;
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

document.addEventListener("DOMContentLoaded", () => {
  setupThemeToggle();
  setupRoleDeck();
});
