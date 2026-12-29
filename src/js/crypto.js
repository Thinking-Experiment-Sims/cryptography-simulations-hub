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

  /* ── 4. VIGENERE CIPHER & KASISKI CRACKING ────────────────── */

  const VIGENERE_DEFAULT_PASSAGE =
    "WHEN SIMPLE SUBSTITUTION CIPHERS ARE USED ON A LONG PASSAGE OF ENGLISH TEXT, EVERY LETTER E ALWAYS TURNS INTO THE EXACT SAME CIPHER LETTER AND STANDS OUT LIKE A TALL TOWER IN THE FREQUENCY CHART. A POLYALPHABETIC CIPHER LIKE VIGENERE SWITCHES BETWEEN SEVERAL DIFFERENT SHIFT ALPHABETS USING A REPEATING KEYWORD SO THOSE FAMILIAR PEAKS GET SPREAD OUT ACROSS THE ALPHABET.";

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

  /**
   * Kasiski repeat finder: locates maximal repeated groups of length >= minLength
   * (3 or 4, default 4) in A-Z stripped ciphertext, reporting 0-based positions
   * and consecutive distances without recommending a key length.
   */
  function findRepeatedGroups(ciphertext, minLength) {
    const clean = sanitizeAlpha(ciphertext);
    const minLen = minLength === 3 ? 3 : 4;
    if (clean.length < minLen * 2) return [];

    // Collect positions for substrings of length minLen..maxLen
    const maxLen = Math.min(16, Math.floor(clean.length / 2));
    const mapByLen = new Map();

    for (let len = minLen; len <= maxLen; len++) {
      const counts = new Map();
      for (let i = 0; i <= clean.length - len; i++) {
        const sub = clean.slice(i, i + len);
        let list = counts.get(sub);
        if (!list) {
          list = [];
          counts.set(sub, list);
        }
        list.push(i);
      }
      const repeated = new Map();
      for (const [sub, positions] of counts.entries()) {
        if (positions.length >= 2) repeated.set(sub, positions);
      }
      if (repeated.size === 0) break;
      mapByLen.set(len, repeated);
    }

    // Keep maximal repeats: drop substring S only if every occurrence of S
    // shares the same preceding char or the same following char (meaning a longer
    // repeat has the exact same occurrence count and covers all of S's positions).
    const results = [];
    for (const [len, repeated] of mapByLen.entries()) {
      for (const [sub, positions] of repeated.entries()) {
        let sameLeft = positions[0] > 0;
        if (sameLeft) {
          const leftCh = clean[positions[0] - 1];
          for (let j = 1; j < positions.length; j++) {
            if (positions[j] === 0 || clean[positions[j] - 1] !== leftCh) {
              sameLeft = false;
              break;
            }
          }
        }
        let sameRight = positions[positions.length - 1] + len < clean.length;
        if (sameRight) {
          const rightCh = clean[positions[0] + len];
          for (let j = 1; j < positions.length; j++) {
            if (positions[j] + len >= clean.length || clean[positions[j] + len] !== rightCh) {
              sameRight = false;
              break;
            }
          }
        }
        if (sameLeft || sameRight) continue;

        const distances = [];
        for (let j = 1; j < positions.length; j++) {
          distances.push(positions[j] - positions[j - 1]);
        }
        results.push({
          group: sub,
          length: len,
          positions,
          distances
        });
      }
    }

    results.sort(
      (a, b) => b.length - a.length || b.positions.length - a.positions.length || a.positions[0] - b.positions[0]
    );
    return results;
  }

  function splitIntoColumns(ciphertext, keyLength) {
    const clean = sanitizeAlpha(ciphertext);
    const k = Math.max(1, Math.min(12, Math.floor(Number(keyLength) || 1)));
    const cols = Array.from({ length: k }, () => "");
    for (let i = 0; i < clean.length; i++) {
      cols[i % k] += clean[i];
    }
    return cols;
  }

  function shiftColumnFrequencies(columnText, shift) {
    const s = normalizeShift(shift);
    const shiftedText = caesarTransform(columnText, s, "decode");
    const freq = computeLetterFrequencies(shiftedText);
    return {
      shift: s,
      keyLetter: ALPHABET[s],
      shiftedText,
      counts: freq.counts,
      percentages: freq.percentages,
      total: freq.total
    };
  }

  function decryptWithColumnShifts(ciphertext, shifts) {
    const clean = sanitizeAlpha(ciphertext);
    const k = Math.max(1, (shifts && shifts.length) || 1);
    const normShifts = Array.from({ length: k }, (_, i) => normalizeShift((shifts && shifts[i]) || 0));
    const keyword = normShifts.map((s) => ALPHABET[s]).join("");
    const letters = [];
    let plaintext = "";
    for (let i = 0; i < clean.length; i++) {
      const col = i % k;
      const cIdx = ALPHABET.indexOf(clean[i]);
      const pIdx = (cIdx - normShifts[col] + 26) % 26;
      const plain = ALPHABET[pIdx];
      plaintext += plain;
      letters.push({ cipher: clean[i], plain, col, keyChar: ALPHABET[normShifts[col]] });
    }
    return { plaintext, keyword, letters };
  }

  /* ── 5. QUANTUM KEY DISTRIBUTION (BB84 PROTOCOL) ──────────── */

  const BB84_BASES = ["+", "x"];
  const BB84_ABORT_THRESHOLD = 0.11; // 11% Shor-Preskill QBER bound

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

  /** Expected QBER fraction e = f/4 + n - fn/2 where f, n in [0, 1]. */
  function bb84ExpectedErrorRate(f, n) {
    const fClamped = Math.max(0, Math.min(1, Number(f) || 0));
    const nClamped = Math.max(0, Math.min(1, Number(n) || 0));
    return fClamped / 4 + nClamped - (fClamped * nClamped) / 2;
  }

  /** Standard error of binomial proportion: sqrt(e * (1 - e) / k). */
  function bb84StandardError(e, k) {
    const count = Math.floor(Number(k) || 0);
    if (count <= 0) return 0;
    const p = Math.max(0, Math.min(1, Number(e) || 0));
    return Math.sqrt((p * (1 - p)) / count);
  }

  /** P(miss Eve on k test bits) = (1 - f/4)^k (meaningful when n = 0). */
  function bb84TheoreticalMissProb(checkedBits, eveRate) {
    const k = Math.max(0, Math.floor(Number(checkedBits) || 0));
    const f = eveRate === undefined ? 1 : Math.max(0, Math.min(1, Number(eveRate) || 0));
    return Math.pow(1 - f / 4, k);
  }

  function bb84RunProtocol(options) {
    const opts = options || {};
    const length = Math.max(4, Math.min(10000, Math.floor(Number(opts.length) || 20)));
    const eveRate =
      opts.eveRate !== undefined
        ? Math.max(0, Math.min(1, Number(opts.eveRate) || 0))
        : opts.evePresent
        ? 1
        : 0;
    const noiseRate = Math.max(0, Math.min(0.1, Number(opts.noiseRate) || 0));
    const rng = opts.rng || Math.random;
    const testFraction = opts.testFraction !== undefined ? opts.testFraction : 0.5;
    const keepDetailed = length <= 50;

    const alice = keepDetailed ? [] : null;
    const eve = keepDetailed ? [] : null;
    const bob = keepDetailed ? [] : null;
    const sifted = keepDetailed ? [] : null;

    let totalSifted = 0;
    let totalErrors = 0;
    let eveInterceptedCount = 0;
    let noiseFlipCount = 0;

    const testBits = [];
    const keyBits = [];

    for (let i = 0; i < length; i++) {
      const bit = rng() < 0.5 ? 0 : 1;
      const basis = rng() < 0.5 ? "+" : "x";
      const state = bb84Prepare(bit, basis);

      let transmitted = state;
      let eveRecord = null;
      const intercepted = eveRate > 0 && rng() < eveRate;
      if (intercepted) {
        eveInterceptedCount++;
        const eveBasis = rng() < 0.5 ? "+" : "x";
        const eveState = bb84Measure(state, eveBasis, rng);
        transmitted = eveState;
        if (keepDetailed) {
          eveRecord = {
            intercepted: true,
            basis: eveBasis,
            measuredState: eveState,
            disturbed: eveBasis !== basis
          };
        }
      } else if (keepDetailed && eveRate > 0) {
        eveRecord = { intercepted: false };
      }

      const bobBasis = rng() < 0.5 ? "+" : "x";
      const bobState = bb84Measure(transmitted, bobBasis, rng);
      const noiseFlipped = noiseRate > 0 && rng() < noiseRate;
      if (noiseFlipped) noiseFlipCount++;
      const finalBobBit = noiseFlipped ? 1 - bobState.bit : bobState.bit;

      const basisMatch = basis === bobBasis;
      let siftedRecord = null;

      if (basisMatch) {
        totalSifted++;
        const isError = bit !== finalBobBit;
        if (isError) totalErrors++;

        // Alternate sifted bits between public QBER test and kept secret key
        const isTest = testFraction >= 1 ? true : testFraction <= 0 ? false : totalSifted % 2 === 1;
        const entry = {
          index: i,
          kept: true,
          aliceBit: bit,
          bobBit: finalBobBit,
          isError,
          noiseFlipped,
          role: isTest ? "test" : "key"
        };
        if (isTest) testBits.push(entry);
        else keyBits.push(entry);
        siftedRecord = entry;
      } else {
        siftedRecord = { index: i, kept: false, isError: false, role: "discarded" };
      }

      if (keepDetailed) {
        alice.push({ id: i, bit, basis, state });
        eve.push(eveRecord);
        bob.push({ basis: bobBasis, resultState: bobState, resultBit: finalBobBit, noiseFlipped });
        sifted.push(siftedRecord);
      }
    }

    // Build running error-rate trace vs. k (for log-axis plot)
    const testCount = testBits.length;
    let runningErrors = 0;
    const allRunning = [];
    for (let j = 0; j < testCount; j++) {
      if (testBits[j].isError) runningErrors++;
      const k = j + 1;
      allRunning.push({ k, errors: runningErrors, rate: runningErrors / k });
    }
    const testErrors = runningErrors;

    // Downsample trace smoothly on log scale when testCount is large
    let runningTrace = allRunning;
    if (testCount > 90) {
      const picked = new Set();
      for (let k = 1; k <= 15; k++) picked.add(k);
      const steps = 75;
      const logMin = Math.log10(15);
      const logMax = Math.log10(testCount);
      for (let s = 0; s <= steps; s++) {
        const k = Math.max(1, Math.min(testCount, Math.round(Math.pow(10, logMin + ((logMax - logMin) * s) / steps))));
        picked.add(k);
      }
      picked.add(testCount);
      runningTrace = Array.from(picked)
        .sort((a, b) => a - b)
        .map((k) => allRunning[k - 1]);
    }

    const qberAll = totalSifted > 0 ? (totalErrors / totalSifted) * 100 : 0;
    const qberTest = testCount > 0 ? (testErrors / testCount) * 100 : 0;
    const expectedErrorRate = bb84ExpectedErrorRate(eveRate, noiseRate);
    const expectedErrorBar = bb84StandardError(expectedErrorRate, testCount);
    const observedErrorBar = bb84StandardError(qberTest / 100, testCount);
    const aborted = testCount > 0 && qberTest / 100 > BB84_ABORT_THRESHOLD;

    return {
      length,
      eveRate,
      evePresent: eveRate > 0,
      noiseRate,
      eveInterceptedCount,
      noiseFlipCount,
      detailed: keepDetailed,
      alice,
      eve,
      bob,
      sifted,
      testBits: keepDetailed ? testBits : testBits.slice(0, 64),
      keyBits: keepDetailed ? keyBits : keyBits.slice(0, 64),
      totalSifted,
      totalErrors,
      qberAll,
      testCount,
      testErrors,
      qberTest,
      expectedErrorRate, // fraction 0..1
      expectedErrorBar,  // fraction 0..1
      observedErrorBar,  // fraction 0..1
      abortThreshold: BB84_ABORT_THRESHOLD,
      aborted,
      runningTrace,
      missProbabilityTest: noiseRate === 0 ? bb84TheoreticalMissProb(testCount, eveRate) : null,
      missProbabilityAll: noiseRate === 0 ? bb84TheoreticalMissProb(totalSifted, eveRate) : null
    };
  }

  /* ── 6. DIFFIE-HELLMAN KEY EXCHANGE (BigInt) ──────────────── */

  const DH_PRIMES = [
    { p: 23n, g: 5n, digits: 2, label: "p = 23, g = 5 (2 digits · toy)" },
    { p: 101n, g: 2n, digits: 3, label: "p = 101, g = 2 (3 digits)" },
    { p: 1009n, g: 11n, digits: 4, label: "p = 1,009, g = 11 (4 digits)" },
    { p: 10007n, g: 5n, digits: 5, label: "p = 10,007, g = 5 (5 digits)" },
    { p: 1000003n, g: 2n, digits: 7, label: "p = 1,000,003, g = 2 (7 digits)" },
    { p: 1000000007n, g: 5n, digits: 10, label: "p = 1,000,000,007, g = 5 (10 digits)" }
  ];

  function toBigIntSafe(v, fallback) {
    try {
      if (typeof v === "bigint") return v;
      const str = String(v).trim().replace(/[^0-9-]/g, "");
      if (!str) return fallback;
      return BigInt(str);
    } catch (_) {
      return fallback;
    }
  }

  /** Fast modular exponentiation (base^exp mod mod) using BigInt square-and-multiply. */
  function modPowBigInt(base, exp, mod) {
    const m = toBigIntSafe(mod, 1n);
    if (m <= 1n) return 0n;
    let b = ((toBigIntSafe(base, 0n) % m) + m) % m;
    let e = toBigIntSafe(exp, 0n);
    if (e < 0n) throw new RangeError("Negative exponent not supported");
    let result = 1n;
    while (e > 0n) {
      if ((e & 1n) === 1n) {
        result = (result * b) % m;
      }
      b = (b * b) % m;
      e >>= 1n;
    }
    return result;
  }

  /**
   * Computes a full Diffie-Hellman key exchange, with optional Eve-in-the-middle (MITM).
   * In MITM mode, Eve sends E = g^e mod p to both Alice and Bob; both see "Connected"
   * while actually establishing two different keys with Eve.
   */
  function dhExchange(params) {
    const p = toBigIntSafe(params.p, 23n);
    const g = toBigIntSafe(params.g, 5n);
    const a = toBigIntSafe(params.a, 4n);
    const b = toBigIntSafe(params.b, 6n);
    const mitm = Boolean(params.mitm);
    const e = toBigIntSafe(params.e !== undefined ? params.e : 5n, 5n);

    const A = modPowBigInt(g, a, p);
    const B = modPowBigInt(g, b, p);

    if (!mitm) {
      const aliceKey = modPowBigInt(B, a, p);
      const bobKey = modPowBigInt(A, b, p);
      return {
        p, g, a, b, A, B,
        mitm: false,
        e: null,
        E: null,
        aliceReceived: B,
        bobReceived: A,
        aliceKey,
        bobKey,
        eveAliceKey: null,
        eveBobKey: null,
        keysMatch: aliceKey === bobKey,
        aliceStatus: "Connected",
        bobStatus: "Connected"
      };
    }

    const E = modPowBigInt(g, e, p);
    const aliceKey = modPowBigInt(E, a, p);
    const bobKey = modPowBigInt(E, b, p);
    const eveAliceKey = modPowBigInt(A, e, p);
    const eveBobKey = modPowBigInt(B, e, p);

    return {
      p, g, a, b, A, B,
      mitm: true,
      e,
      E,
      aliceReceived: E,
      bobReceived: E,
      aliceKey,
      bobKey,
      eveAliceKey,
      eveBobKey,
      keysMatch: aliceKey === bobKey,
      aliceStatus: "Connected",
      bobStatus: "Connected"
    };
  }

  /**
   * Estimates brute-force discrete log time at ratePerSec (default 10^9 tries/s).
   * Accepts either a concrete BigInt prime p or a digit count (e.g., 600 for 2048-bit DH).
   */
  function dhEstimateBruteForceTime(pOrDigits, ratePerSec) {
    const rate = ratePerSec || 1e9;
    const SECONDS_PER_YEAR = 31557600;
    const UNIVERSE_AGE_YEARS = 1.38e10;

    if (typeof pOrDigits === "object" && pOrDigits && pOrDigits.digits) {
      const d = pOrDigits.digits;
      // 10^d tries at 10^9/s => 10^(d - 9) seconds
      const log10Sec = d - Math.log10(rate);
      const log10Years = log10Sec - Math.log10(SECONDS_PER_YEAR);
      const log10Univ = log10Years - Math.log10(UNIVERSE_AGE_YEARS);
      const yrExp = Math.floor(log10Years);
      const yrMant = Math.pow(10, log10Years - yrExp);
      const univExp = Math.floor(log10Univ);
      const univMant = Math.pow(10, log10Univ - univExp);
      return {
        label: `${d}-digit prime (~2048-bit)`,
        secondsText: `~10^${Math.round(log10Sec)} s`,
        humanText: `~${yrMant.toFixed(1)} × 10^${yrExp} years`,
        universeMultiple: `~${univMant.toFixed(1)} × 10^${univExp} × age of universe`
      };
    }

    const pNum = Number(pOrDigits);
    const worstSec = pNum / rate;
    const avgSec = worstSec / 2;

    function fmtSeconds(s) {
      if (s < 1e-6) return `${(s * 1e9).toFixed(1)} ns`;
      if (s < 1e-3) return `${(s * 1e6).toFixed(1)} µs`;
      if (s < 1) return `${(s * 1e3).toFixed(2)} ms`;
      if (s < 60) return `${s.toFixed(2)} s`;
      if (s < 3600) return `${(s / 60).toFixed(1)} min`;
      if (s < 86400) return `${(s / 3600).toFixed(1)} hr`;
      if (s < SECONDS_PER_YEAR) return `${(s / 86400).toFixed(1)} days`;
      return `${(s / SECONDS_PER_YEAR).toExponential(2)} yr`;
    }

    return {
      label: `p = ${String(pOrDigits)}`,
      avgSeconds: avgSec,
      worstSeconds: worstSec,
      secondsText: fmtSeconds(worstSec),
      humanText: `${fmtSeconds(avgSec)} avg · ${fmtSeconds(worstSec)} max`,
      universeMultiple: null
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
    // Vigenere & Kasiski
    VIGENERE_DEFAULT_PASSAGE,
    sanitizeAlpha,
    vigenereStep,
    vigenereTransform,
    findRepeatedGroups,
    splitIntoColumns,
    shiftColumnFrequencies,
    decryptWithColumnShifts,
    // Quantum BB84
    BB84_BASES,
    BB84_STATES,
    BB84_ABORT_THRESHOLD,
    bb84Prepare,
    bb84Measure,
    bb84ExpectedErrorRate,
    bb84StandardError,
    bb84TheoreticalMissProb,
    bb84RunProtocol,
    // Diffie-Hellman
    DH_PRIMES,
    modPowBigInt,
    dhExchange,
    dhEstimateBruteForceTime
  };
});
