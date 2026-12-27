import { useState } from "react";

const THEME_KEY = "gallery-admin-theme";

// admin.html already picked a theme before the first paint and offers the
// function that applies one. Until someone chooses, it follows the device.
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    window.applyAdminTheme(nextTheme);
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
      // Without storage the choice lasts until the page is closed.
    }
  }

  return [theme, toggleTheme];
}
