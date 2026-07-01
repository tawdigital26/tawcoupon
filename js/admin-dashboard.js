/* ============================================================
   admin-dashboard.js
   THE AGRI WORLD - Admin Dashboard Logic

   Features:
     - Dashboard : headline stats + last 10 sales + activity feed
     - All Sales : search / filter / pagination / CSV export / coupon
                   thumbnails / edit + delete sale
     - Employees : add / list / pagination / edit / delete employees
     - Access    : per-employee module permission control
     - Modals    : edit sale, edit employee, confirm delete
     - Toast     : success/error notifications via toast.js

   Requires: common.js (DB, card helpers, showAlert), auth.js,
             toast.js, pagination.js, theme.js
   ============================================================ */

/* The admin who is logged in for this page. Set on page load. */
let currentUser = null;

/* Pagination state */
let salesPageState = { page: 1, perPage: 15 };
let empPageState   = { page: 1, perPage: 10 };

/* ════════════════════════════════════════════════════════════
   NAVIGATION (admin tabs: Dashboard / All Sales / Employees)
   ════════════════════════════════════════════════════════════ */
function showPage(id, btn) {
  _activeAdminPage = id;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');

  document.querySelectorAll('#nav-adm button').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  if (id === 'dashboard') loadDashboard();
  if (id === 'all-sales') loadAllSales();
  if (id === 'employees') loadEmployees();
  if (id === 'access') loadAccessPage();
}

/* ════════════════════════════════════════════════════════════
   DASHBOARD – stats + recent sales + activity feed
   ════════════════════════════════════════════════════════════ */
function loadDashboard() {
  const sales = DB.sales;
  const emps = DB.employees.filter(e => e.role !== 'admin');
  const now = new Date();
  const todayKey = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');
  const todaySales = sales.filter(s => getSaleDateKey(s) === todayKey);

  document.getElementById('stat-total').textContent = sales.length;
  document.getElementById('stat-today').textContent = todaySales.length;
  document.getElementById('stat-emp').textContent = emps.length;
  document.getElementById('stat-coupons').textContent = sales.length;

  // Animate stat numbers
  animateNumbers();

  // Activity feed
  renderActivityFeed(sales.slice(0, 10));

  // Default the coupon date-range filter to "Last 30 Days" on first load
  if (!document.getElementById('cpn-from').value && !document.getElementById('cpn-to').value) {
    quickRange(30);
  } else {
    renderCouponReport();
  }
}

/* Animate stat numbers with count-up effect */
function animateNumbers() {
  const nums = document.querySelectorAll('.stat .num, .coupon-summary-num');
  nums.forEach(function(el) {
    const target = parseInt(el.textContent) || 0;
    if (target === 0) return;
    const duration = 600;
    const start = performance.now();
    function update(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased);
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  });
}

/* Render activity feed */
function renderActivityFeed(recent) {
  const container = document.getElementById('recent-log-container');
  const countEl = document.getElementById('activity-count');

  if (!countEl) return;
  countEl.textContent = DB.sales.length + ' total sales';

  if (!recent || !recent.length) {
    if (container) container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">&#128230;</div><div class="empty-state-title">No recent activity</div><div class="empty-state-desc">Sales will appear here as employees create them.</div></div>';
    return;
  }

  const icons = {
    sale: '&#128176;',
    claim: '&#9989;',
    default: '&#128196;'
  };

  var html = '<div class="timeline">';
  recent.forEach(function(s) {
    var anyClaimed = s.status === 'Claim' || s.status1 === 'Claim' || s.status2 === 'Claim' || s.status3 === 'Claim' || s.status4 === 'Claim';
    var icon = anyClaimed ? icons.claim : icons.sale;
    html += '<div class="timeline-item">';
    html += '<div class="timeline-meta">' + (s.ts || '—') + ' &middot; ' + (s.employeeName || '—') + '</div>';
    html += '<div class="timeline-content"><strong>' + s.name + '</strong> purchased <strong>' + s.machine + '</strong> &mdash; <span style="font-family:monospace;color:var(--green);font-weight:600;">' + s.coupon + '</span></div>';
    html += '</div>';
  });
  html += '</div>';

  if (container) container.innerHTML = html;
}

