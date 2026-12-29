/* ============================================================
   sims/caesar/app.js — Caesar Wheel Interactive UI
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const ALPHABET = Crypto.ALPHABET;
  const MAX_LEN = 120;

  const state = {
    shift: 3,
    mode: "encode",
    challengeIdx: 0,
    score: 0,
    solvedCurrent: false
  };

  const el = {
    messageInput: document.getElementById("messageInput"),
    charCurrent: document.getElementById("charCurrent"),
    shiftSlider: document.getElementById("shiftSlider"),
    shiftValue: document.getElementById("shiftValue"),
    shiftMapBadge: document.getElementById("shiftMapBadge"),
    shiftMinusBtn: document.getElementById("shiftMinusBtn"),
    shiftPlusBtn: document.getElementById("shiftPlusBtn"),
    shiftResetBtn: document.getElementById("shiftResetBtn"),
    modeEncode: document.getElementById("modeEncode"),
    modeDecode: document.getElementById("modeDecode"),
    outputLabel: document.getElementById("outputLabel"),
    outputText: document.getElementById("outputText"),
    copyBtn: document.getElementById("copyBtn"),
    wheelSvg: document.getElementById("caesarWheelSvg"),
    metricKey: document.getElementById("metricKey"),
    metricMapping: document.getElementById("metricMapping"),
    metricFormula: document.getElementById("metricFormula"),
    // Challenge
    chNum: document.getElementById("challengeNumber"),
    chTotal: document.getElementById("challengeTotal"),
    chScore: document.getElementById("challengeScore"),
    hintShift: document.getElementById("hintShift"),
    chCipher: document.getElementById("challengeCipher"),
    chInput: document.getElementById("challengeInput"),
    chSubmit: document.getElementById("submitChallengeBtn"),
    chNext: document.getElementById("nextChallengeBtn"),
    chLoad: document.getElementById("loadChallengeBtn"),
    chFeedback: document.getElementById("challengeFeedback"),
    chComplete: document.getElementById("challengeComplete"),
    finalScore: document.getElementById("finalScore"),
    finalTotal: document.getElementById("finalTotal"),
    resetChallengeBtn: document.getElementById("resetChallengeBtn")
  };

  function setShift(newShift) {
    state.shift = Crypto.normalizeShift(newShift);
    el.shiftSlider.value = String(state.shift);
    el.shiftValue.textContent = String(state.shift);
    const mappedA = ALPHABET[state.shift];
    const mappedZ = ALPHABET[(25 + state.shift) % 26];
    el.shiftMapBadge.textContent = `A → ${mappedA}`;
    el.metricKey.textContent = `k = ${state.shift} (ROT${state.shift})`;
    el.metricMapping.textContent = `A → ${mappedA}, Z → ${mappedZ}`;
    el.metricFormula.textContent = state.mode === "encode"
      ? `(x + ${state.shift}) mod 26`
      : `(y − ${state.shift} + 26) mod 26`;
    renderWheel();
    updateOutput();
  }

  function setMode(mode) {
    state.mode = mode;
    const isEnc = mode === "encode";
    el.modeEncode.classList.toggle("primary", isEnc);
    el.modeEncode.classList.toggle("ghost", !isEnc);
    el.modeEncode.setAttribute("aria-pressed", String(isEnc));

    el.modeDecode.classList.toggle("primary", !isEnc);
    el.modeDecode.classList.toggle("ghost", isEnc);
    el.modeDecode.setAttribute("aria-pressed", String(!isEnc));

    el.outputLabel.textContent = isEnc ? "Encoded Message (Ciphertext)" : "Decoded Message (Plaintext)";
    el.metricFormula.textContent = isEnc
      ? `(x + ${state.shift}) mod 26`
      : `(y − ${state.shift} + 26) mod 26`;
    updateOutput();
  }

  function updateOutput() {
    let text = el.messageInput.value;
    if (text.length > MAX_LEN) {
      text = text.slice(0, MAX_LEN);
      el.messageInput.value = text;
    }
    el.charCurrent.textContent = String(text.length);
    const result = Crypto.caesarTransform(text, state.shift, state.mode);
    el.outputText.textContent = result || "Result will appear here...";
  }

  function renderWheel() {
    const cx = 210;
    const cy = 210;
    const outerR = 192;
    const midR = 140;
    const innerHubR = 54;
    const stepDeg = 360 / 26;

    // Highlight wedge at 12 o'clock (A on outer ring aligns with ALPHABET[shift] on inner ring)
    const halfWedge = (stepDeg / 2) * (Math.PI / 180);
    const topA1 = -Math.PI / 2 - halfWedge;
    const topA2 = -Math.PI / 2 + halfWedge;
    const wedgePath = [
      `M ${cx + innerHubR * Math.cos(topA1)} ${cy + innerHubR * Math.sin(topA1)}`,
      `L ${cx + outerR * Math.cos(topA1)} ${cy + outerR * Math.sin(topA1)}`,
      `A ${outerR} ${outerR} 0 0 1 ${cx + outerR * Math.cos(topA2)} ${cy + outerR * Math.sin(topA2)}`,
      `L ${cx + innerHubR * Math.cos(topA2)} ${cy + innerHubR * Math.sin(topA2)}`,
      `A ${innerHubR} ${innerHubR} 0 0 0 ${cx + innerHubR * Math.cos(topA1)} ${cy + innerHubR * Math.sin(topA1)} Z`
    ].join(" ");

    let svg = "";

    // Outer ring (Plaintext, fixed)
    svg += `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="var(--card)" stroke="var(--accent)" stroke-width="2.5" />`;
    // Inner ring (Ciphertext, rotates)
    svg += `<circle cx="${cx}" cy="${cy}" r="${midR}" fill="var(--accent-soft)" stroke="var(--border-strong)" stroke-width="2" />`;
    // Reference alignment wedge (12 o'clock)
    svg += `<path d="${wedgePath}" fill="var(--warm-soft)" stroke="var(--warm)" stroke-width="1.8" opacity="0.9" />`;

    // Radial spokes + Outer Plaintext Letters
    for (let i = 0; i < 26; i++) {
      const sepRad = (((i + 0.5) * stepDeg) - 90) * (Math.PI / 180);
      const x1 = cx + innerHubR * Math.cos(sepRad);
      const y1 = cy + innerHubR * Math.sin(sepRad);
      const x2 = cx + outerR * Math.cos(sepRad);
      const y2 = cy + outerR * Math.sin(sepRad);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--border)" stroke-width="1" />`;

      const rad = ((i * stepDeg) - 90) * (Math.PI / 180);
      const ox = cx + (outerR - 25) * Math.cos(rad);
      const oy = cy + (outerR - 25) * Math.sin(rad);
      const fill = i === 0 ? "var(--warm-strong)" : "var(--ink)";
      svg += `<text x="${ox}" y="${oy}" text-anchor="middle" dominant-baseline="central" fill="${fill}" font-family="var(--mono)" font-weight="700" font-size="14">${ALPHABET[i]}</text>`;
    }

    // Inner Ciphertext Letters (rotated by -shift * stepDeg so Outer A aligns with Inner ALPHABET[shift])
    const rotation = -(state.shift * stepDeg);
    svg += `<g id="innerWheel" transform="rotate(${rotation} ${cx} ${cy})">`;
    for (let i = 0; i < 26; i++) {
      const rad = ((i * stepDeg) - 90) * (Math.PI / 180);
      const ix = cx + (midR - 24) * Math.cos(rad);
      const iy = cy + (midR - 24) * Math.sin(rad);
      const isAligned = i === state.shift;
      const fill = isAligned ? "var(--warm-strong)" : "var(--accent-strong)";
      // Keep letters upright
      svg += `<text x="${ix}" y="${iy}" text-anchor="middle" dominant-baseline="central" fill="${fill}" font-family="var(--mono)" font-weight="700" font-size="14" transform="rotate(${-rotation} ${ix} ${iy})">${ALPHABET[i]}</text>`;
    }
    svg += `</g>`;

    // Center hub with clear ring legend
    svg += `<circle cx="${cx}" cy="${cy}" r="${innerHubR}" fill="var(--card)" stroke="var(--accent)" stroke-width="2" />`;
    svg += `<text x="${cx}" y="${cy - 18}" text-anchor="middle" fill="var(--muted)" font-family="var(--font)" font-size="9" font-weight="700">OUTER: PLAIN</text>`;
    svg += `<text x="${cx}" y="${cy + 2}" text-anchor="middle" fill="var(--warm-strong)" font-family="var(--mono)" font-size="17" font-weight="700">+${state.shift}</text>`;
    svg += `<text x="${cx}" y="${cy + 22}" text-anchor="middle" fill="var(--accent-strong)" font-family="var(--font)" font-size="9" font-weight="700">INNER: CIPHER</text>`;

    el.wheelSvg.innerHTML = svg;
  }

  /* ── Smooth Pointer Drag Rotation (with atan2 wrap-around fix) ── */
  function bindWheelDrag() {
    let dragging = false;
    let lastAngleDeg = 0;
    let accumDeg = 0;
    const degPerStep = 360 / 26;

    function pointerAngleDeg(e) {
      const rect = el.wheelSvg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    }

    el.wheelSvg.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastAngleDeg = pointerAngleDeg(e);
      accumDeg = 0;
      el.wheelSvg.setPointerCapture(e.pointerId);
    });

    el.wheelSvg.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const cur = pointerAngleDeg(e);
      let delta = cur - lastAngleDeg;
      // Normalize wrap-around across ±180°
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      lastAngleDeg = cur;
      accumDeg += delta;

      if (Math.abs(accumDeg) >= degPerStep) {
        const steps = Math.trunc(accumDeg / degPerStep);
        accumDeg -= steps * degPerStep;
        setShift(state.shift - steps);
      }
    });

    const stop = () => { dragging = false; };
    el.wheelSvg.addEventListener("pointerup", stop);
    el.wheelSvg.addEventListener("pointercancel", stop);
  }

  /* ── Challenge Mode ──────────────────────────────────────── */
  function loadChallenge() {
    const ch = Crypto.CAESAR_CHALLENGES[state.challengeIdx];
    state.solvedCurrent = false;
    el.chNum.textContent = String(state.challengeIdx + 1);
    el.chTotal.textContent = String(Crypto.CAESAR_CHALLENGES.length);
    el.chScore.textContent = String(state.score);
    el.chCipher.textContent = ch.cipher;
    el.hintShift.textContent = ch.showHint ? `shift = ${ch.shift}` : "unknown shift — try sweeping k from 1 to 25";
    el.chInput.value = "";
    el.chInput.disabled = false;
    el.chSubmit.disabled = false;
    el.chNext.classList.add("hidden");
    el.chFeedback.classList.add("hidden");
    el.chFeedback.classList.remove("ok", "error");
  }

  function checkChallenge() {
    if (state.solvedCurrent) return;
    const ch = Crypto.CAESAR_CHALLENGES[state.challengeIdx];
    const guess = el.chInput.value.trim().toUpperCase().replace(/\s+/g, " ");
    el.chFeedback.classList.remove("hidden", "ok", "error");

    if (guess === ch.answer) {
      state.solvedCurrent = true;
      state.score++;
      el.chScore.textContent = String(state.score);
      el.chInput.disabled = true;
      el.chSubmit.disabled = true;
      el.chFeedback.classList.add("ok");
      el.chFeedback.textContent = `Correct! Decoded with shift k = ${ch.shift}.`;

      if (state.challengeIdx >= Crypto.CAESAR_CHALLENGES.length - 1) {
        el.finalScore.textContent = String(state.score);
        el.finalTotal.textContent = String(Crypto.CAESAR_CHALLENGES.length);
        el.chComplete.classList.remove("hidden");
      } else {
        el.chNext.classList.remove("hidden");
      }
    } else {
      el.chFeedback.classList.add("error");
      el.chFeedback.textContent = "Not quite — click 'Load into Wheel' and sweep the shift slider in Decode mode until English words appear.";
    }
  }

  /* ── Events ──────────────────────────────────────────────── */
  el.messageInput.addEventListener("input", updateOutput);
  el.shiftSlider.addEventListener("input", () => setShift(parseInt(el.shiftSlider.value, 10)));
  el.shiftMinusBtn.addEventListener("click", () => setShift(state.shift - 1));
  el.shiftPlusBtn.addEventListener("click", () => setShift(state.shift + 1));
  el.shiftResetBtn.addEventListener("click", () => setShift(3));
  el.modeEncode.addEventListener("click", () => setMode("encode"));
  el.modeDecode.addEventListener("click", () => setMode("decode"));

  el.copyBtn.addEventListener("click", () => {
    const txt = el.outputText.textContent;
    if (txt && txt !== "Result will appear here...") {
      window.TTETheme.copyText(txt, el.copyBtn, "Copy");
    }
  });

  el.chSubmit.addEventListener("click", checkChallenge);
  el.chInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") checkChallenge();
  });
  el.chNext.addEventListener("click", () => {
    state.challengeIdx++;
    loadChallenge();
  });
  el.chLoad.addEventListener("click", () => {
    const ch = Crypto.CAESAR_CHALLENGES[state.challengeIdx];
    el.messageInput.value = ch.cipher;
    setMode("decode");
    if (ch.showHint) setShift(ch.shift);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  el.resetChallengeBtn.addEventListener("click", () => {
    state.challengeIdx = 0;
    state.score = 0;
    el.chComplete.classList.add("hidden");
    loadChallenge();
  });

  bindWheelDrag();
  setShift(3);
  loadChallenge();
})();
