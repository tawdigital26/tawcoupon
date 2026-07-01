/* ============================================================
   firebase-init.js   (loaded as <script type="module">)
   ------------------------------------------------------------
   Boots the Firebase SDK ONCE and publishes everything the rest
   of the app needs on a single global: window.FB.

   Why a global instead of ES-module imports everywhere?
   The existing app wires every button with inline handlers
   (onclick="doLogin()", onclick="addEmployee()", ...). Those
   handlers can only see GLOBAL functions, so common.js / auth.js
   / *-dashboard.js stay classic (non-module) scripts and their
   functions remain global — exactly as before. This module is
   the only ESM file; it hands the SDK to those classic scripts
   through window.FB and a window.firebaseReady promise they await
   before touching data.

   Setup required in the Firebase console (see SETUP.md):
     - Authentication → Sign-in method → Email/Password = ON
     - Firestore Database = created
     - Storage = enabled
     - Deploy firestore.rules and storage.rules
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import {
  getAuth, onAuthStateChanged,
  signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword,
  updatePassword, updateProfile,
  EmailAuthProvider, reauthenticateWithCredential,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc,
  getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, onSnapshot, serverTimestamp, writeBatch,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getStorage, ref as storageRef, uploadString, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

/* Your project config (web API keys are public identifiers, not
   secrets — access is controlled by the security rules, not by
   hiding this). */
const firebaseConfig = {
  apiKey: "AIzaSyCsv1p1gb18Y5K1jDEoQlz3oVaRleRkT88",
  authDomain: "couponproject-d4272.firebaseapp.com",
  projectId: "couponproject-d4272",
  storageBucket: "couponproject-d4272.firebasestorage.app",
  messagingSenderId: "897368161803",
  appId: "1:897368161803:web:02f67c3e6f90435e32d10e",
  measurementId: "G-ZKYQ92YD07"
};
/* PRIMARY app — the logged-in user's session lives here. */
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);
const storage = getStorage(app);

/* Analytics — only runs in the browser (not SSR / Node environments). */
const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;

/* SECONDARY app — used only so the admin can create employee
   logins WITHOUT being signed out of their own session.
   createUserWithEmailAndPassword() always signs the new user in
   on whatever Auth instance you call it on; doing it on this
   throwaway instance keeps the admin's primary session intact. */
const secondaryApp  = initializeApp(firebaseConfig, "Secondary");
const secondaryAuth = getAuth(secondaryApp);

/* Login email is synthesised from the username so the original
   username-based login UI keeps working on top of Firebase Auth
   (which is email-based). e.g. username "rajan01" -> Auth email
   "rajan01@agriworld.app". Documented in SETUP.md. */
const EMAIL_DOMAIN = "agriworld.app";
const usernameToEmail = (u) => String(u).trim().toLowerCase() + "@" + EMAIL_DOMAIN;

/* Publish a single bundle the classic scripts use. */
window.FB = {
  app, auth, db, storage, analytics, secondaryAuth,
  EMAIL_DOMAIN, usernameToEmail,
  // auth fns
  onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, updatePassword, updateProfile,
  EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail,
  // firestore fns
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, onSnapshot, serverTimestamp, writeBatch, runTransaction,
  // storage fns
  storageRef, uploadString, getDownloadURL, deleteObject
};

/* Resolve a promise the rest of the app awaits before using FB. */
window.__resolveFirebaseReady();
console.log("[firebase-init] Firebase ready:", firebaseConfig.projectId);
