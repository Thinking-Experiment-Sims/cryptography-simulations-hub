/* ============================================================
   sims/frequency/app.js — Frequency Analysis Lab Interactive UI
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const ALPHABET = Crypto.ALPHABET.split("");

  const state = {
    lang: "en",
    sortByFrequency: false,
    substitutions: {},
    activeSample: null // set when user loads a built-in bijective sample
  };
  ALPHABET.forEach((ch) => { state.substitutions[ch] = ""; });

  const el = {
    langSelect: document.getElementById("languageSelect"),
    sampleBtn: document.getElementById("sampleBtn"),
    inputText: document.getElementById("inputText"),
    sortBtn: document.getElementById("sortBtn"),
    clearMapBtn: document.getElementById("clearMapBtn"),
    resetBtn: document.getElementById("resetBtn"),
    subGrid: document.getElementById("substitutionGrid"),
    mappedCount: document.getElementById("mappedCount"),
    statusText: document.getElementById("statusText"),
    checkSampleBtn: document.getElementById("checkSampleBtn"),
    revealSampleBtn: document.getElementById("revealSampleBtn"),
    currentLangLabel: document.getElementById("currentLangLabel"),
    letterTotalLabel: document.getElementById("letterTotalLabel"),
    standardChart: document.getElementById("standardChart"),
    messageChart: document.getElementById("messageChart"),
    bigramsList: document.getElementById("bigramsList"),
    doublesList: document.getElementById("doublesList"),
    decodedDisplay: document.getElementById("decodedDisplay"),
    copyBtn: document.getElementById("copyBtn"),
    encodeInput: document.getElementById("encodeInput"),
    encodedOutput: document.getElementById("encodedOutput"),
    copyEncodedBtn: document.getElementById("copyEncodedBtn")
  };

  function buildSubstitutionGrid() {
    el.subGrid.innerHTML = "";
    ALPHABET.forEach((cipherChar) => {
      const item = document.createElement("div");
      item.className = "sub-item";
      item.dataset.cipher = cipherChar;

      const lbl = document.createElement("label");
      lbl.className = "sub-cipher-label";
      lbl.htmlFor = `sub-${cipherChar}`;
      lbl.textContent = cipherChar;

      const input = document.createElement("input");
      input.id = `sub-${cipherChar}`;
      input.type = "text";
      input.maxLength = 1;
      input.className = "sub-input";
      input.setAttribute("aria-label", `Plaintext guess for ciphertext letter ${cipherChar}`);
      input.value = state.substitutions[cipherChar] || "";

      input.addEventListener("input", () => {
        const clean = input.value.toUpperCase().replace(/[^A-Z]/g, "");
        input.value = clean;
        state.substitutions[cipherChar] = clean;
        refreshSubstitutionFeedback();
        renderDecoded();
        renderEncoded();
      });

      item.appendChild(lbl);
      item.appendChild(input);
      el.subGrid.appendChild(item);
    });
  }

  function refreshSubstitutionFeedback(checkAgainstSample) {
    const dups = Crypto.findDuplicateSubstitutions(state.substitutions);
    const conflictSources = new Set();
    Object.values(dups).forEach((arr) => arr.forEach((c) => conflictSources.add(c)));

    let mapped = 0;
    let correctCount = 0;

    ALPHABET.forEach((cipherChar) => {
      const val = state.substitutions[cipherChar];
      if (val) mapped++;
      const item = el.subGrid.querySelector(`[data-cipher="${cipherChar}"]`);
      const input = document.getElementById(`sub-${cipherChar}`);
      if (!item || !input) return;

      input.value = val;
      input.classList.toggle("filled", Boolean(val));
      item.classList.toggle("conflict", conflictSources.has(cipherChar));
      item.classList.remove("correct");

      if (checkAgainstSample && state.activeSample && val) {
        if (state.activeSample.decodeMap[cipherChar] === val) {
          item.classList.add("correct");
          correctCount++;
        }
      }
    });

    el.mappedCount.textContent = `${mapped} / 26 mapped`;
    el.statusText.classList.remove("ok", "warn", "error");

    const dupKeys = Object.keys(dups);
    if (dupKeys.length > 0) {
      el.statusText.classList.add("warn");
      const msg = dupKeys.map((p) => `${dups[p].join(" & ")} → ${p}`).join("; ");
      el.statusText.textContent = `Duplicate mapping detected (${msg}). In a 1-to-1 substitution, each plaintext letter maps to only one ciphertext letter.`;
    } else if (checkAgainstSample && state.activeSample) {
      const lettersInSample = new Set(state.activeSample.ciphertext.replace(/[^A-Z]/g, "").split(""));
      let needed = 0;
      let matched = 0;
      lettersInSample.forEach((c) => {
        needed++;
        if (state.substitutions[c] === state.activeSample.decodeMap[c]) matched++;
      });
      if (matched === needed && needed > 0) {
        el.statusText.classList.add("ok");
        el.statusText.textContent = `Cracked! All ${needed} distinct letters in this sample are correctly decoded.`;
      } else {
        el.statusText.textContent = `Progress check: ${correctCount} of ${mapped} guessed mappings are right (${matched}/${needed} sample letters cracked).`;
      }
    } else {
      el.statusText.textContent = mapped > 0
        ? `${mapped} substitution${mapped === 1 ? "" : "s"} active. No duplicate conflicts.`
        : "Compare the charts and start mapping the most common ciphertext letters.";
    }

    return conflictSources;
  }

  function renderChart(container, freqMap, isWarm, interactive) {
    container.innerHTML = "";
    const maxVal = Math.max(...Object.values(freqMap), 1);
    const letters = ALPHABET.slice();
    if (state.sortByFrequency) {
      letters.sort((a, b) => (freqMap[b] || 0) - (freqMap[a] || 0));
    }

    letters.forEach((ch) => {
      const pct = freqMap[ch] || 0;
      const heightPct = (pct / maxVal) * 100;

      const col = document.createElement("div");
      col.className = "bar-col";
      col.title = `${ch}: ${pct.toFixed(2)}%`;

      const bar = document.createElement("div");
      bar.className = "bar-fill" + (isWarm ? " warm-bar" : "");
      bar.style.height = `${Math.max(heightPct, pct > 0 ? 3 : 1)}%`;

      const lbl = document.createElement("span");
      lbl.className = "bar-label";
      lbl.textContent = ch;

      if (interactive) {
        col.addEventListener("click", () => {
          const targetInput = document.getElementById(`sub-${ch}`);
          const targetItem = el.subGrid.querySelector(`[data-cipher="${ch}"]`);
          document.querySelectorAll(".sub-item.highlight").forEach((n) => n.classList.remove("highlight"));
          if (targetItem) targetItem.classList.add("highlight");
          if (targetInput) {
            targetInput.focus();
            targetInput.select();
          }
        });
      }

      col.appendChild(bar);
      col.appendChild(lbl);
      container.appendChild(col);
    });
  }

  function renderClues(text) {
    const { bigrams, doubles } = Crypto.computeBigrams(text, 8);
    el.bigramsList.innerHTML = bigrams.length
      ? bigrams.map((b) => `<span class="clue-chip">${b.pair}<span>×${b.count}</span></span>`).join("")
      : '<span class="hint">Paste longer text to see bigrams</span>';
    el.doublesList.innerHTML = doubles.length
      ? doubles.map((d) => `<span class="clue-chip">${d.pair}<span>×${d.count}</span></span>`).join("")
      : '<span class="hint">None found</span>';
  }

  function renderChartsAndClues() {
    const langInfo = Crypto.LANGUAGE_FREQUENCIES[state.lang] || Crypto.LANGUAGE_FREQUENCIES.en;
    el.currentLangLabel.textContent = langInfo.name;
    renderChart(el.standardChart, langInfo.freq, false, false);

    const { percentages, total } = Crypto.computeLetterFrequencies(el.inputText.value);
    el.letterTotalLabel.textContent = `${total} letter${total === 1 ? "" : "s"}`;
    renderChart(el.messageChart, percentages, true, true);
    renderClues(el.inputText.value);
  }

  function renderDecoded() {
    const text = el.inputText.value;
    const dups = Crypto.findDuplicateSubstitutions(state.substitutions);
    const conflictSources = new Set();
    Object.values(dups).forEach((arr) => arr.forEach((c) => conflictSources.add(c)));

    el.decodedDisplay.innerHTML = "";
    if (!text) {
      el.decodedDisplay.innerHTML = '<span class="hint">Decoded output will appear here live as you map letters...</span>';
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const up = ch.toUpperCase();
      if (ALPHABET.includes(up)) {
        const mapped = state.substitutions[up];
        const span = document.createElement("span");
        if (mapped) {
          span.textContent = mapped;
          span.className = conflictSources.has(up) ? "char-conflict" : "char-mapped";
        } else {
          span.textContent = up;
          span.className = "char-unmapped";
        }
        frag.appendChild(span);
      } else {
        frag.appendChild(document.createTextNode(ch));
      }
    }
    el.decodedDisplay.appendChild(frag);
  }

  function renderEncoded() {
    const pt = el.encodeInput.value;
    if (!pt) {
      el.encodedOutput.textContent = "Type plaintext on the left to encode with your current mapping...";
      return;
    }
    el.encodedOutput.textContent = Crypto.encodeWithSubstitution(pt, state.substitutions);
  }

  function updateSampleButtons() {
    const hasSample = Boolean(state.activeSample);
    el.checkSampleBtn.classList.toggle("hidden", !hasSample);
    el.revealSampleBtn.classList.toggle("hidden", !hasSample);
  }

  function loadSample() {
    const sample = Crypto.buildSampleCipher(state.lang);
    state.activeSample = sample;
    el.inputText.value = sample.ciphertext;
    ALPHABET.forEach((c) => { state.substitutions[c] = ""; });
    updateSampleButtons();
    refreshSubstitutionFeedback(false);
    renderChartsAndClues();
    renderDecoded();
    renderEncoded();
  }

  /* ── Events ──────────────────────────────────────────────── */
  el.langSelect.addEventListener("change", () => {
    state.lang = el.langSelect.value;
    if (state.activeSample && state.activeSample.lang !== state.lang) {
      state.activeSample = null;
      updateSampleButtons();
    }
    renderChartsAndClues();
  });

  el.sampleBtn.addEventListener("click", loadSample);

  el.inputText.addEventListener("input", () => {
    if (state.activeSample && el.inputText.value.trim() !== state.activeSample.ciphertext) {
      state.activeSample = null;
      updateSampleButtons();
    }
    renderChartsAndClues();
    renderDecoded();
  });

  el.sortBtn.addEventListener("click", () => {
    state.sortByFrequency = !state.sortByFrequency;
    el.sortBtn.textContent = state.sortByFrequency ? "Sort Charts: Frequency" : "Sort Charts: A–Z";
    renderChartsAndClues();
  });

  el.clearMapBtn.addEventListener("click", () => {
    ALPHABET.forEach((c) => { state.substitutions[c] = ""; });
    refreshSubstitutionFeedback(false);
    renderDecoded();
    renderEncoded();
  });

  el.resetBtn.addEventListener("click", () => {
    state.activeSample = null;
    el.inputText.value = "";
    el.encodeInput.value = "";
    ALPHABET.forEach((c) => { state.substitutions[c] = ""; });
    updateSampleButtons();
    refreshSubstitutionFeedback(false);
    renderChartsAndClues();
    renderDecoded();
    renderEncoded();
  });

  el.checkSampleBtn.addEventListener("click", () => {
    refreshSubstitutionFeedback(true);
  });

  el.revealSampleBtn.addEventListener("click", () => {
    if (!state.activeSample) return;
    const used = new Set(state.activeSample.ciphertext.replace(/[^A-Z]/g, "").split(""));
    ALPHABET.forEach((c) => {
      state.substitutions[c] = used.has(c) ? state.activeSample.decodeMap[c] : "";
    });
    refreshSubstitutionFeedback(true);
    renderDecoded();
    renderEncoded();
  });

  el.copyBtn.addEventListener("click", () => {
    const out = Crypto.applySubstitution(el.inputText.value, state.substitutions);
    window.TTETheme.copyText(out, el.copyBtn, "Copy Decoded");
  });

  el.encodeInput.addEventListener("input", renderEncoded);
  el.copyEncodedBtn.addEventListener("click", () => {
    const out = Crypto.encodeWithSubstitution(el.encodeInput.value, state.substitutions);
    window.TTETheme.copyText(out, el.copyEncodedBtn, "Copy Encoded");
  });

  // Init with English sample loaded so the student immediately sees live charts
  buildSubstitutionGrid();
  loadSample();
})();
