/* ============================================================
   back-button-guard.js
   THE AGRI WORLD - Prevent Back Button After Logout
   Also clears sensitive data from memory on logout
   ============================================================ */

(function() {
  'use strict';

  /**
   * Initialize the back-button guard.
   * Call this on every protected page (after login).
   */
  function init() {
    /* Push a history state so the back button can be intercepted */
    if (history.length <= 2) {
      history.pushState({ page: 'guard' }, '', location.href);
    }

    /* When user hits back, push forward again and redirect to login */
    window.addEventListener('popstate', function(e) {
      /* Check if user is logged out (no session) */
      checkSessionAndBlock();
    });

    /* Also prevent page from being cached */
    preventCache();
  }

  /**
   * Check if session is valid; if not, redirect to login
   */
  function checkSessionAndBlock() {
    /* The auth.js logout() sets this flag */
    if (sessionStorage.getItem('__aw_logged_out') === '1') {
      /* Push forward to prevent going back */
      history.pushState(null, '', location.href);
      /* Force redirect to login */
      window.location.replace('index.html');
    }
  }

  /**
   * Mark the user as logged out (called by logout())
   */
  function markLoggedOut() {
    sessionStorage.setItem('__aw_logged_out', '1');
    /* Also clear any sensitive page cache */
    if ('caches' in window) {
      caches.keys().then(function(names) {
        names.forEach(function(name) {
          caches.delete(name);
        });
      });
    }
  }

  /**
   * Mark the user as logged in (clears the logout flag)
   */
  function markLoggedIn() {
    sessionStorage.removeItem('__aw_logged_out');
  }

  /**
   * Prevent browser from caching protected pages
   */
  function preventCache() {
    /* Meta tags approach - inject if not present */
    const metaTags = [
      { httpEquiv: 'Cache-Control', content: 'no-store, no-cache, must-revalidate, proxy-revalidate' },
      { httpEquiv: 'Pragma', content: 'no-cache' },
      { httpEquiv: 'Expires', content: '0' }
    ];

    metaTags.forEach(function(m) {
      let el = document.querySelector('meta[http-equiv="' + m.httpEquiv + '"]');
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('http-equiv', m.httpEquiv);
        el.setAttribute('content', m.content);
        document.head.appendChild(el);
      }
    });
  }

  /* ════════════════════════════════════════════════════════════
     PUBLIC API
     ════════════════════════════════════════════════════════════ */
  window.BackButtonGuard = {
    init: init,
    markLoggedOut: markLoggedOut,
    markLoggedIn: markLoggedIn
  };

  /* Auto-init on dashboard pages */
  if (document.querySelector('header') && document.querySelector('nav')) {
    document.addEventListener('DOMContentLoaded', function() {
      init();
      markLoggedIn();
    });
  }

})();
