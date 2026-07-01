/* ============================================================
   admin-login.js  (classic script)
   UI logic for the login page. Now async because authentication
   goes through Firebase. UI/markup/workflow unchanged.
   Requires: firebase-init.js, common.js, auth.js
   ============================================================ */

let selectedRole = 'employee';

function selectRole(role) {
  selectedRole = role;
  document.getElementById('tab-emp').classList.toggle('active', role === 'employee');
  document.getElementById('tab-adm').classList.toggle('active', role === 'admin');
}

async function doLogin() {
  const username = document.getElementById('l-user').value.trim();
  const password = document.getElementById('l-pass').value;
  const btn = document.querySelector('.login-btn');

  if (!username || !password) {
    return showLoginError('Username மற்றும் password இரண்டும் enter பண்ணுங்க.');
  }

  const oldLabel = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'Logging in… <span class="spin"></span>'; }

  try {
    const user = await authenticate(username, password, selectedRole);
    document.getElementById('login-err').style.display = 'none';
    document.getElementById('l-pass').value = '';
    window.location.href = user.role === 'admin' ? PAGES.admin : PAGES.employee;
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = oldLabel || 'Login'; }
    if (e.message === 'wrong-role') {
      showLoginError('இந்த account அந்த role-க்கு இல்ல. சரியான tab select பண்ணுங்க.');
    } else if (e.message === 'no-profile') {
      showLoginError('Account active-ஆ இல்ல. Admin-ஐ contact பண்ணுங்க.');
    } else {
      showLoginError('Username அல்லது password தவறு. மீண்டும் try பண்ணுங்க.');
    }
  }
}

function showLoginError(msg) {
  const errBox = document.getElementById('login-err');
  errBox.textContent = msg;
  errBox.style.display = 'block';
}

/* If already signed in, skip the form and go to the dashboard. */
(async function redirectIfLoggedIn() {
  try {
    const user = await getCurrentUser();
    if (user && user.active !== 0) {
      window.location.replace(user.role === 'admin' ? PAGES.admin : PAGES.employee);
    }
  } catch (e) { /* not signed in — show the form */ }
})();
