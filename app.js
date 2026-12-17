const fileInput = document.getElementById("file");
const uploadBtn = document.getElementById("uploadBtn");
const uploadStatus = document.getElementById("uploadStatus");
const messages = document.getElementById("messages");
const chatForm = document.getElementById("chatForm");
const questionInput = document.getElementById("question");

function addMessage(text, who) {
  const div = document.createElement("div");
  div.className = `bubble ${who}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

uploadBtn.addEventListener("click", async () => {
  const file = fileInput.files[0];
  if (!file) { uploadStatus.textContent = "Please choose a file first."; return; }
  const form = new FormData();
  form.append("document", file);
  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading...";
  uploadStatus.textContent = "Reading and preparing your document. Please wait...";
  try {
    const response = await fetch("/api/upload", { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    uploadStatus.textContent = data.message;
    addMessage(`I've processed ${data.title}. Ask me a question about it!`, "assistant");
  } catch (err) { uploadStatus.textContent = `Error: ${err.message}`; }
  finally { uploadBtn.disabled = false; uploadBtn.textContent = "Upload document"; }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;
  addMessage(question, "user");
  questionInput.value = "";
  const waiting = document.createElement("div");
  waiting.className = "bubble assistant";
  waiting.textContent = "Thinking...";
  messages.appendChild(waiting);
  try {
    const response = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    waiting.textContent = data.answer + (data.sources?.length ? `\n\nSource: ${data.sources.join(", ")}` : "");
  } catch (err) { waiting.textContent = `Error: ${err.message}`; }
  messages.scrollTop = messages.scrollHeight;
});

document.getElementById("clearBtn").addEventListener("click", async () => {
  if (!confirm("Clear all uploaded document data?")) return;
  const response = await fetch("/api/documents", { method: "DELETE" });
  const data = await response.json();
  uploadStatus.textContent = data.message;
  addMessage("Uploaded document data has been cleared.", "assistant");
});