/* ============================================================
   sims/quantum/app.js — BB84 Quantum Key Distribution Lab UI
   Supports f=0-100%, n=0-10%, N=8-10,000, log-scale QBER plot
   with error bars sqrt(e(1-e)/k), 11% abort verdict, and
   conditional P(miss) = (1 - f/4)^k when n = 0.
   ============================================================ */
(function () {
  "use strict";

  const Crypto = window.CryptoEngine;
  const MIN_N = 8;
  const MAX_N = 10000;
  const LOG_MIN = Math.log10(MIN_N);
  const LOG_MAX = Math.log10(MAX_N);

  const state = {
    lastRun: null,
    trials: []
  };

  const el = {
    lengthInput: document.getElementById("lengthInput"),
    lengthSlider: document.getElementById("lengthSlider"),
    eveSlider: document.getElementById("eveSlider"),
    eveVal: document.getElementById("eveVal"),
    noiseSlider: document.getElementById("noiseSlider"),
    noiseVal: document.getElementById("noiseVal"),
    expectedFormulaVal: document.getElementById("expectedFormulaVal"),
    runBtn: document.getElementById("runBtn"),
    recordBtn: document.getElementById("recordBtn"),
    resetBtn: document.getElementById("resetBtn"),
    securityStatus: document.getElementById("securityStatus"),
    qberCanvas: document.getElementById("qberCanvas"),
    metricQber: document.getElementById("metricQber"),
    metricExpected: document.getElementById("metricExpected"),
    metricSifted: document.getElementById("metricSifted"),
    missProbCard: document.getElementById("missProbCard"),
    metricMissProb: document.getElementById("metricMissProb"),
    trackModeBadge: document.getElementById("trackModeBadge"),
    simContainer: document.getElementById("simContainer"),
    testBitsDisplay: document.getElementById("testBitsDisplay"),
    secretKeyDisplay: document.getElementById("secretKeyDisplay"),
    trialTableBody: document.getElementById("trialTableBody"),
    clearTableBtn: document.getElementById("clearTableBtn")
  };

  function sliderPosToN(pos) {
    const t = Math.max(0, Math.min(1, Number(pos) / 1000));
    return Math.max(MIN_N, Math.min(MAX_N, Math.round(Math.pow(10, LOG_MIN + t * (LOG_MAX - LOG_MIN)))));
  }

  function nToSliderPos(n) {
    const clamped = Math.max(MIN_N, Math.min(MAX_N, Number(n) || MIN_N));
    return Math.round(((Math.log10(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000);
  }

  function setPhotonCount(n) {
    const clamped = Math.max(MIN_N, Math.min(MAX_N, Math.round(Number(n) || MIN_N)));
    el.lengthInput.value = String(clamped);
    el.lengthSlider.value = String(nToSliderPos(clamped));
  }

  function getParams() {
    const length = Math.max(MIN_N, Math.min(MAX_N, parseInt(el.lengthInput.value, 10) || 24));
    const eveRate = (parseFloat(el.eveSlider.value) || 0) / 100;
    const noiseRate = (parseFloat(el.noiseSlider.value) || 0) / 100;
    return { length, eveRate, noiseRate };
  }

  function updateParameterReadouts() {
    const { eveRate, noiseRate } = getParams();
    el.eveVal.textContent = `${Math.round(eveRate * 100)}%`;
    el.noiseVal.textContent = `${(noiseRate * 100).toFixed(1)}%`;
    const expE = Crypto.bb84ExpectedErrorRate(eveRate, noiseRate);
    el.expectedFormulaVal.textContent = `${(expE * 100).toFixed(2)}%`;
  }

  function basisBadge(basis) {
    const isDiag = basis === "x";
    return `<span class="basis-chip${isDiag ? " diag" : ""}" title="${isDiag ? "Diagonal basis (×)" : "Rectilinear basis (+)"}">${isDiag ? "✕" : "+"}</span>`;
  }

  function renderTrack(res) {
    if (!res.detailed) {
      el.trackModeBadge.textContent = `N = ${res.length.toLocaleString()} > 50 · animation skipped`;
      el.simContainer.innerHTML = `
        <div class="fast-skip-banner">
          <span><strong>Fast mode (N = ${res.length.toLocaleString()}):</strong> Photon-by-photon track animation is skipped above 50 photons. Eve intercepted <strong>${res.eveInterceptedCount.toLocaleString()}</strong> photons; channel noise flipped <strong>${res.noiseFlipCount.toLocaleString()}</strong> bits.</span>
          <span class="mono">Sifted: ${res.totalSifted.toLocaleString()} · Test k: ${res.testCount.toLocaleString()}</span>
        </div>`;
      return;
    }

    el.trackModeBadge.textContent = `N = ${res.length} ≤ 50 · animated track`;
    let html = '<div class="track-table">';

    // Index row
    html += `<div class="track-row"><div class="track-label"><strong>Photon #</strong><span>Sequence</span></div>`;
    for (let i = 0; i < res.length; i++) {
      html += `<div class="track-cell"><span class="bit-sub">#${i + 1}</span></div>`;
    }
    html += `</div>`;

    // Alice row
    html += `<div class="track-row"><div class="track-label"><strong>Alice</strong><span>Prepares</span></div>`;
    res.alice.forEach((a, i) => {
      const delay = Math.min(i * 18, 450);
      html += `<div class="track-cell anim-in" style="animation-delay:${delay}ms">
        <span class="bit-sub">Bit ${a.bit}</span>
        ${basisBadge(a.basis)}
        <span class="photon-badge">${a.state.symbol}</span>
      </div>`;
    });
    html += `</div>`;

    // Eve row (shown whenever f > 0)
    if (res.eveRate > 0) {
      html += `<div class="track-row eve-row"><div class="track-label"><strong>Eve (${Math.round(res.eveRate * 100)}%)</strong><span>Intercepts</span></div>`;
      res.eve.forEach((e, i) => {
        const delay = Math.min(i * 18, 450);
        if (!e || !e.intercepted) {
          html += `<div class="track-cell anim-in" style="animation-delay:${delay}ms"><span class="sift-miss">pass</span></div>`;
        } else {
          html += `<div class="track-cell anim-in" style="animation-delay:${delay}ms">
            ${basisBadge(e.basis)}
            <span class="photon-badge">${e.measuredState.symbol}</span>
            ${e.disturbed ? '<span class="disturbed-pill">Flip?</span>' : '<span class="bit-sub">Same</span>'}
          </div>`;
        }
      });
      html += `</div>`;
    }

    // Bob row
    html += `<div class="track-row"><div class="track-label"><strong>Bob</strong><span>Measures</span></div>`;
    res.bob.forEach((b, i) => {
      const delay = Math.min(i * 18, 450);
      html += `<div class="track-cell anim-in" style="animation-delay:${delay}ms">
        ${basisBadge(b.basis)}
        <span class="photon-badge">${b.resultState.symbol}</span>
        <span class="bit-sub">Bit ${b.resultBit}</span>
        ${b.noiseFlipped ? '<span class="noise-pill">Noise</span>' : ""}
      </div>`;
    });
    html += `</div>`;

    // Sifting row
    html += `<div class="track-row"><div class="track-label"><strong>Sifting</strong><span>Basis check</span></div>`;
    res.sifted.forEach((s, i) => {
      const aB = res.alice[i].basis === "x" ? "✕" : "+";
      const bB = res.bob[i].basis === "x" ? "✕" : "+";
      html += `<div class="track-cell">${
        s.kept ? '<span class="sift-match">MATCH</span>' : `<span class="sift-miss">${aB} ≠ ${bB}</span>`
      }</div>`;
    });
    html += `</div>`;

    // Outcome row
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

  /* ── Log-Scale Running QBER Plot with ±σ Error Bars ──────── */
  function drawQberPlot(res) {
    const canvas = el.qberCanvas;
    if (!canvas || !res) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    const cBg = window.TTETheme.cssVar("--draw-bg") || "#f8fcff";
    const cGrid = window.TTETheme.cssVar("--draw-grid") || "#dbe9ef";
    const cAxis = window.TTETheme.cssVar("--draw-axis") || "#4b6570";
    const cInk = window.TTETheme.cssVar("--draw-ink") || "#123140";
    const cPrimary = window.TTETheme.cssVar("--draw-primary") || "#0f7e9b";
    const cSecondary = window.TTETheme.cssVar("--draw-secondary") || "#d67b19";
    const cDanger = window.TTETheme.cssVar("--danger") || "#c0392b";

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = cBg;
    ctx.fillRect(0, 0, W, H);

    const pad = { top: 24, right: 28, bottom: 48, left: 62 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const maxK = Math.max(10, res.testCount || 10);
    const logMaxK = Math.log10(maxK);
    const yMax = Math.max(0.4, Math.min(1, Math.ceil((Math.max(res.expectedErrorRate, 0.25) + 0.15) * 10) / 10));

    const xOfK = (k) => {
      if (logMaxK <= 0) return pad.left;
      return pad.left + (Math.log10(Math.max(1, k)) / logMaxK) * plotW;
    };
    const yOfRate = (r) => pad.top + plotH - (Math.max(0, Math.min(yMax, r)) / yMax) * plotH;

    // Grid lines: Y-axis
    ctx.font = "12px 'Inter', sans-serif";
    ctx.lineWidth = 1;
    const yStep = yMax <= 0.5 ? 0.1 : 0.2;
    for (let r = 0; r <= yMax + 1e-6; r += yStep) {
      const y = yOfRate(r);
      ctx.strokeStyle = cGrid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();

      ctx.fillStyle = cAxis;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(r * 100)}%`, pad.left - 8, y);
    }

    // Grid lines: Log X-axis ticks (1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000)
    const candidateTicks = [1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000];
    const ticks = candidateTicks.filter((t) => t <= maxK);
    if (!ticks.includes(maxK) && maxK > 1) ticks.push(maxK);

    let lastLabelX = -999;
    for (const t of ticks) {
      const x = xOfK(t);
      ctx.strokeStyle = cGrid;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      if (x - lastLabelX >= 34) {
        ctx.fillStyle = cAxis;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(t.toLocaleString(), x, pad.top + plotH + 8);
        lastLabelX = x;
      }
    }

    // Axes frame
    ctx.strokeStyle = cAxis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.lineTo(W - pad.right, pad.top + plotH);
    ctx.stroke();

    // Axis Titles
    ctx.fillStyle = cInk;
    ctx.font = "bold 12px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("Public test bits k (log scale)", pad.left + plotW / 2, H - 6);

    ctx.save();
    ctx.translate(16, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("Error rate (QBER)", 0, 0);
    ctx.restore();

    // 11% Abort Threshold Line
    const yAbort = yOfRate(0.11);
    ctx.save();
    ctx.strokeStyle = cDanger;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yAbort);
    ctx.lineTo(W - pad.right, yAbort);
    ctx.stroke();
    ctx.fillStyle = cDanger;
    ctx.font = "bold 11px 'Inter', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("11% abort limit", W - pad.right - 4, yAbort - 3);
    ctx.restore();

    // Expected Value Horizontal Line: e = f/4 + n - fn/2
    const expE = res.expectedErrorRate;
    const yExp = yOfRate(expE);
    ctx.save();
    ctx.strokeStyle = cSecondary;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yExp);
    ctx.lineTo(W - pad.right, yExp);
    ctx.stroke();
    ctx.fillStyle = cSecondary;
    ctx.font = "bold 11px 'Inter', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = expE > 0.08 ? "bottom" : "top";
    ctx.fillText(`Expected e = ${(expE * 100).toFixed(1)}%`, pad.left + 6, expE > 0.08 ? yExp - 4 : yExp + 4);
    ctx.restore();

    const trace = res.runningTrace || [];
    if (trace.length === 0) {
      ctx.fillStyle = cAxis;
      ctx.font = "14px 'Inter', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("No test bits in this run — increase N and run again.", pad.left + plotW / 2, pad.top + plotH / 2);
      return;
    }

    // Running observed error rate polyline
    ctx.strokeStyle = cPrimary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    trace.forEach((pt, idx) => {
      const x = xOfK(pt.k);
      const y = yOfRate(pt.rate);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Error bars ±sqrt(e(1-e)/k) at well-spaced points along the trace (always including final point)
    const barIndices = new Set();
    let prevBarX = -999;
    trace.forEach((pt, idx) => {
      const x = xOfK(pt.k);
      if (idx === trace.length - 1 || x - prevBarX >= 58) {
        barIndices.add(idx);
        prevBarX = x;
      }
    });

    ctx.strokeStyle = cPrimary;
    ctx.fillStyle = cPrimary;
    ctx.lineWidth = 1.5;

    for (const idx of barIndices) {
      const pt = trace[idx];
      const x = xOfK(pt.k);
      const y = yOfRate(pt.rate);
      // Use theoretical e when > 0, else observed rate for binomial standard error sqrt(e(1-e)/k)
      const eForBar = expE > 0 ? expE : pt.rate;
      const se = Crypto.bb84StandardError(eForBar, pt.k);
      const yHi = yOfRate(pt.rate + se);
      const yLo = yOfRate(pt.rate - se);

      if (se > 0) {
        ctx.beginPath();
        ctx.moveTo(x, yHi);
        ctx.lineTo(x, yLo);
        ctx.moveTo(x - 4, yHi);
        ctx.lineTo(x + 4, yHi);
        ctx.moveTo(x - 4, yLo);
        ctx.lineTo(x + 4, yLo);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(x, y, idx === trace.length - 1 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function formatBitStream(entries, totalCount) {
    if (!entries || entries.length === 0) return '<span class="hint">None</span>';
    const preview = entries
      .map((e) => (e.isError ? `<span class="err-bit" title="Alice=${e.aliceBit}, Bob=${e.bobBit}">${e.bobBit}</span>` : String(e.bobBit)))
      .join("");
    const extra = totalCount > entries.length ? ` <span class="hint">… (+${(totalCount - entries.length).toLocaleString()} more)</span>` : "";
    return preview + extra;
  }

  function updateMetrics(res) {
    const expPct = res.expectedErrorRate * 100;
    const sePct = res.expectedErrorBar * 100;
    el.metricQber.textContent = res.testCount > 0
      ? `${res.qberTest.toFixed(2)}% (${res.testErrors}/${res.testCount})`
      : "N/A";
    el.metricExpected.textContent = res.testCount > 0
      ? `${expPct.toFixed(1)}% ± ${sePct.toFixed(2)}%`
      : `${expPct.toFixed(1)}%`;
    el.metricSifted.textContent = `${res.totalSifted.toLocaleString()} / k=${res.testCount.toLocaleString()}`;

    // Show P(miss) = (1 - f/4)^k ONLY when n = 0
    if (res.noiseRate === 0) {
      el.missProbCard.classList.remove("hidden");
      el.metricMissProb.textContent = `${(res.missProbabilityTest * 100).toFixed(2)}%`;
    } else {
      el.missProbCard.classList.add("hidden");
    }

    const totalKeyBits = res.totalSifted - res.testCount;
    el.testBitsDisplay.innerHTML = formatBitStream(res.testBits, res.testCount);
    el.secretKeyDisplay.innerHTML = formatBitStream(res.keyBits, totalKeyBits);

    // Verdict: abort strictly above 11%, NOT on any error
    el.securityStatus.classList.remove("ok", "warn", "error");
    if (res.testCount === 0) {
      el.securityStatus.classList.add("warn");
      el.securityStatus.textContent = "No matching bases found — increase N and run again.";
    } else if (res.aborted) {
      el.securityStatus.classList.add("error");
      el.securityStatus.textContent = `ABORT KEY: Observed QBER = ${res.qberTest.toFixed(2)}% exceeds the 11% threshold (${res.testErrors}/${res.testCount} test errors).`;
    } else if (res.qberTest === 0 && res.eveRate > 0 && res.noiseRate === 0) {
      el.securityStatus.classList.add("warn");
      el.securityStatus.textContent = `ACCEPT (0% QBER) — Eve went undetected on k=${res.testCount} test bits! P(miss) = ${(res.missProbabilityTest * 100).toFixed(1)}%. Increase N to catch her.`;
    } else if (res.qberTest > 0) {
      el.securityStatus.classList.add("ok");
      el.securityStatus.textContent = `ACCEPT KEY (≤ 11%): Observed QBER = ${res.qberTest.toFixed(2)}% (${res.testErrors}/${res.testCount} errors) is within the 11% error-correction tolerance.`;
    } else {
      el.securityStatus.classList.add("ok");
      el.securityStatus.textContent = `SECURE (0% QBER): 0/${res.testCount} errors on test bits. ${totalKeyBits.toLocaleString()} kept key bits ready.`;
    }
  }

  function runSingle() {
    updateParameterReadouts();
    const { length, eveRate, noiseRate } = getParams();
    const res = Crypto.bb84RunProtocol({ length, eveRate, noiseRate, testFraction: 0.5 });
    state.lastRun = res;
    drawQberPlot(res);
    renderTrack(res);
    updateMetrics(res);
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
          <td>${t.length.toLocaleString()}</td>
          <td>${Math.round(t.eveRate * 100)}%</td>
          <td>${(t.noiseRate * 100).toFixed(1)}%</td>
          <td>${t.testCount.toLocaleString()}</td>
          <td>${t.qberTest.toFixed(2)}%</td>
          <td>${(t.expectedErrorRate * 100).toFixed(1)}% ± ${(t.expectedErrorBar * 100).toFixed(2)}%</td>
          <td>${t.verdict}</td>
        </tr>`
      )
      .join("");
  }

  function recordTrial() {
    if (!state.lastRun) runSingle();
    const r = state.lastRun;
    const verdict = r.aborted ? "ABORT (> 11%)" : "ACCEPT (≤ 11%)";
    state.trials.push({
      length: r.length,
      eveRate: r.eveRate,
      noiseRate: r.noiseRate,
      testCount: r.testCount,
      qberTest: r.qberTest,
      expectedErrorRate: r.expectedErrorRate,
      expectedErrorBar: r.expectedErrorBar,
      verdict
    });
    renderTrialsTable();
  }

  /* ── Events ──────────────────────────────────────────────── */
  el.lengthSlider.addEventListener("input", () => {
    el.lengthInput.value = String(sliderPosToN(el.lengthSlider.value));
  });
  el.lengthInput.addEventListener("change", () => {
    setPhotonCount(el.lengthInput.value);
  });
  document.querySelectorAll(".n-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      setPhotonCount(parseInt(btn.dataset.n, 10));
      runSingle();
    });
  });

  el.eveSlider.addEventListener("input", updateParameterReadouts);
  el.noiseSlider.addEventListener("input", updateParameterReadouts);

  el.runBtn.addEventListener("click", runSingle);
  el.recordBtn.addEventListener("click", recordTrial);
  el.resetBtn.addEventListener("click", () => {
    setPhotonCount(24);
    el.eveSlider.value = "0";
    el.noiseSlider.value = "0";
    updateParameterReadouts();
    runSingle();
  });
  el.clearTableBtn.addEventListener("click", () => {
    state.trials = [];
    renderTrialsTable();
  });

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.preset;
      setPhotonCount(2000);
      if (p === "fullEve") { el.eveSlider.value = "100"; el.noiseSlider.value = "0"; }
      else if (p === "halfEve") { el.eveSlider.value = "50"; el.noiseSlider.value = "0"; }
      else if (p === "eveNoise") { el.eveSlider.value = "100"; el.noiseSlider.value = "2"; }
      else if (p === "halfNoise") { el.eveSlider.value = "50"; el.noiseSlider.value = "2"; }
      else if (p === "noiseOnly") { el.eveSlider.value = "0"; el.noiseSlider.value = "2"; }
      updateParameterReadouts();
      runSingle();
    });
  });

  document.addEventListener("te-theme-change", () => {
    if (state.lastRun) drawQberPlot(state.lastRun);
  });

  setPhotonCount(24);
  updateParameterReadouts();
  runSingle();
})();
