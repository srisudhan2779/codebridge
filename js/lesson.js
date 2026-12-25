import { watchAuth, firebaseReady } from "./auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { lessons } from "./lesson-data.js";
import { createLessonTutor } from "./browser-ai.js";

const params = new URLSearchParams(window.location.search);
const requestedId = params.get("id") || "python-01";
const lessonIndex = Math.max(0, lessons.findIndex((lesson) => lesson.id === requestedId));
const lesson = lessons[lessonIndex];
let currentUser = null;
let progress = { completedLessons: [], quizScores: {}, currentLesson: lesson.id, activity: [] };
let lessonTutor = null;
const draftSaveTimers = new Map();
let draftSaveQueue = Promise.resolve();

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function renderSidebar() {
  const nav = document.querySelector("#lesson-nav");
  nav.replaceChildren();
  lessons.forEach((item) => {
    const link = document.createElement("a");
    link.href = `lesson.html?id=${item.id}`;
    link.dataset.lessonId = item.id;
    link.className = item.id === lesson.id ? "active" : "";
    link.innerHTML = `<span>${String(item.number).padStart(2, "0")}</span><span>${escapeHtml(item.title)}</span><span class="lesson-status" aria-label="Incomplete"></span>`;
    nav.append(link);
  });
  syncCompletedSidebar();
}

function syncCompletedSidebar() {
  const completed = new Set(progress.completedLessons);
  document.querySelectorAll("#lesson-nav a").forEach((link) => {
    const status = link.querySelector(".lesson-status");
    const isComplete = completed.has(link.dataset.lessonId);
    status.classList.toggle("complete", isComplete);
    status.setAttribute("aria-label", isComplete ? "Completed" : "Incomplete");
  });
}

function section(title, content, className = "") {
  return `<h2>${title}</h2><div class="${className}">${content}</div>`;
}

function renderLesson() {
  document.title = `${lesson.title} | CodeBridge`;
  document.querySelector("#lesson-position").textContent = `LESSON ${String(lesson.number).padStart(2, "0")} OF 50`;
  document.querySelector("#lesson-title").textContent = lesson.title;
  document.querySelector("#lesson-summary").textContent = lesson.summary;
  document.querySelector("#lesson-time").textContent = `${lesson.minutes} min`;
  document.querySelector("#lesson-level").textContent = `${lesson.level[0].toUpperCase()}${lesson.level.slice(1)}`;

  document.querySelector("#lesson-objectives").innerHTML =
    section("Learning Objectives", `<ul>${lesson.objectives.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`);

  document.querySelector("#lesson-explanation").innerHTML =
    section("Concept Explanation", lesson.explanation.map((part) =>
      typeof part === "string"
        ? `<p>${escapeHtml(part)}</p>`
        : `<article class="lesson-teaching-section"><h3>${escapeHtml(part.title)}</h3><p>${escapeHtml(part.text)}</p></article>`
    ).join(""));

  document.querySelector("#lesson-example").innerHTML =
    section("Code Examples", (lesson.codeExamples || [{ code: lesson.code, output: "", explanation: "" }]).map((example, index) => `
      <article class="lesson-code-example">
        <h3>Example ${index + 1}</h3>
        <p class="lesson-example-label">${escapeHtml(example.title)}</p>
        <pre><code>${escapeHtml(example.code)}</code></pre>
        <p><strong>What the lines do:</strong></p>
        <ol class="line-explanation-list">${(example.lineExplanations || []).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>
        ${example.output ? `<p><strong>Expected output:</strong></p><pre><code>${escapeHtml(example.output)}</code></pre>` : ""}
      </article>
    `).join(""));

  document.querySelector("#lesson-applications").innerHTML =
    section("Real-World Applications", `<ul>${lesson.applications.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`);
  document.querySelector("#lesson-mistakes").innerHTML =
    section("Common Beginner Mistakes", `<ul>${lesson.mistakes.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`);

  const exerciseMarkup = lesson.exercises.map((exercise, index) => `
    <article class="exercise-card" data-exercise="${index}">
      <p class="exercise-number">EXERCISE ${index + 1}</p>
      <h3>${escapeHtml(exercise.instruction)}</h3>
      <p class="exercise-expected"><strong>Expected output:</strong> ${escapeHtml(exercise.expectedOutput)}</p>
      <textarea aria-label="Code for exercise ${index + 1}" spellcheck="false"></textarea>
      <div class="exercise-actions">
        <button type="button" class="secondary-button exercise-reset">Reset</button>
        <button type="button" class="secondary-button exercise-hint">View Hint</button>
        <button type="button" class="secondary-button exercise-solution">View Example Solution</button>
        <button type="button" class="secondary-button exercise-save">Save Draft</button>
        <button type="button" class="secondary-button exercise-ai-tutor">Ask AI Tutor</button>
      </div>
      <p class="exercise-save-status" aria-live="polite"></p>
      <p class="exercise-output" hidden></p>
      <pre class="exercise-solution-code" hidden><code>${escapeHtml(exercise.solution)}</code></pre>
    </article>
  `).join("");
  document.querySelector("#lesson-exercises").innerHTML =
    section("Practice Exercises", exerciseMarkup, "exercise-list");

  document.querySelector("#lesson-summary").innerHTML =
    section("Lesson Summary", `<p>${escapeHtml(lesson.summary)}</p><h3>Key Takeaways</h3><ul>${lesson.objectives.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul><p>Read the code, predict the output, change one small part, and test the result.</p>`);

  renderQuiz();
  bindExercises();
  renderPagination();
}

