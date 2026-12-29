/* ============================================================
   crypto.js — Pure Cryptography & Quantum BB84 Simulation Engine
   The Thinking Experiment — Introduction to Cryptography
   Pure functions only (no DOM, no canvas). UMD export for both
   browser (<script src="../../src/js/crypto.js">) and Node tests.
   ============================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CryptoEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  /* ── 1. SPARTAN SCYTALE (TRANSPOSITION) ───────────────────── */

  function sanitizeScytaleMessage(text) {
    return String(text || "").replace(/[\r\n]+/g, "");
  }

  function scytaleBuildGrid(text, faces, mode) {
    const clean = sanitizeScytaleMessage(text);
    const n = Math.max(2, Math.min(12, Math.floor(Number(faces) || 4)));
    const rowLen = Math.max(1, Math.ceil(clean.length / n));
    const grid = Array.from({ length: n }, () => []);

    if (mode === "decode") {
      // Compute row sizes matching row-major fill
      const rowSizes = new Array(n).fill(0);
      let remaining = clean.length;
      for (let f = 0; f < n; f++) {
        const sz = Math.min(rowLen, remaining);
        rowSizes[f] = sz;
        remaining -= sz;
      }
      let idx = 0;
      for (let c = 0; c < rowLen; c++) {
        for (let f = 0; f < n; f++) {
          if (c < rowSizes[f] && idx < clean.length) {
            grid[f][c] = clean[idx++];
          }
        }
      }
    } else {
      for (let i = 0; i < clean.length; i++) {
        const f = Math.floor(i / rowLen);
        const c = i % rowLen;
        grid[f][c] = clean[i];
      }
    }

    return { grid, faces: n, rowLen, length: clean.length };
  }

  function scytaleEncode(plaintext, faces) {
    const { grid, faces: n, rowLen } = scytaleBuildGrid(plaintext, faces, "encode");
    let out = "";
    for (let c = 0; c < rowLen; c++) {
      for (let f = 0; f < n; f++) {
        if (grid[f][c] !== undefined) out += grid[f][c];
      }
    }
    return out;
  }

  function scytaleDecode(ciphertext, faces) {
    const { grid, faces: n } = scytaleBuildGrid(ciphertext, faces, "decode");
    let out = "";
    for (let f = 0; f < n; f++) {
      out += grid[f].join("");
    }
    return out;
  }

  const SCYTALE_CHALLENGES = [
    { plaintext: "HELLO_SPARTAN", faces: 3, hint: "3 faces" },
    { plaintext: "SCYTALE_IS_COOL", faces: 3, hint: "3 faces" },
    { plaintext: "SECRET_MESSAGE", faces: 4, hint: "4 faces" },
    { plaintext: "ATTACK_AT_DAWN", faces: 4, hint: "4 faces" },
    { plaintext: "CRYPTOGRAPHY_RULES", faces: 5, hint: "5 faces" }
  ];

  /* ── 2. CAESAR CIPHER (SHIFT SUBSTITUTION) ────────────────── */

  function normalizeShift(shift) {
    const s = Math.round(Number(shift) || 0);
    return ((s % 26) + 26) % 26;
  }

  function caesarTransform(text, shift, mode) {
    const s = normalizeShift(shift);
    const effective = mode === "decode" ? (26 - s) % 26 : s;
    return String(text || "")
      .toUpperCase()
      .split("")
      .map((ch) => {
        const idx = ALPHABET.indexOf(ch);
        if (idx === -1) return ch;
        return ALPHABET[(idx + effective) % 26];
      })
      .join("");
  }

  const CAESAR_CHALLENGES = [
    {
      answer: "HELLO WORLD",
      shift: 3,
      cipher: caesarTransform("HELLO WORLD", 3, "encode"),
      showHint: true
    },
    {
      answer: "DO NOT TRUST YOUR EYES",
      shift: 3,
      cipher: caesarTransform("DO NOT TRUST YOUR EYES", 3, "encode"),
      showHint: true
    },
    {
      answer: "STAY SHARP",
      shift: 6,
      cipher: caesarTransform("STAY SHARP", 6, "encode"),
      showHint: false
    },
    {
      answer: "FREQUENCY BREAKS CAESAR",
      shift: 11,
      cipher: caesarTransform("FREQUENCY BREAKS CAESAR", 11, "encode"),
      showHint: false
    }
  ];

  /* ── 3. FREQUENCY ANALYSIS (MONOALPHABETIC SUBSTITUTION) ─── */

  const LANGUAGE_FREQUENCIES = {
    en: {
      name: "English",
      freq: {
        A: 8.167, B: 1.492, C: 2.782, D: 4.253, E: 12.702, F: 2.228, G: 2.015,
        H: 6.094, I: 6.966, J: 0.153, K: 0.772, L: 4.025, M: 2.406, N: 6.749,
        O: 7.507, P: 1.929, Q: 0.095, R: 5.987, S: 6.327, T: 9.056, U: 2.758,
        V: 0.978, W: 2.360, X: 0.150, Y: 1.974, Z: 0.074
      }
    },
    es: {
      name: "Spanish",
      freq: {
        A: 12.525, B: 2.215, C: 4.019, D: 5.002, E: 13.681, F: 0.692, G: 1.008,
        H: 0.703, I: 6.247, J: 0.443, K: 0.011, L: 4.967, M: 3.157, N: 6.712,
        O: 8.683, P: 2.510, Q: 0.877, R: 6.871, S: 7.977, T: 4.632, U: 3.927,
        V: 1.138, W: 0.017, X: 0.215, Y: 1.008, Z: 0.517
      }
    },
    fr: {
      name: "French",
      freq: {
        A: 7.636, B: 0.901, C: 3.260, D: 3.669, E: 14.715, F: 1.066, G: 0.866,
        H: 0.737, I: 7.529, J: 0.613, K: 0.074, L: 5.456, M: 2.968, N: 7.095,
        O: 5.796, P: 2.521, Q: 1.362, R: 6.693, S: 7.948, T: 7.244, U: 6.311,
        V: 1.838, W: 0.049, X: 0.427, Y: 0.128, Z: 0.326
      }
    },
    de: {
      name: "German",
      freq: {
        A: 6.516, B: 1.886, C: 2.732, D: 5.076, E: 16.396, F: 1.656, G: 3.009,
        H: 4.577, I: 6.550, J: 0.268, K: 1.417, L: 3.437, M: 2.534, N: 9.776,
        O: 2.594, P: 0.670, Q: 0.018, R: 7.003, S: 7.270, T: 6.154, U: 4.166,
        V: 0.846, W: 1.921, X: 0.034, Y: 0.039, Z: 1.134
      }
    }
  };

  // Fixed bijective derangements (every plaintext letter maps to a distinct ciphertext letter, never itself)
  const SAMPLE_PLAINTEXTS = {
    en: {
      plaintext:
        "FREQUENCY ANALYSIS IS BASED ON THE FACT THAT, IN ANY GIVEN STRETCH OF WRITTEN LANGUAGE, CERTAIN LETTERS AND COMBINATIONS OF LETTERS OCCUR WITH VARYING FREQUENCIES. MOREOVER, THERE IS A CHARACTERISTIC DISTRIBUTION OF LETTERS THAT IS ROUGHLY THE SAME FOR ALMOST ALL SAMPLES OF THAT LANGUAGE.",
      cipherAlphabet: "QWMERTZUIOPASDFGHJKLYXCVBN"
    },
    es: {
      plaintext:
        "EL ANALISIS DE FRECUENCIAS SE BASA EN EL HECHO DE QUE, EN CUALQUIER FRAGMENTO DE LENGUAJE ESCRITO, CIERTAS LETRAS Y COMBINACIONES DE LETRAS APARECEN CON FRECUENCIAS CARACTERISTICAS. ADEMAS, ESA DISTRIBUCION DE LETRAS ES CASI LA MISMA EN ALGUNAS MUESTRAS LARGAS DEL MISMO IDIOMA.",
      cipherAlphabet: "ZMXNCBVALSKDJFHGQPWOEIRUTY"
    },
    fr: {
      plaintext:
        "L'ANALYSE DE FREQUENCES EST BASEE SUR LE FAIT QUE, DANS TOUT TEXTE ECRIT D'UNE LANGUE DONNEE, CERTAINES LETTRES ET COMBINAISONS DE LETTRES APPARAISSENT AVEC DES FREQUENCES PREVISIBLES. DE PLUS, CETTE DISTRIBUTION RESTE SEMBLABLE DANS PRESQUE TOUS LES EXTRAITS DE CETTE MEME LANGUE.",
      cipherAlphabet: "PLOKMIJNUHBYGVTFCRDXESZWAQ"
    },
    de: {
      plaintext:
        "DIE HAUFIGKEITSANALYSE BERUHT AUF DER TATSACHE, DASS IN JEDEM LANGEN ABSCHNITT EINER GESCHRIEBENEN SPRACHE BESTIMMTE BUCHSTABEN UND KOMBINATIONEN MIT TYPISCHER HAUFIGKEIT AUFTRETEN. AUSSERDEM BLEIBT DIESE VERTEILUNG IN FAST ALLEN TEXTPROBEN DERSELBEN SPRACHE NAHEZU GLEICH.",
      cipherAlphabet: "QWERTZUIOPASDFGHJKLYXCVBNM"
    }
  };

  function validateBijectiveAlphabet(cipherAlphabet) {
    if (typeof cipherAlphabet !== "string" || cipherAlphabet.length !== 26) return false;
    const upper = cipherAlphabet.toUpperCase();
    const seen = new Set();
    for (let i = 0; i < 26; i++) {
      const ch = upper[i];
      if (!ALPHABET.includes(ch) || seen.has(ch)) return false;
      seen.add(ch);
    }
    return seen.size === 26;
  }

  function buildSampleCipher(lang) {
    const entry = SAMPLE_PLAINTEXTS[lang] || SAMPLE_PLAINTEXTS.en;
    const cipherAlph = entry.cipherAlphabet;
    const encodeMap = {};
    const decodeMap = {};
    for (let i = 0; i < 26; i++) {
      const p = ALPHABET[i];
      const c = cipherAlph[i];
      encodeMap[p] = c;
      decodeMap[c] = p;
    }
    const ciphertext = entry.plaintext
      .toUpperCase()
      .split("")
      .map((ch) => (encodeMap[ch] ? encodeMap[ch] : ch))
      .join("");
    return {
      lang: SAMPLE_PLAINTEXTS[lang] ? lang : "en",
      plaintext: entry.plaintext,
      ciphertext,
      encodeMap,
      decodeMap
    };
  }

  function computeLetterFrequencies(text) {
    const counts = {};
    for (const ch of ALPHABET) counts[ch] = 0;
    const clean = String(text || "").toUpperCase().replace(/[^A-Z]/g, "");
    for (const ch of clean) counts[ch]++;
    const total = clean.length;
    const percentages = {};
    for (const ch of ALPHABET) {
      percentages[ch] = total > 0 ? (counts[ch] / total) * 100 : 0;
    }
    return { counts, percentages, total };
  }

  function computeBigrams(text, topN) {
    const limit = topN || 8;
    const words = String(text || "").toUpperCase().replace(/[^A-Z\s]/g, " ").split(/\s+/).filter(Boolean);
    const bigrams = {};
    const doubles = {};
    for (const word of words) {
      for (let i = 0; i < word.length - 1; i++) {
        const pair = word[i] + word[i + 1];
        bigrams[pair] = (bigrams[pair] || 0) + 1;
        if (word[i] === word[i + 1]) {
          doubles[pair] = (doubles[pair] || 0) + 1;
        }
      }
    }
    const toSorted = (obj) =>
      Object.entries(obj)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit)
        .map(([pair, count]) => ({ pair, count }));
    return { bigrams: toSorted(bigrams), doubles: toSorted(doubles) };
  }

  function findDuplicateSubstitutions(substitutions) {
    const targetToSources = {};
    for (const cipherChar of ALPHABET) {
      const plainChar = (substitutions[cipherChar] || "").toUpperCase();
      if (plainChar && ALPHABET.includes(plainChar)) {
        if (!targetToSources[plainChar]) targetToSources[plainChar] = [];
        targetToSources[plainChar].push(cipherChar);
      }
    }
    const duplicates = {};
    for (const [plainChar, sources] of Object.entries(targetToSources)) {
      if (sources.length > 1) {
        duplicates[plainChar] = sources;
      }
    }
    return duplicates;
  }

  function applySubstitution(ciphertext, substitutions) {
    return String(ciphertext || "")
      .split("")
      .map((ch) => {
        const up = ch.toUpperCase();
        if (!ALPHABET.includes(up)) return ch;
        const mapped = (substitutions[up] || "").toUpperCase();
        return mapped && ALPHABET.includes(mapped) ? mapped : up;
      })
      .join("");
  }

  function encodeWithSubstitution(plaintext, decodeSubstitutions) {
    const inverse = {};
    for (const cipherChar of ALPHABET) {
      const plainChar = (decodeSubstitutions[cipherChar] || "").toUpperCase();
      if (plainChar && ALPHABET.includes(plainChar) && !inverse[plainChar]) {
        inverse[plainChar] = cipherChar;
      }
    }
    return String(plaintext || "")
      .toUpperCase()
      .split("")
      .map((ch) => (inverse[ch] ? inverse[ch] : ch))
      .join("");
  }

  /* ── 4. VIGENERE CIPHER (POLYALPHABETIC) ──────────────────── */

  function sanitizeAlpha(text) {
    return String(text || "").toUpperCase().replace(/[^A-Z]/g, "");
  }

  function vigenereStep(msgChar, keyChar, mode) {
    const mIdx = ALPHABET.indexOf(String(msgChar || "").toUpperCase());
    const kIdx = ALPHABET.indexOf(String(keyChar || "").toUpperCase());
    if (mIdx === -1 || kIdx === -1) return null;
    if (mode === "decode") {
      const plainIdx = (mIdx - kIdx + 26) % 26;
      return {
        row: kIdx,
        col: plainIdx,
        keyChar: ALPHABET[kIdx],
        inputChar: ALPHABET[mIdx],
        outputChar: ALPHABET[plainIdx]
      };
    }
    const cipherIdx = (mIdx + kIdx) % 26;
    return {
      row: kIdx,
      col: mIdx,
      keyChar: ALPHABET[kIdx],
      inputChar: ALPHABET[mIdx],
      outputChar: ALPHABET[cipherIdx]
    };
  }

  function vigenereTransform(text, keyword, mode) {
    const msg = sanitizeAlpha(text);
    const key = sanitizeAlpha(keyword);
    if (!msg || !key) return "";
    let out = "";
    for (let i = 0; i < msg.length; i++) {
      const step = vigenereStep(msg[i], key[i % key.length], mode);
      if (step) out += step.outputChar;
    }
    return out;
  }

  /* ── 5. QUANTUM KEY DISTRIBUTION (BB84 PROTOCOL) ──────────── */

  const BB84_BASES = ["+", "x"];

  const BB84_STATES = {
    H:   { name: "H",   symbol: "→", angle: 0,   bit: 0, basis: "+" },
    V:   { name: "V",   symbol: "↑", angle: 90,  bit: 1, basis: "+" },
    P45: { name: "+45", symbol: "↗", angle: 45,  bit: 0, basis: "x" },
    M45: { name: "-45", symbol: "↘", angle: -45, bit: 1, basis: "x" }
  };

  function bb84Prepare(bit, basis) {
    const b = bit === 1 || bit === "1" ? 1 : 0;
    if (basis === "+") return b === 0 ? BB84_STATES.H : BB84_STATES.V;
    return b === 0 ? BB84_STATES.P45 : BB84_STATES.M45;
  }

  function bb84Measure(incomingState, measureBasis, rng) {
    const rand = rng || Math.random;
    if (incomingState.basis === measureBasis) {
      return incomingState;
    }
    if (measureBasis === "+") {
      return rand() < 0.5 ? BB84_STATES.H : BB84_STATES.V;
    }
    return rand() < 0.5 ? BB84_STATES.P45 : BB84_STATES.M45;
  }

  function bb84TheoreticalMissProb(checkedBits) {
    const k = Math.max(0, Math.floor(Number(checkedBits) || 0));
    return Math.pow(0.75, k);
  }

  function bb84RunProtocol(options) {
    const opts = options || {};
    const length = Math.max(4, Math.min(64, Math.floor(Number(opts.length) || 16)));
    const evePresent = Boolean(opts.evePresent);
    const rng = opts.rng || Math.random;
    const testFraction = opts.testFraction !== undefined ? opts.testFraction : 0.5;

    const alice = [];
    const eve = [];
    const bob = [];
    const sifted = [];

    for (let i = 0; i < length; i++) {
      const bit = rng() < 0.5 ? 0 : 1;
      const basis = rng() < 0.5 ? "+" : "x";
      const state = bb84Prepare(bit, basis);
      alice.push({ id: i, bit, basis, state });

      let transmitted = state;
      if (evePresent) {
        const eveBasis = rng() < 0.5 ? "+" : "x";
        const eveState = bb84Measure(state, eveBasis, rng);
        eve.push({
          basis: eveBasis,
          measuredState: eveState,
          disturbed: eveBasis !== basis
        });
        transmitted = eveState;
      } else {
        eve.push(null);
      }

      const bobBasis = rng() < 0.5 ? "+" : "x";
      const bobState = bb84Measure(transmitted, bobBasis, rng);
      bob.push({ basis: bobBasis, resultState: bobState, resultBit: bobState.bit });

      const basisMatch = basis === bobBasis;
      if (basisMatch) {
        const isError = bit !== bobState.bit;
        sifted.push({
          index: i,
          kept: true,
          aliceBit: bit,
          bobBit: bobState.bit,
          isError,
          role: "key" // updated below when splitting test vs. final key bits
        });
      } else {
        sifted.push({ index: i, kept: false, isError: false, role: "discarded" });
      }
    }

    const keptEntries = sifted.filter((s) => s.kept);
    const totalSifted = keptEntries.length;
    const totalErrors = keptEntries.filter((s) => s.isError).length;

    // Mark a deterministic subset (every 2nd sifted bit or proportional) as Public QBER Test bits
    const testCount = totalSifted > 0 ? Math.max(1, Math.round(totalSifted * testFraction)) : 0;
    let assignedTest = 0;
    for (let i = 0; i < keptEntries.length; i++) {
      if (assignedTest < testCount && (i % 2 === 0 || keptEntries.length - i <= testCount - assignedTest)) {
        keptEntries[i].role = "test";
        assignedTest++;
      } else {
        keptEntries[i].role = "key";
      }
    }

    const testEntries = keptEntries.filter((s) => s.role === "test");
    const finalKeyEntries = keptEntries.filter((s) => s.role === "key");
    const testErrors = testEntries.filter((s) => s.isError).length;

    const qberAll = totalSifted > 0 ? (totalErrors / totalSifted) * 100 : 0;
    const qberTest = testEntries.length > 0 ? (testErrors / testEntries.length) * 100 : 0;

    return {
      length,
      evePresent,
      alice,
      eve,
      bob,
      sifted,
      totalSifted,
      totalErrors,
      qberAll,
      testCount: testEntries.length,
      testErrors,
      qberTest,
      siftedKeyString: keptEntries.map((e) => e.bobBit).join(""),
      finalSecretKeyString: finalKeyEntries.map((e) => e.bobBit).join(""),
      missProbabilityAll: bb84TheoreticalMissProb(totalSifted),
      missProbabilityTest: bb84TheoreticalMissProb(testEntries.length)
    };
  }

  return {
    ALPHABET,
    // Scytale
    sanitizeScytaleMessage,
    scytaleBuildGrid,
    scytaleEncode,
    scytaleDecode,
    SCYTALE_CHALLENGES,
    // Caesar
    normalizeShift,
    caesarTransform,
    CAESAR_CHALLENGES,
    // Frequency Analysis
    LANGUAGE_FREQUENCIES,
    SAMPLE_PLAINTEXTS,
    validateBijectiveAlphabet,
    buildSampleCipher,
    computeLetterFrequencies,
    computeBigrams,
    findDuplicateSubstitutions,
    applySubstitution,
    encodeWithSubstitution,
    // Vigenere
    sanitizeAlpha,
    vigenereStep,
    vigenereTransform,
    // Quantum BB84
    BB84_BASES,
    BB84_STATES,
    bb84Prepare,
    bb84Measure,
    bb84TheoreticalMissProb,
    bb84RunProtocol
  };
});
