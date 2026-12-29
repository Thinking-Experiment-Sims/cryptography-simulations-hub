/* ============================================================
   sims/vigenere/app.js — Vigenère Cipher Studio Interactive UI
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const ALPHABET = Crypto.ALPHABET;

  const SAMPLE_PARAGRAPH =
    "FREQUENCY ANALYSIS WORKS ON CAESAR BECAUSE EVERY LETTER E ALWAYS TURNS INTO THE SAME CIPHER LETTER. VIGENERE SWITCHES ALPHABETS AT EVERY STEP SO LETTER SPIKES GET SPREAD OUT.";

  const state = {
    mode: "encode",
    currentIndex: -1,
    autoTimer: null
  };

  const el = {
    modeEncode: document.getElementById("modeEncode"),
    modeDecode: document.getElementById("modeDecode"),
    keywordInput: document.getElementById("keywordInput"),
    keywordHint: document.getElementById("keywordHint"),
    messageInput: document.getElementById("messageInput"),
    stripNotice: document.getElementById("stripNotice"),
    btnPrev: document.getElementById("btnPrev"),
    btnNext: document.getElementById("btnNext"),
    btnAuto: document.getElementById("btnAuto"),
    btnRunAll: document.getElementById("btnRunAll"),
    btnReset: document.getElementById("btnReset"),
    btnCopy: document.getElementById("btnCopy"),
    resultLabel: document.getElementById("resultLabel"),
    resultDisplay: document.getElementById("resultDisplay"),
    tutorialStatus: document.getElementById("tutorialStatus"),
    keyExpansion: document.getElementById("keyExpansion"),
    tabulaRecta: document.getElementById("tabulaRecta"),
    vigFreqChart: document.getElementById("vigFreqChart"),
    peakStat: document.getElementById("peakStat")
  };

  function getCleanInputs() {
    const rawMsg = el.messageInput.value;
    const rawKey = el.keywordInput.value;
    const msg = Crypto.sanitizeAlpha(rawMsg);
    const key = Crypto.sanitizeAlpha(rawKey);
    const strippedCount = rawMsg.length - msg.length;
    el.stripNotice.textContent = strippedCount > 0
      ? `Processing ${msg.length} letters (${strippedCount} space/symbol character${strippedCount === 1 ? "" : "s"} omitted).`
      : `Processing ${msg.length} letters A–Z.`;
    el.keywordHint.textContent = key.length === 0
      ? "Enter at least one letter A–Z for the keyword."
      : `Active key: ${key} (period = ${key.length})`;
    return { msg, key };
  }

  function renderTabulaRecta() {
    el.tabulaRecta.innerHTML = "";
    const corner = document.createElement("div");
    corner.className = "t-cell t-corner";
    corner.textContent = "+";
    el.tabulaRecta.appendChild(corner);

    for (let c = 0; c < 26; c++) {
      const h = document.createElement("div");
      h.className = "t-cell t-head-col";
      h.id = `header-col-${c}`;
      h.textContent = ALPHABET[c];
      el.tabulaRecta.appendChild(h);
    }

    for (let r = 0; r < 26; r++) {
      const rh = document.createElement("div");
      rh.className = "t-cell t-head-row";
      rh.id = `header-row-${r}`;
      rh.textContent = ALPHABET[r];
      el.tabulaRecta.appendChild(rh);

      for (let c = 0; c < 26; c++) {
        const cell = document.createElement("div");
        cell.className = "t-cell";
        cell.id = `cell-${r}-${c}`;
        cell.textContent = ALPHABET[(r + c) % 26];
        el.tabulaRecta.appendChild(cell);
      }
    }
  }

  function clearHighlights() {
    el.tabulaRecta.querySelectorAll(".highlight-row, .highlight-col, .highlight-intersect").forEach((n) => {
      n.classList.remove("highlight-row", "highlight-col", "highlight-intersect");
    });
    el.keyExpansion.querySelectorAll(".active-stack").forEach((n) => n.classList.remove("active-stack"));
  }

  function renderStack(msg, key, filledUpTo) {
    el.keyExpansion.innerHTML = "";
    if (!msg || !key) return;
    // Cap stack DOM at 120 items for smooth performance on long paragraphs
    const displayLimit = Math.min(msg.length, 120);
    for (let i = 0; i < displayLimit; i++) {
      const kCh = key[i % key.length];
      const mCh = msg[i];
      const step = i <= filledUpTo ? Crypto.vigenereStep(mCh, kCh, state.mode) : null;
      const div = document.createElement("div");
      div.className = "char-stack" + (i === state.currentIndex ? " active-stack" : "");
      div.id = `stack-${i}`;
      div.innerHTML = `
        <span class="char-key">${kCh}</span>
        <span class="char-in">${mCh}</span>
        <span class="char-out" id="out-${i}">${step ? step.outputChar : "·"}</span>
      `;
      el.keyExpansion.appendChild(div);
    }
    if (msg.length > displayLimit) {
      const more = document.createElement("div");
      more.className = "char-stack";
      more.innerHTML = `<span class="char-key">+${msg.length - displayLimit}</span><span class="char-in">…</span><span class="char-out">…</span>`;
      el.keyExpansion.appendChild(more);
    }
  }

  function renderFrequencyBridge(ciphertext) {
    const { percentages, total } = Crypto.computeLetterFrequencies(ciphertext);
    const maxPct = Math.max(...Object.values(percentages), 0);
    el.peakStat.textContent = total > 0
      ? `Tallest spike: ${maxPct.toFixed(1)}% (English E ≈ 12.7% · Uniform ≈ 3.8%)`
      : "Run simulation to inspect ciphertext frequencies";

    el.vigFreqChart.innerHTML = "";
    const scaleMax = Math.max(maxPct, 14);
    for (const ch of ALPHABET) {
      const pct = percentages[ch] || 0;
      const col = document.createElement("div");
      col.className = "mini-bar-col";
      col.title = `${ch}: ${pct.toFixed(1)}%`;

      const bar = document.createElement("div");
      bar.className = "mini-bar" + (pct >= 9.5 ? " high-peak" : "");
      bar.style.height = `${Math.max((pct / scaleMax) * 100, pct > 0 ? 4 : 2)}%`;

      const lbl = document.createElement("span");
      lbl.className = "mini-lbl";
      lbl.textContent = ch;

      col.appendChild(bar);
      col.appendChild(lbl);
      el.vigFreqChart.appendChild(col);
    }
  }

  function highlightStep(idx, msg, key) {
    clearHighlights();
    if (idx < 0 || idx >= msg.length || !key) return;

    const step = Crypto.vigenereStep(msg[idx], key[idx % key.length], state.mode);
    if (!step) return;

    document.getElementById(`header-row-${step.row}`).classList.add("highlight-row");
    for (let c = 0; c < 26; c++) {
      document.getElementById(`cell-${step.row}-${c}`).classList.add("highlight-row");
    }
    document.getElementById(`header-col-${step.col}`).classList.add("highlight-col");
    for (let r = 0; r < 26; r++) {
      document.getElementById(`cell-${r}-${step.col}`).classList.add("highlight-col");
    }

    const intersect = document.getElementById(`cell-${step.row}-${step.col}`);
    intersect.classList.add("highlight-intersect");
    intersect.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });

    const stack = document.getElementById(`stack-${idx}`);
    if (stack) {
      stack.classList.add("active-stack");
      stack.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }

    el.tutorialStatus.classList.remove("warn", "ok");
    if (state.mode === "encode") {
      el.tutorialStatus.innerHTML =
        `Letter ${idx + 1}/${msg.length}: Plain <strong>${step.inputChar}</strong> + Key <strong>${step.keyChar}</strong> → Row <strong>${step.keyChar}</strong> ∩ Col <strong>${step.inputChar}</strong> = <strong>${step.outputChar}</strong>.`;
    } else {
      el.tutorialStatus.innerHTML =
        `Letter ${idx + 1}/${msg.length}: Cipher <strong>${step.inputChar}</strong> with Key <strong>${step.keyChar}</strong> → find <strong>${step.inputChar}</strong> in Row <strong>${step.keyChar}</strong> → look up to Col <strong>${step.outputChar}</strong>.`;
    }
  }

  function updateControls(msg, key) {
    const valid = msg.length > 0 && key.length > 0;
    el.btnPrev.disabled = !valid || state.currentIndex < 0;
    el.btnNext.disabled = !valid || state.currentIndex >= msg.length - 1;
    el.btnRunAll.disabled = !valid;
    el.btnAuto.disabled = !valid;
  }

  function syncOutputToIndex(msg, key) {
    if (state.currentIndex < 0 || !key) {
      el.resultDisplay.textContent = "";
      renderFrequencyBridge("");
      return;
    }
    const partial = Crypto.vigenereTransform(msg.slice(0, state.currentIndex + 1), key, state.mode);
    el.resultDisplay.textContent = partial;
    renderFrequencyBridge(state.mode === "encode" ? partial : msg.slice(0, state.currentIndex + 1));
  }

  function stopAutoPlay() {
    if (state.autoTimer) {
      clearInterval(state.autoTimer);
      state.autoTimer = null;
    }
    el.btnAuto.textContent = "Auto Play";
  }

  function resetState() {
    stopAutoPlay();
    state.currentIndex = -1;
    const { msg, key } = getCleanInputs();
    clearHighlights();
    renderStack(msg, key, -1);
    syncOutputToIndex(msg, key);
    updateControls(msg, key);

    el.tutorialStatus.classList.remove("ok", "warn");
    if (!msg || !key) {
      el.tutorialStatus.classList.add("warn");
      el.tutorialStatus.textContent = "Enter both a keyword (A–Z) and a message (A–Z) to begin.";
    } else {
      const verb = state.mode === "encode" ? "encrypt" : "decrypt";
      el.tutorialStatus.textContent = `Ready. Click "Next Letter" to ${verb} step by step, or "Run All" for the full output.`;
    }
  }

  function stepForward() {
    const { msg, key } = getCleanInputs();
    if (!msg || !key) return;
    if (state.currentIndex < msg.length - 1) {
      state.currentIndex++;
      const step = Crypto.vigenereStep(msg[state.currentIndex], key[state.currentIndex % key.length], state.mode);
      const outSlot = document.getElementById(`out-${state.currentIndex}`);
      if (outSlot && step) outSlot.textContent = step.outputChar;
      syncOutputToIndex(msg, key);
      highlightStep(state.currentIndex, msg, key);
    }
    if (state.currentIndex >= msg.length - 1) {
      stopAutoPlay();
      el.tutorialStatus.classList.add("ok");
    }
    updateControls(msg, key);
  }

  function stepBackward() {
    const { msg, key } = getCleanInputs();
    if (state.currentIndex < 0) return;
    const outSlot = document.getElementById(`out-${state.currentIndex}`);
    if (outSlot) outSlot.textContent = "·";
    state.currentIndex--;
    syncOutputToIndex(msg, key);
    if (state.currentIndex === -1) {
      clearHighlights();
      el.tutorialStatus.classList.remove("ok", "warn");
      el.tutorialStatus.textContent = "Back at start. Click 'Next Letter' or 'Run All'.";
    } else {
      highlightStep(state.currentIndex, msg, key);
    }
    updateControls(msg, key);
  }

  function runAll() {
    stopAutoPlay();
    const { msg, key } = getCleanInputs();
    if (!msg || !key) return;
    state.currentIndex = msg.length - 1;
    renderStack(msg, key, state.currentIndex);
    syncOutputToIndex(msg, key);
    highlightStep(state.currentIndex, msg, key);
    el.tutorialStatus.classList.add("ok");
    el.tutorialStatus.textContent = `${state.mode === "encode" ? "Encrypted" : "Decrypted"} all ${msg.length} letters with keyword "${key}". Check the frequency chart below!`;
    updateControls(msg, key);
  }

  function toggleAutoPlay() {
    if (state.autoTimer) {
      stopAutoPlay();
      return;
    }
    const { msg, key } = getCleanInputs();
    if (!msg || !key) return;
    if (state.currentIndex >= msg.length - 1) resetState();
    el.btnAuto.textContent = "Pause";
    stepForward();
    state.autoTimer = setInterval(() => {
      const cur = getCleanInputs();
      if (state.currentIndex >= cur.msg.length - 1) {
        stopAutoPlay();
      } else {
        stepForward();
      }
    }, 900);
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    const isEnc = mode === "encode";
    el.modeEncode.classList.toggle("primary", isEnc);
    el.modeEncode.classList.toggle("ghost", !isEnc);
    el.modeEncode.setAttribute("aria-pressed", String(isEnc));

    el.modeDecode.classList.toggle("primary", !isEnc);
    el.modeDecode.classList.toggle("ghost", isEnc);
    el.modeDecode.setAttribute("aria-pressed", String(!isEnc));

    el.resultLabel.textContent = isEnc ? "Result (Ciphertext)" : "Result (Plaintext)";
    el.messageInput.placeholder = isEnc ? "Enter plaintext message..." : "Enter ciphertext to decrypt...";
    resetState();
  }

  /* ── Events ──────────────────────────────────────────────── */
  el.modeEncode.addEventListener("click", () => setMode("encode"));
  el.modeDecode.addEventListener("click", () => setMode("decode"));
  el.keywordInput.addEventListener("input", resetState);
  el.messageInput.addEventListener("input", resetState);
  el.btnNext.addEventListener("click", () => { stopAutoPlay(); stepForward(); });
  el.btnPrev.addEventListener("click", () => { stopAutoPlay(); stepBackward(); });
  el.btnAuto.addEventListener("click", toggleAutoPlay);
  el.btnRunAll.addEventListener("click", runAll);
  el.btnReset.addEventListener("click", resetState);
  el.btnCopy.addEventListener("click", () => {
    window.TTETheme.copyText(el.resultDisplay.textContent, el.btnCopy, "Copy");
  });

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.preset;
      setMode("encode");
      el.messageInput.value = SAMPLE_PARAGRAPH;
      if (p === "caesar") el.keywordInput.value = "D";
      else if (p === "short") el.keywordInput.value = "KEY";
      else el.keywordInput.value = "CRYPTOGRAPHY";
      resetState();
      runAll();
    });
  });

  renderTabulaRecta();
  resetState();
})();
