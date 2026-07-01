/* ============================================================
   employee-dashboard.js
   THE AGRI WORLD - Employee Dashboard Logic

   Features:
     - New Sale   : customer form + 4-coupon generation + WhatsApp
     - My Sales   : searchable, filterable, paginated history
     - Toast      : success/error notifications via toast.js
     - Stats      : employee quick-stats bar

   Requires: common.js, auth.js, toast.js, pagination.js
   ============================================================ */

let currentUser = null;
let editingSaleId = null;

/* Pagination state for My Sales */
let mySalesPageState = { page: 1, perPage: 10 };

/* ════════════════════════════════════════════════════════════
   NAVIGATION
   ════════════════════════════════════════════════════════════ */
function moduleKeyForPage(pageId) {
  const mod = MODULES.find(m => m.page === pageId);
  return mod ? mod.key : null;
}

function showPage(id, btn) {
  const moduleKey = moduleKeyForPage(id);
  if (moduleKey && !employeeCanAccess(currentUser, moduleKey)) {
    return;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');

  document.querySelectorAll('#nav-emp button')
    .forEach(b => b.classList.remove('active'));

  if (btn) btn.classList.add('active');

  if (id === 'my-history') {
    loadMyHistory();
  }
  if (id === 'dashboard') {
    loadEmpDashboard();
  }
}

/* Shows/hides each nav button according to the permissions the
   admin has granted this employee (Admin → Access Control).
   Only modules the admin has explicitly checked are visible;
   everything else stays hidden, no matter what page:null means
   for modules that don't have a dashboard page yet.
   Called on load and again whenever permissions change in
   realtime, so the nav always matches what's actually allowed. */
function applyEmployeePermissions() {
  if (!currentUser) return;

  const navButtons = document.querySelectorAll('#nav-emp button[data-module]');
  navButtons.forEach(btn => {
    const moduleKey = btn.getAttribute('data-module');
    const allowed = employeeCanAccess(currentUser, moduleKey);
    btn.style.display = allowed ? '' : 'none';
  });

  // If the page currently open just got revoked, fall back to the
  // first module the employee still has access to (or show nothing
  // if they have none, to avoid leaving a blocked page on screen).
  const activePage = document.querySelector('.page.active');
  if (activePage) {
    const activeId = activePage.id.replace(/^page-/, '');
    const activeModuleKey = moduleKeyForPage(activeId);
    if (activeModuleKey && !employeeCanAccess(currentUser, activeModuleKey)) {
      const firstAllowedBtn = Array.from(navButtons)
        .find(b => b.style.display !== 'none');
      if (firstAllowedBtn) {
        firstAllowedBtn.click();
      } else {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      }
    }
  }
}

/* ════════════════════════════════════════════════════════════
   EMPLOYEE STATS
   ════════════════════════════════════════════════════════════ */
function updateEmployeeStats() {
  const sales = DB.sales.filter(s => s.employeeId === currentUser.id);
  const now = new Date();
  const todayKey = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');

  // This week
  const dayOfWeek = now.getDay();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayOfWeek);
  const weekStartKey = weekStart.getFullYear() + '-' +
    String(weekStart.getMonth() + 1).padStart(2, '0') + '-' +
    String(weekStart.getDate()).padStart(2, '0');

  const todaySales = sales.filter(s => getSaleDateKey(s) === todayKey);
  const weekSales = sales.filter(s => {
    const key = getSaleDateKey(s);
    return key && key >= weekStartKey;
  });

  animateStatNum('emp-stat-total', sales.length);
  animateStatNum('emp-stat-today', todaySales.length);
  animateStatNum('emp-stat-week', weekSales.length);
}