/* ════════════════════════════════════════════════════════════
   COUPON CODE REPORT – date-range filter + summary + chart
   ════════════════════════════════════════════════════════════ */

/* Returns a sale's date as YYYY-MM-DD */
function getSaleDateKey(s) {
  if (s.saleDate) return s.saleDate;
  if (!s.ts) return null;
  const datePart = s.ts.split(',')[0].trim();
  const bits = datePart.split('/');
  if (bits.length !== 3) return null;
  const [d, m, y] = bits;
  return y + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0');
}

/* Fills the From/To inputs with a quick preset range */
function quickRange(days) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  document.getElementById('cpn-from').value = fmt(from);
  document.getElementById('cpn-to').value = fmt(to);
  renderCouponReport();
}

function applyCouponFilter() {
  renderCouponReport();
  if (window.toast) toast.info('Filter applied');
}

function resetCouponFilter() {
  document.getElementById('cpn-from').value = '';
  document.getElementById('cpn-to').value = '';
  renderCouponReport();
}

let couponChartInstance = null;

function renderCouponReport() {
  const fromVal = document.getElementById('cpn-from').value;
  const toVal = document.getElementById('cpn-to').value;
  const sales = DB.sales;

  const inRange = sales.filter(s => {
    const key = getSaleDateKey(s);
    if (!key) return false;
    if (fromVal && key < fromVal) return false;
    if (toVal && key > toVal) return false;
    return true;
  });

  // Total coupon codes (4 per sale) — and how many of those individual
  // coupons are Claimed vs Not Claim, using each coupon's own status slot
  let totalCoupons = 0;
  let claimed = 0;
  inRange.forEach(s => {
    const slots = (s.coupons && s.coupons.length) ? s.coupons
      : (s.coupon ? String(s.coupon).split('|').map(c => c.trim()).filter(Boolean) : []);
    slots.forEach((code, idx) => {
      if (!code) return;
      totalCoupons++;
      const st = s['status' + (idx + 1)] || s.status || 'Not Claim';
      if (st === 'Claim') claimed++;
    });
  });
  const unclaimed = totalCoupons - claimed;

  document.getElementById('cpn-range-total').textContent = totalCoupons;
  document.getElementById('cpn-range-sales').textContent = inRange.length;
  document.getElementById('cpn-range-claimed').textContent = claimed;
  document.getElementById('cpn-range-unclaimed').textContent = unclaimed;

  // Animate summary numbers
  animateNumbers();

  // Group by day for chart
  const byDay = {};
  inRange.forEach(s => {
    const key = getSaleDateKey(s);
    if (!key) return;
    const count = (s.coupons && s.coupons.length) ? s.coupons.length
      : (s.coupon ? String(s.coupon).split('|').filter(Boolean).length : 0);
    byDay[key] = (byDay[key] || 0) + count;
  });
  const labels = Object.keys(byDay).sort();
  const data = labels.map(k => byDay[k]);
  const prettyLabels = labels.map(k => {
    const [y, m, d] = k.split('-');
    return d + '/' + m;
  });

  drawCouponChart(prettyLabels, data);
}

function drawCouponChart(labels, data) {
  const canvas = document.getElementById('coupon-chart');
  if (!canvas) return;

  if (typeof Chart === 'undefined') {
    chartRetryCount = (chartRetryCount || 0) + 1;
    if (chartRetryCount <= 40) {
      setTimeout(() => drawCouponChart(labels, data), 250);
    } else {
      showChartLoadError(canvas);
    }
    return;
  }
  chartRetryCount = 0;

  if (couponChartInstance) {
    couponChartInstance.destroy();
    couponChartInstance = null;
  }

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!labels.length) {
    showChartEmptyState();
    return;
  }
  hideChartMessage();

  const theme = document.documentElement.getAttribute('data-theme');
  const isDark = theme === 'dark';

  couponChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Coupons Issued',
        data,
        backgroundColor: isDark ? '#43a047' : '#2d7a33',
        borderRadius: 6,
        maxBarThickness: 46
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' },
          ticks: { color: isDark ? '#889988' : '#555', font: { size: 11 } }
        },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, color: isDark ? '#889988' : '#555', font: { size: 11 } },
          grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }
        }
      }
    }
  });
}

