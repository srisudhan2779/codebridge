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
const conversation = [{ role: "system", content: SYSTEM_PROMPT }];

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

async function loadModel() {
	if (isLoading || engine) return;
	isLoading = true;

	if (!navigator.gpu) {
		setProgress("This browser does not support WebGPU. Use a recent Chrome or Edge browser.");
		appendMessage("This browser cannot run the local AI model. Please use a recent Chrome or Edge browser with WebGPU enabled.", "chatbot-message chatbot-error");
		if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;
		isLoading = false;
		return;
	}

	if (loadButton instanceof HTMLButtonElement) loadButton.disabled = true;

	try {
		setProgress("Preparing the local AI model...");
		engine = await webllm.CreateMLCEngine(MODEL_ID, {
			initProgressCallback(progress) {
				const percent = typeof progress.progress === "number"
					? ` ${Math.round(progress.progress * 100)}%`
					: "";
				setProgress(`${progress.text || "Loading model..."}${percent}`);
			}
		});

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