function animateStatNum(elementId, target) {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (target === 0) { el.textContent = '0'; return; }
  const duration = 500;
  const start = performance.now();
  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(target * eased);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

/* ════════════════════════════════════════════════════════════
   DASHBOARD MODULE (employee-scoped overview, mirrors admin's
   Dashboard page but filtered to currentUser's own sales)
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

function loadEmpDashboard() {
  if (!currentUser) return;
  const sales = DB.sales.filter(s => s.employeeId === currentUser.id);
  const now = new Date();
  const todayKey = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');
  const dayOfWeek = now.getDay();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayOfWeek);
  const weekStartKey = weekStart.getFullYear() + '-' +
    String(weekStart.getMonth() + 1).padStart(2, '0') + '-' +
    String(weekStart.getDate()).padStart(2, '0');

  const todaySales = sales.filter(s => getSaleDateKey(s) === todayKey);
  const weekSales = sales.filter(s => {
    const key = getSaleDateKey(s);
    return key && key >= weekStartKey;
  });

  // Total coupon codes (4 per sale)
  const totalCoupons = sales.reduce((sum, s) => {
    const count = (s.coupons && s.coupons.length) ? s.coupons.length
      : (s.coupon ? String(s.coupon).split('|').filter(Boolean).length : 0);
    return sum + count;
  }, 0);

  document.getElementById('dash-stat-total').textContent = sales.length;
  document.getElementById('dash-stat-today').textContent = todaySales.length;
  document.getElementById('dash-stat-week').textContent = weekSales.length;
  document.getElementById('dash-stat-coupons').textContent = totalCoupons;

  animateDashNumbers();

  renderEmpActivityFeed(sales.slice(0, 10));

  // Default the coupon date-range filter to "Last 30 Days" on first load
  if (!document.getElementById('dash-cpn-from').value && !document.getElementById('dash-cpn-to').value) {
    empQuickRange(30);
  } else {
    renderEmpCouponReport();
  }
}

/* Animate stat numbers with count-up effect (Dashboard page only) */
function animateDashNumbers() {
  const nums = document.querySelectorAll('#page-dashboard .stat .num, #page-dashboard .coupon-summary-num');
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

/* Render this employee's recent activity feed */
function renderEmpActivityFeed(recent) {
  const container = document.getElementById('emp-recent-log-container');
  const countEl = document.getElementById('emp-activity-count');
  if (!countEl || !currentUser) return;

  const totalOwn = DB.sales.filter(s => s.employeeId === currentUser.id).length;
  countEl.textContent = totalOwn + ' total sales';

  if (!recent || !recent.length) {
    if (container) container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">&#128230;</div><div class="empty-state-title">No recent activity</div><div class="empty-state-desc">Your sales will appear here once you create them.</div></div>';
    return;
  }

  const icons = { sale: '&#128176;', claim: '&#9989;' };

  var html = '<div class="timeline">';
  recent.forEach(function(s) {
    var anyClaimed = s.status === 'Claim' || s.status1 === 'Claim' || s.status2 === 'Claim' || s.status3 === 'Claim' || s.status4 === 'Claim';
    var icon = anyClaimed ? icons.claim : icons.sale;
    html += '<div class="timeline-item">';
    html += '<div class="timeline-meta">' + (s.ts || '—') + '</div>';
    html += '<div class="timeline-content"><strong>' + s.name + '</strong> purchased <strong>' + s.machine + '</strong> &mdash; <span style="font-family:monospace;color:var(--green);font-weight:600;">' + s.coupon + '</span></div>';
    html += '</div>';
  });
  html += '</div>';

  if (container) container.innerHTML = html;
}

/* Fills the From/To inputs with a quick preset range */
function empQuickRange(days) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  document.getElementById('dash-cpn-from').value = fmt(from);
  document.getElementById('dash-cpn-to').value = fmt(to);
  renderEmpCouponReport();
}

function empApplyCouponFilter() {
  renderEmpCouponReport();
  if (window.toast) toast.info('Filter applied');
}

function empResetCouponFilter() {
  document.getElementById('dash-cpn-from').value = '';
  document.getElementById('dash-cpn-to').value = '';
  renderEmpCouponReport();
}

let empCouponChartInstance = null;
let empChartRetryCount = 0;

function renderEmpCouponReport() {
  if (!currentUser) return;
  const fromVal = document.getElementById('dash-cpn-from').value;
  const toVal = document.getElementById('dash-cpn-to').value;
  const sales = DB.sales.filter(s => s.employeeId === currentUser.id);

  const inRange = sales.filter(s => {
    const key = getSaleDateKey(s);
    if (!key) return false;
    if (fromVal && key < fromVal) return false;
    if (toVal && key > toVal) return false;
    return true;
  });

  // Total coupon codes — and how many individual coupons are
  // Claimed vs Not Claim, using each coupon's own status slot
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

  document.getElementById('dash-cpn-range-total').textContent = totalCoupons;
  document.getElementById('dash-cpn-range-sales').textContent = inRange.length;
  document.getElementById('dash-cpn-range-claimed').textContent = claimed;
  document.getElementById('dash-cpn-range-unclaimed').textContent = unclaimed;

  animateDashNumbers();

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

  drawEmpCouponChart(prettyLabels, data);
}

function drawEmpCouponChart(labels, data) {
  const canvas = document.getElementById('emp-coupon-chart');
  if (!canvas) return;

  if (typeof Chart === 'undefined') {
    empChartRetryCount++;
    if (empChartRetryCount <= 40) {
      setTimeout(() => drawEmpCouponChart(labels, data), 250);
    } else {
      showEmpChartMessage('&#9888;&#65039;', 'Chart library could not be loaded.<br>Check your internet connection and refresh.');
    }
    return;
  }
  empChartRetryCount = 0;

  if (empCouponChartInstance) {
    empCouponChartInstance.destroy();
    empCouponChartInstance = null;
  }

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!labels.length) {
    showEmpChartMessage('&#128196;', 'No coupons issued in the selected date range.');
    return;
  }
  hideEmpChartMessage();

  const theme = document.documentElement.getAttribute('data-theme');
  const isDark = theme === 'dark';

  empCouponChartInstance = new Chart(ctx, {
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

function showEmpChartMessage(iconHtml, textHtml) {
  const canvas = document.getElementById('emp-coupon-chart');
  const box = canvas && canvas.parentElement;
  if (!box) return;
  let msg = document.getElementById('emp-coupon-chart-msg');
  if (!msg) {
    msg = document.createElement('div');
    msg.id = 'emp-coupon-chart-msg';
    msg.className = 'chart-empty';
    box.appendChild(msg);
  }
  msg.innerHTML = '<div class="chart-empty-icon">' + iconHtml + '</div><div class="chart-empty-text">' + textHtml + '</div>';
  msg.style.display = '';
}

function hideEmpChartMessage() {
  const msg = document.getElementById('emp-coupon-chart-msg');
  if (msg) msg.style.display = 'none';
}

/* ════════════════════════════════════════════════════════════
   CUSTOMER LOOKUP
   ════════════════════════════════════════════════════════════ */
function lookupCustomer() {
  const phone = document.getElementById('s-phone')
    .value.trim()
    .replace(/\D/g, '');

  if (!/^[6-9]\d{9}$/.test(phone)) {
    showAlert('sale-err', 'Enter a valid 10-digit phone number');
    if (window.toast) toast.error('Invalid phone number');
    return;
  }

  const customer = DB.customers[phone];

  if (!customer) {
    showAlert('sale-err', 'Customer not found. Create a new sale.');
    if (window.toast) toast.warning('Customer not found. Create new sale.');
    return;
  }

  document.getElementById('s-name').value = customer.name;
  document.getElementById('s-phone').value = customer.phone;
  document.getElementById('s-machine').value = customer.machine;

  if (window.toast) toast.success('Customer found: ' + customer.name);

  generateCard();
}

/* ════════════════════════════════════════════════════════════
   GENERATE SALE
   ════════════════════════════════════════════════════════════ */
async function generateCard() {
  const name = document.getElementById('s-name').value.trim();
  const phone = document.getElementById('s-phone').value.trim();
  const machine = document.getElementById('s-machine').value;
  const invoiceEl = document.getElementById('s-invoice');
  const invoice = invoiceEl ? invoiceEl.value.trim() : '';

  // Clear any coupons left on screen from a previous attempt so a
  // blocked/duplicate invoice can never be mistaken for success.
  const prevResult = document.getElementById('result-wrap');
  if (prevResult) prevResult.style.display = 'none';
  const errBox = document.getElementById('sale-err');
  if (errBox) errBox.style.display = 'none';

  if (!name) {
    showAlert('sale-err', 'Enter customer name');
    if (window.toast) toast.error('Enter customer name');
    return;
  }
  if (!phone) {
    showAlert('sale-err', 'Enter phone number');
    if (window.toast) toast.error('Enter phone number');
    return;
  }
  if (!machine) {
    showAlert('sale-err', 'Select a machine');
    if (window.toast) toast.error('Select a machine');
    return;
  }
  if (!invoice) {
    showAlert('sale-err', 'Enter invoice number');
    if (window.toast) toast.error('Enter invoice number');
    return;
  }

  const digits = phone.replace(/\D/g, '');

  if (!/^[6-9]\d{9}$/.test(digits)) {
    showAlert('sale-err', 'Invalid phone number');
    if (window.toast) toast.error('Invalid phone number');
    return;
  }

  const btn = document.getElementById('gen-btn');
  btn.disabled = true;
  btn.innerHTML = 'Checking invoice... <span class="spin"></span>';

  let invoiceReservation = null;
  try {
    invoiceReservation = await reserveInvoice(invoice, currentUser.id);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Generate 4 Coupons';
    const msg = err && err.code === 'DUPLICATE_INVOICE'
      ? err.message
      : 'Could not verify invoice number: ' + (err.message || err);
    showAlert('sale-err', msg);
    if (window.toast) toast.error(msg);
    return;
  }

  btn.innerHTML = 'Generating... <span class="spin"></span>';

  const coupons = makeCoupons(name, phone);
  const couponText = coupons.join(' | ');
  const waNum = '91' + digits;

  const today = new Date();
  const saleDate =
    today.getFullYear() + '-' +
    String(today.getMonth() + 1).padStart(2, '0') + '-' +
    String(today.getDate()).padStart(2, '0');

  document.getElementById('r-name').textContent = name;
  document.getElementById('r-machine').textContent = machine;

  // Render coupon codes with copy buttons
  const codesContainer = document.getElementById('r-codes');
  codesContainer.innerHTML = coupons.map((code, idx) =>
    '<div class="coupon-code-item">' +
    '<span>' + code + '</span>' +
    '<button class="copy-btn" onclick="copyCouponCode(\'' + code + '\')" title="Copy">&#128203;</button>' +
    '</div>'
  ).join('');

  // WhatsApp message
  const waMsg =
    '\uD83C\uDF3E THE AGRI WORLD\n\n' +
    'Customer: ' + name + '\n' +
    'Machine: ' + machine + '\n\n' +
    'Your 4 referral coupons:\n' + coupons.join('\n') +
    '\n\nThank you for your purchase!';
  document.getElementById('wa-link').href =
    'https://wa.me/' + waNum + '?text=' + encodeURIComponent(waMsg);

  renderFourCards(
    name.toUpperCase(),
    machine.toUpperCase(),
    coupons,
    async function() {
      document.getElementById('result-wrap').style.display = 'block';

      try {
        await upsertCustomer(digits, { name, phone, machine });

        const saleId = await createSale({
          employeeId: currentUser.id,
          employeeName: currentUser.name,
          name,
          phone,
          machine,
          invoice,
          invoiceNorm: invoiceReservation,
          coupon: couponText,
          coupons,
          coupon1: coupons[0] || '',
          coupon2: coupons[1] || '',
          coupon3: coupons[2] || '',
          coupon4: coupons[3] || '',
          status1: 'Not Claim',
          status2: 'Not Claim',
          status3: 'Not Claim',
          status4: 'Not Claim',
          waNum,
          saleDate,
          status: 'Not Claim'
        });

        // Best-effort: upload coupon images
        uploadCouponImages(saleId, coupons).catch(function(err) {
          console.warn('coupon image upload skipped:', err);
        });

        if (window.toast) toast.success('Sale saved! 4 coupons generated.');
        updateEmployeeStats();

      } catch (err) {
        await releaseInvoice(invoiceReservation);
        showAlert('sale-err', 'Save failed: ' + (err.message || err));
        if (window.toast) toast.error('Save failed: ' + (err.message || err));
        btn.disabled = false;
        btn.textContent = 'Generate 4 Coupons';
        return;
      }

      btn.disabled = false;
      btn.textContent = 'Generate 4 Coupons';

      document.getElementById('result-wrap').scrollIntoView({ behavior: 'smooth' });
    }
  );
}

/* Copy coupon code to clipboard */
function copyCouponCode(code) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(function() {
      if (window.toast) toast.success('Copied: ' + code);
    }).catch(function() {
      fallbackCopy(code);
    });
  } else {
    fallbackCopy(code);
  }
}

function fallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    if (window.toast) toast.success('Copied: ' + text);
  } catch(e) {
    if (window.toast) toast.error('Copy failed');
  }
  document.body.removeChild(ta);
}