let chartRetryCount = 0;

function showChartLoadError(canvas) {
  const box = canvas.parentElement;
  if (!box) return;
  let msg = document.getElementById('coupon-chart-msg');
  if (!msg) {
    msg = document.createElement('div');
    msg.id = 'coupon-chart-msg';
    msg.className = 'chart-empty';
    box.appendChild(msg);
  }
  msg.innerHTML = '<div class="chart-empty-icon">&#9888;&#65039;</div><div class="chart-empty-text">Chart library could not be loaded.<br>Check your internet connection and refresh.</div>';
  msg.style.display = '';
}

function showChartEmptyState() {
  const canvas = document.getElementById('coupon-chart');
  const box = canvas && canvas.parentElement;
  if (!box) return;
  let msg = document.getElementById('coupon-chart-msg');
  if (!msg) {
    msg = document.createElement('div');
    msg.id = 'coupon-chart-msg';
    msg.className = 'chart-empty';
    box.appendChild(msg);
  }
  msg.innerHTML = '<div class="chart-empty-icon">&#128196;</div><div class="chart-empty-text">No coupons issued in the selected date range.</div>';
  msg.style.display = '';
}

function hideChartMessage() {
  const msg = document.getElementById('coupon-chart-msg');
  if (msg) msg.style.display = 'none';
}

/* ════════════════════════════════════════════════════════════
   ALL SALES – table with search, filter, pagination, CSV
   ════════════════════════════════════════════════════════════ */
function loadAllSales() {
  // Populate the employee filter dropdown
  const emps = DB.employees.filter(e => e.role !== 'admin');
  const sel = document.getElementById('filter-emp');
  const existing = Array.from(sel.options).map(o => o.value);
  emps.forEach(e => {
    if (!existing.includes(e.id)) {
      const opt = document.createElement('option');
      opt.value = e.id;
      opt.textContent = e.name;
      sel.appendChild(opt);
    }
  });
  salesPageState.page = 1;
  renderSalesTable();
}

function getFilteredSales() {
  const q = document.getElementById('search-sales').value.toLowerCase();
  const empF = document.getElementById('filter-emp').value;
  let sales = DB.sales;

  if (empF) sales = sales.filter(s => s.employeeId === empF);
  if (q) sales = sales.filter(s => {
    const couponBlob = (s.coupon || '') + ' ' + (s.coupon1 || '') + ' ' + (s.coupon2 || '') + ' ' + (s.coupon3 || '') + ' ' + (s.coupon4 || '');
    return s.name.toLowerCase().includes(q) ||
      couponBlob.toLowerCase().includes(q) ||
      s.phone.includes(q);
  });
  return sales;
}

