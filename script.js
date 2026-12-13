// ==========================================
// J.A.R.V.I.S - ADVANCED MOBILE EDITION
// Gemini + Memory + Vision + Voice
// ==========================================

// 1. API KEY
let API_KEY = localStorage.getItem("jarvis_key");

if (!API_KEY) {
  API_KEY = prompt("Enter your Gemini API Key:");

  if (API_KEY && API_KEY.trim()) {
    API_KEY = API_KEY.trim();
    localStorage.setItem("jarvis_key", API_KEY);
  }
}

// 2. MODEL
const MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite"
];

// 3. HTML ELEMENTS
const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const sendBtn = document.getElementById("send");
const micBtn = document.getElementById("mic-btn");
const clearBtn = document.getElementById("clear-btn");
const camBtn = document.getElementById("cam-btn");
const imgInput = document.getElementById("img-input");

// 4. MEMORY SYSTEM
let MEMORY = [];

try {
  MEMORY = JSON.parse(
    localStorage.getItem("jarvis_memory") || "[]"
  );

  if (!Array.isArray(MEMORY)) MEMORY = [];
} catch (error) {
  MEMORY = [];
}

function saveMemory() {
  localStorage.setItem(
    "jarvis_memory",
    JSON.stringify(MEMORY.slice(-30))
  );
}

function remember(role, text) {
  MEMORY.push({ role, text });
  MEMORY = MEMORY.slice(-30);
  saveMemory();
}

// Restore previous conversation
function add(text, type) {
  const message = document.createElement("div");
  message.className = "msg " + type;
  message.innerText = text;

  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;

  return message;
}

MEMORY.forEach(function (item) {
  add(
    (item.role === "user" ? "YOU: " : "J.A.R.V.I.S: ") +
      item.text,
    item.role === "user" ? "user" : "ai"
  );
});

// 5. GEMINI API CONNECTION
async function callGemini(contents) {
  if (!API_KEY) {
    throw new Error("API key missing. Refresh the page.");
  }

  let lastError;

  for (let i = 0; i < MODELS.length; i++) {
    const model = MODELS[i];

    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          model +
          ":generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": API_KEY
          },
          body: JSON.stringify({
            contents: contents
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const message =
          data.error?.message || "Gemini API error.";

        lastError = new Error(message);

        // Try the next model only if this model is unavailable.
        if (
          response.status === 404 ||
          /not found|not supported|unknown model/i.test(message)
        ) {
          continue;
        }

        throw lastError;
      }

      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!reply) {
        throw new Error(
          data.promptFeedback?.blockReason ||
          "Gemini returned no text response."
        );
      }

      return reply;

    } catch (error) {
      lastError = error;

      if (
        !/not found|not supported|unknown model/i.test(
          error.message
        )
      ) {
        throw error;
      }
    }
  }

  throw lastError || new Error("All Gemini models failed.");
}

// Build conversation history
function getHistory() {
  return MEMORY.slice(-12).map(function (item) {
    return {
      role: item.role,
      parts: [{ text: item.text }]
    };
  });
}

// 6. ASK GEMINI
async function askGemini(promptText) {
  const thinking = add(
    "J.A.R.V.I.S: Thinking...",
    "ai"
  );

  if (sendBtn) sendBtn.disabled = true;

  try {
    const contents = getHistory();

    contents.push({
      role: "user",
      parts: [{ text: promptText }]
    });

    const reply = await callGemini(contents);

    remember("user", promptText);
    remember("model", reply);

    thinking.innerText = "J.A.R.V.I.S: " + reply;

    speak(reply);

  } catch (error) {
    thinking.innerText =
      "J.A.R.V.I.S ERROR: " + error.message;

  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
}

// 7. SEND BUTTON
function sendMessage() {
  if (!input) return;

  const text = input.value.trim();

  if (!text) return;

  add("YOU: " + text, "user");

  input.value = "";

  askGemini(text);
}

if (sendBtn) {
  sendBtn.addEventListener("click", sendMessage);
}

if (input) {
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      sendMessage();
    }
  });
}

// 8. IMAGE ANALYSIS / VISION
if (camBtn && imgInput) {
  camBtn.addEventListener("click", function () {
    imgInput.click();
  });

  imgInput.addEventListener("change", function () {
    const file = imgInput.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      add("SYSTEM: Please select an image.", "ai");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      add("SYSTEM: Image must be smaller than 10 MB.", "ai");
      imgInput.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = function () {
      const base64 = reader.result.split(",")[1];

      const question =
        input.value.trim() || "What do you see in this image?";

      input.value = "";

      add("YOU: [IMAGE] " + question, "user");

      askVision(base64, file.type, question);
    };

    reader.onerror = function () {
      add("SYSTEM: Could not read the image.", "ai");
    };

    reader.readAsDataURL(file);
  });
}

async function askVision(base64, mimeType, question) {
  const thinking = add(
    "J.A.R.V.I.S: Analyzing image...",
    "ai"
  );

  try {
    const contents = getHistory();

    contents.push({
      role: "user",
      parts: [
        { text: question },
        {
          inlineData: {
            mimeType: mimeType,
            data: base64
          }
        }
      ]
    });

    const reply = await callGemini(contents);

    remember("user", "[Image shared] " + question);
    remember("model", reply);

    thinking.innerText = "J.A.R.V.I.S: " + reply;

    speak(reply);

  } catch (error) {
    thinking.innerText =
      "J.A.R.V.I.S ERROR: " + error.message;

  } finally {
    if (imgInput) imgInput.value = "";
  }
}

// 9. MICROPHONE / SPEECH RECOGNITION
const SR =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SR && micBtn) {
  const recognition = new SR();

  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = function () {
    micBtn.innerText = "LISTENING...";
  };

  recognition.onresult = function (event) {
    const text = event.results[0][0].transcript;

    if (input) input.value = text;

    add("YOU: " + text, "user");

    askGemini(text);
  };

  recognition.onerror = function (event) {
    add("MIC ERROR: " + event.error, "ai");
  };

  recognition.onend = function () {
    micBtn.innerText = "🎙️";
  };

  micBtn.addEventListener("click", function () {
    try {
      recognition.start();
    } catch (error) {
      add("MIC: Please try again.", "ai");
    }
  });

} else if (micBtn) {
  micBtn.disabled = true;
  micBtn.innerText = "MIC N/A";

  add(
    "SYSTEM: Speech recognition is not supported in this browser.",
    "ai"
  );
}

// 10. TEXT TO SPEECH
let voices = [];

function loadVoices() {
  if ("speechSynthesis" in window) {
    voices = speechSynthesis.getVoices();
  }
}

if ("speechSynthesis" in window) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

  speech.rate = 1.05;
  speech.pitch = 0.85;
  speech.lang = "en-US";

  const voice = voices.find(function (v) {
    return v.lang.startsWith("en");
  });

  if (voice) speech.voice = voice;

  speechSynthesis.speak(speech);
}

// 11. CLEAR MEMORY
if (clearBtn) {
  clearBtn.addEventListener("click", function () {
    MEMORY = [];
    saveMemory();

    if (chat) {
      chat.innerHTML = "";
      add("SYSTEM: Memory cleared.", "ai");
    }
  });
  }