/* ════════════════════════════════════════════════════════════
   RENDER FOUR COUPON CARDS
   ════════════════════════════════════════════════════════════ */
function renderFourCards(name, machine, coupons, callback) {
  const grid = document.getElementById('cards-grid');
  grid.innerHTML = '';
  window._cards = [];

  let loaded = 0;

  coupons.forEach(function(coupon, index) {
    const cell = document.createElement('div');
    cell.className = 'card-cell';

    const idx = document.createElement('div');
    idx.className = 'card-index';
    idx.textContent = index + 1;

    const canvas = document.createElement('canvas');
    canvas.className = 'gen-card';
    canvas.id = 'card-canvas-' + index;

    const dlBtn = document.createElement('button');
    dlBtn.className = 'btn-dl';
    dlBtn.innerHTML = '&#128229; Download';
    dlBtn.onclick = function() { downloadOneCard(index); };

    cell.appendChild(idx);
    cell.appendChild(canvas);
    cell.appendChild(dlBtn);
    grid.appendChild(cell);

    drawCardInto(
      canvas,
      name,
      machine,
      coupon,
      function() {
        window._cards[index] = { code: coupon, canvas: canvas };
        loaded++;
        if (loaded === coupons.length && callback) {
          callback();
        }
      }
    );
  });
}

