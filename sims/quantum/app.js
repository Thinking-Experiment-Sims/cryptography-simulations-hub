/* ============================================================
   sims/quantum/app.js — BB84 Quantum Key Distribution Lab UI
   Uses CryptoEngine (../../src/js/crypto.js) & TTETheme
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;

  const state = {
    lastRun: null,
    trials: []
  };

  const el = {
    lengthSlider: document.getElementById("lengthSlider"),
    lengthVal: document.getElementById("lengthVal"),
    eveToggle: document.getElementById("eveToggle"),
    runBtn: document.getElementById("runBtn"),
    recordBtn: document.getElementById("recordBtn"),
    batchBtn: document.getElementById("batchBtn"),
    resetBtn: document.getElementById("resetBtn"),
    securityStatus: document.getElementById("securityStatus"),
    simContainer: document.getElementById("simContainer"),
    metricSifted: document.getElementById("metricSifted"),
    metricQber: document.getElementById("metricQber"),
    metricMissProb: document.getElementById("metricMissProb"),
    testBitsDisplay: document.getElementById("testBitsDisplay"),
    secretKeyDisplay: document.getElementById("secretKeyDisplay"),
    batchSummary: document.getElementById("batchSummary"),
    trialTableBody: document.getElementById("trialTableBody"),
    clearTableBtn: document.getElementById("clearTableBtn")
  };

  function basisBadge(basis) {
    const isDiag = basis === "x";
    return `<span class="basis-chip${isDiag ? " diag" : ""}" title="${isDiag ? "Diagonal basis (×)" : "Rectilinear basis (+)"}">${isDiag ? "✕" : "+"}</span>`;
  }

  function renderTrack(res) {
    let html = '<div class="track-table">';

    // Index header
    html += `<div class="track-row"><div class="track-label"><strong>Photon #</strong><span>Sequence</span></div>`;
    for (let i = 0; i < res.length; i++) {
      html += `<div class="track-cell"><span class="bit-sub">#${i + 1}</span></div>`;
    }
    html += `</div>`;

    // Row 1: Alice
    html += `<div class="track-row"><div class="track-label"><strong>Alice</strong><span>Prepares</span></div>`;
    res.alice.forEach((a) => {
      html += `<div class="track-cell">
        <span class="bit-sub">Bit ${a.bit}</span>
        ${basisBadge(a.basis)}
        <span class="photon-badge" title="${a.state.name}">${a.state.symbol}</span>
      </div>`;
    });
    html += `</div>`;

    // Row 2: Eve (if present)
    if (res.evePresent) {
      html += `<div class="track-row eve-row"><div class="track-label"><strong>Eve</strong><span>Intercepts</span></div>`;
      res.eve.forEach((e) => {
        html += `<div class="track-cell">
          ${basisBadge(e.basis)}
          <span class="photon-badge">${e.measuredState.symbol}</span>
          ${e.disturbed ? '<span class="disturbed-pill">Disturbed</span>' : '<span class="bit-sub">Lucky</span>'}
        </div>`;
      });
      html += `</div>`;
    }

    // Row 3: Bob
    html += `<div class="track-row"><div class="track-label"><strong>Bob</strong><span>Measures</span></div>`;
    res.bob.forEach((b) => {
      html += `<div class="track-cell">
        ${basisBadge(b.basis)}
        <span class="photon-badge">${b.resultState.symbol}</span>
        <span class="bit-sub">Got ${b.resultBit}</span>
      </div>`;
    });
    html += `</div>`;

    // Row 4: Public Sifting
    html += `<div class="track-row"><div class="track-label"><strong>Sifting</strong><span>Basis check</span></div>`;
    res.sifted.forEach((s, i) => {
      const aB = res.alice[i].basis === "x" ? "✕" : "+";
      const bB = res.bob[i].basis === "x" ? "✕" : "+";
      html += `<div class="track-cell">${
        s.kept
          ? '<span class="sift-match">MATCH</span>'
          : `<span class="sift-miss">${aB} ≠ ${bB}</span>`
      }</div>`;
    });
    html += `</div>`;

    // Row 5: Test vs. Secret Key
    html += `<div class="track-row"><div class="track-label"><strong>Outcome</strong><span>Test / Key</span></div>`;
    res.sifted.forEach((s) => {
      if (!s.kept) {
        html += `<div class="track-cell"><span class="sift-miss">·</span></div>`;
      } else {
        const cls = s.isError ? "is-error" : s.role === "test" ? "is-test" : "";
        const tag = s.isError ? "ERR" : s.role === "test" ? "TEST" : "KEY";
        html += `<div class="track-cell">
          <span class="key-bit-box ${cls}" title="Alice=${s.aliceBit}, Bob=${s.bobBit}">${s.bobBit}</span>
          <span class="role-mini">${tag}</span>
        </div>`;
      }
    });
    html += `</div></div>`;

    el.simContainer.innerHTML = html;
  }

  function formatBitStream(entries) {
    if (entries.length === 0) return '<span class="hint">None</span>';
    return entries
      .map((e) => (e.isError ? `<span class="err-bit" title="Mismatch: Alice=${e.aliceBit}, Bob=${e.bobBit}">${e.bobBit}</span>` : String(e.bobBit)))
      .join("");
  }

  function updateMetrics(res) {
    el.metricSifted.textContent = `${res.totalSifted} / ${res.length} (${Math.round((res.totalSifted / res.length) * 100)}%)`;
    el.metricQber.textContent = res.testCount > 0
      ? `${res.qberTest.toFixed(1)}% (${res.testErrors}/${res.testCount})`
      : "N/A";
    el.metricMissProb.textContent = `${(res.missProbabilityTest * 100).toFixed(1)}% (k=${res.testCount})`;

    const testEntries = res.sifted.filter((s) => s.kept && s.role === "test");
    const keyEntries = res.sifted.filter((s) => s.kept && s.role === "key");
    el.testBitsDisplay.innerHTML = formatBitStream(testEntries);
    el.secretKeyDisplay.innerHTML = formatBitStream(keyEntries);

    el.securityStatus.classList.remove("ok", "warn", "error");
    if (res.testCount === 0) {
      el.securityStatus.classList.add("warn");
      el.securityStatus.textContent = "No matching bases found — increase photon count and run again.";
    } else if (res.testErrors > 0) {
      el.securityStatus.classList.add("error");
      el.securityStatus.textContent = `COMPROMISED: ${res.testErrors}/${res.testCount} errors (${res.qberTest.toFixed(1)}% QBER) detected on public test bits. Abort key!`;
    } else if (res.evePresent) {
      // Important pedagogical moment: Eve was present, yet 0 errors occurred on the small test sample!
      el.securityStatus.classList.add("warn");
      el.securityStatus.textContent = `FALSE NEGATIVE! Eve WAS active, yet 0/${res.testCount} test bits showed errors (chance = ${(res.missProbabilityTest * 100).toFixed(1)}%). Increase N to catch her reliably!`;
    } else {
      el.securityStatus.classList.add("ok");
      el.securityStatus.textContent = `SECURE: 0% QBER across ${res.testCount} test bits. Remaining ${keyEntries.length} bits form the shared secret key.`;
    }
  }

  function runSingle() {
    el.batchSummary.classList.add("hidden");
    const length = parseInt(el.lengthSlider.value, 10);
    const evePresent = el.eveToggle.checked;
    const res = Crypto.bb84RunProtocol({ length, evePresent, testFraction: 0.5 });
    state.lastRun = res;
    renderTrack(res);
    updateMetrics(res);
  }

  function runBatch() {
    const length = parseInt(el.lengthSlider.value, 10);
    const evePresent = el.eveToggle.checked;
    const trials = 100;
    let totalTestBits = 0;
    let totalTestErrors = 0;
    let caughtCount = 0;

    for (let t = 0; t < trials; t++) {
      const r = Crypto.bb84RunProtocol({ length, evePresent, testFraction: 0.5 });
      totalTestBits += r.testCount;
      totalTestErrors += r.testErrors;
      if (r.testErrors > 0) caughtCount++;
    }
    const avgQber = totalTestBits > 0 ? (totalTestErrors / totalTestBits) * 100 : 0;
    el.batchSummary.classList.remove("hidden", "amber");
    if (evePresent) el.batchSummary.classList.add("amber");
    el.batchSummary.innerHTML = evePresent
      ? `<strong>100-Trial Batch (N = ${length}, Eve ON):</strong> Empirical QBER = <strong>${avgQber.toFixed(1)}%</strong> (theory ≈ 25.0%). Eve was caught in <strong>${caughtCount}/100</strong> runs (${100 - caughtCount} missed due to small sample size).`
      : `<strong>100-Trial Batch (N = ${length}, Eve OFF):</strong> Empirical QBER = <strong>${avgQber.toFixed(1)}%</strong> (0 errors across ${totalTestBits} sifted test bits).`;
  }

  function renderTrialsTable() {
    if (state.trials.length === 0) {
      el.trialTableBody.innerHTML = '<tr><td colspan="8">No trials recorded yet. Run an experiment and click "Record Trial".</td></tr>';
      return;
    }
    el.trialTableBody.innerHTML = state.trials
      .map(
        (t, idx) => `<tr>
          <td>${idx + 1}</td>
          <td>${t.length}</td>
          <td>${t.evePresent ? "ON" : "OFF"}</td>
          <td>${t.totalSifted}</td>
          <td>${t.testCount}</td>
          <td>${t.testErrors}</td>
          <td>${t.qberTest.toFixed(1)}%</td>
          <td>${t.verdict}</td>
        </tr>`
      )
      .join("");
  }

  function recordTrial() {
    if (!state.lastRun) runSingle();
    const r = state.lastRun;
    const verdict =
      r.testErrors > 0
        ? "Eve Caught"
        : r.evePresent
        ? "Missed Eve!"
        : "Secure";
    state.trials.push({
      length: r.length,
      evePresent: r.evePresent,
      totalSifted: r.totalSifted,
      testCount: r.testCount,
      testErrors: r.testErrors,
      qberTest: r.qberTest,
      verdict
    });
    renderTrialsTable();
  }

  el.lengthSlider.addEventListener("input", () => {
    el.lengthVal.textContent = el.lengthSlider.value;
  });
  el.runBtn.addEventListener("click", runSingle);
  el.recordBtn.addEventListener("click", recordTrial);
  el.batchBtn.addEventListener("click", runBatch);
  el.resetBtn.addEventListener("click", () => {
    el.lengthSlider.value = "20";
    el.lengthVal.textContent = "20";
    el.eveToggle.checked = false;
    el.batchSummary.classList.add("hidden");
    runSingle();
  });
  el.clearTableBtn.addEventListener("click", () => {
    state.trials = [];
    renderTrialsTable();
  });

  // Run an initial demonstration on load
  runSingle();
})();
