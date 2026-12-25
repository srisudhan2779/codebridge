import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, setPersistence, browserLocalPersistence, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail, sendEmailVerification,
  onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const isConfigured = !firebaseConfig.apiKey.startsWith("YOUR_");
export let auth = null;
export let db = null;

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  setPersistence(auth, browserLocalPersistence).catch(console.error);
}

export function firebaseReady() {
  return Boolean(auth && db);
}

export function authUser() {
  return auth?.currentUser ?? null;
}

export function watchAuth(callback) {
  if (!auth) return callback(null);
  return onAuthStateChanged(auth, callback);
}

export async function signOutUser() {
  if (!auth) throw new Error("Firebase is not configured yet.");
  if (typeof window.__codebridgeFlushDrafts === "function") {
    await window.__codebridgeFlushDrafts();
  }
  await signOut(auth);
}

function setStatus(message, kind = "") {
  const status = document.querySelector("#auth-status");
  if (status) {
    status.textContent = message;
    status.className = `auth-status ${kind}`.trim();
  }
}

const tabs = document.querySelectorAll("[data-auth-tab]");
const signinForm = document.querySelector("#signin-form");
const signupForm = document.querySelector("#signup-form");

function selectAuthTab(target) {
  if (!signinForm || !signupForm) return;
  tabs.forEach((item) => {
    const active = item.dataset.authTab === target;
    item.classList.toggle("active", active);
    item.setAttribute("aria-selected", String(active));
  });
  signinForm.hidden = target !== "signin";
  signupForm.hidden = target !== "signup";
}

tabs.forEach((tab) => tab.addEventListener("click", () => {
  const target = tab.dataset.authTab;
  selectAuthTab(target);
  setStatus("");
}));

if (window.location.hash === "#signup") {
  selectAuthTab("signup");
}

if (signinForm) {
  signinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!firebaseReady()) {
      setStatus("Firebase is not configured. Add the project settings in js/firebase-config.js.", "is-error");
      return;
    }
    const form = new FormData(signinForm);
    try {
      await signInWithEmailAndPassword(auth, String(form.get("email")), String(form.get("password")));
      setStatus("Signed in successfully. Opening your dashboard...", "is-success");
      window.location.href = "dashboard.html";
    } catch (error) {
      setStatus(getAuthError(error), "is-error");
    }
  });
}

if (signupForm) {
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!firebaseReady()) {
      setStatus("Firebase is not configured. Add the project settings in js/firebase-config.js.", "is-error");
      return;
    }
    const form = new FormData(signupForm);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    if (name.length < 2) {
      setStatus("Enter your name (at least 2 characters).", "is-error");
      return;
    }
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: name });
      await sendEmailVerification(credential.user);
      await setDoc(doc(db, "users", credential.user.uid), {
        name,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, "studentProgress", credential.user.uid), {
        completedLessons: [],
        quizScores: {},
        exerciseDrafts: {},
        currentLesson: "python-01",
        activity: [],
        courseProgress: { python: 0 },
        updatedAt: serverTimestamp()
      });
      setStatus("Account created. Check your email for a verification link.", "is-success");
      window.setTimeout(() => { window.location.href = "dashboard.html"; }, 900);
    } catch (error) {
      setStatus(getAuthError(error), "is-error");
    }
  });
}

const resetButton = document.querySelector("#reset-password");
if (resetButton) {
  resetButton.addEventListener("click", async () => {
    if (!firebaseReady()) {
      setStatus("Firebase is not configured. Add the project settings in js/firebase-config.js.", "is-error");
      return;
    }
    const email = String(new FormData(signinForm).get("email")).trim();
    if (!email) {
      setStatus("Enter your email first, then request a password reset.", "is-error");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setStatus("Password reset email sent. Check your inbox.", "is-success");
    } catch (error) {
      setStatus(getAuthError(error), "is-error");
    }
  });
}

function getAuthError(error) {
  const code = error?.code ?? "";
  const messages = {
    "auth/email-already-in-use": "An account already uses that email.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/user-not-found": "No account was found for that email.",
    "auth/wrong-password": "The password is incorrect.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
    "auth/network-request-failed": "A network error occurred. Check your connection."
  };
  return messages[code] ?? "Unable to complete that request. Please try again.";
}

watchAuth((user) => {
  document.querySelectorAll("[data-auth-action]").forEach((link) => {
    if (user) {
      link.textContent = "Dashboard";
      link.setAttribute("href", "dashboard.html");
    }
  });
});