/* ════════════════════════════════════════════════════════════
   DOWNLOAD HELPERS
   ════════════════════════════════════════════════════════════ */
function downloadOneCard(index) {
  const card = window._cards[index];
  if (!card) return;
  const a = document.createElement('a');
  a.href = card.canvas.toDataURL('image/png');
  a.download = card.code + '.png';
  a.click();
}

function downloadAllCards() {
  (window._cards || []).forEach(function(c, i) {
    setTimeout(function() { downloadOneCard(i); }, i * 300);
  });
  if (window.toast) toast.info('Downloading all 4 coupons...');
}

function downloadCouponImage(id) {
  const sale = DB.sales.find(x => x.id === id);
  if (!sale) return;
  const codes = sale.coupons && sale.coupons.length
    ? sale.coupons
    : String(sale.coupon || '').split('|').map(function(c) { return c.trim(); }).filter(Boolean);

  if (!codes.length) {
    if (sale.couponImage) {
      const a = document.createElement('a');
      a.href = sale.couponImage;
      a.download = (sale.coupon || 'coupon') + '.png';
      a.click();
    } else {
      if (window.toast) toast.error('Coupon image not found');
    }
    return;
  }

  codes.forEach(function(code, i) {
    setTimeout(function() {
      const cv = document.createElement('canvas');
      drawCardInto(
        cv,
        (sale.name || '').toUpperCase(),
        (sale.machine || '').toUpperCase(),
        code,
        function() {
          const a = document.createElement('a');
          a.download = 'AgriWorld_' + code + '.png';
          a.href = cv.toDataURL('image/png');
          a.click();
        }
      );
    }, i * 350);
  });
}

