const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Crypto = require("../src/js/crypto.js");

describe("Spartan Scytale", () => {
  it("encodes and decodes a hand-checked classroom example (4 faces)", () => {
    const ct = Crypto.scytaleEncode("ATTACKATDAWN", 4);
    assert.equal(ct, "AAAATCTWTKDN");
    assert.equal(Crypto.scytaleDecode(ct, 4), "ATTACKATDAWN");
  });

  it("roundtrips cleanly across message lengths 1..32 and faces 2..12", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ012345";
    for (let len = 1; len <= 32; len++) {
      const msg = alphabet.slice(0, len);
      for (let faces = 2; faces <= 12; faces++) {
        const ct = Crypto.scytaleEncode(msg, faces);
        const pt = Crypto.scytaleDecode(ct, faces);
        assert.equal(pt, msg, `Failed roundtrip len=${len}, faces=${faces}`);
      }
    }
  });

  it("decodes every built-in Scytale challenge back to its plaintext", () => {
    for (const ch of Crypto.SCYTALE_CHALLENGES) {
      const ct = Crypto.scytaleEncode(ch.plaintext, ch.faces);
      assert.equal(Crypto.scytaleDecode(ct, ch.faces), ch.plaintext);
    }
  });
});

describe("Caesar Cipher", () => {
  it("matches hand-checked ROT3 examples and preserves non-letters", () => {
    assert.equal(Crypto.caesarTransform("Hello, World!", 3, "encode"), "KHOOR, ZRUOG!");
    assert.equal(Crypto.caesarTransform("KHOOR, ZRUOG!", 3, "decode"), "HELLO, WORLD!");
  });

  it("handles negative shifts and wrap-around cleanly", () => {
    assert.equal(Crypto.caesarTransform("XYZ", 3, "encode"), "ABC");
    assert.equal(Crypto.caesarTransform("ABC", 3, "decode"), "XYZ");
    assert.equal(Crypto.caesarTransform("ABC", -3, "encode"), "XYZ");
  });

  it("verifies every built-in Caesar challenge decodes to its exact answer", () => {
    for (const ch of Crypto.CAESAR_CHALLENGES) {
      assert.equal(Crypto.caesarTransform(ch.cipher, ch.shift, "decode"), ch.answer);
      assert.equal(Crypto.caesarTransform(ch.answer, ch.shift, "encode"), ch.cipher);
    }
  });
});

describe("Frequency Analysis", () => {
  it("guarantees bijective 1-to-1 sample alphabets across all 4 languages (no collisions, ASCII only)", () => {
    for (const lang of ["en", "es", "fr", "de"]) {
      const entry = Crypto.SAMPLE_PLAINTEXTS[lang];
      assert.equal(Crypto.validateBijectiveAlphabet(entry.cipherAlphabet), true);
      const sample = Crypto.buildSampleCipher(lang);
      assert.equal(/^[\x20-\x7E]+$/.test(sample.ciphertext), true);
      assert.equal(Crypto.applySubstitution(sample.ciphertext, sample.decodeMap), sample.plaintext);
      assert.equal(Crypto.encodeWithSubstitution(sample.plaintext, sample.decodeMap), sample.ciphertext);
    }
  });

  it("computes accurate letter frequencies and detects duplicate substitutions", () => {
    const { counts, percentages, total } = Crypto.computeLetterFrequencies("AAAB!");
    assert.equal(total, 4);
    assert.equal(counts.A, 3);
    assert.equal(percentages.A, 75);
    assert.equal(percentages.B, 25);
    assert.deepEqual(Crypto.findDuplicateSubstitutions({ X: "E", Y: "E", Z: "T" }), { E: ["X", "Y"] });
  });

  it("computes top bigrams and double letters", () => {
    const { bigrams, doubles } = Crypto.computeBigrams("THE THAT THEN LETTER TREE");
    assert.equal(bigrams[0].pair, "TH");
    assert.equal(bigrams[0].count, 3);
    assert.ok(doubles.some((d) => d.pair === "TT" && d.count === 1));
    assert.ok(doubles.some((d) => d.pair === "EE" && d.count === 1));
  });
});

