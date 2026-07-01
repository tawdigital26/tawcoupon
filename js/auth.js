/* ============================================================
   auth.js   (classic script — functions stay global)
   ------------------------------------------------------------
   Authentication, now backed by Firebase Auth + a /users
   Firestore profile, replacing the old sessionStorage fake auth.

   Login is still username-based in the UI; we map the username to
   a synthetic Auth email (<username>@agriworld.app — see
   firebase-init.js) so the existing login screen and role tabs
   work unchanged. After a successful sign-in we load the matching
   /users/{uid} profile, verify it is active and has the role the
   user picked on the tab, then start the realtime Store.

   Public surface used by the rest of the app:
     PAGES                       redirect targets (unchanged)
     authenticate(u,p,role)      async -> profile | throws Error
     getCurrentUser()            async -> profile | null
     requireAuth(role)           async page guard -> profile | null
     logout()                    sign out + back to login
     changeMyPassword(cur,new)   profile self-service (Profile page)
     adminResetEmployeePassword  admin resets an employee login
   Requires: firebase-init.js (window.FB), common.js (Store, DB).
   ============================================================ */

const PAGES = {
  login:    'index.html',
  admin:    'admin-dashboard.html',
  employee: 'employee-dashboard.html'
};

/* Loads the Firestore profile for a uid (or null). */
async function loadProfile(uid) {
  const FB = window.FB;
  const snap = await FB.getDoc(FB.doc(FB.db, 'users', uid));
  if (!snap.exists()) return null;
  return Object.assign({ id: snap.id }, snap.data());
}

/* ── LOGIN ───────────────────────────────────────────────────
   Signs in, verifies role + active, starts realtime data.
   Throws Error('reason') on any failure so the caller can show a
   localized message. */
async function authenticate(username, password, role) {
  await window.firebaseReady;
  const FB = window.FB;
  const email = FB.usernameToEmail(username);

  let cred;
  try {
    cred = await FB.signInWithEmailAndPassword(FB.auth, email, password);
  } catch (e) {
    throw new Error('bad-credentials');
  }

  const profile = await loadProfile(cred.user.uid);
  if (!profile || profile.active === 0) {
    await FB.signOut(FB.auth);
    throw new Error('no-profile');
  }
  if (profile.role !== role) {
    await FB.signOut(FB.auth);
    throw new Error('wrong-role');
  }

  await Store.start(profile);   // hydrate realtime cache before redirect
  return profile;
}

/* Session is owned by Firebase (persists across navigation). This
   returns the current profile or null. */
async function getCurrentUser() {
  await window.firebaseReady;
  const FB = window.FB;
  const user = await new Promise(res => {
    const off = FB.onAuthStateChanged(FB.auth, u => { off(); res(u); });
  });
  if (!user) return null;
  return loadProfile(user.uid);
}

/* Kept so old call sites don't break; the real session is the
   Firebase one, so these are no-ops. */
function saveSession() { /* Firebase persists the session itself */ }
function clearSession() { /* handled by signOut */ }

/* ── PAGE GUARD (async) ──────────────────────────────────────
   Use at the top of each dashboard:  await requireAuth('admin').
   Redirects to login when nobody is signed in or the role is
   wrong, and returns the profile (with realtime Store started). */
async function requireAuth(requiredRole) {
  const user = await getCurrentUser();
  if (!user || user.active === 0 || user.role !== requiredRole) {
    window.location.replace(PAGES.login);
    return null;
  }
  await Store.start(user);
  return user;
}

/* ── LOGOUT ──────────────────────────────────────────────────*/
async function logout() {
  try { await window.firebaseReady; await window.FB.signOut(window.FB.auth); }
  catch (e) {}
  window.location.href = PAGES.login;
}

/* ── PASSWORD: self-service (Profile page) ───────────────────
   Re-authenticates with the current password, then updates it. */
async function changeMyPassword(currentPassword, newPassword) {
  await window.firebaseReady;
  const FB = window.FB;
  const user = FB.auth.currentUser;
  if (!user) throw new Error('not-signed-in');
  const cred = FB.EmailAuthProvider.credential(user.email, currentPassword);
  await FB.reauthenticateWithCredential(user, cred);
  await FB.updatePassword(user, newPassword);
}

/* ── PASSWORD: admin resets an employee login ────────────────
   Client SDKs can't set another user's password directly. This
   sends a Firebase reset email (works once employees use real
   email addresses). With synthetic @agriworld.app addresses the
   documented fallback is delete + re-add. See SETUP.md.          */
async function adminResetEmployeePassword(email) {
  await window.firebaseReady;
  await window.FB.sendPasswordResetEmail(window.FB.auth, email);
}