/* ════════════════════════════════════════════════════════════
   UPLOAD COUPON IMAGES
   ════════════════════════════════════════════════════════════ */
async function uploadCouponImages(saleId, codes) {
  const FB = await Store.fb();
  const name = document.getElementById('r-name').textContent;
  const machine = document.getElementById('r-machine').textContent;
  const urls = [];
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    const dataUrl = await new Promise(function(res) {
      getCouponImage(name, machine, code, res);
    });
    const path = 'coupons/' + saleId + '/' + code + '.png';
    const ref = FB.storageRef(FB.storage, path);
    await FB.uploadString(ref, dataUrl, 'data_url');
    urls.push(await FB.getDownloadURL(ref));
  }
  await updateSale(saleId, { couponImages: urls });
}

/* ════════════════════════════════════════════════════════════
   MY SALES HISTORY
   ════════════════════════════════════════════════════════════ */
function loadMyHistory() {
  applyMyFilters();
}

function applyMyFilters() {
  let sales = DB.sales.filter(function(s) { return s.employeeId === currentUser.id; });

  const keyword = document.getElementById('search-sales').value.trim().toLowerCase();
  const date = document.getElementById('search-date').value;

  if (keyword) {
    sales = sales.filter(function(s) {
      return (s.name || '').toLowerCase().includes(keyword) ||
        (s.phone || '').includes(keyword) ||
        (s.coupon || '').toLowerCase().includes(keyword);
    });
  }

  if (date) {
    sales = sales.filter(function(s) {
      if (s.saleDate) return s.saleDate === date;
      const d = new Date(s.ts);
      const dbDate =
        d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
      return dbDate === date;
    });
  }

  renderMySalesTable(sales);
}