describe("Vigenere Cipher & Kasiski Examination", () => {
  it("ships a 200+ letter default passage for the frequency section", () => {
    assert.ok(Crypto.sanitizeAlpha(Crypto.VIGENERE_DEFAULT_PASSAGE).length >= 200);
  });

  it("matches hand-checked Tabula Recta example (HELLO + KEY -> RIJVS)", () => {
    assert.equal(Crypto.vigenereTransform("HELLO", "KEY", "encode"), "RIJVS");
    assert.equal(Crypto.vigenereTransform("RIJVS", "KEY", "decode"), "HELLO");
  });

  it("returns exact Tabula Recta coordinates for encode and decode", () => {
    const enc = Crypto.vigenereStep("H", "K", "encode");
    assert.equal(enc.row, 10);
    assert.equal(enc.col, 7);
    assert.equal(enc.outputChar, "R");
    const dec = Crypto.vigenereStep("R", "K", "decode");
    assert.equal(dec.row, 10);
    assert.equal(dec.col, 7);
    assert.equal(dec.outputChar, "H");
  });

  it("finds Kasiski repeats at distances 135, 9, and 30 and recovers keyword SPY via column shifts", () => {
    // Construct a synthetic 200+ letter plaintext encrypted with SPY (len 3)
    // embedding repeated 4-letter motifs at exact separations 9, 30, and 135
    const filler = (n, start) => {
      const pool = "BCDFGHJKLMNPQRUVWXZ";
      let out = "";
      for (let i = 0; i < n; i++) out += pool[(start + i * 7) % pool.length];
      return out;
    };
    // Place "THAT" at 0 and 9 (dist 9), "CODE" at 21 and 51 (dist 30), "TEST" at 60 and 195 (dist 135)
    let pt = "";
    pt += "THAT";                // 0..3
    pt += filler(5, 1);          // 4..8
    pt += "THAT";                // 9..12  (distance 9)
    pt += filler(8, 3);          // 13..20
    pt += "CODE";                // 21..24
    pt += filler(26, 5);         // 25..50
    pt += "CODE";                // 51..54 (distance 30)
    pt += filler(5, 9);          // 55..59
    pt += "TEST";                // 60..63
    pt += filler(131, 11);       // 64..194
    pt += "TEST";                // 195..198 (distance 135)
    pt += filler(10, 2);         // 199..208

    const ct = Crypto.vigenereTransform(pt, "SPY", "encode");
    const repeats = Crypto.findRepeatedGroups(ct, 4);
    const allDistances = repeats.flatMap((r) => r.distances);

    assert.ok(allDistances.includes(9), `Expected distance 9 in ${JSON.stringify(allDistances)}`);
    assert.ok(allDistances.includes(30), `Expected distance 30 in ${JSON.stringify(allDistances)}`);
    assert.ok(allDistances.includes(135), `Expected distance 135 in ${JSON.stringify(allDistances)}`);

    // Key length 3 divides 135, 9, and 30
    assert.equal(135 % 3, 0);
    assert.equal(9 % 3, 0);
    assert.equal(30 % 3, 0);

    // Column shifts for S(18), P(15), Y(24) recover exact plaintext
    const decoded = Crypto.decryptWithColumnShifts(ct, [18, 15, 24]);
    assert.equal(decoded.keyword, "SPY");
    assert.equal(decoded.plaintext, pt);
  });
});

