/* ============================================================
   pagination.js
   THE AGRI WORLD - Pagination Helper
   Usage: paginate(array, page, perPage) -> { items, page, pages, total }
   renderPagination(container, page, pages, callback)
   ============================================================ */

(function() {
  'use strict';

  /**
   * Paginate an array
   * @param {Array} items - Full array of items
   * @param {number} page - Current page (1-based)
   * @param {number} perPage - Items per page
   * @returns {Object} { items, page, perPage, pages, total, start, end }
   */
  function paginate(items, page, perPage) {
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(Math.max(1, page), pages);
    const start = (currentPage - 1) * perPage;
    const end = start + perPage;
    return {
      items: items.slice(start, end),
      page: currentPage,
      perPage: perPage,
      pages: pages,
      total: total,
      start: start,
      end: Math.min(end, total)
    };
  }

  /**
   * Render pagination controls into a container
   * @param {HTMLElement} container - The container element
   * @param {number} page - Current page
   * @param {number} pages - Total pages
   * @param {Function} onPageChange - Callback(page)
   */
  function renderPagination(container, page, pages, onPageChange) {
    if (!container) return;
    if (pages <= 1) {
      container.innerHTML = '';
      return;
    }

    const maxVisible = 5;
    let startPage = Math.max(1, page - Math.floor(maxVisible / 2));
    let endPage = Math.min(pages, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }

    let html = '<div class="pagination">';

    /* Previous */
    html += '<button ' + (page <= 1 ? 'disabled' : '') + ' data-page="' + (page - 1) + '">&larr;</button>';

    /* First page + ellipsis */
    if (startPage > 1) {
      html += '<button data-page="1">1</button>';
      if (startPage > 2) html += '<span class="page-info">...</span>';
    }

    /* Page numbers */
    for (let i = startPage; i <= endPage; i++) {
      html += '<button class="' + (i === page ? 'active' : '') + '" data-page="' + i + '">' + i + '</button>';
    }

    /* Last page + ellipsis */
    if (endPage < pages) {
      if (endPage < pages - 1) html += '<span class="page-info">...</span>';
      html += '<button data-page="' + pages + '">' + pages + '</button>';
    }

    /* Next */
    html += '<button ' + (page >= pages ? 'disabled' : '') + ' data-page="' + (page + 1) + '">&rarr;</button>';

    html += '<span class="page-info">' + page + ' / ' + pages + '</span>';
    html += '</div>';

    container.innerHTML = html;

    /* Wire click handlers */
    container.querySelectorAll('button[data-page]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const p = parseInt(this.getAttribute('data-page'));
        if (p && onPageChange) onPageChange(p);
      });
    });
  }

  /* ════════════════════════════════════════════════════════════
     PUBLIC API
     ════════════════════════════════════════════════════════════ */
  window.Pagination = {
    paginate: paginate,
    render: renderPagination
  };

})();
