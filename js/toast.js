/* ============================================================
   toast.js
   THE AGRI WORLD - Toast Notification System
   Usage: toast.success('Message'), toast.error('Message'),
          toast.warning('Message'), toast.info('Message')
   ============================================================ */

(function() {
  'use strict';

  /* Container element (created on first use) */
  let container = null;

  function getContainer() {
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  /* Icon map for each type */
  const ICONS = {
    success: '\u2705',
    error:   '\u26D4',
    warning: '\u26A0\uFE0F',
    info:    '\u2139\uFE0F'
  };

  /* Default durations */
  const DURATIONS = {
    success: 4000,
    error:   6000,
    warning: 5000,
    info:    4000
  };

  /**
   * Show a toast notification
   * @param {string} message - The message to display
   * @param {string} type - success | error | warning | info
   * @param {number} duration - Duration in ms (optional)
   */
  function show(message, type, duration) {
    const box = getContainer();
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'polite');

    const icon = document.createElement('span');
    icon.textContent = ICONS[type] || '';
    icon.style.flexShrink = '0';

    const text = document.createElement('span');
    text.textContent = message;

    toast.appendChild(icon);
    toast.appendChild(text);
    box.appendChild(toast);

    /* Auto-dismiss */
    const dur = duration || DURATIONS[type] || 4000;
    const timer = setTimeout(() => dismiss(toast), dur);

    /* Click to dismiss */
    toast.addEventListener('click', () => {
      clearTimeout(timer);
      dismiss(toast);
    });

    return toast;
  }

  /**
   * Dismiss a toast with animation
   */
  function dismiss(toast) {
    if (!toast || toast.classList.contains('hiding')) return;
    toast.classList.add('hiding');
    toast.addEventListener('animationend', () => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    });
  }

  /**
   * Dismiss all toasts
   */
  function dismissAll() {
    const box = getContainer();
    box.querySelectorAll('.toast').forEach(t => dismiss(t));
  }

  /* ════════════════════════════════════════════════════════════
     PUBLIC API
     ════════════════════════════════════════════════════════════ */
  window.toast = {
    success:  function(msg, dur) { return show(msg, 'success', dur); },
    error:    function(msg, dur) { return show(msg, 'error', dur); },
    warning:  function(msg, dur) { return show(msg, 'warning', dur); },
    info:     function(msg, dur) { return show(msg, 'info', dur); },
    dismiss:  dismiss,
    dismissAll: dismissAll
  };

})();
