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

## 5. Diffie–Hellman Key Exchange (Day 9 — Public Key)

- **Model:** Public prime $p$ and generator $g$. Alice picks private $a$ and sends $A = g^a \bmod p$; Bob picks private $b$ and sends $B = g^b \bmod p$. Both compute $g^{ab} \bmod p$ in $O(\log p)$ multiplications via `BigInt` square-and-multiply.
- **Worked example ($p = 23, g = 5$):**
  - $a = 4 \Rightarrow A = 4$; $b = 6 \Rightarrow B = 8$; shared key $= 8^4 \bmod 23 = 4^6 \bmod 23 = 2$.
  - **Eve in the middle ($e = 5$):** Eve sends $E = 5^5 \bmod 23 = 20$ to both. Alice computes $20^4 \bmod 23 = 12$ and Bob computes $20^6 \bmod 23 = 16$; both see `Connected` while Eve holds both keys.
- **Scale:** At $10^9$ tries/s, a 10-digit prime ($p = 10^9 + 7$) takes ~1 s max, whereas a 600-digit (~2048-bit) prime takes $\sim 3.2 \times 10^{583}$ years ($\sim 2.3 \times 10^{573}$ times the age of the universe).

## 6. Quantum Key Distribution — BB84 (Day 12)

- **Model:** Two conjugate polarization bases: Rectilinear `+` ($0 \mapsto H = 0^\circ$, $1 \mapsto V = 90^\circ$) and Diagonal `×` ($0 \mapsto +45^\circ$, $1 \mapsto -45^\circ$). Eve intercepts independently with probability $f \in [0, 1]$; channel noise flips Bob's bit after Eve acts with probability $n \in [0, 0.1]$.
- **Expected QBER & Uncertainty:** On sifted positions, Eve flips a bit with probability $f/4$ and noise independently flips it with probability $n$, giving:
  $$e = \frac{f}{4} + n - \frac{fn}{2}, \qquad \sigma = \sqrt{\frac{e(1 - e)}{k}}$$
  - Examples: $(f=100\%, n=0) \to 25\%$; $(50\%, 0) \to 12.5\%$; $(100\%, 2\%) \to 26\%$; $(50\%, 2\%) \to 14\%$; $(0, 2\%) \to 2\%$.
  - At $e = 25\%$: $\sigma \approx 4.3\%$ for $k = 100$, and $\sigma \approx 0.87\%$ for $k = 2{,}500$.
- **Verdict & $P(\text{miss})$:** Alice and Bob abort when observed QBER exceeds **11%** (Shor–Preskill bound), tolerating small channel noise. When $n = 0$, the probability that Eve leaves zero errors across $k$ test bits is $P(\text{miss}) = (1 - f/4)^k$.
- **Physical lab caveat:** A single Polaroid film absorbs the orthogonal state (darkness), whereas a real BB84 receiver uses a polarizing beam splitter (PBS) and two single-photon detectors so both bits produce explicit clicks.
