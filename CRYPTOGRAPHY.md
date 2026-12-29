# CRYPTOGRAPHY.md — Models, Worked Examples & Misconceptions

Teacher-facing reference for the five simulations in **Introduction to Cryptography** (`src/js/crypto.js`).

---

## 1. Spartan Scytale (Day 2 — Transposition)

- **Model:** Given message length $L$ and $n$ rod faces, the grid has $c = \lceil L / n \rceil$ columns. Encoding writes row-major (left-to-right along face $0, 1, \dots, n-1$) and reads column-major (down each wrapped turn). Decoding reconstructs the exact row lengths and fills column-major before reading row-major.
- **Worked example:** `ATTACKATDAWN` ($L = 12$, $n = 4$, $c = 3$) → rows `ATT / ACK / ATD / AWN` → unwrapped strip `AAAATCTWTKDN`.
- **Common misconception:** Students often expect scrambled text to have *changed* letters. Emphasize that every letter's count is invariant under transposition.

## 2. Caesar Wheel (Day 3 — Shift Substitution)

- **Model:** Map $A = 0, \dots, Z = 25$. For shift key $k \in \{0, \dots, 25\}$:
  - Encrypt: $E_k(x) = (x + k) \bmod 26$
  - Decrypt: $D_k(y) = (y - k + 26) \bmod 26$
- **Wheel convention:** Outer ring = **Plaintext** (fixed); Inner ring = **Ciphertext** (rotated counterclockwise by $k$ steps so Outer `A` aligns with Inner letter at index $k$).
- **Worked example:** `HELLO WORLD` with $k = 3$ → `KHOOR ZRUOG`; `STAY SHARP` with $k = 6$ → `YZGE YNGXV`.
- **Common misconception:** Confusing the small keyspace ($25$ non-zero keys) with security—students discover in Guided Discovery #3 that sweeping $k = 1 \dots 25$ breaks any Caesar ciphertext in seconds.

## 3. Frequency Analysis (Day 4 — The Pivot: Becoming Attackers)

- **Model:** Any monoalphabetic substitution is a **bijection** (1-to-1 permutation) on $\{A, \dots, Z\}$. All four built-in language samples (English, Spanish, French, German) are generated programmatically from validated bijective permutations so collisions are impossible.
- **Common misconceptions:**
  1. *"The tallest bar in a short ciphertext must be `E`."* — On short texts (< 100 letters), sampling variance frequently swaps ranks among `E, T, A, O, I, N`.
  2. *Mapping two different ciphertext letters to the same plaintext letter.* — The UI flags duplicate mappings in red/amber so students enforce 1-to-1 consistency.

## 4. Vigenère Cipher (Day 5 — Polyalphabetic Substitution)

- **Model:** Repeating keyword $K$ of period $m$ shifts letter $i$ by $K_{i \bmod m}$:
  - Encrypt: $C_i = (P_i + K_{i \bmod m}) \bmod 26$
  - Decrypt: $P_i = (C_i - K_{i \bmod m} + 26) \bmod 26$
- **Worked example:** Plaintext `HELLO`, Keyword `KEY` → `H+K=R`, `E+E=I`, `L+Y=J`, `L+K=V`, `O+E=S` → `RIJVS`.
- **Pedagogical bridge (Day 4 → Day 5):** The live Ciphertext Letter Frequency chart shows the tallest frequency spike dropping from ~13% (1-letter Caesar key) toward uniform (~3.8%) as keyword length grows.

## 5. Quantum Key Distribution — BB84 (Days 9 & 12)

- **Model:** Two conjugate polarization bases: Rectilinear `+` ($0 \mapsto H = 0^\circ$, $1 \mapsto V = 90^\circ$) and Diagonal `×` ($0 \mapsto +45^\circ$, $1 \mapsto -45^\circ$). Measuring in the matching basis recovers the prepared state deterministically; measuring in the opposite basis collapses the state uniformly (50/50) into the new basis.
- **Eve's QBER signature:** On sifted positions (where Alice and Bob chose the same basis), an intercept-resend Eve chose the wrong basis with probability $1/2$, and Bob then obtains the wrong bit with probability $1/2$, giving an expected Quantum Bit Error Rate of $0.5 \times 0.5 = 25\%$.
- **Public test subset vs. secret key:** Alice and Bob sacrifice a subset of $k$ sifted bits publicly to estimate QBER and keep only the remaining unannounced bits as their shared key. The probability that Eve escapes detection on all $k$ test bits is $(3/4)^k$ (e.g., $\approx 17.8\%$ for $k = 6$, vs. $< 0.3\%$ for $k = 20$).
- **Physical lab caveat:** A single Polaroid film absorbs the orthogonal state (darkness), whereas a real BB84 receiver uses a polarizing beam splitter (PBS) and two single-photon detectors so both bits produce explicit clicks.