function searchSalesByDate() {
  applyMyFilters();
}

function loadAllSales() {
  document.getElementById('search-sales').value = '';
  document.getElementById('search-date').value = '';
  mySalesPageState.page = 1;
  loadMyHistory();
}

function renderMySalesTable(sales) {
  const tbody = document.getElementById('my-log');
  document.getElementById('my-count').innerHTML = sales.length + ' Record(s)';

  if (!sales.length) {
    tbody.innerHTML = '<tr><td colspan="15" class="empty-row">No Sales Found</td></tr>';
    if (window.Pagination) {
      window.Pagination.render(document.getElementById('my-sales-pagination'), 1, 1, function(){});
    }
    return;
  }

  // Pagination
  const paginated = window.Pagination ?
    window.Pagination.paginate(sales, mySalesPageState.page, mySalesPageState.perPage) :
    { items: sales, page: 1, pages: 1, start: 0 };

  const canDelete = !!(currentUser && currentUser.canDelete);
  const canEditStatus = employeeCanAccess(currentUser, 'statusedit');
  const startIdx = paginated.start || 0;

  tbody.innerHTML = paginated.items.map(function(sale, index) {
    // Builds a status <select> (or read-only badge) for coupon slot n (1-4)
    function statusCellFor(n) {
      const st = sale['status' + n] || sale.status || 'Not Claim';
      return canEditStatus
        ? '<select class="status-select ' + (st === 'Claim' ? 'is-claim' : 'is-notclaim') + '" onchange="changeCouponStatus(\'' + sale.id + '\', ' + n + ', this.value)">' +
            '<option value="Not Claim" ' + (st !== 'Claim' ? 'selected' : '') + '>Not Claim</option>' +
            '<option value="Claim" ' + (st === 'Claim' ? 'selected' : '') + '>Claim</option>' +
          '</select>'
        : '<span class="status-badge ' + (st === 'Claim' ? 'claim' : 'not-claim') + '">' +
            (st === 'Claim' ? 'Claim' : 'Not Claim') +
          '</span>';
    }

    // Fallback for older sale records saved before coupon1-4 fields existed
    const c1 = sale.coupon1 || (sale.coupons && sale.coupons[0]) || '';
    const c2 = sale.coupon2 || (sale.coupons && sale.coupons[1]) || '';
    const c3 = sale.coupon3 || (sale.coupons && sale.coupons[2]) || '';
    const c4 = sale.coupon4 || (sale.coupons && sale.coupons[3]) || '';

    return '<tr>' +
      '<td>' + (startIdx + index + 1) + '</td>' +
      '<td>' + sale.ts + '</td>' +
      '<td><strong>' + sale.name + '</strong></td>' +
      '<td>' + sale.phone + '</td>' +
      '<td>' + sale.machine + '</td>' + '<td>' + sale.invoice + '</td>' +
      '<td style="font-family:monospace;font-weight:bold;color:var(--green)">' + c1 + '</td>' +
      '<td>' + statusCellFor(1) + '</td>' +
      '<td style="font-family:monospace;font-weight:bold;color:var(--green)">' + c2 + '</td>' +
      '<td>' + statusCellFor(2) + '</td>' +
      '<td style="font-family:monospace;font-weight:bold;color:var(--green)">' + c3 + '</td>' +
      '<td>' + statusCellFor(3) + '</td>' +
      '<td style="font-family:monospace;font-weight:bold;color:var(--green)">' + c4 + '</td>' +
      '<td>' + statusCellFor(4) + '</td>' +
      '<td>' +
        '<div class="coupon-thumb-wrap">' +
          '<canvas class="coupon-thumb loading" id="thumb-' + sale.id + '" data-sale-id="' + sale.id + '"></canvas>' +
          '<button class="btn-dl-mini" title="Download coupon image" onclick="downloadCouponImage(\'' + sale.id + '\')">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 15V3m0 12-4-4m4 4 4-4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17"/></svg>' +
          '</button>' +
        '</div>' +
      '</td>' +
      '<td>' +
        '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
          '<button class="btn sm blue" onclick="editSale(\'' + sale.id + '\')">Edit</button>' +
          (canDelete ? '<button class="btn sm red" onclick="deleteSale(\'' + sale.id + '\')">Delete</button>' : '') +
        '</div>' +
      '</td>' +
    '</tr>';
  }).join('');

  // Draw thumbnails
  paginated.items.forEach(function(sale) { drawSaleThumb(sale); });

  // Pagination controls
  if (window.Pagination) {
    window.Pagination.render(
      document.getElementById('my-sales-pagination'),
      paginated.page,
      paginated.pages,
      function(p) { mySalesPageState.page = p; applyMyFilters(); }
    );
  }
}

