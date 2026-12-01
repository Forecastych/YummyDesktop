const themePreferenceKey = "yummidesktop-color-theme";
const pageRoot = document.documentElement;

try {
  if (localStorage.getItem(themePreferenceKey) === "winter") {
    pageRoot.dataset.theme = "winter";
  }
} catch {
  // The switch also works if the browser blocks storage.
}

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("theme-toggle");
  const browserColor = document.querySelector('meta[name="theme-color"]');

  function updateTheme(winter) {
    if (winter) {
      pageRoot.dataset.theme = "winter";
    } else {
      delete pageRoot.dataset.theme;
    }
    toggle.setAttribute("aria-pressed", String(winter));
    browserColor.content = winter ? "#0e1929" : "#151418";
  }

  updateTheme(pageRoot.dataset.theme === "winter");
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    const winter = pageRoot.dataset.theme !== "winter";
    updateTheme(winter);
    try {
      localStorage.setItem(themePreferenceKey, winter ? "winter" : "default");
    } catch {
      // Keep the theme active for the current page.
    }
  });
});
