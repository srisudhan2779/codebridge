import { watchAuth, signOutUser, firebaseReady } from "./auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { lessons } from "./lesson-data.js";

if (!firebaseReady()) {
  window.location.replace("auth.html");
}

watchAuth(async (user) => {
  if (!user) {
    window.location.replace("auth.html");
    return;
  }

  const db = getFirestore();
  let progress = {
    completedLessons: [],
    quizScores: {},
    currentLesson: "python-01",
    activity: []
  };
  try {
    const snapshot = await getDoc(doc(db, "studentProgress", user.uid));
    if (snapshot.exists()) progress = { ...progress, ...snapshot.data() };
  } catch (error) {
    console.error("Could not load student progress", error);
  }

  const completed = new Set(progress.completedLessons ?? []);
  const percentage = Math.round((completed.size / lessons.length) * 100);
  const scores = Object.values(progress.quizScores ?? {});
  const average = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  const nextLesson = lessons.find((lesson) => !completed.has(lesson.id)) ?? lessons[lessons.length - 1];

  document.querySelector("#dashboard-main").hidden = false;
  document.querySelector("#welcome-name").textContent = `Welcome back, ${user.displayName || "Student"}.`;
  document.querySelector("#completed-count").textContent = String(completed.size);
  document.querySelector("#course-progress").textContent = `${percentage}%`;
  document.querySelector("#quiz-average").textContent = average === null ? "--" : `${average}%`;
  document.querySelector("#course-progress-bar").style.width = `${percentage}%`;
  document.querySelector("#recommendation").textContent = `Recommended next lesson: ${nextLesson.title}`;

  const continueLink = document.querySelector("#continue-link");
  const recommendedLink = document.querySelector("#recommended-link");
  const resumeId = progress.currentLesson && lessons.some((lesson) => lesson.id === progress.currentLesson)
    ? progress.currentLesson
    : nextLesson.id;
  continueLink.href = `lesson.html?id=${resumeId}`;
  recommendedLink.href = `lesson.html?id=${nextLesson.id}`;

  const activityList = document.querySelector("#activity-list");
  const activity = Array.isArray(progress.activity) ? progress.activity : [];
  activityList.replaceChildren();
  if (!activity.length) {
    const item = document.createElement("li");
    item.textContent = "Start your first lesson to build activity.";
    activityList.append(item);
  } else {
    activity.slice(0, 8).forEach((entry) => {
      const item = document.createElement("li");
      item.textContent = entry;
      activityList.append(item);
    });
  }

  document.querySelectorAll("[data-signout]").forEach((button) => {
    button.onclick = async () => {
      await signOutUser();
      window.location.replace("index.html");
    };
  });
});
