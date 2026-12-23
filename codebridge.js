const contactForm = document.querySelector('#contact-form');
const formStatus = document.querySelector('#form-status');

const quizOptions = document.querySelectorAll('.quiz-option');
const quizFeedback = document.querySelector('#quiz-feedback');

quizOptions.forEach((option) => {
	option.addEventListener('click', () => {
		const isCorrect = option.dataset.correct === 'true';
		quizOptions.forEach((button) => {
			button.setAttribute('aria-pressed', String(button === option));
			button.classList.toggle('selected', button === option);
		});
		if (quizFeedback instanceof HTMLElement) {
			quizFeedback.textContent = isCorrect
				? 'That’s right! print() displays the value as output.'
				: 'Not quite. print() displays a value as output. Try again!';
			quizFeedback.classList.toggle('is-correct', isCorrect);
			quizFeedback.classList.toggle('is-incorrect', !isCorrect);
		}
	});
});

const levelFilters = document.querySelectorAll('.level-filter');
const lessonCards = document.querySelectorAll('.class-grid .lesson-card');
const filterStatus = document.querySelector('#filter-status');

function filterLessons(level) {
	let visibleCount = 0;
	lessonCards.forEach((card) => {
		const isVisible = level === 'all' || card.getAttribute('data-level') === level;
		card.classList.toggle('is-hidden', !isVisible);
		if (isVisible) visibleCount += 1;
	});

	levelFilters.forEach((button) => {
		const isActive = button.getAttribute('data-level') === level;
		button.classList.toggle('active', isActive);
		button.setAttribute('aria-pressed', String(isActive));
	});

	if (filterStatus instanceof HTMLElement) {
		filterStatus.textContent = level === 'all'
			? `Showing all ${visibleCount} classes`
			: `Showing ${visibleCount} ${level} classes`;
	}
}

levelFilters.forEach((button) => {
	button.addEventListener('click', () => {
		filterLessons(button.getAttribute('data-level') ?? 'all');
	});
});

function syncPageWithHash() {
	const hash = window.location.hash.slice(1);
	if (['beginner', 'intermediate', 'advanced'].includes(hash)) {
		filterLessons(hash);
	}

	const lesson = document.getElementById(hash);
	if (lesson instanceof HTMLDetailsElement) {
		lesson.open = true;
	}
}

window.addEventListener('hashchange', syncPageWithHash);
syncPageWithHash();

document.querySelectorAll('.lesson-button').forEach((link) => {
	link.addEventListener('click', () => {
		const lesson = document.getElementById(link.hash.slice(1));
		if (lesson instanceof HTMLDetailsElement) {
			lesson.open = true;
		}
	});
});

if (contactForm instanceof HTMLFormElement && formStatus instanceof HTMLElement) {
	contactForm.addEventListener('submit', (event) => {
		event.preventDefault();
		const formData = new FormData(contactForm);
		const name = String(formData.get('name') ?? '');
		const email = String(formData.get('email') ?? '');
		const subject = String(formData.get('subject') ?? '');
		const message = String(formData.get('message') ?? '');
		const emailSubject = `CodeBridge inquiry: ${subject}`;
		const emailBody = `Name: ${name}\nEmail: ${email}\n\n${message}`;

		window.location.href = `mailto:thecodebridgeacademy@gmail.com?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
		formStatus.textContent = 'Your email app should open with the message ready. Review and send it to contact CodeBridge.';
	});

	contactForm.addEventListener('input', () => {
		formStatus.textContent = '';
	});
}

const chatbotToggle = document.querySelector('#chatbot-toggle');
const chatbotPanel = document.querySelector('#chatbot-panel');
const chatbotClose = document.querySelector('#chatbot-close');
const chatbotForm = document.querySelector('#chatbot-form');
const chatbotInput = document.querySelector('#chatbot-input');
const chatbotMessages = document.querySelector('#chatbot-messages');

function setChatbotOpen(isOpen) {
	if (!(chatbotPanel instanceof HTMLElement) || !(chatbotToggle instanceof HTMLButtonElement)) return;

	chatbotPanel.hidden = !isOpen;
	chatbotToggle.setAttribute('aria-expanded', String(isOpen));
	chatbotToggle.classList.toggle('is-open', isOpen);

	if (isOpen && chatbotInput instanceof HTMLInputElement) {
		chatbotInput.focus();
	}
}

if (chatbotToggle instanceof HTMLButtonElement) {
	chatbotToggle.addEventListener('click', () => {
		setChatbotOpen(chatbotPanel instanceof HTMLElement && chatbotPanel.hidden);
	});
}

if (chatbotClose instanceof HTMLButtonElement) {
	chatbotClose.addEventListener('click', () => setChatbotOpen(false));
}

document.addEventListener('keydown', (event) => {
	if (event.key === 'Escape') setChatbotOpen(false);
});

if (
	chatbotForm instanceof HTMLFormElement &&
	chatbotInput instanceof HTMLInputElement &&
	chatbotMessages instanceof HTMLElement
) {
	chatbotForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const message = chatbotInput.value.trim();
		if (!message) return;

		const userMessage = document.createElement('div');
		userMessage.className = 'chat-message user-message';
		userMessage.textContent = message;
		chatbotMessages.appendChild(userMessage);

		chatbotInput.value = '';
		chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

		const sendButton = chatbotForm.querySelector('button[type="submit"]');
		if (sendButton instanceof HTMLButtonElement) sendButton.disabled = true;

		const loadingMessage = document.createElement('div');
		loadingMessage.className = 'chat-message chatbot-message chatbot-loading';
		loadingMessage.textContent = 'Thinking...';
		chatbotMessages.appendChild(loadingMessage);
		chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

		try {
			const response = await fetch('http://127.0.0.1:5000/chat', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ message })
			});

			if (!response.ok) {
				throw new Error(`The chatbot server returned ${response.status}.`);
			}

			const data = await response.json();
			const answer = typeof data.response === 'string'
				? data.response
				: 'The chatbot returned an unexpected response.';

			loadingMessage.remove();
			const assistantMessage = document.createElement('div');
			assistantMessage.className = 'chat-message chatbot-message';
			assistantMessage.textContent = answer;
			chatbotMessages.appendChild(assistantMessage);
		} catch (error) {
			loadingMessage.remove();
			const errorMessage = document.createElement('div');
			errorMessage.className = 'chat-message chatbot-message chatbot-error';
			errorMessage.textContent = 'I could not connect to the AI server. Please make sure the Python backend is running.';
			chatbotMessages.appendChild(errorMessage);
			console.error('Could not contact the chatbot backend', error);
		} finally {
			if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
			chatbotInput.focus();
			chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
		}
	});
}

import("./js/auth.js").catch((error) => {
	console.error("Could not load authentication controls", error);
});