function renderSalesTable() {
  const sales = getFilteredSales();

  document.getElementById('all-count').textContent = sales.length + ' records found';

  // Pagination
  const paginated = window.Pagination ?
    window.Pagination.paginate(sales, salesPageState.page, salesPageState.perPage) :
    { items: sales, page: 1, pages: 1 };

  const tbody = document.getElementById('all-log');
  const displaySales = paginated.items;

  if (!displaySales.length) {
    tbody.innerHTML = '<tr><td colspan="17" class="empty-row">No records found</td></tr>';
    renderPagination('sales-pagination', 1, 1, function(p) { salesPageState.page = p; renderSalesTable(); });
    return;
  }

  const startIdx = paginated.start || 0;

  // Build a quick lookup: employeeId → can edit status?
  // Logic: check if that employee has statusedit permission ON.
  // Admin (logged-in user) can always see all — this controls
  // per-sale edit ability based on WHOSE sale it is.
  function canEditStatus(employeeId) {
    if (!employeeId) return true;
    // Search in both employees cache and sales employee data
    const emp = DB.employees.find(e => e.id === employeeId);
    if (!emp) {
      // Employee not in cache yet — default allow so admin isn't blocked
      console.log('[Access] Employee not in cache for id:', employeeId);
      return true;
    }
    if (emp.role === 'admin') return true;
    const perms = getEmployeePermissions(emp);
    console.log('[Access] Employee:', emp.name, '| statusedit:', perms['statusedit']);
    return !!perms['statusedit'];
  }

  tbody.innerHTML = displaySales.map((s, i) => {
    const statusAllowed = canEditStatus(s.employeeId);
    // Builds a status <select> (or read-only badge) for coupon slot n (1-4)
    function statusCellFor(n) {
      const st = s['status' + n] || s.status || 'Not Claim';
      return statusAllowed
        ? `<select class="status-select ${ (st === 'Claim') ? 'is-claim' : 'is-notclaim' }" onchange="changeCouponStatus('${s.id}', ${n}, this.value)">
            <option value="Not Claim" ${ (st !== 'Claim') ? 'selected' : '' }>Not Claim</option>
            <option value="Claim" ${ (st === 'Claim') ? 'selected' : '' }>Claim</option>
          </select>`
        : `<span class="status-badge ${ (st === 'Claim') ? 'is-claim' : 'is-notclaim' }" style="padding:4px 10px;border-radius:20px;font-size:12px;font-weight:600;display:inline-block">
            ${ st === 'Claim' ? 'Claim' : 'Not Claim' }
          </span>`;
    }
    // Fallback for older sale records saved before coupon1-4 fields existed
    const c1 = s.coupon1 || (s.coupons && s.coupons[0]) || '';
    const c2 = s.coupon2 || (s.coupons && s.coupons[1]) || '';
    const c3 = s.coupon3 || (s.coupons && s.coupons[2]) || '';
    const c4 = s.coupon4 || (s.coupons && s.coupons[3]) || '';
    return `
    <tr>
      <td style="color:var(--text-light)">${startIdx + i + 1}</td>
      <td style="font-size:11px">${s.ts}</td>
      <td>${s.employeeName || '—'}</td>
      <td><strong>${s.name}</strong></td>
      <td>${s.phone}</td>
      <td style="font-size:12px">${s.machine}</td>
      <td style="font-size:12px">${s.invoice}</td>
      <td style="font-family:monospace;font-weight:700;color:var(--green);font-size:13px">${c1}</td>
      <td>${statusCellFor(1)}</td>
      <td style="font-family:monospace;font-weight:700;color:var(--green);font-size:13px">${c2}</td>
      <td>${statusCellFor(2)}</td>
      <td style="font-family:monospace;font-weight:700;color:var(--green);font-size:13px">${c3}</td>
      <td>${statusCellFor(3)}</td>
      <td style="font-family:monospace;font-weight:700;color:var(--green);font-size:13px">${c4}</td>
      <td>${statusCellFor(4)}</td>
      <td>
        <div class="coupon-thumb-wrap">
          <canvas class="coupon-thumb loading" id="thumb-${s.id}" data-sale-id="${s.id}"></canvas>
          <button class="btn-dl-mini" title="Download coupon image" onclick="downloadRowCoupon('${s.id}')">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 15V3m0 12-4-4m4 4 4-4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17"/></svg>
          </button>
        </div>
      </td>
      <td>
        <div style="display:flex;flex-direction:column;gap:3px">
          ${ s.waSent === true
              ? '<span class="status-badge is-claim" title="Text message sent automatically via WhatsApp">&#9989; Text</span>'
              : s.waSent === false
                ? '<span class="status-badge is-notclaim" title="' + (s.waError || 'Send failed') + '">&#9888;&#65039; Text</span>'
                : '<span class="status-badge" style="background:rgba(0,0,0,0.06);color:var(--text-light)">&#8230; Text</span>'
          }
          ${ s.waImagesSent === true
              ? '<span class="status-badge is-claim" title="All 4 coupon images sent via WhatsApp">&#9989; Images</span>'
              : s.waImagesSent === false
                ? '<span class="status-badge is-notclaim" title="' + (s.waImagesError || 'Image send failed') + (s.waImagesSentCount ? ' (' + s.waImagesSentCount + '/4 sent)' : '') + '">&#9888;&#65039; Images</span>'
                : '<span class="status-badge" style="background:rgba(0,0,0,0.06);color:var(--text-light)">&#8230; Images</span>'
          }
        </div>
      </td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn sm outline" onclick="openEditSale('${s.id}')" title="Edit">&#9998;</button>
          <button class="btn sm red" onclick="openDeleteSale('${s.id}','${s.name}')" title="Delete">&#128465;</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  // Draw thumbnails
  displaySales.forEach(s => drawSaleThumb(s));

  // Render pagination controls
  renderPagination('sales-pagination', paginated.page, paginated.pages, function(p) {
    salesPageState.page = p;
    renderSalesTable();
  });
}

/* Helper for pagination rendering */
function renderPagination(containerId, page, pages, callback) {
  const container = document.getElementById(containerId);
  if (!container || !window.Pagination) {
    if (container) container.innerHTML = '';
    return;
  }
  window.Pagination.render(container, page, pages, callback);
}

/* Toggle a single coupon's claim status (1-4) within a sale */
async function changeCouponStatus(id, n, status) {
  try {
    await setSaleCouponStatus(id, n, status);
    renderSalesTable();
    if (window.toast) toast.success('Coupon ' + n + ' status updated to ' + status);
  } catch (e) {
    if (window.toast) toast.error('Update failed: ' + e.message);
    else alert('Update failed: ' + e.message);
  }
}

function drawRowThumb(s) {
  drawSaleThumb(s);
}

/* Download coupon image(s) for a sale row */
function downloadRowCoupon(saleId) {
  const s = DB.sales.find(x => x.id === saleId);
  if (!s) return;
  const codes = s.coupons || String(s.coupon || '').split('|').map(x => x.trim()).filter(Boolean);
  if (!codes.length) return;
  let count = 0;
  codes.forEach((code, i) => {
    setTimeout(() => {
      const cv = document.createElement('canvas');
      drawCardInto(cv, (s.name || '').toUpperCase(), (s.machine || '').toUpperCase(), code, () => {
        const a = document.createElement('a');
        a.download = 'AgriWorld_' + code + '.png';
        a.href = cv.toDataURL('image/png');
        a.click();
        count++;
        if (count === codes.length && window.toast) {
          toast.success('Downloaded ' + count + ' coupon(s)');
        }
      });
    }, i * 350);
  });
}

/* Export all sales to CSV */
function exportCSV() {
  const sales = DB.sales;
  const rows = [['#', 'Date', 'Employee', 'Customer', 'Phone', 'Machine', 'Coupon 1', 'Status 1', 'Coupon 2', 'Status 2', 'Coupon 3', 'Status 3', 'Coupon 4', 'Status 4']];
  sales.forEach((s, i) => {
    const c1 = s.coupon1 || (s.coupons && s.coupons[0]) || '';
    const c2 = s.coupon2 || (s.coupons && s.coupons[1]) || '';
    const c3 = s.coupon3 || (s.coupons && s.coupons[2]) || '';
    const c4 = s.coupon4 || (s.coupons && s.coupons[3]) || '';
    const st1 = s.status1 || s.status || 'Not Claim';
    const st2 = s.status2 || s.status || 'Not Claim';
    const st3 = s.status3 || s.status || 'Not Claim';
    const st4 = s.status4 || s.status || 'Not Claim';
    rows.push([i + 1, s.ts, s.employeeName || '', s.name, s.phone, s.machine, c1, st1, c2, st2, c3, st3, c4, st4]);
  });
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csv);
  a.download = 'AgriWorld_Sales_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  if (window.toast) toast.success('CSV exported: ' + sales.length + ' records');
}

/* ════════════════════════════════════════════════════════════
   EMPLOYEES – add + list with pagination
   ════════════════════════════════════════════════════════════ */
async function addEmployee() {
  const name = document.getElementById('e-name').value.trim();
  const user = document.getElementById('e-user').value.trim().toLowerCase();
  const pass = document.getElementById('e-pass').value;
  const phone = document.getElementById('e-phone').value.trim();

  if (!name || !user || !pass) {
    showAlert('emp-err', 'Name, username, and password are all required');
    if (window.toast) toast.error('Please fill all required fields');
    return;
  }
  if (pass.length < 6) {
    showAlert('emp-err', 'Password must be at least 6 characters');
    if (window.toast) toast.error('Password too short');
    return;
  }
  if (DB.employees.find(e => e.username === user)) {
    showAlert('emp-err', 'This username is already in use');
    if (window.toast) toast.error('Username already exists');
    return;
  }

  const btn = (window.event && window.event.target) || null;
  if (btn) { btn.disabled = true; btn.innerHTML = 'Adding... <span class="spin"></span>'; }
  try {
    await createEmployee({ name, username: user, password: pass, phone, permissions: defaultPermissions() });
    showAlert('emp-ok', name + ' added successfully!');
    if (window.toast) toast.success(name + ' added successfully');
    document.getElementById('e-name').value = '';
    document.getElementById('e-user').value = '';
    document.getElementById('e-pass').value = '';
    document.getElementById('e-phone').value = '';
    empPageState.page = 1;
    loadEmployees();
  } catch (e) {
    const msg = (e.code === 'auth/email-already-in-use')
      ? 'This username is already in use'
      : (e.code === 'auth/weak-password' ? 'Password is too weak' : ('Add failed: ' + e.message));
    showAlert('emp-err', msg);
    if (window.toast) toast.error(msg);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Add Employee'; }
  }
}

function loadEmployees() {
  const emps = DB.employees.filter(e => e.role !== 'admin');
  const sales = DB.sales;
  const tbody = document.getElementById('emp-list');

  if (!emps.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row">No employees yet. Add one above.</td></tr>';
    renderPagination('emp-pagination', 1, 1, function(){});
    return;
  }

  // Pagination
  const paginated = window.Pagination ?
    window.Pagination.paginate(emps, empPageState.page, empPageState.perPage) :
    { items: emps, page: 1, pages: 1, start: 0 };

  const startIdx = paginated.start || 0;
  tbody.innerHTML = paginated.items.map((e, i) => {
    const cnt = sales.filter(s => s.employeeId === e.id).length;
    return `<tr>
      <td style="color:var(--text-light)">${startIdx + i + 1}</td>
      <td><strong>${e.name}</strong></td>
      <td style="font-family:monospace;font-size:13px">${e.username}</td>
      <td>${e.phone || '—'}</td>
      <td><span class="sales-badge">${cnt} sales</span></td>
      <td style="font-size:12px">${e.joined || '—'}</td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn sm outline" onclick="openEditEmp('${e.id}')" title="Edit">&#9998; Edit</button>
          <button class="btn sm red" onclick="openDeleteEmp('${e.id}','${e.name}')" title="Delete">&#128465;</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  // Render pagination
  renderPagination('emp-pagination', paginated.page, paginated.pages, function(p) {
    empPageState.page = p;
    loadEmployees();
  });
}

/* ════════════════════════════════════════════════════════════
   EMPLOYEE ACCESS MANAGEMENT
   ════════════════════════════════════════════════════════════ */
function loadAccessPage() {
  const emps = DB.employees.filter(e => e.role !== 'admin');
  const sel = document.getElementById('access-emp-select');
  const prevValue = sel.value;

  sel.innerHTML = '<option value="">— Select an employee —</option>' +
    emps.map(e => `<option value="${e.id}">${e.name} (${e.username})</option>`).join('');

  if (prevValue && emps.find(e => e.id === prevValue)) {
    sel.value = prevValue;
    loadAccessForSelectedEmployee();
  } else {
    document.getElementById('access-perms-card').style.display = 'none';
  }
}

function loadAccessForSelectedEmployee() {
  const empId = document.getElementById('access-emp-select').value;
  const card = document.getElementById('access-perms-card');

  if (!empId) {
    card.style.display = 'none';
    return;
  }

  const emp = DB.employees.find(e => e.id === empId);
  if (!emp) {
    card.style.display = 'none';
    return;
  }

  card.style.display = '';
  document.getElementById('access-emp-name').textContent = emp.name;
  document.getElementById('access-ok').style.display = 'none';

  const perms = getEmployeePermissions(emp);
  document.getElementById('access-checklist').innerHTML = MODULES.map(m => `
    <label>
      <input type="checkbox" data-module-key="${m.key}" ${perms[m.key] ? 'checked' : ''}>
      ${m.label}
    </label>
  `).join('');
}

async function saveEmployeeAccess() {
  const empId = document.getElementById('access-emp-select').value;
  if (!empId) return;
  const emp = DB.employees.find(e => e.id === empId);
  if (!emp) return;

  const checkboxes = document.querySelectorAll('#access-checklist input[data-module-key]');
  const perms = {};
  checkboxes.forEach(cb => { perms[cb.getAttribute('data-module-key')] = cb.checked; });

  try {
    await setEmployeePermissions(empId, perms);

    // Immediately update local cache so All Sales reflects new permission
    // without waiting for Firestore onSnapshot round-trip
    const cached = Store.cache.employees.find(e => e.id === empId);
    if (cached) cached.permissions = perms;

    showAlert('access-ok', emp.name + ' permissions saved successfully');
    const statusMsg = perms['statusedit'] ? 'Status Edit ENABLED ✅' : 'Status Edit DISABLED 🔒';
    if (window.toast) toast.success(emp.name + "' permissions saved! " + statusMsg);

    // Re-render sales table immediately if it is visible
    if (typeof renderSalesTable === 'function') renderSalesTable();

  } catch (e) {
    const msg = 'Save failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

/* ════════════════════════════════════════════════════════════
   MODALS – edit / delete
   ════════════════════════════════════════════════════════════ */
let pendingDelete = null;

function openEditSale(id) {
  const s = DB.sales.find(x => x.id === id);
  if (!s) return;
  document.getElementById('edit-id').value = id;
  document.getElementById('edit-name').value = s.name;
  document.getElementById('edit-phone').value = s.phone;
  document.getElementById('edit-machine').value = s.machine;
  document.getElementById('edit-coupon1').value = s.coupon1 || (s.coupons && s.coupons[0]) || '';
  document.getElementById('edit-coupon2').value = s.coupon2 || (s.coupons && s.coupons[1]) || '';
  document.getElementById('edit-coupon3').value = s.coupon3 || (s.coupons && s.coupons[2]) || '';
  document.getElementById('edit-coupon4').value = s.coupon4 || (s.coupons && s.coupons[3]) || '';
  document.getElementById('edit-status1').value = s.status1 || s.status || 'Not Claim';
  document.getElementById('edit-status2').value = s.status2 || s.status || 'Not Claim';
  document.getElementById('edit-status3').value = s.status3 || s.status || 'Not Claim';
  document.getElementById('edit-status4').value = s.status4 || s.status || 'Not Claim';
  document.getElementById('edit-modal').classList.add('open');
}

async function saveEdit() {
  const id = document.getElementById('edit-id').value;
  const coupon1 = document.getElementById('edit-coupon1').value.trim();
  const coupon2 = document.getElementById('edit-coupon2').value.trim();
  const coupon3 = document.getElementById('edit-coupon3').value.trim();
  const coupon4 = document.getElementById('edit-coupon4').value.trim();
  const couponsArr = [coupon1, coupon2, coupon3, coupon4].filter(Boolean);
  const status1 = document.getElementById('edit-status1').value;
  const status2 = document.getElementById('edit-status2').value;
  const status3 = document.getElementById('edit-status3').value;
  const status4 = document.getElementById('edit-status4').value;
  const patch = {
    name: document.getElementById('edit-name').value.trim(),
    phone: document.getElementById('edit-phone').value.trim(),
    machine: document.getElementById('edit-machine').value.trim(),
    coupon1, coupon2, coupon3, coupon4,
    coupon: couponsArr.join(' | '),
    coupons: couponsArr,
    status1, status2, status3, status4
  };
  try {
    await updateSale(id, patch);
    closeModal('edit-modal');
    renderSalesTable();
    if (window.toast) toast.success('Sale record updated');
  } catch (e) {
    const msg = 'Save failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

function openDeleteSale(id, name) {
  pendingDelete = { type: 'sale', id };
  document.getElementById('del-msg').textContent = 'Delete sale record for "' + name + '"?';
  document.getElementById('del-modal').classList.add('open');
}

function openEditEmp(id) {
  const e = DB.employees.find(x => x.id === id);
  if (!e) return;
  document.getElementById('ee-id').value = id;
  document.getElementById('ee-name').value = e.name;
  document.getElementById('ee-user').value = e.username;
  document.getElementById('ee-pass').value = '';
  document.getElementById('ee-phone').value = e.phone || '';
  document.getElementById('edit-emp-modal').classList.add('open');
}

async function saveEmpEdit() {
  const id = document.getElementById('ee-id').value;
  const newUser = document.getElementById('ee-user').value.trim().toLowerCase();
  if (DB.employees.find(e => e.id !== id && e.username === newUser)) {
    const msg = 'This username is already in use';
    if (window.toast) toast.error(msg);
    else alert(msg);
    return;
  }

  const patch = {
    name: document.getElementById('ee-name').value.trim(),
    username: newUser,
    phone: document.getElementById('ee-phone').value.trim()
  };
  const newPass = document.getElementById('ee-pass').value;
  try {
    await updateEmployee(id, patch);
    if (newPass) {
      const note = 'Profile saved. Note: password changes require SETUP.md procedure.';
      if (window.toast) toast.warning(note);
    } else {
      if (window.toast) toast.success('Employee updated');
    }
    closeModal('edit-emp-modal');
    loadEmployees();
  } catch (e) {
    const msg = 'Save failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

function openDeleteEmp(id, name) {
  pendingDelete = { type: 'employee', id };
  document.getElementById('del-msg').textContent = 'Delete employee "' + name + '"? Their sales history will remain.';
  document.getElementById('del-modal').classList.add('open');
}

async function confirmDelete() {
  if (!pendingDelete) return;
  const job = pendingDelete;
  pendingDelete = null;
  closeModal('del-modal');
  try {
    if (job.type === 'sale') {
      await softDeleteSale(job.id);
      loadAllSales();
      if (window.toast) toast.success('Sale record deleted');
    } else {
      await softDeleteEmployee(job.id);
      loadEmployees();
      if (window.toast) toast.success('Employee deleted');
    }
  } catch (e) {
    const msg = 'Delete failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

/* ════════════════════════════════════════════════════════════
   PAGE INIT
   ════════════════════════════════════════════════════════════ */
let _activeAdminPage = 'dashboard';

(function initAdminDashboard() {
  // Use async IIFE
  (async function() {
    // Block access unless an ADMIN is logged in
    currentUser = await requireAuth('admin');
    if (!currentUser) return;

    // Init back-button guard
    if (window.BackButtonGuard) window.BackButtonGuard.init();

    // Realtime: when Firestore pushes a change, refresh the open tab
    window.addEventListener('aw:datachanged', () => {
      if (_activeAdminPage === 'dashboard') loadDashboard();
      else if (_activeAdminPage === 'all-sales') renderSalesTable();
      else if (_activeAdminPage === 'employees') loadEmployees();
      else if (_activeAdminPage === 'access') { /* selection-driven; leave as is */ }
    });

    document.getElementById('hdr-name').textContent = currentUser.name;
    document.getElementById('hdr-role').textContent = 'Admin';

    // Employee filter for All Sales
    document.getElementById('filter-emp').addEventListener('change', function() {
      salesPageState.page = 1;
      renderSalesTable();
    });

    // Coupon date-range filter
    document.getElementById('cpn-from').addEventListener('change', renderCouponReport);
    document.getElementById('cpn-to').addEventListener('change', renderCouponReport);

    // Close modals on backdrop click
    document.querySelectorAll('.modal-bg').forEach(bg => {
      bg.addEventListener('click', function(e) {
        if (e.target === this) this.classList.remove('open');
      });
    });

    // Welcome toast
    if (window.toast) toast.success('Welcome back, ' + currentUser.name + '!');

    // Show default tab
    loadDashboard();
  })();
})();
