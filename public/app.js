const apiKeyInput = document.querySelector("#apiKey");
const modelSelect = document.querySelector("#model");
const messagesEl = document.querySelector("#messages");
const emptyState = document.querySelector("#emptyState");
const form = document.querySelector("#chatForm");
const input = document.querySelector("#messageInput");
const sendButton = document.querySelector("#sendButton");
const statusEl = document.querySelector("#status");
const newChatButton = document.querySelector("#newChatButton");
const toggleKeyButton = document.querySelector("#toggleKeyButton");

const STORAGE_KEY = "nim-chat-api-key";
const MODEL_KEY = "nim-chat-model";

let messages = [
  {
    role: "system",
    content: "너는 친절하고 정확한 한국어 AI 챗봇이야. 답변은 사용자의 의도에 맞춰 자연스럽고 간결하게 해.",
  },
];

apiKeyInput.value = localStorage.getItem(STORAGE_KEY) || "";
modelSelect.value = localStorage.getItem(MODEL_KEY) || modelSelect.value;

apiKeyInput.addEventListener("input", () => {
  localStorage.setItem(STORAGE_KEY, apiKeyInput.value.trim());
});

modelSelect.addEventListener("change", () => {
  localStorage.setItem(MODEL_KEY, modelSelect.value);
});

toggleKeyButton.addEventListener("click", () => {
  const showing = apiKeyInput.type === "text";
  apiKeyInput.type = showing ? "password" : "text";
  toggleKeyButton.textContent = showing ? "보기" : "숨김";
});

newChatButton.addEventListener("click", () => {
  messages = [messages[0]];
  messagesEl.innerHTML = "";
  messagesEl.appendChild(emptyState);
  emptyState.hidden = false;
  setStatus("새 채팅");
  input.focus();
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const apiKey = apiKeyInput.value.trim();
  const content = input.value.trim();

  if (!apiKey) {
    setStatus("API 키 필요");
    apiKeyInput.focus();
    return;
  }

  if (!content) {
    input.focus();
    return;
  }

  addMessage("user", content);
  messages.push({ role: "user", content });
  input.value = "";
  input.style.height = "auto";
  sendButton.disabled = true;
  setStatus("응답 생성 중");

  const assistantBubble = addMessage("assistant", "생각 중...");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey,
        model: modelSelect.value,
        messages,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "요청에 실패했습니다.");
    }

    const answer = data.message || "응답이 비어 있습니다.";
    assistantBubble.textContent = answer;
    messages.push({ role: "assistant", content: answer });
    setStatus("완료");
  } catch (error) {
    assistantBubble.textContent = error.message;
    assistantBubble.classList.add("error");
    setStatus("오류");
  } finally {
    sendButton.disabled = false;
    input.focus();
  }
});

function addMessage(role, content) {
  emptyState.hidden = true;
  const message = document.createElement("article");
  message.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "U" : "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = content;

  message.append(avatar, bubble);
  messagesEl.appendChild(message);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  return bubble;
}

function setStatus(text) {
  statusEl.textContent = text;
}
