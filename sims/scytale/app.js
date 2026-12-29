/* ============================================================
   sims/scytale/app.js — Spartan Scytale Interactive UI
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const MAX_LEN = 100;
  const FACE_HEIGHT = 48;

  const state = {
    message: "SCYTALE_CIPHER",
    faces: 4,
    mode: "encode",
    rotationX: 0,
    currentStrip: "",
    // Challenge state
    challenges: [],
    challengeIdx: 0,
    score: 0,
    solvedCurrent: false
  };

  const el = {
    input: document.getElementById("messageInput"),
    charCount: document.getElementById("charCount"),
    charCounter: document.getElementById("charCounter"),
    slider: document.getElementById("diameterSlider"),
    sliderVal: document.getElementById("diameterValue"),
    btnEncode: document.getElementById("modeEncode"),
    btnDecode: document.getElementById("modeDecode"),
    statusText: document.getElementById("statusText"),
    scene: document.getElementById("scene3d"),
    wrapper: document.getElementById("scytaleWrapper"),
    cylinder: document.getElementById("cylinder"),
    rotateUp: document.getElementById("rotateUpBtn"),
    rotateDown: document.getElementById("rotateDownBtn"),
    stripLabel: document.getElementById("stripLabel"),
    stripContent: document.getElementById("stripContent"),
    copyStripBtn: document.getElementById("copyStripBtn"),
    outputBoxLabel: document.getElementById("outputBoxLabel"),
    decodedMessage: document.getElementById("decodedMessage"),
    gridContent: document.getElementById("gridContent"),
    metricFaces: document.getElementById("metricFaces"),
    metricCols: document.getElementById("metricCols"),
    metricLen: document.getElementById("metricLen"),
    // Challenge elements
    chNum: document.getElementById("challengeNumber"),
    chTotal: document.getElementById("challengeTotal"),
    chScore: document.getElementById("challengeScore"),
    chCipher: document.getElementById("challengeCipher"),
    chHint: document.getElementById("challengeHintFaces"),
    chInput: document.getElementById("challengeInput"),
    chSubmit: document.getElementById("submitChallengeBtn"),
    chNext: document.getElementById("nextChallengeBtn"),
    chLoad: document.getElementById("loadChallengeBtn"),
    chFeedback: document.getElementById("challengeFeedback"),
    gameComplete: document.getElementById("gameComplete"),
    finalScore: document.getElementById("finalScore"),
    finalTotal: document.getElementById("finalTotal"),
    btnCert: document.getElementById("downloadCertBtn"),
    btnResetGame: document.getElementById("resetGameBtn")
  };

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function updateCounter() {
    const len = state.message.length;
    el.charCount.textContent = String(len);
    el.charCounter.classList.remove("warning", "error");
    if (len >= MAX_LEN) el.charCounter.classList.add("error");
    else if (len >= MAX_LEN * 0.8) el.charCounter.classList.add("warning");
  }

  function setMode(mode) {
    state.mode = mode;
    const isEnc = mode === "encode";
    el.btnEncode.classList.toggle("primary", isEnc);
    el.btnEncode.classList.toggle("ghost", !isEnc);
    el.btnEncode.setAttribute("aria-pressed", String(isEnc));

    el.btnDecode.classList.toggle("primary", !isEnc);
    el.btnDecode.classList.toggle("ghost", isEnc);
    el.btnDecode.setAttribute("aria-pressed", String(!isEnc));

    state.rotationX = 0;
    el.wrapper.style.transform = "rotateX(0deg)";
    updateVisuals();
  }

  function renderCylinderFaces() {
    el.cylinder.innerHTML = "";
    const n = state.faces;
    const stepDeg = 360 / n;
    const apothem = (FACE_HEIGHT / 2) / Math.tan(Math.PI / n);

    for (let f = 0; f < n; f++) {
      const face = document.createElement("div");
      face.className = "face" + (f === 0 ? " face-start" : "");
      face.id = `face-${f}`;
      face.style.height = `${FACE_HEIGHT}px`;
      face.style.transform = `rotateX(${f * stepDeg}deg) translateZ(${Math.max(apothem, 22)}px)`;
      el.cylinder.appendChild(face);
    }
  }

  function highlightStripIndex(stripIdx) {
    document.querySelectorAll(".linked").forEach((node) => node.classList.remove("linked"));
    if (stripIdx === null || stripIdx === undefined) return;
    document.querySelectorAll(`[data-strip-idx="${stripIdx}"]`).forEach((node) => {
      node.classList.add("linked");
    });
  }

  function updateVisuals() {
    const clean = Crypto.sanitizeScytaleMessage(state.message).slice(0, MAX_LEN);
    const { grid, faces: n, rowLen } = Crypto.scytaleBuildGrid(clean, state.faces, state.mode);

    // Build strip-index lookup for cross-highlighting: column-major order
    const stripCoords = [];
    const coordToStripIdx = {};
    let sIdx = 0;
    for (let c = 0; c < rowLen; c++) {
      for (let f = 0; f < n; f++) {
        if (grid[f][c] !== undefined) {
          stripCoords.push({ f, c, ch: grid[f][c], sIdx });
          coordToStripIdx[`${f}-${c}`] = sIdx;
          sIdx++;
        }
      }
    }

    const ciphertext = stripCoords.map((item) => item.ch).join("");
    const plaintext = grid.map((row) => row.join("")).join("");
    state.currentStrip = ciphertext;

    // Populate 3D faces
    for (let f = 0; f < n; f++) {
      const faceDiv = document.getElementById(`face-${f}`);
      if (!faceDiv) continue;
      faceDiv.innerHTML = "";
      const badge = document.createElement("span");
      badge.className = "face-badge";
      badge.textContent = f === 0 ? "F1→" : `F${f + 1}`;
      faceDiv.appendChild(badge);

      for (let c = 0; c < rowLen; c++) {
        const ch = grid[f][c];
        const cell = document.createElement("span");
        cell.className = "face-char";
        cell.textContent = ch !== undefined ? ch : "";
        const key = `${f}-${c}`;
        if (coordToStripIdx[key] !== undefined) {
          cell.dataset.stripIdx = String(coordToStripIdx[key]);
        }
        faceDiv.appendChild(cell);
      }
    }

    // Populate unwrapped strip
    el.stripContent.innerHTML = "";
    if (stripCoords.length === 0) {
      el.stripContent.innerHTML = '<span class="hint">Type a message to see the unwrapped strip...</span>';
    } else {
      stripCoords.forEach((item) => {
        const span = document.createElement("span");
        span.className = "strip-char";
        span.textContent = item.ch === " " ? "␣" : item.ch;
        span.title = `Strip #${item.sIdx + 1} → Face ${item.f + 1}, Col ${item.c + 1}`;
        span.dataset.stripIdx = String(item.sIdx);
        span.addEventListener("mouseenter", () => highlightStripIndex(item.sIdx));
        span.addEventListener("mouseleave", () => highlightStripIndex(null));
        el.stripContent.appendChild(span);
      });
    }

    // Populate 2D rod grid
    el.gridContent.innerHTML = "";
    const colsToShow = Math.max(rowLen, 8);
    for (let f = 0; f < n; f++) {
      const rowEl = document.createElement("div");
      rowEl.className = "grid-row";
      const lbl = document.createElement("span");
      lbl.className = "grid-row-label";
      lbl.textContent = `Face ${f + 1}`;
      rowEl.appendChild(lbl);

      for (let c = 0; c < colsToShow; c++) {
        const ch = grid[f][c];
        const cell = document.createElement("span");
        cell.className = "grid-cell" + (f === 0 ? " first-row" : "") + (ch === undefined ? " empty-cell" : "");
        cell.textContent = ch === undefined ? "·" : ch === " " ? "␣" : ch;
        const key = `${f}-${c}`;
        if (coordToStripIdx[key] !== undefined) {
          const idx = coordToStripIdx[key];
          cell.dataset.stripIdx = String(idx);
          cell.title = `Face ${f + 1}, Col ${c + 1} → Strip #${idx + 1}`;
          cell.addEventListener("mouseenter", () => highlightStripIndex(idx));
          cell.addEventListener("mouseleave", () => highlightStripIndex(null));
        }
        rowEl.appendChild(cell);
      }
      el.gridContent.appendChild(rowEl);
    }

    // Output text & labels
    if (state.mode === "encode") {
      el.stripLabel.textContent = "Unwrapped Strip (Ciphertext — read column by column)";
      el.outputBoxLabel.textContent = "Original Plaintext (Written along rod faces)";
      el.decodedMessage.textContent = plaintext || "Enter a message above to encode it.";
      el.decodedMessage.classList.toggle("empty", !plaintext);
      el.statusText.textContent = clean
        ? `Encoded ${clean.length} characters onto a ${n}-face rod (${rowLen} columns).`
        : "Enter a message to wrap around the rod.";
    } else {
      el.stripLabel.textContent = "Input Strip (Ciphertext wrapped around rod)";
      el.outputBoxLabel.textContent = "Decoded Message (Read horizontally along faces)";
      el.decodedMessage.textContent = plaintext || "Paste a ciphertext strip above to decode it.";
      el.decodedMessage.classList.toggle("empty", !plaintext);
      el.statusText.textContent = clean
        ? `Decoded with ${n} faces. Try adjusting the slider if the words look scrambled.`
        : "Paste an intercepted strip to decode.";
    }

    el.metricFaces.textContent = String(n);
    el.metricCols.textContent = String(rowLen);
    el.metricLen.textContent = String(clean.length);
  }

  /* ── Challenge Game ──────────────────────────────────────── */
  function initChallengeGame() {
    state.challenges = shuffle(Crypto.SCYTALE_CHALLENGES);
    state.challengeIdx = 0;
    state.score = 0;
    state.solvedCurrent = false;
    el.gameComplete.classList.add("hidden");
    loadCurrentChallenge();
  }

  function loadCurrentChallenge() {
    const ch = state.challenges[state.challengeIdx];
    const ct = Crypto.scytaleEncode(ch.plaintext, ch.faces);
    state.solvedCurrent = false;

    el.chNum.textContent = String(state.challengeIdx + 1);
    el.chTotal.textContent = String(state.challenges.length);
    el.chScore.textContent = String(state.score);
    el.chCipher.textContent = ct;
    el.chHint.textContent = String(ch.faces);
    el.chInput.value = "";
    el.chInput.disabled = false;
    el.chSubmit.disabled = false;
    el.chNext.classList.add("hidden");
    el.chFeedback.classList.add("hidden");
    el.chFeedback.classList.remove("ok", "error");
  }

  function checkChallengeAnswer() {
    if (state.solvedCurrent) return;
    const ch = state.challenges[state.challengeIdx];
    const normalized = el.chInput.value.trim().toUpperCase().replace(/\s+/g, "_");
    el.chFeedback.classList.remove("hidden", "ok", "error");

    if (normalized === ch.plaintext) {
      state.solvedCurrent = true;
      state.score++;
      el.chScore.textContent = String(state.score);
      el.chInput.disabled = true;
      el.chSubmit.disabled = true;
      el.chFeedback.classList.add("ok");
      el.chFeedback.textContent = `Correct! Plaintext recovered: ${ch.plaintext}`;

      if (state.challengeIdx >= state.challenges.length - 1) {
        el.finalScore.textContent = String(state.score);
        el.finalTotal.textContent = String(state.challenges.length);
        el.gameComplete.classList.remove("hidden");
      } else {
        el.chNext.classList.remove("hidden");
      }
    } else {
      el.chFeedback.classList.add("error");
      el.chFeedback.textContent = `Not quite — click "Load into Simulator" and verify the rod is set to ${ch.faces} faces in Decode mode.`;
    }
  }

  function downloadCertificate() {
    const canvas = document.createElement("canvas");
    canvas.width = 840;
    canvas.height = 560;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#e9f4fb";
    ctx.fillRect(0, 0, 840, 560);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(36, 36, 768, 488);
    ctx.strokeStyle = "#0f7e9b";
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, 768, 488);
    ctx.strokeStyle = "#d67b19";
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, 736, 456);

    ctx.fillStyle = "#095f76";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("THE THINKING EXPERIMENT · INTRODUCTION TO CRYPTOGRAPHY", 420, 108);

    ctx.fillStyle = "#123140";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("Spartan Scytale Mastery", 420, 170);

    ctx.fillStyle = "#4b6570";
    ctx.font = "20px sans-serif";
    ctx.fillText("Successfully intercepted and decoded all Spartan transposition strips.", 420, 235);

    ctx.fillStyle = "#d67b19";
    ctx.font = "bold 30px monospace";
    ctx.fillText(`Score: ${state.score} / ${state.challenges.length}`, 420, 320);

    ctx.fillStyle = "#4b6570";
    ctx.font = "16px sans-serif";
    ctx.fillText("Date: " + new Date().toLocaleDateString(), 420, 440);
    ctx.fillText("Day 2 · Transposition Ciphers", 420, 468);

    const a = document.createElement("a");
    a.download = "scytale_certificate.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  /* ── Events ──────────────────────────────────────────────── */
  function bindEvents() {
    el.input.addEventListener("input", () => {
      state.message = Crypto.sanitizeScytaleMessage(el.input.value).slice(0, MAX_LEN);
      if (el.input.value !== state.message) el.input.value = state.message;
      updateCounter();
      updateVisuals();
    });

    el.slider.addEventListener("input", () => {
      state.faces = parseInt(el.slider.value, 10);
      el.sliderVal.textContent = String(state.faces);
      renderCylinderFaces();
      updateVisuals();
    });

    el.btnEncode.addEventListener("click", () => setMode("encode"));
    el.btnDecode.addEventListener("click", () => setMode("decode"));

    el.copyStripBtn.addEventListener("click", () => {
      window.TTETheme.copyText(state.currentStrip, el.copyStripBtn, "Copy Strip");
    });

    // Pointer drag (mouse + touch) for 3D rod
    let dragging = false;
    let startY = 0;
    let startRot = 0;

    el.scene.addEventListener("pointerdown", (e) => {
      dragging = true;
      startY = e.clientY;
      startRot = state.rotationX;
      el.scene.setPointerCapture(e.pointerId);
    });
    el.scene.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      state.rotationX = startRot - (e.clientY - startY) * 0.6;
      el.wrapper.style.transform = `rotateX(${state.rotationX}deg)`;
    });
    const endDrag = () => { dragging = false; };
    el.scene.addEventListener("pointerup", endDrag);
    el.scene.addEventListener("pointercancel", endDrag);

    el.rotateUp.addEventListener("click", () => {
      state.rotationX += 360 / state.faces;
      el.wrapper.style.transform = `rotateX(${state.rotationX}deg)`;
    });
    el.rotateDown.addEventListener("click", () => {
      state.rotationX -= 360 / state.faces;
      el.wrapper.style.transform = `rotateX(${state.rotationX}deg)`;
    });

    // Presets
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.dataset.preset;
        if (p === "classroom") {
          state.message = "ATTACK_AT_DAWN";
          state.faces = 4;
          el.input.value = state.message;
          el.slider.value = "4";
          el.sliderVal.textContent = "4";
          renderCylinderFaces();
          updateCounter();
          setMode("encode");
        } else if (p === "sparta") {
          state.message = "SCYTALE_CIPHER";
          state.faces = 6;
          el.input.value = state.message;
          el.slider.value = "6";
          el.sliderVal.textContent = "6";
          renderCylinderFaces();
          updateCounter();
          setMode("encode");
        } else if (p === "intercept") {
          state.message = Crypto.scytaleEncode("MEET_AT_THE_GATE", 4);
          state.faces = 4;
          el.input.value = state.message;
          el.slider.value = "4";
          el.sliderVal.textContent = "4";
          renderCylinderFaces();
          updateCounter();
          setMode("decode");
        }
      });
    });

    // Challenge controls
    el.chSubmit.addEventListener("click", checkChallengeAnswer);
    el.chInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") checkChallengeAnswer();
    });
    el.chNext.addEventListener("click", () => {
      state.challengeIdx++;
      loadCurrentChallenge();
    });
    el.chLoad.addEventListener("click", () => {
      const ch = state.challenges[state.challengeIdx];
      state.message = Crypto.scytaleEncode(ch.plaintext, ch.faces);
      state.faces = ch.faces;
      el.input.value = state.message;
      el.slider.value = String(ch.faces);
      el.sliderVal.textContent = String(ch.faces);
      renderCylinderFaces();
      updateCounter();
      setMode("decode");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    el.btnResetGame.addEventListener("click", initChallengeGame);
    el.btnCert.addEventListener("click", downloadCertificate);
  }

  // Init
  el.input.value = state.message;
  el.slider.value = String(state.faces);
  el.sliderVal.textContent = String(state.faces);
  updateCounter();
  renderCylinderFaces();
  bindEvents();
  updateVisuals();
  initChallengeGame();
})();
