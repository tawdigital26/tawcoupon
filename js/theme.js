/* ============================================================
   theme.js
   THE AGRI WORLD - Dark Mode / Light Mode Toggle
   Auto-detects system preference, saves to localStorage
   ============================================================ */

(function() {
  'use strict';

  const STORAGE_KEY = 'agriworld-theme';

  /**
   * Get the current theme: 'light' | 'dark'
   */
  function getTheme() {
    /* Check saved preference first */
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    /* Fall back to system preference */
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  /**
   * Apply a theme to the document
   */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    updateToggleIcon(theme);
  }

  /**
   * Toggle between light and dark
   */
  function toggleTheme() {
    const current = getTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
    /* Optional: notify other tabs */
    try {
      localStorage.setItem('agriworld-theme-ts', Date.now().toString());
    } catch(e) {}
  }

  /**
   * Update the toggle button icon
   */
  function updateToggleIcon(theme) {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.textContent = theme === 'dark' ? '\u2600\uFE0F' : '\uD83C\uDF19';
    btn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    btn.setAttribute('aria-label', btn.title);
  }

  /**
   * Create the theme toggle button
   */
  function createToggleButton(container) {
    if (document.getElementById('theme-toggle')) return;
    const btn = document.createElement('button');
    btn.id = 'theme-toggle';
    btn.className = 'theme-toggle';
    btn.setAttribute('aria-label', 'Toggle dark mode');
    btn.setAttribute('type', 'button');
    btn.addEventListener('click', toggleTheme);
    container.appendChild(btn);
    updateToggleIcon(getTheme());
  }

  /* ════════════════════════════════════════════════════════════
     INIT
     ════════════════════════════════════════════════════════════ */

  /* Apply theme immediately (before DOM ready) */
  applyTheme(getTheme());

  /* Create toggle button on DOM ready */
  function init() {
    const headerUserInfo = document.querySelector('header .user-info');
    if (headerUserInfo) {
      createToggleButton(headerUserInfo);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* Listen for system theme changes */
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
    /* Only auto-switch if user hasn't manually set a preference */
    if (!localStorage.getItem(STORAGE_KEY)) {
      applyTheme(e.matches ? 'dark' : 'light');
    }
  });

  /* Listen for theme changes from other tabs */
  window.addEventListener('storage', function(e) {
    if (e.key === 'agriworld-theme-ts') {
      applyTheme(getTheme());
    }
  });

  /* ════════════════════════════════════════════════════════════
     PUBLIC API
     ════════════════════════════════════════════════════════════ */
  window.Theme = {
    get: getTheme,
    set: function(theme) {
      localStorage.setItem(STORAGE_KEY, theme);
      applyTheme(theme);
    },
    toggle: toggleTheme,
    apply: applyTheme
  };

})();
