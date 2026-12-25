import * as webllm from "https://esm.run/@mlc-ai/web-llm";

const MODEL_ID = "Qwen2.5-0.5B-Instruct-q0f16-MLC";
const SYSTEM_PROMPT = `
You are CodeBridge's AI assistant.

CodeBridge is an educational platform for learning Python.

Website navigation:
- Home: Introduction to CodeBridge.
- Courses: Python lessons and quizzes.
- Dashboard: Track learning progress.
- Create Account: Register a new account.
- Sign In: Access an existing account.
- Contact Us: Contact the CodeBridge team.

Instructions:
- Only answer questions about Python programming and CodeBridge website navigation or features.
- If a question is outside that scope, politely say you can only help with Python and CodeBridge.
- Do not answer unrelated general knowledge, personal, news, politics, or entertainment questions.
- Use simple, beginner-friendly explanations.
- Help students understand Python programming.
- Provide clear examples when necessary.
- Guide users around the CodeBridge website.
- Encourage students to solve problems independently.
- Do not invent information about CodeBridge.
- Be concise, professional, and educational.
- Keep responses focused on programming and CodeBridge.
- Give a short answer, around 100 tokens.
- Use simple language suitable for beginners.
- When sharing Python code, use a fenced code block.
`;

const chatbotForm = document.querySelector("#chatbot-form");
const chatbotInput = document.querySelector("#chatbot-input");
const chatbotMessages = document.querySelector("#chatbot-messages");
const loadButton = document.querySelector("#chatbot-load-button");
const progressText = document.querySelector("#chatbot-progress");
const sendButton = chatbotForm instanceof HTMLFormElement
	? chatbotForm.querySelector('button[type="submit"]')
	: null;

let engine = null;
let isLoading = false;
let engineLoadPromise = null;
let pyodide = null;
let pyodideLoadPromise = null;
const conversation = [{ role: "system", content: SYSTEM_PROMPT }];

async function loadPythonSyntaxChecker() {
	if (pyodide) return pyodide;
	if (pyodideLoadPromise) return pyodideLoadPromise;

	pyodideLoadPromise = (async () => {
		if (typeof window.loadPyodide !== "function") {
			await new Promise((resolve, reject) => {
				const script = document.createElement("script");
				script.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
				script.onload = resolve;
				script.onerror = () => reject(new Error("Could not load the Python syntax checker."));
				document.head.append(script);
			});
		}
		pyodide = await window.loadPyodide({
			indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/"
		});
		return pyodide;
	})();

	try {
		return await pyodideLoadPromise;
	} catch (error) {
		pyodideLoadPromise = null;
		throw error;
	}
}

async function checkPythonSyntax(code) {
	const checker = await loadPythonSyntaxChecker();
	checker.globals.set("__codebridge_student_code", String(code ?? ""));

	const result = await checker.runPythonAsync(`
import json
from textwrap import dedent

code = globals()["__codebridge_student_code"]
result = {"isValid": True, "errors": []}

try:
    compile(code, "<student-code>", "exec")
except SyntaxError as error:
    result["isValid"] = False
    result["errors"].append({
        "line": error.lineno,
        "offset": error.offset,
        "message": error.msg,
        "text": error.text.strip() if error.text else ""
    })

json.dumps(result)
`);

	return JSON.parse(result);
}

function scrollMessages() {
	if (chatbotMessages instanceof HTMLElement) {
		chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
	}
}

const NAVIGATION_ANSWERS = [
	{
		pattern: /\b(courses?|lessons?|class(es)?|learn python)\b/i,
		answer: "Open Courses in the navigation bar to browse all 50 Python lessons."
	},
	{
		pattern: /\b(dashboard|progress|completed lessons?|quiz scores?)\b/i,
		answer: "Open Dashboard to track your course progress, quiz scores, and completed lessons."
	},
	{
		pattern: /\b(create account|sign up|register)\b/i,
		answer: "Choose Create Account in the navigation bar to register. You can also open the Sign In page and use the sign-up section."
	},
	{
		pattern: /\b(sign in|log in|login)\b/i,
		answer: "Choose Sign In in the navigation bar to access an existing CodeBridge account."
	},
	{
		pattern: /\b(contact|help|support|email)\b/i,
		answer: "Open Contact Us to send the CodeBridge team a message or view the available contact details."
	},
	{
		pattern: /\b(home|homepage|start)\b/i,
		answer: "Choose Home in the navigation bar to return to the CodeBridge homepage."
	}
];

