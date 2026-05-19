/* MannMitra — redesigned UI JS (frontend-only) */

const $ = (q) => document.querySelector(q);
const $$ = (q) => Array.from(document.querySelectorAll(q));

function setBar(fillEl, val) {
  if (!fillEl) return;
  fillEl.style.width = `${Math.max(0, Math.min(100, val))}%`;
}
function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

const LS = {
  enabled: "mm_save_enabled",
  mood: "mm_mood_checkins",
  chat: "mm_chat",
  journal: "mm_journal",
  snap: "mm_snapshot",
  feedback: "mm_feedback"
};
$("#resetAppBtn")?.addEventListener("click", () => {
  if (!confirm("This will delete all saved chat, journal, mood, snapshot, and feedback data from this browser. Continue?")) return;

  // Remove only MannMitra keys
  Object.values(LS).forEach((k) => localStorage.removeItem(k));

  // Optional: also reset save toggle to ON
  saveEnabled = true;
  localStorage.setItem(LS.enabled, "1");
  setSaveUI();

  // Refresh UI
  if ($("#chatBox")) $("#chatBox").innerHTML = "";
  if ($("#snapshot")) $("#snapshot").src = "";
  if ($("#entryList")) $("#entryList").innerHTML = "";
  if ($("#feedback")) $("#feedback").value = "";

  // Reset mood slider + ring
  if ($("#moodSlider")) $("#moodSlider").value = 55;
  if (typeof updateRing === "function") updateRing(55);
  if (typeof drawMoodChart === "function") drawMoodChart();

  alert("✅ App reset complete. Fresh start!");
});

let saveEnabled = (localStorage.getItem(LS.enabled) ?? "1") === "1";

/* ---------- Toggle Save ---------- */
function setSaveUI() {
  const t = $("#toggleSave");
  const label = $("#saveLabel");
  if (!t || !label) return;
  label.textContent = saveEnabled ? "ON" : "OFF";
  t.classList.toggle("off", !saveEnabled);
  localStorage.setItem(LS.enabled, saveEnabled ? "1" : "0");
}
$("#toggleSave")?.addEventListener("click", () => { saveEnabled = !saveEnabled; setSaveUI(); });
$("#toggleSave")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); saveEnabled = !saveEnabled; setSaveUI(); }
});
setSaveUI();

/* ---------- Views / Tabs ---------- */
function showView(name) {
  $$(".tab").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  $$(".view").forEach(v => v.classList.remove("active"));
  $(`#view-${name}`)?.classList.add("active");
}
$$(".tab").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));

$$("[data-jump]").forEach(b => b.addEventListener("click", () => showView(b.dataset.jump)));

/* ---------- Modal ---------- */
function openModal(id) {
  const m = $(`#${id}`);
  if (!m) return;
  m.classList.add("show");
  m.setAttribute("aria-hidden", "false");
}
function closeModal(id) {
  const m = $(`#${id}`);
  if (!m) return;
  m.classList.remove("show");
  m.setAttribute("aria-hidden", "true");
}
$("#panicBtn")?.addEventListener("click", () => openModal("helpModal"));
$$("[data-close]").forEach(b => b.addEventListener("click", () => closeModal(b.dataset.close)));
$("#openResources")?.addEventListener("click", () => { closeModal("helpModal"); showView("resources"); });

/* ---------- Mood Ring ---------- */
const moodSlider = $("#moodSlider");
const moodWord = $("#moodWord");
const moodScore = $("#moodScore");
const moodChip = $("#moodChip");
const ringFg = $("#ringFg");

let selectedTag = "";

function moodLabel(v) {
  if (v < 20) return "Very low";
  if (v < 40) return "Low";
  if (v < 60) return "Okay";
  if (v < 80) return "Good";
  return "Great";
}

function updateRing(v) {
  const label = moodLabel(v);
  moodWord.textContent = label;
  moodScore.textContent = String(v);
  moodChip.textContent = `${label} • ${v}`;

  // ring: circumference ~ 289
  const circ = 289;
  const offset = circ - (v / 100) * circ;
  ringFg.style.strokeDashoffset = String(offset);
}
moodSlider?.addEventListener("input", () => updateRing(Number(moodSlider.value)));
updateRing(Number(moodSlider?.value ?? 55));

$("#moodTags")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".tag");
  if (!btn) return;
  $$("#moodTags .tag").forEach(t => t.classList.remove("active"));
  btn.classList.add("active");
  selectedTag = btn.textContent.trim();
});

function getMoodData() {
  try { return JSON.parse(localStorage.getItem(LS.mood) || "[]"); } catch { return []; }
}
function setMoodData(arr) {
  if (!saveEnabled) return;
  localStorage.setItem(LS.mood, JSON.stringify(arr));
}

$("#saveCheckin")?.addEventListener("click", () => {
  const v = Number(moodSlider?.value ?? 50);
  const item = { t: Date.now(), mood: v, tag: selectedTag || "—" };
  const arr = getMoodData();
  arr.push(item);
  setMoodData(arr);
  drawMoodChart();
  toast(`#checkinNote`, `Saved: ${moodLabel(v)} (${v}) • Tag: ${item.tag}`);
});

$("#quickGround")?.addEventListener("click", () => {
  showView("chat");
  startGrounding();
});

