// Highlight the menu link of the section currently on screen.
(() => {
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.hash));
  let waiting = false;

  function update() {
    waiting = false;
    const line = window.innerHeight * 0.35;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let current = -1;                                  // -1: above the first section
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) current = i; });
    if (atEnd) current = links.length - 1;
    links.forEach((a, i) => (i === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  }
  addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  update();
})();

// Light / dark switch. The choice is remembered in this browser only.
(() => {
  const button = document.querySelector(".theme"), root = document.documentElement;
  const apply = (theme) => {
    root.dataset.theme = theme;
    button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
    button.title = button.getAttribute("aria-label");
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#000000" : "#ffffff";
    dispatchEvent(new Event("themechange"));
  };
  button.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", next); } catch (e) {}
    apply(next);
  });
  apply(root.dataset.theme);
})();