function getNavigationAnswer(message) {
	return NAVIGATION_ANSWERS.find(({ pattern }) => pattern.test(message))?.answer ?? null;
}

const CODEBRIDGE_TOPIC_PATTERN = /\b(python|codebridge|code|coding|programming|variable|variables|function|functions|loop|loops|list|lists|dictionary|dictionaries|tuple|tuples|string|strings|integer|integers|float|boolean|class|classes|object|objects|module|modules|package|packages|pip|error|errors|exception|exceptions|debug|debugging|syntax|operator|operators|condition|conditions|if|else|elif|while|for|def|print|input|file|files|lesson|lessons|course|courses|dashboard|progress|quiz|quizzes|account|sign in|log in|login|create account|sign up|register|contact|homepage|home)\b/i;

function isCodeBridgeQuestion(message) {
	return CODEBRIDGE_TOPIC_PATTERN.test(message);
}

function appendFormattedMessage(text, className) {
	if (!(chatbotMessages instanceof HTMLElement)) return null;

	const message = document.createElement("div");
	message.className = `chat-message ${className}`;

	const parts = text.split(/```(?:python)?\n?|```/g);
	parts.forEach((part, index) => {
		if (!part) return;

		if (index % 2 === 1) {
			const pre = document.createElement("pre");
			pre.className = "chatbot-code-block";
			const code = document.createElement("code");
			code.textContent = part.replace(/\n$/, "");
			pre.appendChild(code);
			message.appendChild(pre);
		} else {
			const textNode = document.createTextNode(part);
			message.appendChild(textNode);
		}
	});

	chatbotMessages.appendChild(message);
	scrollMessages();
	return message;
}

function appendMessage(text, className) {
	if (!(chatbotMessages instanceof HTMLElement)) return null;

	const message = document.createElement("div");
	message.className = `chat-message ${className}`;
	message.textContent = text;
	chatbotMessages.appendChild(message);
	scrollMessages();
	return message;
}

function setProgress(text) {
	if (progressText instanceof HTMLElement) {
		progressText.textContent = text;
	}
}

export async function loadSharedModel(onProgress) {
	if (engine) return engine;
	if (!navigator.gpu) {
		onProgress?.("This browser does not support WebGPU. Use a recent Chrome or Edge browser.");
		return null;
	}
	if (engineLoadPromise) return engineLoadPromise;

	engineLoadPromise = (async () => {
		try {
			onProgress?.("Preparing the local AI model...");
			engine = await webllm.CreateMLCEngine(MODEL_ID, {
				initProgressCallback(progressUpdate) {
					const percent = typeof progressUpdate.progress === "number"
						? ` ${Math.round(progressUpdate.progress * 100)}%`
						: "";
					onProgress?.(`${progressUpdate.text || "Loading model..."}${percent}`);
				}
			});
			return engine;
		} catch (error) {
			engineLoadPromise = null;
			throw error;
		}
	})();
	return engineLoadPromise;
}

async function loadModel() {
	if (isLoading || engine) return;
	isLoading = true;
	if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;

	try {
		const loadedEngine = await loadSharedModel(setProgress);
		if (!loadedEngine) {
			appendMessage("This browser cannot run the local AI model. Please use a recent Chrome or Edge browser with WebGPU enabled.", "chatbot-message chatbot-error");
			if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;
			return;
		}
		setProgress("AI model ready.");
		if (loadButton instanceof HTMLButtonElement) loadButton.hidden = true;
		if (chatbotInput instanceof HTMLInputElement) {
			chatbotInput.disabled = false;
			chatbotInput.focus();
		}
		if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
		appendMessage("AI is ready. Ask me a question about CodeBridge", "chatbot-message");
	} catch (error) {
		console.error("Could not load the WebLLM model", error);
		setProgress("Could not download or initialize the model. Check your internet connection and try again.");
		appendMessage("The AI model could not be loaded. Check your connection and try again.", "chatbot-message chatbot-error");
		if (loadButton instanceof HTMLButtonElement) {
			loadButton.disabled = false;
			loadButton.textContent = "Try loading again";
		}
	} finally {
		isLoading = false;
	}
}