/* ════════════════════════════════════════════════════════════
   EDIT SALE
   ════════════════════════════════════════════════════════════ */
function editSale(id) {
  const sale = DB.sales.find(function(s) { return s.id === id; });
  if (!sale) return;
  editingSaleId = id;
  document.getElementById('edit-name').value = sale.name;
  document.getElementById('edit-phone').value = sale.phone;
  document.getElementById('edit-machine').value = sale.machine;
  document.getElementById('edit-status1').value = sale.status1 || sale.status || 'Not Claim';
  document.getElementById('edit-status2').value = sale.status2 || sale.status || 'Not Claim';
  document.getElementById('edit-status3').value = sale.status3 || sale.status || 'Not Claim';
  document.getElementById('edit-status4').value = sale.status4 || sale.status || 'Not Claim';

  // Hide the Claim Status field entirely if this employee hasn't
  // been granted the Status Edit permission, so it can't be
  // changed through the Edit modal either (mirrors the My Sales
  // table, which already swaps the dropdown for a read-only badge).
  const canEditStatus = employeeCanAccess(currentUser, 'statusedit');
  document.getElementById('edit-status-field').style.display = canEditStatus ? '' : 'none';

  document.getElementById('editSaleModal').classList.add('open');
}

async function saveEmployeeSale() {
  if (!editingSaleId) return;
  const patch = {
    name: document.getElementById('edit-name').value.trim(),
    phone: document.getElementById('edit-phone').value.trim(),
    machine: document.getElementById('edit-machine').value.trim()
  };
  // Only include status in the write if this employee is actually
  // allowed to change it — keeps the Edit modal from being a
  // backdoor around the Status Edit permission.
  if (employeeCanAccess(currentUser, 'statusedit')) {
    patch.status1 = document.getElementById('edit-status1').value;
    patch.status2 = document.getElementById('edit-status2').value;
    patch.status3 = document.getElementById('edit-status3').value;
    patch.status4 = document.getElementById('edit-status4').value;
  }
  try {
    await updateSale(editingSaleId, patch);
    closeEmployeeModal();
    loadMyHistory();
    if (window.toast) toast.success('Sale updated successfully');
  } catch (e) {
    const msg = 'Save failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

function closeEmployeeModal() {
  editingSaleId = null;
  document.getElementById('editSaleModal').classList.remove('open');
}

/* ════════════════════════════════════════════════════════════
   DELETE SALE
   ════════════════════════════════════════════════════════════ */
let deletingSaleId = null;

function deleteSale(id) {
  deletingSaleId = id;
  document.getElementById('deleteSaleModal').classList.add('open');
}

async function confirmDeleteEmployeeSale() {
  if (!deletingSaleId) return;
  const id = deletingSaleId;
  deletingSaleId = null;
  closeDeleteEmployeeModal();
  try {
    await softDeleteSale(id);
    loadMyHistory();
    updateEmployeeStats();
    if (window.toast) toast.success('Sale deleted');
  } catch (e) {
    const msg = 'Delete failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

function closeDeleteEmployeeModal() {
  deletingSaleId = null;
  document.getElementById('deleteSaleModal').classList.remove('open');
}

/* ════════════════════════════════════════════════════════════
   CHANGE STATUS (per-coupon: n = 1..4)
   ════════════════════════════════════════════════════════════ */
async function changeCouponStatus(id, n, status) {
  if (!employeeCanAccess(currentUser, 'statusedit')) {
    if (window.toast) toast.error("You don't have permission to change claim status.");
    loadMyHistory(); // re-render so the dropdown reverts to the read-only badge
    return;
  }
  try {
    await setSaleCouponStatus(id, n, status);
    loadMyHistory();
    if (window.toast) toast.success('Coupon ' + n + ' status updated to ' + status);
  } catch (e) {
    const msg = 'Update failed: ' + e.message;
    if (window.toast) toast.error(msg);
    else alert(msg);
  }
}

/* ════════════════════════════════════════════════════════════
   EXPORT CSV
   ════════════════════════════════════════════════════════════ */
function exportCSV() {
  const sales = DB.sales.filter(function(s) { return s.employeeId === currentUser.id; });
  let csv = 'Date,Customer,Phone,Machine,Coupon 1,Status 1,Coupon 2,Status 2,Coupon 3,Status 3,Coupon 4,Status 4\n';
  sales.forEach(function(s) {
    const c1 = s.coupon1 || (s.coupons && s.coupons[0]) || '';
    const c2 = s.coupon2 || (s.coupons && s.coupons[1]) || '';
    const c3 = s.coupon3 || (s.coupons && s.coupons[2]) || '';
    const c4 = s.coupon4 || (s.coupons && s.coupons[3]) || '';
    const st1 = s.status1 || s.status || 'Not Claim';
    const st2 = s.status2 || s.status || 'Not Claim';
    const st3 = s.status3 || s.status || 'Not Claim';
    const st4 = s.status4 || s.status || 'Not Claim';
    csv += '"' + s.ts + '","' + s.name + '","' + s.phone + '","' + s.machine + '","' + c1 + '","' + st1 + '","' + c2 + '","' + st2 + '","' + c3 + '","' + st3 + '","' + c4 + '","' + st4 + '"\n';
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'MySales_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  URL.revokeObjectURL(url);
  if (window.toast) toast.success('CSV exported: ' + sales.length + ' records');
}

/* ════════════════════════════════════════════════════════════
   CLOSE MODALS WHEN CLICKING OUTSIDE
   ════════════════════════════════════════════════════════════ */
window.onclick = function(e) {
  const edit = document.getElementById('editSaleModal');
  const del = document.getElementById('deleteSaleModal');
  if (e.target === edit) closeEmployeeModal();
  if (e.target === del) closeDeleteEmployeeModal();
};

/* ════════════════════════════════════════════════════════════
   PAGE INITIALIZATION
   ════════════════════════════════════════════════════════════ */
(function initEmployeeDashboard() {
  (async function() {
    currentUser = await requireAuth('employee');
    if (!currentUser) return;

    // Init back-button guard
    if (window.BackButtonGuard) window.BackButtonGuard.init();

    document.getElementById('hdr-name').textContent = currentUser.name;
    document.getElementById('hdr-role').textContent = 'Employee';

    applyEmployeePermissions();
    updateEmployeeStats();
    if (employeeCanAccess(currentUser, 'dashboard')) {
      loadEmpDashboard();
    }

    // Realtime: refresh when Firestore pushes changes
    window.addEventListener('aw:datachanged', function(e) {
      if (e.detail && e.detail.name === 'sales' &&
          document.getElementById('page-my-history').classList.contains('active')) {
        applyMyFilters();
      }
      if (e.detail && e.detail.name === 'sales' &&
          document.getElementById('page-dashboard').classList.contains('active')) {
        loadEmpDashboard();
      }
      updateEmployeeStats();
    });

    // Realtime: watch our OWN user doc so that when the admin
    // changes our module permissions in Access Control, the nav
    // updates immediately for this session — no re-login needed.
    const FB = await Store.fb();
    FB.onSnapshot(FB.doc(FB.db, COLL.users, currentUser.id), function(snap) {
      if (!snap.exists()) return;
      currentUser = Object.assign({ id: snap.id }, snap.data());
      applyEmployeePermissions();
    });

    if (employeeCanAccess(currentUser, 'mysales')) {
      loadMyHistory();
    }

    // Welcome toast
    if (window.toast) toast.success('Welcome, ' + currentUser.name + '!');
  })();
})();
