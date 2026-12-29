/* ============================================================
   sims/diffie-hellman/app.js — Diffie-Hellman Key Exchange UI
   Uses BigInt square-and-multiply (CryptoEngine), Web Worker
   brute-force attack (Blob URL for file:// + HTTPS support),
   600-digit scale table, and Eve-in-the-middle mode.
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const PRIMES = Crypto.DH_PRIMES;

  const state = {
    primeIndex: 0,
    a: 4n,
    b: 6n,
    mitm: false,
    e: 5n,
    worker: null,
    workerBlobUrl: null,
    attackRunning: false
  };

  const el = {
    primeSelect: document.getElementById("primeSelect"),
    randomSecretsBtn: document.getElementById("randomSecretsBtn"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),
    aliceSecretInput: document.getElementById("aliceSecretInput"),
    aliceStatus: document.getElementById("aliceStatus"),
    alicePubFormula: document.getElementById("alicePubFormula"),
    alicePubValue: document.getElementById("alicePubValue"),
    aliceRecvLine: document.getElementById("aliceRecvLine"),
    aliceKeyCard: document.getElementById("aliceKeyCard"),
    aliceKeyFormula: document.getElementById("aliceKeyFormula"),
    aliceKeyValue: document.getElementById("aliceKeyValue"),
    bobSecretInput: document.getElementById("bobSecretInput"),
    bobStatus: document.getElementById("bobStatus"),
    bobPubFormula: document.getElementById("bobPubFormula"),
    bobPubValue: document.getElementById("bobPubValue"),
    bobRecvLine: document.getElementById("bobRecvLine"),
    bobKeyCard: document.getElementById("bobKeyCard"),
    bobKeyFormula: document.getElementById("bobKeyFormula"),
    bobKeyValue: document.getElementById("bobKeyValue"),
    eveModeBadge: document.getElementById("eveModeBadge"),
    eveP: document.getElementById("eveP"),
    eveG: document.getElementById("eveG"),
    eveA: document.getElementById("eveA"),
    eveB: document.getElementById("eveB"),
    attackStartBtn: document.getElementById("attackStartBtn"),
    attackStopBtn: document.getElementById("attackStopBtn"),
    workerReadout: document.getElementById("workerReadout"),
    mitmToggle: document.getElementById("mitmToggle"),
    mitmControls: document.getElementById("mitmControls"),
    eveSecretInput: document.getElementById("eveSecretInput"),
    evePubE: document.getElementById("evePubE"),
    eveAliceKeyVal: document.getElementById("eveAliceKeyVal"),
    eveBobKeyVal: document.getElementById("eveBobKeyVal"),
    scaleTableBody: document.getElementById("scaleTableBody")
  };

  function currentPrime() {
    return PRIMES[state.primeIndex] || PRIMES[0];
  }

  function clampSecret(raw, p) {
    let val = 1n;
    try {
      const cleaned = String(raw || "").trim().replace(/[^0-9]/g, "");
      val = cleaned ? BigInt(cleaned) : 1n;
    } catch (_) {
      val = 1n;
    }
    const maxS = p - 2n;
    if (val < 1n) val = 1n;
    if (val > maxS) val = maxS;
    return val;
  }

  function randomBigIntBetween(minVal, maxVal) {
    const span = maxVal - minVal + 1n;
    const rand = BigInt(Math.floor(Math.random() * Number(span < 1000000000n ? span : 1000000000n)));
    return minVal + (rand % span);
  }

  function populatePrimeSelect() {
    el.primeSelect.innerHTML = "";
    PRIMES.forEach((item, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = item.label;
      el.primeSelect.appendChild(opt);
    });
  }

  function renderScaleTable() {
    const activeP = currentPrime().p;
    const rows = PRIMES.map((item) => {
      const est = Crypto.dhEstimateBruteForceTime(item.p, 1e9);
      const steps = Math.max(2, Math.ceil(Math.log2(Number(item.p))));
      const isCur = item.p === activeP;
      return `<tr class="${isCur ? "active-prime" : ""}">
        <td class="mono">p = ${item.p.toLocaleString()} (g = ${item.g})</td>
        <td class="mono">${item.digits}</td>
        <td class="mono">~${steps} multiplications</td>
        <td class="mono">${est.humanText}</td>
      </tr>`;
    });

    const est600 = Crypto.dhEstimateBruteForceTime({ digits: 600 }, 1e9);
    rows.push(`<tr class="prime-600">
      <td class="mono">600-digit prime (~2048-bit DH)</td>
      <td class="mono">600</td>
      <td class="mono">~2,048 multiplications (&lt; 1 ms)</td>
      <td class="mono">${est600.humanText} (${est600.universeMultiple})</td>
    </tr>`);

    el.scaleTableBody.innerHTML = rows.join("");
  }

  function stopAttack(message) {
    if (state.worker) {
      state.worker.terminate();
      state.worker = null;
    }
    if (state.workerBlobUrl) {
      URL.revokeObjectURL(state.workerBlobUrl);
      state.workerBlobUrl = null;
    }
    state.attackRunning = false;
    el.attackStartBtn.disabled = false;
    el.attackStopBtn.disabled = true;
    if (message) {
      el.workerReadout.classList.remove("cracked");
      el.workerReadout.textContent = message;
    }
  }

  function updateExchange() {
    stopAttack("Parameters changed — press Start to run Eve's brute-force attack.");

    const { p, g } = currentPrime();
    state.a = clampSecret(el.aliceSecretInput.value, p);
    state.b = clampSecret(el.bobSecretInput.value, p);
    state.e = clampSecret(el.eveSecretInput.value, p);

    el.aliceSecretInput.max = String(p - 2n);
    el.bobSecretInput.max = String(p - 2n);
    el.eveSecretInput.max = String(p - 2n);
    el.aliceSecretInput.value = String(state.a);
    el.bobSecretInput.value = String(state.b);
    el.eveSecretInput.value = String(state.e);

    const res = Crypto.dhExchange({
      p,
      g,
      a: state.a,
      b: state.b,
      mitm: state.mitm,
      e: state.e
    });

    // Alice panel
    el.aliceStatus.textContent = res.aliceStatus;
    el.alicePubFormula.textContent = `A = ${g}^${res.a} mod ${p}`;
    el.alicePubValue.textContent = String(res.A);
    el.aliceRecvLine.textContent = state.mitm
      ? `Received ${res.aliceReceived} (believes it is B)`
      : `Received B = ${res.aliceReceived}`;
    el.aliceKeyFormula.textContent = `K_A = ${res.aliceReceived}^${res.a} mod ${p}`;
    el.aliceKeyValue.textContent = String(res.aliceKey);
    el.aliceKeyCard.classList.toggle("mitm-diverged", state.mitm && !res.keysMatch);

    // Bob panel
    el.bobStatus.textContent = res.bobStatus;
    el.bobPubFormula.textContent = `B = ${g}^${res.b} mod ${p}`;
    el.bobPubValue.textContent = String(res.B);
    el.bobRecvLine.textContent = state.mitm
      ? `Received ${res.bobReceived} (believes it is A)`
      : `Received A = ${res.bobReceived}`;
    el.bobKeyFormula.textContent = `K_B = ${res.bobReceived}^${res.b} mod ${p}`;
    el.bobKeyValue.textContent = String(res.bobKey);
    el.bobKeyCard.classList.toggle("mitm-diverged", state.mitm && !res.keysMatch);

    // Eve panel (ONLY p, g, A, B — never a or b)
    el.eveP.textContent = String(p);
    el.eveG.textContent = String(g);
    el.eveA.textContent = String(res.A);
    el.eveB.textContent = String(res.B);

    el.eveModeBadge.textContent = state.mitm ? "Active MITM!" : "Passive Listener";
    el.eveModeBadge.classList.toggle("active-mitm", state.mitm);
    el.mitmControls.classList.toggle("hidden", !state.mitm);
    if (state.mitm) {
      el.evePubE.textContent = String(res.E);
      el.eveAliceKeyVal.textContent = String(res.eveAliceKey);
      el.eveBobKeyVal.textContent = String(res.eveBobKey);
    }

    renderScaleTable();
  }

  /* ── Web Worker Brute-Force Attack (Blob URL for file:// + HTTPS) ── */
  const WORKER_SOURCE = `
    function modPow(base, exp, mod) {
      let b = ((base % mod) + mod) % mod;
      let e = exp;
      let res = 1n;
      while (e > 0n) {
        if ((e & 1n) === 1n) res = (res * b) % mod;
        b = (b * b) % mod;
        e >>= 1n;
      }
      return res;
    }

    self.onmessage = function (ev) {
      const p = BigInt(ev.data.p);
      const g = BigInt(ev.data.g);
      const targetA = BigInt(ev.data.A);
      const B = BigInt(ev.data.B);

      const t0 = performance.now();
      let cur = 1n;
      const limit = p - 1n;
      const REPORT_STEP = 25000n;

      for (let x = 1n; x <= limit; x++) {
        cur = (cur * g) % p;
        if (cur === targetA) {
          const elapsedMs = performance.now() - t0;
          const crackedKey = modPow(B, x, p);
          self.postMessage({
            type: "found",
            x: x.toString(),
            crackedKey: crackedKey.toString(),
            elapsedMs
          });
          return;
        }
        if (x % REPORT_STEP === 0n) {
          self.postMessage({
            type: "progress",
            x: x.toString(),
            elapsedMs: performance.now() - t0
          });
        }
      }
      self.postMessage({ type: "not_found", elapsedMs: performance.now() - t0 });
    };
  `;

  function startAttack() {
    stopAttack();
    const { p, g } = currentPrime();
    const res = Crypto.dhExchange({ p, g, a: state.a, b: state.b, mitm: false });

    state.attackRunning = true;
    el.attackStartBtn.disabled = true;
    el.attackStopBtn.disabled = false;
    el.workerReadout.classList.remove("cracked");
    el.workerReadout.textContent = "Launching Web Worker: testing x = 1, 2, 3…";

    try {
      const blob = new Blob([WORKER_SOURCE], { type: "application/javascript" });
      state.workerBlobUrl = URL.createObjectURL(blob);
      const worker = new Worker(state.workerBlobUrl);
      state.worker = worker;

      worker.onmessage = (ev) => {
        const d = ev.data;
        if (d.type === "progress") {
          const tries = Number(d.x);
          const sec = Math.max(0.001, d.elapsedMs / 1000);
          const rate = Math.round(tries / sec);
          el.workerReadout.textContent =
            `Searching… tested x = ${tries.toLocaleString()} (${sec.toFixed(2)} s · ${rate.toLocaleString()} tries/s)`;
        } else if (d.type === "found") {
          const sec = (d.elapsedMs / 1000).toFixed(3);
          el.workerReadout.classList.add("cracked");
          el.workerReadout.textContent =
            `CRACKED in ${sec} s after ${BigInt(d.x).toLocaleString()} tries! Found a = ${d.x} → Shared Key = B^a mod p = ${d.crackedKey}`;
          stopAttack();
        } else if (d.type === "not_found") {
          el.workerReadout.textContent = "Exhausted range without match.";
          stopAttack();
        }
      };

      worker.onerror = (err) => {
        stopAttack(`Worker error: ${err.message}`);
      };

      worker.postMessage({
        p: p.toString(),
        g: g.toString(),
        A: res.A.toString(),
        B: res.B.toString()
      });
    } catch (err) {
      stopAttack(`Could not start Web Worker: ${err.message}`);
    }
  }

  /* ── Events ──────────────────────────────────────────────── */
  el.primeSelect.addEventListener("change", () => {
    state.primeIndex = parseInt(el.primeSelect.value, 10) || 0;
    const { p } = currentPrime();
    if (p === 23n) {
      el.aliceSecretInput.value = "4";
      el.bobSecretInput.value = "6";
      el.eveSecretInput.value = "5";
    } else {
      el.aliceSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
      el.bobSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
      el.eveSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
    }
    updateExchange();
  });

  el.aliceSecretInput.addEventListener("change", updateExchange);
  el.bobSecretInput.addEventListener("change", updateExchange);
  el.eveSecretInput.addEventListener("change", updateExchange);

  el.mitmToggle.addEventListener("change", () => {
    state.mitm = el.mitmToggle.checked;
    updateExchange();
  });

  el.randomSecretsBtn.addEventListener("click", () => {
    const { p } = currentPrime();
    el.aliceSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
    el.bobSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
    el.eveSecretInput.value = String(randomBigIntBetween(2n, p - 2n));
    updateExchange();
  });

  el.resetDemoBtn.addEventListener("click", () => {
    state.primeIndex = 0;
    state.mitm = false;
    el.primeSelect.value = "0";
    el.mitmToggle.checked = false;
    el.aliceSecretInput.value = "4";
    el.bobSecretInput.value = "6";
    el.eveSecretInput.value = "5";
    updateExchange();
  });

  el.attackStartBtn.addEventListener("click", startAttack);
  el.attackStopBtn.addEventListener("click", () => stopAttack("Attack stopped by user."));

  populatePrimeSelect();
  updateExchange();
})();
