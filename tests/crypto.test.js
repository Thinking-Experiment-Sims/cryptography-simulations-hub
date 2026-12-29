const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Crypto = require("../src/js/crypto.js");

describe("Spartan Scytale", () => {
  it("encodes and decodes a hand-checked classroom example (4 faces)", () => {
    // Message: "ATTACKATDAWN" (12 chars), 4 faces -> 3 cols:
    // Row 0: A T T
    // Row 1: A C K
    // Row 2: A T D
    // Row 3: A W N
    // Column-major read: AAAA TCTW TKDN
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
      assert.equal(
        Crypto.caesarTransform(ch.cipher, ch.shift, "decode"),
        ch.answer,
        `Challenge failed: ${ch.cipher} with shift ${ch.shift}`
      );
      assert.equal(
        Crypto.caesarTransform(ch.answer, ch.shift, "encode"),
        ch.cipher
      );
    }
  });
});

describe("Frequency Analysis", () => {
  it("guarantees bijective 1-to-1 sample alphabets across all 4 languages (no collisions, ASCII only)", () => {
    for (const lang of ["en", "es", "fr", "de"]) {
      const entry = Crypto.SAMPLE_PLAINTEXTS[lang];
      assert.equal(
        Crypto.validateBijectiveAlphabet(entry.cipherAlphabet),
        true,
        `Non-bijective alphabet for ${lang}`
      );
      const sample = Crypto.buildSampleCipher(lang);
      assert.equal(/^[\x20-\x7E]+$/.test(sample.ciphertext), true, `Non-ASCII char in ${lang} sample`);
      // Decoding with decodeMap must recover exact plaintext
      const recovered = Crypto.applySubstitution(sample.ciphertext, sample.decodeMap);
      assert.equal(recovered, sample.plaintext, `Sample roundtrip failed for ${lang}`);
      // Encoding plaintext back with decodeMap's inverse must recover exact ciphertext
      assert.equal(Crypto.encodeWithSubstitution(sample.plaintext, sample.decodeMap), sample.ciphertext);
    }
  });

  it("computes accurate letter frequencies and detects duplicate substitutions", () => {
    const { counts, percentages, total } = Crypto.computeLetterFrequencies("AAAB!");
    assert.equal(total, 4);
    assert.equal(counts.A, 3);
    assert.equal(percentages.A, 75);
    assert.equal(percentages.B, 25);

    const dups = Crypto.findDuplicateSubstitutions({ X: "E", Y: "E", Z: "T" });
    assert.deepEqual(dups, { E: ["X", "Y"] });
  });

  it("computes top bigrams and double letters", () => {
    const { bigrams, doubles } = Crypto.computeBigrams("THE THAT THEN LETTER TREE");
    assert.equal(bigrams[0].pair, "TH");
    assert.equal(bigrams[0].count, 3);
    assert.ok(doubles.some((d) => d.pair === "TT" && d.count === 1));
    assert.ok(doubles.some((d) => d.pair === "EE" && d.count === 1));
  });
});

describe("Vigenere Cipher", () => {
  it("matches hand-checked Tabula Recta example (HELLO + KEY -> RIJVS)", () => {
    assert.equal(Crypto.vigenereTransform("HELLO", "KEY", "encode"), "RIJVS");
    assert.equal(Crypto.vigenereTransform("RIJVS", "KEY", "decode"), "HELLO");
  });

  it("roundtrips arbitrary text ignoring punctuation and case", () => {
    const msg = "Attack at Dawn! 2026";
    const ct = Crypto.vigenereTransform(msg, "SPARTA", "encode");
    assert.equal(Crypto.vigenereTransform(ct, "SPARTA", "decode"), "ATTACKATDAWN");
  });

  it("returns exact Tabula Recta coordinates for encode and decode", () => {
    // Plain H(7) + Key K(10) = R(17), row=10, col=7
    const enc = Crypto.vigenereStep("H", "K", "encode");
    assert.equal(enc.row, 10);
    assert.equal(enc.col, 7);
    assert.equal(enc.outputChar, "R");
    // Decode R(17) with Key K(10) -> Plain H(7), found at row=10, col=7
    const dec = Crypto.vigenereStep("R", "K", "decode");
    assert.equal(dec.row, 10);
    assert.equal(dec.col, 7);
    assert.equal(dec.outputChar, "H");
  });
});

describe("Quantum Key Distribution (BB84)", () => {
  it("produces 0% QBER whenever Eve is absent", () => {
    // Deterministic seeded PRNG (LCG)
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let trial = 0; trial < 20; trial++) {
      const res = Crypto.bb84RunProtocol({ length: 32, evePresent: false, rng });
      assert.equal(res.totalErrors, 0);
      assert.equal(res.qberAll, 0);
    }
  });

  it("converges near 25% QBER when Eve intercepts and resends every photon", () => {
    let seed = 1337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    let siftedTotal = 0;
    let errorTotal = 0;
    for (let trial = 0; trial < 200; trial++) {
      const res = Crypto.bb84RunProtocol({ length: 40, evePresent: true, rng });
      siftedTotal += res.totalSifted;
      errorTotal += res.totalErrors;
    }
    const empiricalQber = errorTotal / siftedTotal;
    assert.ok(
      empiricalQber > 0.22 && empiricalQber < 0.28,
      `Expected QBER near 0.25, got ${empiricalQber.toFixed(4)}`
    );
  });

  it("computes theoretical miss probability (3/4)^k accurately", () => {
    assert.equal(Crypto.bb84TheoreticalMissProb(0), 1);
    assert.equal(Crypto.bb84TheoreticalMissProb(1), 0.75);
    assert.ok(Math.abs(Crypto.bb84TheoreticalMissProb(6) - Math.pow(0.75, 6)) < 1e-12);
  });
});