function renderQuiz(savedScore = null) {
  const form = document.querySelector("#quiz-form");
  form.replaceChildren();
  lesson.quiz.forEach((question, questionIndex) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "quiz-question";
    fieldset.innerHTML = `<legend>${questionIndex + 1}. ${escapeHtml(question.question)}</legend>`;
    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-answer";
      label.innerHTML = `<input type="radio" name="question-${questionIndex}" value="${optionIndex}" required><span>${escapeHtml(option)}</span>`;
      fieldset.append(label);
    });
    const feedback = document.createElement("p");
    feedback.className = "answer-feedback";
    feedback.hidden = true;
    fieldset.append(feedback);
    form.append(fieldset);
  });
  document.querySelector("#quiz-result").textContent = savedScore === null ? "" : `Saved score: ${savedScore}%`;
  document.querySelector("#retake-quiz").hidden = true;
}

function bindExercises() {
  document.querySelectorAll(".exercise-card").forEach((card) => {
    const index = Number(card.dataset.exercise);
    const exercise = lesson.exercises[index];
    const textarea = card.querySelector("textarea");
    const saveStatus = card.querySelector(".exercise-save-status");
    const draftKey = `${lesson.id}-${index + 1}`;
    const savedDraft = progress.exerciseDrafts?.[draftKey];
    if (typeof savedDraft === "string") textarea.value = savedDraft;

    function setDraftStatus(text) {
      if (saveStatus) saveStatus.textContent = text;
    }

    function scheduleDraftSave() {
      if (!currentUser) {
        setDraftStatus("Sign in to save this draft.");
        return;
      }
      progress.exerciseDrafts = {
        ...(progress.exerciseDrafts ?? {}),
        [draftKey]: textarea.value
      };
      setDraftStatus("Saving...");
      const existingTimer = draftSaveTimers.get(draftKey);
      if (existingTimer) window.clearTimeout(existingTimer);
      const timer = window.setTimeout(async () => {
        draftSaveTimers.delete(draftKey);
        draftSaveQueue = draftSaveQueue.then(async () => {
          try {
            await saveProgress();
            setDraftStatus("Saved");
          } catch (error) {
            console.error("Could not auto-save exercise draft", error);
            setDraftStatus("Could not save. Try again.");
          }
        });
        await draftSaveQueue;
      }, 700);
      draftSaveTimers.set(draftKey, timer);
    }

    textarea.addEventListener("input", scheduleDraftSave);
    textarea.addEventListener("change", scheduleDraftSave);

    card.querySelector(".exercise-reset").addEventListener("click", () => {
      textarea.value = "";
      textarea.focus();
      scheduleDraftSave();
    });
    card.querySelector(".exercise-hint").addEventListener("click", () => {
      const output = card.querySelector(".exercise-output");
      output.hidden = false;
      output.textContent = `Hint: ${exercise.hint}`;
    });
    card.querySelector(".exercise-solution").addEventListener("click", () => {
      const solution = card.querySelector(".exercise-solution-code");
      solution.hidden = !solution.hidden;
    });
    card.querySelector(".exercise-save").addEventListener("click", async () => {
      const output = card.querySelector(".exercise-output");
      output.hidden = false;
      if (!currentUser) {
        output.textContent = "Sign in to save this exercise draft.";
        window.setTimeout(() => { window.location.href = "auth.html"; }, 700);
        return;
      }
      progress.exerciseDrafts = { ...(progress.exerciseDrafts ?? {}), [draftKey]: textarea.value };
      setDraftStatus("Saving...");
      try {
        await saveProgress();
        setDraftStatus("Saved");
        output.textContent = "Draft saved.";
      } catch (error) {
        console.error("Could not save exercise draft", error);
        setDraftStatus("Could not save. Try again.");
        output.textContent = "Could not save the draft. Try again.";
      }
    });
    card.querySelector(".exercise-ai-tutor").addEventListener("click", () => {
      if (!lessonTutor) {
        lessonTutor = createLessonTutor({
          panel: document.querySelector("#lesson-tutor-panel"),
          closeButton: document.querySelector("#lesson-tutor-close"),
          messages: document.querySelector("#lesson-tutor-messages"),
          form: document.querySelector("#lesson-tutor-form"),
          input: document.querySelector("#lesson-tutor-input"),
          loadButton: document.querySelector("#lesson-tutor-load-button"),
          progress: document.querySelector("#lesson-tutor-progress")
        });
      }
      lessonTutor.open({
        lessonTitle: lesson.title,
        objectives: lesson.objectives,
        explanation: lesson.explanation,
        exerciseInstruction: exercise.instruction,
        exerciseHint: exercise.hint,
        exerciseNumber: index + 1,
        code: textarea.value,
        getCode: () => textarea.value
      });
    });
  });
}

