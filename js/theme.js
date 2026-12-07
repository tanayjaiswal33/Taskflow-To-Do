// ==========================================================================
// Light / Dark Mode Theme Manager (persisted in localStorage)
// ==========================================================================

const THEME_KEY = "taskflow_theme";

/**
 * Returns the currently active theme ("light" or "dark").
 */
export function getTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") {
    return saved;
  }
  return "light";
}

/**
 * Applies a theme ("light" or "dark") to the document and saves it.
 */
export function setTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  localStorage.setItem(THEME_KEY, normalized);
  updateThemeButtons(normalized);
  window.dispatchEvent(new CustomEvent("themechange", { detail: { theme: normalized } }));
  return normalized;
}

/**
 * Toggles between light and dark mode.
 */
export function toggleTheme() {
  const next = getTheme() === "dark" ? "light" : "dark";
  return setTheme(next);
}

/**
 * Updates icons and aria-labels on any theme toggle buttons in the DOM.
 */
export function updateThemeButtons(theme = getTheme()) {
  const sunSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  const moonSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.innerHTML = theme === "dark" ? sunSvg : moonSvg;
    const label = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  });
}

// Initialize theme on module load
setTheme(getTheme());
