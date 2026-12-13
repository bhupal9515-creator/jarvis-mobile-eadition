// =====================================
// J.A.R.V.I.S - MOBILE EDITION
// =====================================

// Ask for API key when the page opens.
// The key is kept only in memory, not saved.
const API_KEY = prompt("Enter your Gemini API Key:");

const MODEL = "gemini-3.8-flash";

const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const sendBtn = document.getElementById("send");
const micBtn = document.getElementById("mic-btn");

// Display messages
function add(text, type) {
  const message = document.createElement("div");
  message.className = "msg " + type;
  message.innerText = text;
  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;
  return message;
}

// Gemini AI connection
async function callGemini(promptText) {
  if (!API_KEY) {
    throw new Error("API key was not entered. Refresh the page.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": API_KEY
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: promptText }]
          }
        ]
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Gemini API request failed.");
  }

  const reply = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!reply) {
    throw new Error("Gemini returned an empty response.");
  }

  return reply;
}

// Ask JARVIS
async function askJarvis(text) {
  const thinking = add("J.A.R.V.I.S: Thinking...", "ai");

  sendBtn.disabled = true;

  try {
    const reply = await callGemini(text);
    thinking.innerText = "J.A.R.V.I.S: " + reply;
    speak(reply);
  } catch (error) {
    thinking.innerText = "J.A.R.V.I.S ERROR: " + error.message;
  } finally {
    sendBtn.disabled = false;
  }
}

// Send button
function sendMessage() {
  const text = input.value.trim();

  if (!text) return;

  add("YOU: " + text, "user");
  input.value = "";
  askJarvis(text);
}

sendBtn.addEventListener("click", sendMessage);

// Send using Enter key
input.addEventListener("keydown", function(event) {
  if (event.key === "Enter") {
    sendMessage();
  }
});

// Text-to-speech
function speak(text) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-US";
  speech.rate = 1;
  speech.pitch = 0.9;

  window.speechSynthesis.speak(speech);
}

// Microphone speech recognition
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();

  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = function() {
    micBtn.innerText = "LISTENING...";
  };

  recognition.onresult = function(event) {
    const spokenText = event.results[0][0].transcript;

    input.value = spokenText;
    add("YOU: " + spokenText, "user");
    askJarvis(spokenText);
  };

  recognition.onerror = function(event) {
    add("MIC ERROR: " + event.error, "ai");
  };

  recognition.onend = function() {
    micBtn.innerText = "🎙️";
  };

  micBtn.addEventListener("click", function() {
    try {
      recognition.start();
    } catch (error) {
      add("MIC: Please try again.", "ai");
    }
  });

} else {
  micBtn.disabled = true;
  micBtn.innerText = "MIC N/A";
  micBtn.title = "Speech recognition is not supported in this browser.";
}