function renderPagination() {
  const previous = document.querySelector("#previous-lesson");
  const next = document.querySelector("#next-lesson");
  if (lessonIndex === 0) {
    previous.classList.add("disabled");
    previous.setAttribute("aria-disabled", "true");
  } else {
    previous.href = `lesson.html?id=${lessons[lessonIndex - 1].id}`;
  }
  if (lessonIndex === lessons.length - 1) {
    next.classList.add("disabled");
    next.setAttribute("aria-disabled", "true");
  } else {
    next.href = `lesson.html?id=${lessons[lessonIndex + 1].id}`;
  }

  const completeButton = document.querySelector("#complete-lesson");
  if (progress.completedLessons.includes(lesson.id)) {
    completeButton.textContent = "Completed";
    completeButton.disabled = true;
  }
  completeButton.onclick = markLessonComplete;
}

async function saveProgress() {
  if (!currentUser || !firebaseReady()) return;
  const db = getFirestore();
  await setDoc(doc(db, "studentProgress", currentUser.uid), {
    ...progress,
    courseProgress: { python: Math.round((progress.completedLessons.length / lessons.length) * 100) },
    updatedAt: serverTimestamp()
  }, { merge: true });
}

async function flushPendingDraftSaves() {
  draftSaveTimers.forEach((timer) => window.clearTimeout(timer));
  draftSaveTimers.clear();
  if (!currentUser || Object.keys(progress.exerciseDrafts ?? {}).length === 0) return;
  draftSaveQueue = draftSaveQueue.then(() => saveProgress());
  await draftSaveQueue;
}

window.__codebridgeFlushDrafts = flushPendingDraftSaves;

window.addEventListener("pagehide", () => {
  if (currentUser) void flushPendingDraftSaves();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && currentUser) {
    void flushPendingDraftSaves();
  }
});

async function markLessonComplete() {
  if (!progress.completedLessons.includes(lesson.id)) {
    progress.completedLessons.push(lesson.id);
  }
  progress.currentLesson = lesson.id;
  progress.activity = [`Completed ${lesson.title}`, ...(progress.activity ?? [])].slice(0, 20);
  syncCompletedSidebar();
  const button = document.querySelector("#complete-lesson");
  button.textContent = "Completed";
  button.disabled = true;
  try {
    await saveProgress();
  } catch (error) {
    console.error("Could not save lesson progress", error);
  }
  if (!currentUser) window.location.href = "auth.html";
}

document.querySelector("#quiz-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  let correct = 0;
  lesson.quiz.forEach((question, questionIndex) => {
    const fieldset = event.currentTarget.querySelectorAll(".quiz-question")[questionIndex];
    const selected = fieldset.querySelector(`input[name="question-${questionIndex}"]:checked`);
    const feedback = fieldset.querySelector(".answer-feedback");
    feedback.hidden = false;
    fieldset.classList.remove("is-correct", "is-incorrect");
    if (selected && Number(selected.value) === question.answer) {
      correct += 1;
      fieldset.classList.add("is-correct");
      feedback.textContent = `Correct. ${question.explanation}`;
    } else {
      fieldset.classList.add("is-incorrect");
      feedback.textContent = `Answer: ${question.options[question.answer]}. ${question.explanation}`;
    }
  });
  const score = Math.round((correct / lesson.quiz.length) * 100);
  document.querySelector("#quiz-result").textContent = `You scored ${score}% (${correct} of ${lesson.quiz.length}).`;
  document.querySelector("#retake-quiz").hidden = false;
  progress.quizScores = { ...(progress.quizScores ?? {}), [lesson.id]: score };
  progress.currentLesson = lesson.id;
  progress.activity = [`Scored ${score}% on ${lesson.title}`, ...(progress.activity ?? [])].slice(0, 20);
  try {
    await saveProgress();
  } catch (error) {
    console.error("Could not save quiz score", error);
  }
});

document.querySelector("#retake-quiz").addEventListener("click", () => {
  renderQuiz();
  document.querySelector("#lesson-quiz").scrollIntoView({ behavior: "smooth" });
});

renderSidebar();
renderLesson();

watchAuth(async (user) => {
  currentUser = user;
  if (firebaseReady() && user) {
    try {
      const db = getFirestore();
      const snapshot = await getDoc(doc(db, "studentProgress", user.uid));
      if (snapshot.exists()) progress = { ...progress, ...snapshot.data() };
      const savedScore = progress.quizScores?.[lesson.id];
      renderSidebar();
      renderLesson();
      renderQuiz(savedScore ?? null);
    } catch (error) {
      console.error("Could not load lesson progress", error);
    }
  }
});
