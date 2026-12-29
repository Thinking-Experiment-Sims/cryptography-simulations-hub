/* ============================================================
   theme.js — Shared theme, CSS token reader, tabs & clipboard
   The Thinking Experiment — Introduction to Cryptography
   ============================================================ */
(function (global) {
  "use strict";

  const THEME_KEY = "te-theme";

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.body.setAttribute("data-theme", "dark");
    } else {
      document.body.removeAttribute("data-theme");
    }
    const btn = document.getElementById("themeToggle");
    if (btn) {
      btn.textContent = isDark ? "Light mode" : "Dark mode";
      btn.setAttribute("aria-pressed", String(isDark));
    }
    document.dispatchEvent(new CustomEvent("te-theme-change", { detail: { theme: isDark ? "dark" : "light" } }));
  }

  function initTheme() {
    let saved = "light";
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === "dark" || stored === "light") saved = stored;
    } catch (_) {
      // Ignore storage restrictions (e.g., private mode or file://)
    }
    applyTheme(saved);

    const btn = document.getElementById("themeToggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  }

  function cssVar(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
  }

  function initTabs(root = document) {
    const navs = root.querySelectorAll(".tab-nav");
    navs.forEach((nav) => {
      const container = nav.closest("section, .panel, main") || root;
      const buttons = nav.querySelectorAll(".tab-btn");
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.dataset.tab + "Tab";
          buttons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle("active", active);
            b.setAttribute("aria-selected", String(active));
          });
          container.querySelectorAll(".tab-panel").forEach((panel) => {
            panel.classList.toggle("active", panel.id === targetId);
          });
        });
      });
    });
  }

  function copyText(text, buttonEl, defaultLabel) {
    if (!text) return Promise.resolve(false);
    const finish = (ok) => {
      if (buttonEl && ok) {
        const prev = defaultLabel || buttonEl.textContent;
        buttonEl.textContent = "Copied!";
        setTimeout(() => {
          buttonEl.textContent = prev;
        }, 1800);
      }
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => finish(true)).catch(() => finish(false));
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return Promise.resolve(finish(ok));
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  global.TTETheme = { initTheme, applyTheme, cssVar, initTabs, copyText };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initTheme();
      initTabs();
    });
  } else {
    initTheme();
    initTabs();
  }
})(typeof window !== "undefined" ? window : globalThis);