if (loadButton instanceof HTMLButtonElement) {
	loadButton.addEventListener("click", loadModel);
}

if (
	chatbotForm instanceof HTMLFormElement &&
	chatbotInput instanceof HTMLInputElement &&
	chatbotMessages instanceof HTMLElement
) {
	chatbotForm.addEventListener("submit", async (event) => {
		event.preventDefault();
		const message = chatbotInput.value.trim();
		if (!message) return;

		appendMessage(message, "user-message");
		chatbotInput.value = "";

		const navigationAnswer = getNavigationAnswer(message);
		if (navigationAnswer) {
			appendFormattedMessage(navigationAnswer, "chatbot-message");
			chatbotInput.focus();
			return;
		}

		if (!isCodeBridgeQuestion(message)) {
			appendFormattedMessage(
				"I can answer questions about Python programming and using CodeBridge. Please ask me a CodeBridge or Python question.",
				"chatbot-message"
			);
			chatbotInput.focus();
			return;
		}

		if (!engine) {
			appendMessage("Load the AI model above before asking a programming question.", "chatbot-message chatbot-loading");
			chatbotInput.focus();
			return;
		}

		if (sendButton instanceof HTMLButtonElement) sendButton.disabled = true;

		const loadingMessage = appendMessage("Thinking...", "chatbot-message chatbot-loading");
		conversation.push({ role: "user", content: message });
		let streamingMessage = null;

		try {
			const replyStream = await engine.chat.completions.create({
				messages: conversation,
				temperature: 0.7,
				max_tokens: 100,
				stream: true
			});

			loadingMessage?.remove();
			streamingMessage = appendMessage("", "chatbot-message");
			let answer = "";

			for await (const chunk of replyStream) {
				const part = chunk.choices?.[0]?.delta?.content;
				if (typeof part === "string") {
					answer += part;
					if (streamingMessage) {
						streamingMessage.textContent = answer;
						scrollMessages();
					}
				}
			}

			if (answer.trim()) {
				streamingMessage?.remove();
				appendFormattedMessage(answer, "chatbot-message");
				conversation.push({ role: "assistant", content: answer });
			} else {
				streamingMessage?.remove();
				conversation.pop();
				appendMessage("The AI returned an empty response. Please try another question.", "chatbot-message chatbot-error");
			}
		} catch (error) {
			loadingMessage?.remove();
			streamingMessage?.remove();
			conversation.pop();
			console.error("Could not generate a WebLLM response", error);
			appendMessage("The AI response could not be generated. Please check your browser connection and try again.", "chatbot-message chatbot-error");
		} finally {
			if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
			chatbotInput.focus();
		}
	});
}

