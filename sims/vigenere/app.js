/* ============================================================
   sims/vigenere/app.js — Vigenère Studio + Kasiski "Crack it"
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const ALPHABET = Crypto.ALPHABET;
  const EN_FREQ = Crypto.LANGUAGE_FREQUENCIES.en.freq;

  const COLUMN_HEX_LIGHT = [
    "#0f7e9b", "#c7690f", "#1a7f4e", "#2b5b84",
    "#9a5d00", "#0b5f77", "#b5451b", "#26786b",
    "#6e5210", "#1e6c93", "#a35318", "#2c6f4f"
  ];
  const COLUMN_HEX_DARK = [
    "#4cc9e6", "#f0a85b", "#6fd6a2", "#7db9e8",
    "#f2c26b", "#66d9ef", "#f28b82", "#64d8c4",
    "#e8b878", "#82c8f0", "#f5a064", "#8be0b0"
  ];

  function colHex(idx) {
    const isDark = document.body.getAttribute("data-theme") === "dark";
    const pal = isDark ? COLUMN_HEX_DARK : COLUMN_HEX_LIGHT;
    return pal[idx % pal.length];
  }

  /* ── WORKSPACE SWITCHER ─────────────────────────────────── */
  const wsTabEncrypt = document.getElementById("wsTabEncrypt");
  const wsTabCrack = document.getElementById("wsTabCrack");
  const wsEncrypt = document.getElementById("wsEncrypt");
  const wsCrack = document.getElementById("wsCrack");

  function setWorkspace(name) {
    const isEnc = name === "encrypt";
    wsTabEncrypt.classList.toggle("active", isEnc);
    wsTabEncrypt.setAttribute("aria-selected", String(isEnc));
    wsTabCrack.classList.toggle("active", !isEnc);
    wsTabCrack.setAttribute("aria-selected", String(!isEnc));
    wsEncrypt.classList.toggle("hidden", !isEnc);
    wsCrack.classList.toggle("hidden", isEnc);
  }

  wsTabEncrypt.addEventListener("click", () => setWorkspace("encrypt"));
  wsTabCrack.addEventListener("click", () => setWorkspace("crack"));

  /* =========================================================
     PART 1: ENCODE / DECODE & FREQUENCY FLATTENING
     ========================================================= */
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
    freqLetterCount: document.getElementById("freqLetterCount"),
    freqShortWarn: document.getElementById("freqShortWarn"),
    peakStat: document.getElementById("peakStat")
  };

  function getCleanInputs() {
    const rawMsg = el.messageInput.value;
    const rawKey = el.keywordInput.value;
    const msg = Crypto.sanitizeAlpha(rawMsg);
    const key = Crypto.sanitizeAlpha(rawKey);
    const strippedCount = rawMsg.length - msg.length;
    el.stripNotice.textContent = strippedCount > 0
      ? `Processing ${msg.length} letters (${strippedCount} non-letter character${strippedCount === 1 ? "" : "s"} omitted).`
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
    const displayLimit = Math.min(msg.length, 100);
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
    el.freqLetterCount.textContent = String(total);
    el.freqShortWarn.classList.toggle("hidden", total >= 100);

    const maxPct = Math.max(...Object.values(percentages), 0);
    el.peakStat.textContent = total > 0
      ? `Tallest peak: ${maxPct.toFixed(1)}% (English E ≈ 12.7% · Uniform ≈ 3.8%)`
      : "Tallest peak: --";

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
    for (let c = 0; c < 26; c++) document.getElementById(`cell-${step.row}-${c}`).classList.add("highlight-row");
    document.getElementById(`header-col-${step.col}`).classList.add("highlight-col");
    for (let r = 0; r < 26; r++) document.getElementById(`cell-${r}-${step.col}`).classList.add("highlight-col");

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
    // Always display frequency distribution of the full transformed ciphertext for the passage
    const fullCipher = key ? (state.mode === "encode" ? Crypto.vigenereTransform(msg, key, "encode") : msg) : "";
    renderFrequencyBridge(fullCipher);

    if (state.currentIndex < 0 || !key) {
      el.resultDisplay.textContent = "";
      return;
    }
    el.resultDisplay.textContent = Crypto.vigenereTransform(msg.slice(0, state.currentIndex + 1), key, state.mode);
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
      el.tutorialStatus.textContent = `Ready. Click "Next Letter" to ${verb} step by step, or "Run All" for the full result.`;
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
    el.tutorialStatus.textContent = `${state.mode === "encode" ? "Encrypted" : "Decrypted"} all ${msg.length} letters with keyword "${key}".`;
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
      if (state.currentIndex >= cur.msg.length - 1) stopAutoPlay();
      else stepForward();
    }, 850);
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
      if (p === "shortMsg") {
        el.messageInput.value = "HELLO WORLD";
        el.keywordInput.value = "KEY";
      } else {
        el.messageInput.value = Crypto.VIGENERE_DEFAULT_PASSAGE;
        if (p === "caesar") el.keywordInput.value = "D";
        else if (p === "short") el.keywordInput.value = "KEY";
        else el.keywordInput.value = "CRYPTOGRAPHY";
      }
      resetState();
      runAll();
    });
  });

  /* =========================================================
     PART 2: "CRACK IT" TAB (KASISKI + COLUMN SHIFTING)
     No auto-solve, no best-fit score, no key-length recommendation.
     ========================================================= */
  const crack = {
    cleanText: "",
    minLen: 4,
    keyLength: 3,
    shifts: new Array(12).fill(0),
    repeats: [],
    selectedGroup: null
  };

  const cel = {
    input: document.getElementById("crackInput"),
    cleanCount: document.getElementById("crackCleanCount"),
    clearBtn: document.getElementById("crackClearBtn"),
    minLen4Btn: document.getElementById("minLen4Btn"),
    minLen3Btn: document.getElementById("minLen3Btn"),
    keyLengthPicker: document.getElementById("keyLengthPicker"),
    dividesSummary: document.getElementById("dividesSummary"),
    repeatsCountBadge: document.getElementById("repeatsCountBadge"),
    repeatsTableBody: document.getElementById("repeatsTableBody"),
    cipherHighlighted: document.getElementById("crackCipherHighlighted"),
    clearHighlightBtn: document.getElementById("clearHighlightBtn"),
    columnsGrid: document.getElementById("columnsGrid"),
    keywordBadge: document.getElementById("crackKeywordBadge"),
    copyPlainBtn: document.getElementById("crackCopyPlainBtn"),
    plainOutput: document.getElementById("crackPlainOutput")
  };

  function buildKeyLengthPicker() {
    cel.keyLengthPicker.innerHTML = "";
    for (let k = 1; k <= 12; k++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-len-btn " + (k === crack.keyLength ? "primary" : "ghost");
      btn.textContent = String(k);
      btn.setAttribute("aria-pressed", String(k === crack.keyLength));
      btn.addEventListener("click", () => {
        crack.keyLength = k;
        updateKeyLengthButtons();
        renderRepeatsTable();
        renderColumnsAndOutput();
      });
      cel.keyLengthPicker.appendChild(btn);
    }
  }

  function updateKeyLengthButtons() {
    cel.keyLengthPicker.querySelectorAll(".key-len-btn").forEach((btn, idx) => {
      const active = idx + 1 === crack.keyLength;
      btn.classList.toggle("primary", active);
      btn.classList.toggle("ghost", !active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function renderHighlightedCipher() {
    const text = crack.cleanText;
    if (!text) {
      cel.cipherHighlighted.innerHTML = '<span class="hint">Paste ciphertext on the left to inspect repeated groups...</span>';
      return;
    }

    const activeRep = crack.repeats.find((r) => r.group === crack.selectedGroup);
    if (!activeRep) {
      cel.cipherHighlighted.textContent = text;
      return;
    }

    // Mark every character index belonging to an occurrence of the selected repeat
    const marked = new Uint8Array(text.length);
    for (const pos of activeRep.positions) {
      for (let offset = 0; offset < activeRep.length; offset++) {
        if (pos + offset < text.length) marked[pos + offset] = 1;
      }
    }

    let html = "";
    let inMark = false;
    for (let i = 0; i < text.length; i++) {
      if (marked[i] && !inMark) {
        html += '<mark class="rep-mark">';
        inMark = true;
      } else if (!marked[i] && inMark) {
        html += "</mark>";
        inMark = false;
      }
      html += text[i];
    }
    if (inMark) html += "</mark>";
    cel.cipherHighlighted.innerHTML = html;
  }

  function renderRepeatsTable() {
    const reps = crack.repeats;
    cel.repeatsCountBadge.textContent = `${reps.length} group${reps.length === 1 ? "" : "s"}`;

    let totalDistances = 0;
    let dividedCount = 0;
    for (const r of reps) {
      for (const d of r.distances) {
        totalDistances++;
        if (d % crack.keyLength === 0) dividedCount++;
      }
    }
    cel.dividesSummary.textContent =
      totalDistances > 0
        ? `k = ${crack.keyLength} · divides ${dividedCount}/${totalDistances} distances`
        : `k = ${crack.keyLength}`;

    if (reps.length === 0) {
      cel.repeatsTableBody.innerHTML =
        `<tr><td colspan="3">${crack.cleanText.length < crack.minLen * 2 ? "Paste ciphertext to search for repeated groups." : `No repeated groups of length ≥ ${crack.minLen} found. Try minimum length 3.`}</td></tr>`;
      return;
    }

    cel.repeatsTableBody.innerHTML = "";
    reps.forEach((rep) => {
      const tr = document.createElement("tr");
      tr.className = "repeat-row" + (rep.group === crack.selectedGroup ? " selected" : "");
      tr.addEventListener("click", () => {
        crack.selectedGroup = crack.selectedGroup === rep.group ? null : rep.group;
        renderRepeatsTable();
        renderHighlightedCipher();
      });

      const distHtml = rep.distances
        .map((d) => {
          const ok = d % crack.keyLength === 0;
          return `<span class="dist-chip${ok ? " divides" : ""}" title="${ok ? `Divisible by ${crack.keyLength}` : `Not divisible by ${crack.keyLength}`}">${d}${ok ? " ✓" : ""}</span>`;
        })
        .join("");

      tr.innerHTML = `
        <td class="mono"><strong>${rep.group}</strong></td>
        <td class="mono">${rep.positions.join(", ")}</td>
        <td>${distHtml}</td>
      `;
      cel.repeatsTableBody.appendChild(tr);
    });
  }

  function renderColumnChart(chartEl, percentages, color) {
    chartEl.innerHTML = "";
    const maxPct = Math.max(15, ...Object.values(percentages));
    for (const ch of ALPHABET) {
      const obsPct = percentages[ch] || 0;
      const refPct = EN_FREQ[ch] || 0;

      const col = document.createElement("div");
      col.className = "ov-col";
      col.title = `${ch}: Column ${obsPct.toFixed(1)}% · English ${refPct.toFixed(1)}%`;

      const bars = document.createElement("div");
      bars.className = "ov-bars";

      const ref = document.createElement("div");
      ref.className = "ov-ref";
      ref.style.height = `${(refPct / maxPct) * 100}%`;

      const obs = document.createElement("div");
      obs.className = "ov-obs";
      obs.style.height = `${Math.max((obsPct / maxPct) * 100, obsPct > 0 ? 3 : 0)}%`;
      obs.style.backgroundColor = color;

      bars.appendChild(ref);
      bars.appendChild(obs);

      const lbl = document.createElement("span");
      lbl.className = "ov-lbl";
      lbl.textContent = ch;

      col.appendChild(bars);
      col.appendChild(lbl);
      chartEl.appendChild(col);
    }
  }

  function renderPlaintextOutput() {
    if (!crack.cleanText) {
      cel.keywordBadge.textContent = `Key: ${"A".repeat(crack.keyLength)}`;
      cel.plainOutput.innerHTML = '<span class="hint">Adjust column sliders above to reveal plaintext live...</span>';
      return;
    }
    const activeShifts = crack.shifts.slice(0, crack.keyLength);
    const { keyword, letters } = Crypto.decryptWithColumnShifts(crack.cleanText, activeShifts);
    cel.keywordBadge.textContent = `Key: ${keyword}`;

    const frag = document.createDocumentFragment();
    letters.forEach((item) => {
      const span = document.createElement("span");
      span.className = `col-c${item.col % 12}`;
      span.textContent = item.plain;
      span.title = `Col ${item.col + 1} (Key ${item.keyChar}): ${item.cipher} → ${item.plain}`;
      frag.appendChild(span);
    });
    cel.plainOutput.innerHTML = "";
    cel.plainOutput.appendChild(frag);
  }

  function renderColumnsAndOutput() {
    const cols = Crypto.splitIntoColumns(crack.cleanText, crack.keyLength);
    cel.columnsGrid.innerHTML = "";

    cols.forEach((colText, colIdx) => {
      const shift = crack.shifts[colIdx] || 0;
      const info = Crypto.shiftColumnFrequencies(colText, shift);
      const color = colHex(colIdx);

      const card = document.createElement("div");
      card.className = "col-card";
      card.style.borderLeftColor = color;

      const head = document.createElement("div");
      head.className = "col-card-head";
      head.innerHTML = `
        <span class="col-title">
          <span class="col-dot" style="background:${color};"></span>
          Column ${colIdx + 1} (${info.total} letters)
        </span>
        <span class="peak-pill mono" id="colKeyBadge-${colIdx}">Shift ${shift} → Key <strong>${info.keyLetter}</strong></span>
      `;

      const sliderRow = document.createElement("div");
      sliderRow.className = "col-slider-row";

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "ghost col-step-btn";
      minusBtn.textContent = "−";
      minusBtn.setAttribute("aria-label", `Decrease column ${colIdx + 1} shift`);

      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "25";
      slider.value = String(shift);
      slider.setAttribute("aria-label", `Column ${colIdx + 1} shift back 0 to 25`);

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "ghost col-step-btn";
      plusBtn.textContent = "+";
      plusBtn.setAttribute("aria-label", `Increase column ${colIdx + 1} shift`);

      const chartEl = document.createElement("div");
      chartEl.className = "overlay-chart";
      chartEl.setAttribute("role", "img");
      chartEl.setAttribute("aria-label", `Column ${colIdx + 1} shifted letter frequency vs standard English`);

      const applyColShift = (nextShift) => {
        const norm = Crypto.normalizeShift(nextShift);
        crack.shifts[colIdx] = norm;
        slider.value = String(norm);
        const updated = Crypto.shiftColumnFrequencies(colText, norm);
        const badge = document.getElementById(`colKeyBadge-${colIdx}`);
        if (badge) badge.innerHTML = `Shift ${norm} → Key <strong>${updated.keyLetter}</strong>`;
        renderColumnChart(chartEl, updated.percentages, colHex(colIdx));
        renderPlaintextOutput();
      };

      slider.addEventListener("input", () => applyColShift(parseInt(slider.value, 10)));
      minusBtn.addEventListener("click", () => applyColShift((crack.shifts[colIdx] || 0) - 1));
      plusBtn.addEventListener("click", () => applyColShift((crack.shifts[colIdx] || 0) + 1));

      sliderRow.appendChild(minusBtn);
      sliderRow.appendChild(slider);
      sliderRow.appendChild(plusBtn);

      card.appendChild(head);
      card.appendChild(sliderRow);
      card.appendChild(chartEl);
      cel.columnsGrid.appendChild(card);

      renderColumnChart(chartEl, info.percentages, color);
    });

    renderPlaintextOutput();
  }

  function updateCrackAnalysis() {
    crack.cleanText = Crypto.sanitizeAlpha(cel.input.value);
    cel.cleanCount.textContent = `${crack.cleanText.length} A–Z letter${crack.cleanText.length === 1 ? "" : "s"}`;
    crack.repeats = Crypto.findRepeatedGroups(crack.cleanText, crack.minLen);
    if (crack.selectedGroup && !crack.repeats.some((r) => r.group === crack.selectedGroup)) {
      crack.selectedGroup = null;
    }
    if (!crack.selectedGroup && crack.repeats.length > 0) {
      crack.selectedGroup = crack.repeats[0].group;
    }
    renderRepeatsTable();
    renderHighlightedCipher();
    renderColumnsAndOutput();
  }

  cel.input.addEventListener("input", updateCrackAnalysis);
  cel.clearBtn.addEventListener("click", () => {
    cel.input.value = "";
    crack.selectedGroup = null;
    crack.shifts.fill(0);
    updateCrackAnalysis();
  });
  cel.clearHighlightBtn.addEventListener("click", () => {
    crack.selectedGroup = null;
    renderRepeatsTable();
    renderHighlightedCipher();
  });
  cel.minLen4Btn.addEventListener("click", () => {
    crack.minLen = 4;
    cel.minLen4Btn.classList.add("primary");
    cel.minLen4Btn.classList.remove("ghost");
    cel.minLen4Btn.setAttribute("aria-pressed", "true");
    cel.minLen3Btn.classList.remove("primary");
    cel.minLen3Btn.classList.add("ghost");
    cel.minLen3Btn.setAttribute("aria-pressed", "false");
    updateCrackAnalysis();
  });
  cel.minLen3Btn.addEventListener("click", () => {
    crack.minLen = 3;
    cel.minLen3Btn.classList.add("primary");
    cel.minLen3Btn.classList.remove("ghost");
    cel.minLen3Btn.setAttribute("aria-pressed", "true");
    cel.minLen4Btn.classList.remove("primary");
    cel.minLen4Btn.classList.add("ghost");
    cel.minLen4Btn.setAttribute("aria-pressed", "false");
    updateCrackAnalysis();
  });
  cel.copyPlainBtn.addEventListener("click", () => {
    const activeShifts = crack.shifts.slice(0, crack.keyLength);
    const { plaintext } = Crypto.decryptWithColumnShifts(crack.cleanText, activeShifts);
    window.TTETheme.copyText(plaintext, cel.copyPlainBtn, "Copy Plaintext");
  });

  // Re-color column charts if theme toggles
  document.addEventListener("te-theme-change", () => {
    if (!wsCrack.classList.contains("hidden")) renderColumnsAndOutput();
  });

  /* ── INIT ────────────────────────────────────────────────── */
  renderTabulaRecta();
  el.messageInput.value = Crypto.VIGENERE_DEFAULT_PASSAGE;
  resetState();
  buildKeyLengthPicker();
  updateCrackAnalysis();
})();