describe("Quantum Key Distribution (BB84) with partial Eve and channel noise", () => {
  it("matches exact expected QBER e = f/4 + n - fn/2 across all spec test values", () => {
    const cases = [
      { f: 1.0, n: 0.0, expected: 0.25 },
      { f: 0.5, n: 0.0, expected: 0.125 },
      { f: 1.0, n: 0.02, expected: 0.26 },
      { f: 0.5, n: 0.02, expected: 0.14 },
      { f: 0.0, n: 0.02, expected: 0.02 }
    ];
    for (const c of cases) {
      const got = Crypto.bb84ExpectedErrorRate(c.f, c.n);
      assert.ok(
        Math.abs(got - c.expected) < 1e-12,
        `f=${c.f}, n=${c.n}: expected ${c.expected}, got ${got}`
      );
    }
  });

  it("matches exact binomial standard error sqrt(e(1-e)/k) at e=25% for k=100 (4.3%) and k=2500 (0.87%)", () => {
    const se100 = Crypto.bb84StandardError(0.25, 100);
    const se2500 = Crypto.bb84StandardError(0.25, 2500);
    assert.ok(Math.abs(se100 * 100 - 4.330127) < 0.05);
    assert.ok(Math.abs(se2500 * 100 - 0.866025) < 0.01);
  });

  it("returns P(miss) = (1 - f/4)^k only when n = 0, and null when n > 0", () => {
    let seed = 7;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const rNoNoise = Crypto.bb84RunProtocol({ length: 40, eveRate: 0.5, noiseRate: 0, rng });
    assert.ok(rNoNoise.missProbabilityTest !== null);
    assert.ok(
      Math.abs(rNoNoise.missProbabilityTest - Math.pow(1 - 0.125, rNoNoise.testCount)) < 1e-12
    );

    const rWithNoise = Crypto.bb84RunProtocol({ length: 40, eveRate: 0.5, noiseRate: 0.02, rng });
    assert.equal(rWithNoise.missProbabilityTest, null);
  });

  it("empirically converges to e = f/4 + n - fn/2 at N = 10,000 and aborts strictly above 11%", () => {
    let seed = 2026;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    // f = 50%, n = 2% -> expected 14% (> 11% -> aborted)
    const r1 = Crypto.bb84RunProtocol({ length: 10000, eveRate: 0.5, noiseRate: 0.02, rng });
    assert.equal(r1.detailed, false);
    assert.ok(Math.abs(r1.qberTest - 14.0) < 2.0, `Expected ~14%, got ${r1.qberTest.toFixed(2)}%`);
    assert.equal(r1.aborted, true);

    // f = 0%, n = 2% -> expected 2% (<= 11% -> NOT aborted!)
    const r2 = Crypto.bb84RunProtocol({ length: 10000, eveRate: 0.0, noiseRate: 0.02, rng });
    assert.ok(Math.abs(r2.qberTest - 2.0) < 1.0, `Expected ~2%, got ${r2.qberTest.toFixed(2)}%`);
    assert.equal(r2.aborted, false);
  });
});

describe("Diffie-Hellman Key Exchange (BigInt)", () => {
  it("computes standard exchange for p=23, g=5, a=4, b=6 -> A=4, B=8, shared key=2", () => {
    const res = Crypto.dhExchange({ p: 23n, g: 5n, a: 4n, b: 6n, mitm: false });
    assert.equal(res.A, 4n);
    assert.equal(res.B, 8n);
    assert.equal(res.aliceKey, 2n);
    assert.equal(res.bobKey, 2n);
    assert.equal(res.keysMatch, true);
    assert.equal(res.aliceStatus, "Connected");
    assert.equal(res.bobStatus, "Connected");
  });

  it("computes Eve-in-the-middle for p=23, g=5, a=4, b=6, e=5 -> E=20, Alice key=12, Bob key=16", () => {
    const res = Crypto.dhExchange({ p: 23n, g: 5n, a: 4n, b: 6n, mitm: true, e: 5n });
    assert.equal(res.E, 20n);
    assert.equal(res.aliceKey, 12n);
    assert.equal(res.bobKey, 16n);
    assert.equal(res.eveAliceKey, 12n);
    assert.equal(res.eveBobKey, 16n);
    assert.equal(res.keysMatch, false);
    assert.equal(res.aliceStatus, "Connected");
    assert.equal(res.bobStatus, "Connected");
  });

  it("handles large 10-digit prime p=1000000007, g=5 accurately with BigInt square-and-multiply", () => {
    const res = Crypto.dhExchange({ p: 1000000007n, g: 5n, a: 123456789n, b: 987654321n, mitm: false });
    assert.equal(res.aliceKey, res.bobKey);
    assert.ok(res.aliceKey >= 0n && res.aliceKey < 1000000007n);
  });

  it("estimates brute-force scale including a 600-digit prime at 10^9 tries/s", () => {
    const est600 = Crypto.dhEstimateBruteForceTime({ digits: 600 }, 1e9);
    assert.ok(est600.humanText.includes("10^583"));
    const est10 = Crypto.dhEstimateBruteForceTime(1000000007n, 1e9);
    assert.ok(Math.abs(est10.worstSeconds - 1.0) < 0.01);
  });
});