/* ---------- Mood Chart ---------- */
function drawMoodChart() {
  const canvas = $("#moodChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const data = getMoodData().slice(-7);
  const pad = 26;

  // axes
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, H - pad);
  ctx.lineTo(W - pad, H - pad);
  ctx.stroke();

  if (data.length === 0) {
    ctx.fillStyle = "rgba(238,242,255,0.55)";
    ctx.font = "12px system-ui";
    ctx.fillText("No check-ins yet. Save one to see trend.", pad + 10, H / 2);
    return;
  }

  const maxPoints = Math.max(6, data.length - 1);
  const xs = data.map((_, i) => pad + i * ((W - pad * 2) / maxPoints));
  const ys = data.map(d => (H - pad) - (d.mood / 100) * (H - pad * 2));

  // line
  ctx.strokeStyle = "rgba(0,229,255,0.70)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]);
  ctx.stroke();

  // points
  ctx.fillStyle = "rgba(124,92,255,0.90)";
  xs.forEach((x, i) => {
    ctx.beginPath();
    ctx.arc(x, ys[i], 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // dates
  ctx.fillStyle = "rgba(238,242,255,0.45)";
  ctx.font = "11px system-ui";
  data.forEach((d, i) => {
    const dt = new Date(d.t);
    const txt = `${dt.getDate()}/${dt.getMonth() + 1}`;
    ctx.fillText(txt, xs[i] - 10, H - pad + 16);
  });
}
drawMoodChart();

$("#exportData")?.addEventListener("click", exportAll);
$("#clearData")?.addEventListener("click", () => {
  if (!confirm("Clear all local MannMitra data from this browser?")) return;
  Object.values(LS).forEach(k => localStorage.removeItem(k));
  localStorage.setItem(LS.enabled, saveEnabled ? "1" : "0");
  location.reload();
});

/* ---------- Chat (heuristics) ---------- */
const chatBox = $("#chatBox");
const chatForm = $("#chatForm");
const chatInput = $("#chatInput");

const sentimentChip = $("#sentimentChip");
const toneChip = $("#toneChip");
const riskChip = $("#riskChip");

const stressFill = $("#stressFill");
const anxietyFill = $("#anxietyFill");
const lowMoodFill = $("#lowMoodFill");

const stressNum = $("#stressNum");
const anxietyNum = $("#anxietyNum");
const lowMoodNum = $("#lowMoodNum");

const chatTips = $("#chatTips");

const crisisWords = [
  "suicide", "kill myself", "end my life", "self harm", "self-harm", "hurt myself",
  "want to die", "no reason to live"
];
const negativeWords = ["sad", "low", "depressed", "hopeless", "worthless", "tired", "empty", "lonely", "anxious", "panic", "overwhelmed", "stressed", "cry"];
const positiveWords = ["okay", "fine", "better", "hopeful", "good", "grateful", "calm", "relaxed", "confident"];

function countWord(text, w) {
  const re = new RegExp(`\\b${escapeReg(w)}\\b`, "g");
  return (text.match(re) || []).length;
}
function countAny(text, arr) { return arr.reduce((a, w) => a + countWord(text, w), 0); }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function escapeReg(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function analyzeText(text) {
  const t = text.toLowerCase();
  const neg = negativeWords.reduce((acc, w) => acc + countWord(t, w), 0);
  const pos = positiveWords.reduce((acc, w) => acc + countWord(t, w), 0);

  const exclaim = (text.match(/!/g) || []).length;
  const qmarks = (text.match(/\?/g) || []).length;
  const caps = (text.match(/[A-Z]/g) || []).length;
  const len = Math.max(text.length, 1);
  const capsRatio = caps / len;

  const sentimentScore = clamp((pos - neg) * 12 + 50, 0, 100);
  const stress = clamp(neg * 12 + exclaim * 8 + qmarks * 4 + capsRatio * 60, 0, 100);
  const anxiety = clamp(countAny(t, ["anxious", "panic", "worried", "nervous", "fear", "scared"]) * 20 + qmarks * 6, 0, 100);
  const lowMood = clamp(countAny(t, ["sad", "depressed", "hopeless", "worthless", "empty", "lonely"]) * 22 + (neg > pos ? 10 : 0), 0, 100);

  const crisis = crisisWords.some(w => t.includes(w));
  const tone = stress > 70 ? "Overwhelmed" : (sentimentScore < 35 ? "Low" : (sentimentScore > 70 ? "Positive" : "Neutral"));

  return { sentimentScore, stress, anxiety, lowMood, crisis, tone };
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function addMsg(who, text) {
  const row = document.createElement("div");
  row.className = `msg ${who}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = who === "user" ? "You" : "MM";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = escapeHtml(text).replace(/\n/g, "<br/>");

  if (who === "user") { row.appendChild(bubble); row.appendChild(avatar); }
  else { row.appendChild(avatar); row.appendChild(bubble); }

  chatBox.appendChild(row);
  chatBox.scrollTop = chatBox.scrollHeight;

  if (saveEnabled) saveChat(who, text);
}

function getChat() {
  try { return JSON.parse(localStorage.getItem(LS.chat) || "[]"); } catch { return []; }
}
function saveChat(who, text) {
  const arr = getChat();
  arr.push({ t: Date.now(), who, text });
  localStorage.setItem(LS.chat, JSON.stringify(arr));
}
function loadChat() {
  if (!saveEnabled) return;
  const arr = getChat();
  if (!chatBox || arr.length === 0) return;
  chatBox.innerHTML = "";
  arr.slice(-60).forEach(m => addMsg(m.who, m.text));
}
loadChat();

function updateInsights(a) {
  sentimentChip.textContent = `Sentiment: ${Math.round(a.sentimentScore)}`;
  toneChip.textContent = `Tone: ${a.tone}`;
  riskChip.textContent = `Risk: ${a.crisis ? "High" : "Normal"}`;
  riskChip.style.borderColor = a.crisis ? "rgba(255,77,109,.55)" : "rgba(255,255,255,.10)";

  stressFill.style.width = `${a.stress}%`;
  anxietyFill.style.width = `${a.anxiety}%`;
  lowMoodFill.style.width = `${a.lowMood}%`;

  stressNum.textContent = Math.round(a.stress);
  anxietyNum.textContent = Math.round(a.anxiety);
  lowMoodNum.textContent = Math.round(a.lowMood);
}

function makeTips(a) {
  const tips = [];
  if (a.crisis) {
    tips.push("If you feel unsafe, call Emergency 112 or KIRAN: 1800-599-0019.");
    tips.push("Reach out to someone you trust right now.");
    tips.push("You deserve support — this is not a burden you must carry alone.");
    return tips;
  }
  if (a.stress > 60) tips.push("Try 2 minutes: inhale 4, hold 4, exhale 6.");
  if (a.anxiety > 50) tips.push("Grounding: 5-4-3-2-1 (see/feel/hear/smell/taste).");
  if (a.lowMood > 50) tips.push("Do one tiny action: water, wash face, 2-minute walk.");
  if (a.sentimentScore < 40) tips.push("Write one kind sentence to yourself like a friend would.");
  if (tips.length === 0) tips.push("Want to share what happened today? We can break it down.");
  tips.push("If feelings stay intense, consider a counselor or trusted adult.");
  return tips;
}

function assistantReply(a) {
  if (a.crisis) {
    openModal("helpModal");
    return "I’m really sorry you’re feeling this way. If you’re in danger or might hurt yourself, please call 112 or KIRAN (1800-599-0019). If possible, reach a trusted person now. I can stay with you and help you take the next small step.";
  }
  const openers = [
    "Thanks for sharing that — you’re not alone in this.",
    "I hear you. That sounds heavy, and it makes sense you feel this way.",
    "I’m here with you. Let’s take it one step at a time."
  ];
  const opener = openers[Math.floor(Math.random() * openers.length)];
  const tips = makeTips(a).slice(0, 3).map(t => `• ${t}`).join("\n");
  return `${opener}\n\nTry this:\n${tips}\n\nIf you want, what triggered this feeling today?`;
}

function renderTipList(tips) {
  chatTips.innerHTML = "";
  tips.forEach(t => {
    const li = document.createElement("li");
    li.textContent = t;
    chatTips.appendChild(li);
  });
}

chatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = (chatInput.value || "").trim();
  if (!text) return;

  addMsg("user", text);
  chatInput.value = "";

  // Optional: keep insights
  const a = analyzeText(text);
  updateInsights(a);
  renderTipList(makeTips(a));

  // Show typing indicator
  addMsg("bot", "Typing…");

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text })
    });

    const data = await res.json();

    // Remove "Typing…" bubble
    const typingBubble = chatBox.querySelector(".msg.bot:last-child");
    if (typingBubble) typingBubble.remove();

    addMsg("bot", data.reply);

  } catch (err) {
    console.error(err);
    addMsg("bot", "⚠️ Sorry, I couldn’t respond right now. Please try again.");
  }
});


$$("[data-quick]").forEach(btn => {
  btn.addEventListener("click", () => {
    chatInput.value = btn.dataset.quick || "";
    chatInput.focus();
  });
});

/* CBT mini */
$("#openCbt")?.addEventListener("click", () => {
  const box = $("#cbtBox");
  box.style.display = box.style.display === "block" ? "none" : "block";
});
$("#cbtRun")?.addEventListener("click", () => {
  const thought = ($("#cbtThought")?.value || "").trim();
  const out = $("#cbtResult");
  if (!thought) { out.textContent = "Write a thought first."; return; }
  const reframes = [
    "This is a hard moment, not a forever situation. I can take one small step now.",
    "Even if I’m not perfect, I can still progress and learn.",
    "My worth isn’t defined by one outcome. I deserve patience and support.",
    "I can ask for help and still be strong."
  ];
  out.textContent = `Reframe: ${reframes[Math.floor(Math.random() * reframes.length)]}\n\nSmall action (10 min): write the next tiny step only.`;
});

/* Grounding (shared) */
function startGrounding() {
  const box = $("#groundingSteps");
  if (!box) return;
  const steps = [
    "5 things you can SEE",
    "4 things you can FEEL",
    "3 things you can HEAR",
    "2 things you can SMELL",
    "1 thing you can TASTE",
  ];
  let i = 0;
  box.textContent = `Start: ${steps[i]}`;
  const timer = setInterval(() => {
    i++;
    if (i >= steps.length) {
      clearInterval(timer);
      box.textContent = "Done ✅ Notice your breath. You’re here, right now.";
      return;
    }
    box.textContent = steps[i];
  }, 12000);
}
$("#groundingBtn")?.addEventListener("click", startGrounding);

/* ---------- Camera DOM refs ---------- */
const video = $("#video");
const overlay = $("#overlay");
const snapImg = $("#snapshot");
let camStream = null;

/* ---------- Camera (MediaPipe FaceMesh Signals) ---------- */
let faceMesh = null;
let blinkCount = 0;
let lastBlinkAt = 0;

function mapTo100(v, min, max) {
  return ((v - min) / (max - min)) * 100;
}

function initFaceMesh() {
  if (faceMesh) return faceMesh;

  // FaceMesh comes from the MediaPipe CDN scripts in index.html
  faceMesh = new FaceMesh({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
  });


  faceMesh.setOptions({
    maxNumFaces: 1,
    refineLandmarks: true,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6
  });

  faceMesh.onResults(onFaceResults);
  return faceMesh;
}

function computeEyeOpenness(face) {
  const rV = dist(face[159], face[145]);
  const rH = dist(face[33], face[133]);
  const lV = dist(face[386], face[374]);
  const lH = dist(face[362], face[263]);
  return ((rV / rH) + (lV / lH)) / 2;
}

function computeSmile(face) {
  // Mouth corners
  const left = face[61];
  const right = face[291];

  // Upper & lower lip
  const upper = face[13];
  const lower = face[14];

  // Mouth opening
  const mouthOpen = Math.abs(upper.y - lower.y);

  // Corner lift (primary smile signal)
  const avgCornerY = (left.y + right.y) / 2;
  const lipCenterY = (upper.y + lower.y) / 2;
  const cornerLift = lipCenterY - avgCornerY;

  // --- CLOSED-MOUTH SMILE ---
  // small corner lift, mouth mostly closed
  const closedSmile = mapTo100(cornerLift, 0.003, 0.020);

  // --- OPEN-MOUTH SMILE ---
  // stronger corner lift + mouth opening
  const openSmile =
    mapTo100(cornerLift, 0.008, 0.035) +
    mapTo100(mouthOpen, 0.010, 0.040);

  // Combine both
  const smileScore = Math.max(closedSmile, openSmile);

  return clamp(smileScore, 0, 100);
}

function computeAttention(face) {
  const nose = face[1];
  const left = face[33];
  const right = face[263];
  const dl = dist(nose, left);
  const dr = dist(nose, right);
  const sym = 1 - (Math.abs(dl - dr) / Math.max(dl, dr)); // 0..1
  return clamp(sym * 100, 0, 100);
}

function estimateLighting(videoEl) {
  const c = document.createElement("canvas");
  c.width = 120; c.height = 68;
  const x = c.getContext("2d");
  x.drawImage(videoEl, 0, 0, c.width, c.height);
  const data = x.getImageData(0, 0, c.width, c.height).data;

  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += y;
  }
  const mean = sum / (data.length / 4);
  return clamp((mean / 255) * 100, 0, 100);
}

function onFaceResults(results) {
  if (!overlay) return;
  const ctx = overlay.getContext("2d");
  const w = overlay.width, h = overlay.height;
  ctx.clearRect(0, 0, w, h);

  // simple frame
  ctx.strokeStyle = "rgba(0,229,255,0.35)";
  ctx.lineWidth = 3;
  roundRect(ctx, w * 0.20, h * 0.12, w * 0.60, h * 0.76, 24);
  ctx.stroke();

  const light = estimateLighting(video);
  const lightEl = $("#sigLight");
  const lightFill = $("#sigLightFill");
  if (lightEl) lightEl.textContent = `${Math.round(light)}%`;
  if (lightFill) setBar(lightFill, light);

  const face = results.multiFaceLandmarks?.[0];

  if (!face) {
    $("#exprLabel").textContent = "No face";
    $("#exprConf").textContent = "—";
    $("#sigFace") && ($("#sigFace").textContent = "Not found");
    setBar($("#sigFaceFill"), 0);
    setBar($("#sigSmileFill"), 0);
    setBar($("#sigEyesFill"), 0);
    setBar($("#sigAttentionFill"), 0);
    return;
  }

  $("#sigFace") && ($("#sigFace").textContent = "Detected");
  setBar($("#sigFaceFill"), 100);

  // draw a few points (light)
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < face.length; i += 10) {
    const p = face[i];
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const eyeOpen = computeEyeOpenness(face);
  const smile = computeSmile(face);
  const attn = computeAttention(face);

  const eyeScore = clamp(mapTo100(eyeOpen, 0.12, 0.30), 0, 100);
  const smileScore = smile;
  const attnScore = clamp(attn, 0, 100);

  $("#sigEyes") && ($("#sigEyes").textContent = `${Math.round(eyeScore)}%`);
  $("#sigSmile") && ($("#sigSmile").textContent = `${Math.round(smileScore)}%`);
  $("#sigAttention") && ($("#sigAttention").textContent = `${Math.round(attnScore)}%`);

  setBar($("#sigEyesFill"), eyeScore);
  setBar($("#sigSmileFill"), smileScore);
  setBar($("#sigAttentionFill"), attnScore);

  // blink counter
  const now = Date.now();
  if (eyeScore < 18 && (now - lastBlinkAt) > 280) {
    blinkCount++;
    lastBlinkAt = now;
  }

  let label = "Present";
  if (light < 25) label = "Low light";
  else if (attnScore < 35) label = "Looking away";
  else if (eyeScore < 20) label = "Blinking / tired eyes";
  else if (smileScore > 60 && eyeScore > 25) label = "Smiling";

  $("#exprLabel").textContent = label;
  $("#exprConf").textContent = "Live";
}

/* Start / Stop */
$("#startCamera")?.addEventListener("click", async () => {
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    video.srcObject = camStream;

    // stable overlay size
    if (overlay) {
      overlay.width = 1280;
      overlay.height = 720;
    }

    const fm = initFaceMesh();

    // MediaPipe Camera helper
    const mpCam = new Camera(video, {
      onFrame: async () => { await fm.send({ image: video }); },
      width: 1280,
      height: 720
    });

    mpCam.start();
    window.__mpCam = mpCam;

  } catch (err) {
    console.error("Camera start failed:", err);
    alert(err?.name === "NotAllowedError"
      ? "Camera permission denied. Please allow camera for this site."
      : "Camera unavailable / error. Check console (F12) for details.");
  }
});

$("#stopCamera")?.addEventListener("click", () => {
  if (window.__mpCam) {
    window.__mpCam.stop();
    window.__mpCam = null;
  }
  if (camStream) {
    camStream.getTracks().forEach(t => t.stop());
    camStream = null;
  }
  if (video) video.srcObject = null;
  const ctx = overlay?.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, overlay.width, overlay.height);
  $("#exprLabel").textContent = "—";
  $("#exprConf").textContent = "—";
});

/* Snapshot */
$("#snapPhoto")?.addEventListener("click", () => {
  if (!camStream) return alert("Start camera first.");
  const c = document.createElement("canvas");
  c.width = 960; c.height = 540;
  const ctx = c.getContext("2d");
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.85);

  if (snapImg) {
    snapImg.src = url;
    snapImg.classList.remove("hidden");
  }
  if (saveEnabled) localStorage.setItem(LS.snap, url);
});

/* Load snapshot from local storage */
(function loadSnap() {
  if (!snapImg) return;
  const url = localStorage.getItem(LS.snap);
  if (!url) {
    snapImg.src = "";
    snapImg.classList.add("hidden");
    return;
  }
  snapImg.src = url;
  snapImg.classList.remove("hidden");
})();

/* Helper */
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ---------- Breathing ---------- */
let breath = { running: false, paused: false, pattern: [4, 4, 6], rounds: 6, round: 1, phase: 0, remaining: 0, timer: null };
const PHASES = ["Inhale", "Hold", "Exhale"];

$("#breathPattern")?.addEventListener("change", (e) => breath.pattern = e.target.value.split(",").map(Number));
$("#breathRounds")?.addEventListener("change", (e) => breath.rounds = clamp(Number(e.target.value), 1, 20));

$("#breathStart")?.addEventListener("click", startBreath);
$("#breathPause")?.addEventListener("click", () => {
  if (!breath.running) return;
  breath.paused = !breath.paused;
  if (!breath.paused) tickBreath();
  $("#breathPhase").textContent = breath.paused ? "Paused" : $("#breathPhase").textContent;
});
$("#breathReset")?.addEventListener("click", resetBreath);

function startBreath() {
  if (breath.running && breath.paused) { breath.paused = false; tickBreath(); return; }
  if (breath.running) return;
  breath.running = true; breath.paused = false;
  breath.round = 1; breath.phase = 0; breath.remaining = breath.pattern[0];
  tickBreath();
}
function resetBreath() {
  breath.running = false; breath.paused = false;
  clearTimeout(breath.timer);
  $("#breathPhase").textContent = "Ready";
  $("#breathCounter").textContent = "—";
  $("#breathCircle").style.transform = "scale(1)";
}
function tickBreath() {
  if (!breath.running || breath.paused) return;
  const phase = PHASES[breath.phase];
  $("#breathPhase").textContent = phase;
  $("#breathCounter").textContent = `Round ${breath.round}/${breath.rounds} • ${breath.remaining}s`;

  const orb = $("#breathCircle");
  if (phase === "Inhale" || phase === "Hold") orb.style.transform = "scale(1.14)";
  if (phase === "Exhale") orb.style.transform = "scale(0.92)";

  breath.timer = setTimeout(() => {
    breath.remaining -= 1;
    if (breath.remaining <= 0) {
      breath.phase += 1;
      if (breath.phase >= 3) {
        breath.phase = 0;
        breath.round += 1;
        if (breath.round > breath.rounds) {
          resetBreath();
          $("#breathPhase").textContent = "Done ✅";
          $("#breathCounter").textContent = "Nice work. Drink water.";
          return;
        }
      }
      breath.remaining = breath.pattern[breath.phase];
    }
    tickBreath();
  }, 1000);
}

/* ---------- Meditation ---------- */
let med = { running: false, paused: false, remaining: 600, timer: null };

function formatMMSS(s) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
function setMedDisplay() { $("#medDisplay").textContent = formatMMSS(med.remaining); }

function bell() {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = "sine"; o.frequency.value = 660;
  g.gain.value = 0.0001;
  o.connect(g); g.connect(ac.destination);
  o.start();
  g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02);
  o.frequency.exponentialRampToValueAtTime(440, ac.currentTime + 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2);
  o.stop(ac.currentTime + 1.3);
}

$("#medStart")?.addEventListener("click", () => {
  if (med.running && med.paused) { med.paused = false; tickMed(); return; }
  if (med.running) return;
  const mins = clamp(Number($("#medMinutes").value || 10), 1, 60);
  med.remaining = mins * 60;
  med.running = true; med.paused = false;
  setMedDisplay();
  if ($("#medBell").checked) bell();
  $("#medHint").textContent = "Gently return attention to breath.";
  tickMed();
});
$("#medPause")?.addEventListener("click", () => {
  if (!med.running) return;
  med.paused = !med.paused;
  if (!med.paused) tickMed();
  $("#medHint").textContent = med.paused ? "Paused." : "Continue softly.";
});
$("#medReset")?.addEventListener("click", () => {
  med.running = false; med.paused = false;
  clearTimeout(med.timer);
  const mins = clamp(Number($("#medMinutes").value || 10), 1, 60);
  med.remaining = mins * 60;
  setMedDisplay();
  $("#medHint").textContent = "Sit comfortably. Follow your breath.";
});
function tickMed() {
  if (!med.running || med.paused) return;
  setMedDisplay();
  med.timer = setTimeout(() => {
    med.remaining -= 1;
    if (med.remaining <= 0) {
      med.running = false;
      if ($("#medBell").checked) bell();
      $("#medHint").textContent = "Done ✅ Notice how you feel.";
      setMedDisplay();
      return;
    }
    tickMed();
  }, 1000);
}
setMedDisplay();

const guided = {
  body: ["Soften your gaze.", "Scan forehead → jaw.", "Relax shoulders.", "Notice breath in belly.", "Return gently when distracted."],
  focus: ["Pick an anchor: breath.", "Count 1–10 breaths.", "Restart kindly if distracted."],
  kindness: ["Hand on chest.", "Say: ‘May I be calm.’", "Offer same wish to a friend."],
  sleep: ["Dim lights.", "Longer exhale.", "Let the day be unfinished."]
};
$$(".guided").forEach(b => {
  b.addEventListener("click", () => {
    const key = b.dataset.guided;
    const box = $("#guidedBox");
    const lines = guided[key] || [];
    box.innerHTML = `<b>${b.textContent}</b><ul class="tips">${lines.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>`;
  });
});

/* ---------- Journal ---------- */
function moodLabel2(v) { return moodLabel(v); }
function syncJrMood(v) {
  $("#jrMoodWord").textContent = moodLabel2(v);
  $("#jrMoodScore").textContent = String(v);
}
$("#jrMood")?.addEventListener("input", () => syncJrMood(Number($("#jrMood").value)));
syncJrMood(Number($("#jrMood")?.value ?? 50));

function getJournal() {
  try { return JSON.parse(localStorage.getItem(LS.journal) || "[]"); } catch { return []; }
}
function setJournal(arr) {
  if (!saveEnabled) return;
  localStorage.setItem(LS.journal, JSON.stringify(arr));
}
function renderJournal() {
  const list = $("#entryList");
  if (!list) return;
  if (!saveEnabled) {
    list.innerHTML = `<div class="miniNote"><b>Local Save is OFF.</b> Turn it ON to store entries.</div>`;
    return;
  }
  const items = getJournal();
  if (items.length === 0) {
    list.innerHTML = `<div class="miniNote">No entries yet.</div>`;
    return;
  }
  list.innerHTML = "";
  items.slice().reverse().forEach(it => {
    const d = document.createElement("div");
    d.className = "entry";
    const dt = new Date(it.t);
    d.innerHTML = `
      <div class="entryTop">
        <div>
          <b>${escapeHtml(it.title || "Untitled")}</b>
          <div class="entryMeta">${dt.toLocaleString()} • Mood: ${it.mood} • Tags: ${escapeHtml(it.tags || "—")}</div>
        </div>
        <div class="row">
          <button class="iconBtn" data-act="copy" data-id="${it.id}">Copy</button>
          <button class="iconBtn" data-act="del" data-id="${it.id}">Delete</button>
        </div>
      </div>
      <div class="muted" style="margin-top:10px; white-space:pre-wrap;">${escapeHtml(it.body || "")}</div>
    `;
    list.appendChild(d);
  });
}
renderJournal();

$("#jrSave")?.addEventListener("click", () => {
  if (!saveEnabled) return alert("Turn ON Local Save to store journal entries.");
  const title = ($("#jrTitle").value || "").trim();
  const mood = Number($("#jrMood").value || 50);
  const tags = ($("#jrTags").value || "").trim();
  const body = ($("#jrBody").value || "").trim();
  if (!body) return alert("Write something in the entry.");

  const items = getJournal();
  items.push({ id: crypto.randomUUID(), t: Date.now(), title, mood, tags, body });
  setJournal(items);
  renderJournal();

  $("#jrTitle").value = "";
  $("#jrTags").value = "";
  $("#jrBody").value = "";
  $("#jrMood").value = 50;
  syncJrMood(50);
});

$("#jrClear")?.addEventListener("click", () => {
  $("#jrTitle").value = "";
  $("#jrTags").value = "";
  $("#jrBody").value = "";
});

$("#jrExport")?.addEventListener("click", exportAll);
$("#jrDeleteAll")?.addEventListener("click", () => {
  if (!confirm("Delete all journal entries?")) return;
  localStorage.removeItem(LS.journal);
  renderJournal();
});

$("#entryList")?.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const act = btn.dataset.act;
  const id = btn.dataset.id;
  const items = getJournal();
  const idx = items.findIndex(x => x.id === id);
  if (idx === -1) return;

  if (act === "del") {
    items.splice(idx, 1);
    setJournal(items);
    renderJournal();
  }
  if (act === "copy") {
    await navigator.clipboard.writeText(items[idx].body || "");
    btn.textContent = "Copied";
    setTimeout(() => btn.textContent = "Copy", 900);
  }
});

/* ---------- Resources / Library / Feedback ---------- */
const libraryItems = [
  { title: "Stress 101", body: "Understand stress + 3 quick coping steps for today." },
  { title: "Exam Anxiety", body: "Planning, breaks, self-talk, and focus resets." },
  { title: "Sleep & Screen Overload", body: "Improve sleep with tiny changes in timing & light." },
  { title: "Talking to parents", body: "Simple scripts to start the conversation." },
];

function renderLibrary() {
  const box = $("#library");
  if (!box) return;
  box.innerHTML = "";
  libraryItems.forEach(it => {
    const a = document.createElement("div");
    a.className = "article";
    a.innerHTML = `<b>${escapeHtml(it.title)}</b><p class="muted small">${escapeHtml(it.body)}</p>`;
    box.appendChild(a);
  });
}
renderLibrary();

$("#saveFeedback")?.addEventListener("click", () => {
  const t = ($("#feedback")?.value || "").trim();
  if (!t) return;
  if (!saveEnabled) return alert("Turn ON Local Save to store feedback.");
  localStorage.setItem(LS.feedback, t);
  alert("Saved locally ✅");
});
(function loadFeedback() {
  const t = localStorage.getItem(LS.feedback);
  if (t && $("#feedback")) $("#feedback").value = t;
})();

/* ---------- Export ---------- */
function exportAll() {
  const payload = {
    exportedAt: new Date().toISOString(),
    saveEnabled,
    moodCheckins: getMoodData(),
    chat: saveEnabled ? getChat() : [],
    journal: saveEnabled ? getJournal() : [],
    feedback: saveEnabled ? (localStorage.getItem(LS.feedback) || "") : ""
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mannmitra_export.json";
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Toast ---------- */
function toast(selector, msg) {
  const el = $(selector);
  if (!el) return;
  const old = el.innerHTML;
  el.innerHTML = `<b>Update:</b> ${escapeHtml(msg)}`;
  setTimeout(() => el.innerHTML = old, 2500);
}

/* ---------- Initial Chat Greeting ---------- */
if (chatBox && chatBox.children.length === 0) {
  addMsg("bot",
    "Hi, I’m MannMitra.\n" +
    "You can share what you’re feeling — I’ll suggest small steps.\n\n" +
    "If you’re in danger, use ‘Get Help’ for urgent resources."
  );
}

/* =========================
   HOME CALENDAR (local-only)
========================= */
(function homeCalendar(){
  const gridEl = document.getElementById("calGrid");
  const infoEl = document.getElementById("calInfo");
  const prevBtn = document.getElementById("calPrev");
  const nextBtn = document.getElementById("calNext");
  const todayBtn = document.getElementById("calToday");

  if (!gridEl || !infoEl) return;

  // Use existing LS + getMoodData() if present, else fallback
  function safeGetMoodData(){
    try {
      if (typeof getMoodData === "function") return getMoodData();
      return JSON.parse(localStorage.getItem("mm_mood_checkins") || "[]");
    } catch { return []; }
  }

  const monthNames = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
  ];

  const state = {
    view: new Date(),
    selectedKey: null
  };

  function pad2(n){ return String(n).padStart(2, "0"); }
  function keyOf(d){
    return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
  }

  function buildMoodIndex(){
    const data = safeGetMoodData();
    const byDay = new Map(); // key -> array of items

    for (const it of data){
      const d = new Date(it.t);
      const k = keyOf(d);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(it);
    }
    return byDay;
  }

  function daySummary(items){
    const n = items.length;
    const avg = Math.round(items.reduce((a,x)=>a+(+x.mood||0),0)/Math.max(1,n));
    const tagCount = {};
    for (const it of items){
      const tag = (it.tag || "—").trim();
      tagCount[tag] = (tagCount[tag] || 0) + 1;
    }
    let topTag = "—", best = 0;
    for (const [k,v] of Object.entries(tagCount)){
      if (v > best && k !== "—") { best = v; topTag = k; }
    }
    return { n, avg, topTag };
  }

  function render(){
    const moodIndex = buildMoodIndex();

    const year = state.view.getFullYear();
    const month = state.view.getMonth();

    // Title (reuse existing UI spot: we’ll write into card header by replacing <h3> text safely)
    const card = document.getElementById("homeCalendarCard");
    const h3 = card?.querySelector(".calHeader h3");
    if (h3) h3.textContent = `${monthNames[month]} ${year}`;

    gridEl.innerHTML = "";

    const first = new Date(year, month, 1);
    const startDay = first.getDay(); // 0..6
    const daysInMonth = new Date(year, month+1, 0).getDate();

    // previous month tail
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = 0; i < startDay; i++){
      const dayNum = prevMonthDays - (startDay - 1 - i);
      const d = new Date(year, month - 1, dayNum);
      gridEl.appendChild(makeCell(d, moodIndex, true));
    }

    // current month days
    for (let day = 1; day <= daysInMonth; day++){
      const d = new Date(year, month, day);
      gridEl.appendChild(makeCell(d, moodIndex, false));
    }

    // next month head to complete grid rows (usually 42 cells)
    const totalCells = gridEl.children.length;
    const toAdd = (totalCells <= 35 ? 42 : 49) - totalCells; // keep height stable
    for (let i = 1; i <= toAdd; i++){
      const d = new Date(year, month + 1, i);
      gridEl.appendChild(makeCell(d, moodIndex, true));
    }
  }

  function makeCell(dateObj, moodIndex, muted){
    const btn = document.createElement("div");
    btn.className = "calDay" + (muted ? " mutedDay" : "");
    btn.textContent = String(dateObj.getDate());

    const k = keyOf(dateObj);

    // dot if mood exists
    if (moodIndex.has(k)){
      const dot = document.createElement("span");
      dot.className = "calDot";
      btn.appendChild(dot);
    }

    // today highlight
    const today = new Date();
    if (keyOf(today) === k) btn.classList.add("today");

    // selected highlight
    if (state.selectedKey === k) btn.classList.add("selected");

    btn.addEventListener("click", () => {
      state.selectedKey = k;
      // rerender selection state quickly
      [...gridEl.children].forEach(el => el.classList.remove("selected"));
      btn.classList.add("selected");

      const items = moodIndex.get(k) || [];
      if (items.length === 0){
        infoEl.innerHTML = `<div><b>${k}</b></div><div class="muted">No mood check-ins.</div>`;
        return;
      }
      const s = daySummary(items);
      infoEl.innerHTML = `
        <div><b>${k}</b></div>
        <div class="muted">Mood check-ins: <b>${s.n}</b> • Avg mood: <b>${s.avg}</b> • Top tag: <b>${escapeHtml(s.topTag)}</b></div>
      `;
    });

    return btn;
  }

  prevBtn?.addEventListener("click", () => {
    state.view = new Date(state.view.getFullYear(), state.view.getMonth() - 1, 1);
    state.selectedKey = null;
    infoEl.innerHTML = `<div class="muted">Select a date to see summary.</div>`;
    render();
  });

  nextBtn?.addEventListener("click", () => {
    state.view = new Date(state.view.getFullYear(), state.view.getMonth() + 1, 1);
    state.selectedKey = null;
    infoEl.innerHTML = `<div class="muted">Select a date to see summary.</div>`;
    render();
  });

  todayBtn?.addEventListener("click", () => {
    state.view = new Date();
    state.selectedKey = keyOf(new Date());
    render();

    // auto-select today
    const todayKey = state.selectedKey;
    const cell = [...gridEl.children].find(el => el.classList.contains("today"));
    cell?.click();
  });

  // When mood is saved, refresh calendar dots
  document.getElementById("saveCheckin")?.addEventListener("click", () => {
    // tiny delay to ensure localStorage is updated first
    setTimeout(() => render(), 50);
  });

  render();
})();

/* =========================
   STARFIELD — Twinkling + Shimmer (no glow blobs)
========================= */
(function starfield() {
  const canvas = document.getElementById("starfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let w = 0, h = 0, dpr = 1;
  let stars = [];
  let shooting = [];

  // Adjust these for density
  const STAR_COUNT = 260;
  const SHOOTING_CHANCE = 0.010; // lower = fewer shooting stars

  const TWO_PI = Math.PI * 2;

  function rand(min, max) { return Math.random() * (max - min) + min; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.floor(window.innerWidth * dpr);
    h = Math.floor(window.innerHeight * dpr);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    buildStars();
  }

  function buildStars() {
    const base = Math.min(w, h);

    stars = new Array(STAR_COUNT).fill(0).map(() => {
      const r = rand(0.55, 1.9) * dpr;
      const twSpeed = rand(0.6, 1.8);             // twinkle speed factor
      const twPhase = rand(0, TWO_PI);            // unique phase per star
      const aBase = rand(0.15, 0.70);             // base alpha
      const aAmp = rand(0.10, 0.45);             // twinkle amplitude

      // very slow drift to make the sky feel alive
      const sp = rand(0.01, 0.06) * dpr;

      // cool star color variance
      const hue = rand(200, 260);                 // blue-ish
      const sat = rand(30, 85);
      const lum = rand(78, 92);

      // sparkle burst state
      const sparkleChance = rand(0.0008, 0.003);  // each star’s sparkle probability
      return {
        x: rand(0, w),
        y: rand(0, h),
        r,
        sp,
        hue, sat, lum,
        aBase, aAmp,
        twSpeed, twPhase,
        sparkleChance,
        sparkle: 0, // 0..1
      };
    });
  }

  function spawnShootingStar() {
    if (shooting.length > 2) return;
    if (Math.random() > SHOOTING_CHANCE) return;

    const startX = rand(w * 0.15, w * 0.95);
    const startY = rand(0, h * 0.45);
    const len = rand(140, 280) * dpr;

    // direction and speed
    const vx = rand(7, 12) * dpr;
    const vy = rand(2, 6) * dpr;

    shooting.push({
      x: startX,
      y: startY,
      vx, vy,
      len,
      life: 0,
      max: rand(35, 55)
    });
  }

  // draw a tiny "sparkle cross" for some stars
  function drawSparkle(x, y, strength) {
    const s = strength * 6 * dpr;
    ctx.globalAlpha = strength;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  let t = 0;

  function tick() {
    t += 0.016;

    // solid dark base (no color blobs)
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(7,10,18,1)";
    ctx.fillRect(0, 0, w, h);

    // twinkling stars
    for (const s of stars) {
      // slow drift (wrap)
      s.x -= s.sp;
      if (s.x < -10) { s.x = w + 10; s.y = rand(0, h); }

      // smooth twinkle using sine
      const tw = (Math.sin(t * s.twSpeed + s.twPhase) + 1) * 0.5; // 0..1
      let a = s.aBase + tw * s.aAmp;

      // random sparkle bursts
      if (Math.random() < s.sparkleChance) s.sparkle = 1;
      s.sparkle *= 0.92; // decay
      a += s.sparkle * 0.35;

      a = clamp(a, 0.08, 0.98);

      // star glow via soft shadow (not big blobs)
      ctx.save();
      ctx.shadowBlur = 10 * dpr * (0.2 + tw);
      ctx.shadowColor = `hsla(${s.hue}, ${s.sat}%, ${s.lum}%, ${a})`;

      ctx.beginPath();
      ctx.fillStyle = `hsla(${s.hue}, ${s.sat}%, ${s.lum}%, ${a})`;
      ctx.arc(s.x, s.y, s.r + s.sparkle * 0.6 * dpr, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      // sparkle cross for bright twinkles
      if (s.sparkle > 0.25) {
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * s.sparkle})`;
        ctx.lineWidth = 1 * dpr;
        drawSparkle(s.x, s.y, s.sparkle);
      }
    }

    // shooting stars
    spawnShootingStar();
    for (let i = shooting.length - 1; i >= 0; i--) {
      const sh = shooting[i];
      sh.life += 1;
      sh.x -= sh.vx;
      sh.y += sh.vy;

      const tx = sh.x + sh.len;
      const ty = sh.y - sh.len * 0.35;

      const fade = 1 - (sh.life / sh.max);
      const grad = ctx.createLinearGradient(sh.x, sh.y, tx, ty);
      grad.addColorStop(0, `rgba(255,255,255,${0.85 * fade})`);
      grad.addColorStop(1, `rgba(255,255,255,0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      if (sh.life > sh.max) shooting.splice(i, 1);
    }

    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resize, { passive: true });
  resize();
  tick();
})();