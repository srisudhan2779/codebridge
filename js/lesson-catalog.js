import { lessons } from "./lesson-data.js";
import { watchAuth } from "./auth.js";

const grid = document.querySelector("#catalog-grid");

lessons.forEach((lesson) => {
  const card = document.createElement("article");
  card.className = "lesson-card";
  card.dataset.level = lesson.level;
  card.innerHTML = `
    <span class="lesson-level">${lesson.level.toUpperCase()} · ${String(lesson.number).padStart(2, "0")}</span>
    <h3>${lesson.title}</h3>
    <p>${lesson.summary}</p>
    <a class="lesson-button" href="lesson.html?id=${lesson.id}">Start Learning <span aria-hidden="true">&#8594;</span></a>
  `;
  grid.append(card);
});

const buttons = document.querySelectorAll(".level-filter");
const status = document.querySelector("#filter-status");

function filter(level) {
  let count = 0;
  grid.querySelectorAll(".lesson-card").forEach((card) => {
    const visible = level === "all" || card.dataset.level === level;
    card.classList.toggle("is-hidden", !visible);
    if (visible) count += 1;
  });
  buttons.forEach((button) => {
    const active = button.dataset.level === level;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  status.textContent = level === "all" ? `Showing all ${count} lessons` : `Showing ${count} ${level} lessons`;
}

buttons.forEach((button) => button.addEventListener("click", () => filter(button.dataset.level)));

watchAuth((user) => {
  document.querySelectorAll("[data-auth-action]").forEach((link) => {
    if (user) {
      link.textContent = "Dashboard";
      link.setAttribute("href", "dashboard.html");
    }
  });
});