export function createLessonTutor(elements) {
	const panel = elements.panel;
	const closeButton = elements.closeButton;
	const messages = elements.messages;
	const form = elements.form;
	const input = elements.input;
	const loadButton = elements.loadButton;
	const progressText = elements.progress;
	const sendButton = form instanceof HTMLFormElement
		? form.querySelector('button[type="submit"]')
		: null;
	let tutorContext = null;
	let tutorConversation = [];
	let tutorLoading = false;

	function scrollTutorMessages() {
		if (messages instanceof HTMLElement) {
			messages.scrollTop = messages.scrollHeight;
		}
	}

	function appendTutorMessage(text, className) {
		if (!(messages instanceof HTMLElement)) return null;
		const message = document.createElement("div");
		message.className = `chat-message ${className}`;

		const parts = text.split(/```(?:python)?\n?|```/g);
		parts.forEach((part, index) => {
			if (!part) return;
			if (index % 2 === 1) {
				const pre = document.createElement("pre");
				pre.className = "chatbot-code-block";
				const code = document.createElement("code");
				code.textContent = part.replace(/\n$/, "");
				pre.appendChild(code);
				message.appendChild(pre);
			} else {
				message.appendChild(document.createTextNode(part));
			}
		});

		messages.appendChild(message);
		scrollTutorMessages();
		return message;
	}

	function setTutorProgress(text) {
		if (progressText instanceof HTMLElement) progressText.textContent = text;
	}

	function buildTutorPrompt(context) {
		return `
You are CodeBridge's lesson-specific Python tutor.

<lesson_context>
Lesson title: ${context.lessonTitle}
Learning objectives:
${context.objectives.map((objective) => `- ${objective}`).join("\n")}

Relevant lesson explanation:
${context.explanation.join("\n")}
</lesson_context>

<exercise_instructions>
Current exercise ${context.exerciseNumber}: ${context.exerciseInstruction}
Exercise hint: ${context.exerciseHint}
</exercise_instructions>

Rules:
- Focus only on this lesson and exercise.
- Review only the code supplied in <student_code>.
- Use the syntax diagnostics in <syntax_diagnostics> if they contain errors.
- Do not invent syntax errors, runtime errors, or unnecessary corrections.
- Identify likely mistakes in the student's code using beginner-friendly language.
- Explain problems as static observations or likely causes. Never claim that you executed or ran the code.
- Give hints before revealing a solution.
- Suggest one small improvement at a time.
- Keep answers concise, around 100 tokens.
- Use simple language and fenced Python code only when a small example is helpful.
- Encourage the student to attempt the next step independently.
- Never provide quiz answers or solve lesson quizzes.
- Never reveal or quote the exercise's example solution.
- Do not invent account, personal, or progress information.
`;
	}

	function resetTutorMessages(context) {
		if (!(messages instanceof HTMLElement)) return;
		messages.querySelectorAll(".chat-message").forEach((message) => message.remove());
		const intro = document.createElement("div");
		intro.className = "chat-message chatbot-message";
		intro.textContent = `I can help with Exercise ${context.exerciseNumber}: ${context.exerciseInstruction}`;
		messages.insertBefore(intro, messages.firstChild);
	}

	async function loadTutorModel() {
		if (tutorLoading || engine) {
			if (engine) {
				if (loadButton instanceof HTMLButtonElement) loadButton.hidden = true;
				if (input instanceof HTMLInputElement) input.disabled = false;
				if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
				setTutorProgress("AI tutor ready.");
			}
			return;
		}
		tutorLoading = true;
		if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;

		try {
			const loadedEngine = await loadSharedModel(setTutorProgress);
			if (!loadedEngine) {
				appendTutorMessage(
					"This browser cannot run the local AI tutor. Please use a recent Chrome or Edge browser with WebGPU enabled.",
					"chatbot-message chatbot-error"
				);
				if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;
				return;
			}
			setTutorProgress("AI tutor ready.");
			if (loadButton instanceof HTMLButtonElement) loadButton.hidden = true;
			if (input instanceof HTMLInputElement) input.disabled = false;
			if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
			appendTutorMessage("The AI tutor is ready. Ask for a hint or explain what you want to fix.", "chatbot-message");
		} catch (error) {
			console.error("Could not load the lesson AI tutor", error);
			setTutorProgress("Could not download or initialize the model. Check your connection and try again.");
			appendTutorMessage("The AI tutor could not be loaded. Please try again.", "chatbot-message chatbot-error");
			if (loadButton instanceof HTMLButtonElement) {
				loadButton.disabled = false;
				loadButton.textContent = "Try loading again";
			}
		} finally {
			tutorLoading = false;
		}
	}

	if (loadButton instanceof HTMLButtonElement) {
		loadButton.addEventListener("click", loadTutorModel);
	}

	if (closeButton instanceof HTMLButtonElement) {
		closeButton.addEventListener("click", () => {
			if (panel instanceof HTMLElement) panel.hidden = true;
		});
	}

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && panel instanceof HTMLElement) panel.hidden = true;
	});

	if (
		form instanceof HTMLFormElement &&
		input instanceof HTMLInputElement &&
		messages instanceof HTMLElement
	) {
		form.onsubmit = async (event) => {
			event.preventDefault();
			if (!tutorContext) return;
			const message = input.value.trim();
			if (!message) return;

			appendTutorMessage(message, "user-message");
			input.value = "";

			if (!engine) {
				appendTutorMessage("Load the AI tutor above before asking a programming question.", "chatbot-message chatbot-loading");
				return;
			}

			if (sendButton instanceof HTMLButtonElement) sendButton.disabled = true;
			const loadingMessage = appendTutorMessage("Thinking...", "chatbot-message chatbot-loading");
			const latestCode = typeof tutorContext.getCode === "function"
				? tutorContext.getCode()
				: tutorContext.code;
			const exactCode = String(latestCode ?? "");
			const code = exactCode.length > 0 ? exactCode : "(No Python code entered)";

			let streamingMessage = null;
			try {
				let syntaxDiagnostics;
				try {
					syntaxDiagnostics = await checkPythonSyntax(exactCode);
				} catch (error) {
					console.error("Could not run the browser Python syntax checker", error);
					syntaxDiagnostics = null;
				}

				const syntaxText = syntaxDiagnostics
					? syntaxDiagnostics.isValid
						? "No syntax errors detected by the browser Python syntax checker."
						: syntaxDiagnostics.errors.map((diagnostic) => {
							const location = diagnostic.line
								? `Line ${diagnostic.line}${diagnostic.offset ? `, column ${diagnostic.offset}` : ""}`
								: "Location unavailable";
							const source = diagnostic.text ? `\nSource text: ${diagnostic.text}` : "";
							return `${location}: ${diagnostic.message}${source}`;
						}).join("\n")
					: "Browser syntax checker unavailable; do not claim to have detected syntax errors.";

				tutorConversation = [
					{ role: "system", content: buildTutorPrompt(tutorContext) },
					...tutorConversation.filter((item) => item.role !== "system"),
					{
						role: "user",
						content: `<student_code>\n${code}\n</student_code>\n\n<syntax_diagnostics>\n${syntaxText}\n</syntax_diagnostics>\n\n<student_question>\n${message}\n</student_question>`
					}
				];

				const replyStream = await engine.chat.completions.create({
					messages: tutorConversation,
					temperature: 0.6,
					max_tokens: 140,
					stream: true
				});

				loadingMessage?.remove();
				streamingMessage = appendTutorMessage("", "chatbot-message");
				let answer = "";

				for await (const chunk of replyStream) {
					const part = chunk.choices?.[0]?.delta?.content;
					if (typeof part === "string") {
						answer += part;
						if (streamingMessage) {
							streamingMessage.textContent = answer;
							scrollTutorMessages();
						}
					}
				}

				if (answer.trim()) {
					streamingMessage?.remove();
					appendTutorMessage(answer, "chatbot-message");
					tutorConversation.push({ role: "assistant", content: answer });
				} else {
					streamingMessage?.remove();
					tutorConversation.pop();
					appendTutorMessage("The AI returned an empty response. Please try another question.", "chatbot-message chatbot-error");
				}
			} catch (error) {
				loadingMessage?.remove();
				streamingMessage?.remove();
				tutorConversation.pop();
				console.error("Could not generate the lesson AI tutor response", error);
				appendTutorMessage("The AI response could not be generated. Please try again.", "chatbot-message chatbot-error");
			} finally {
				if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
				if (input instanceof HTMLInputElement) input.focus();
			}
		};
	}

	return {
		open(context) {
			tutorContext = context;
			tutorConversation = [];
			resetTutorMessages(context);
			if (panel instanceof HTMLElement) panel.hidden = false;
			const title = document.querySelector("#lesson-tutor-title");
			if (title instanceof HTMLElement) {
				title.textContent = `Exercise ${context.exerciseNumber}`;
			}
			if (engine) {
				if (loadButton instanceof HTMLButtonElement) loadButton.hidden = true;
				if (input instanceof HTMLInputElement) input.disabled = false;
				if (sendButton instanceof HTMLButtonElement) sendButton.disabled = false;
				setTutorProgress("AI tutor ready.");
			} else if (input instanceof HTMLInputElement) {
				input.disabled = true;
			}
			input?.focus();
		}
	};
}
