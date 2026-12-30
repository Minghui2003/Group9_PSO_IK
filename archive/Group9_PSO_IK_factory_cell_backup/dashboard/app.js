// Interactive dashboard for the PSO IK results.
// Data comes from data.js, which `python main.py` writes.
(function () {
  const D = window.PSO_DATA;
  if (!D) {
    document.querySelector("main").innerHTML =
      "<p style='padding:24px'>No data yet. Run <code>python main.py</code> first, then reload this page.</p>";
    return;
  }

  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const fmt = (x, d = 3) => Number(x).toFixed(d);

  // ---------------------------------------------------------------- cards
  const s1 = D.summary.objective_i;
  const [line, circle] = D.summary.objective_ii;
  const cards = [
    ["Mean position error", fmt(s1.mean_error_mm, 3) + " mm", "Target ≤ 1 mm", s1.mean_error_mm <= 1],
    ["Success rate", fmt(s1.success_rate_pct, 1) + " %", `Target ≥ 95 % (${s1.n_targets} targets)`, s1.success_rate_pct >= 95],
    ["Line RMS path error", fmt(line.rms_error_mm, 4) + " mm", "Target ≤ 1 mm", line.meets_target],
    ["Circle RMS path error", fmt(circle.rms_error_mm, 4) + " mm", "Target ≤ 1 mm", circle.meets_target],
  ];
  document.getElementById("cards").innerHTML = cards.map(([l, v, t, ok]) =>
    `<div class="card"><div class="label">${l}</div><div class="value">${v}</div>
     <div class="target ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"} ${t}</div></div>`).join("");

  // ---------------------------------------------------------------- setup table
  const L = D.arm.limits_deg;
  const rows = [
    ["Link lengths d1, a2, a3", `${D.arm.d1}, ${D.arm.a2}, ${D.arm.a3} mm`],
    ["θ1 base limits", `${L[0][0]}° to ${L[0][1]}°`],
    ["θ2 shoulder limits", `${L[1][0]}° to ${L[1][1]}°`],
    ["θ3 elbow limits", `${L[2][0]}° to ${L[2][1]}°`],
    ["Swarm size / max iterations", `${D.pso.swarm_size} / ${D.pso.max_iter}`],
    ["Inertia weight w", `${D.pso.w_start} → ${D.pso.w_end}`],
    ["c1, c2", `${D.pso.c1}, ${D.pso.c2}`],
    ["Restarts if stuck", `up to ${D.pso.max_restarts}`],
    ["Mean solve time", `${fmt(s1.mean_time_ms, 1)} ms per target`],
  ];
  document.getElementById("setupTable").innerHTML =
    rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("");

  // ---------------------------------------------------------------- canvas helper
  function setup(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = "11px Segoe UI, system-ui, sans-serif";
    return { ctx, w, h };
  }

  // ---------------------------------------------------------------- arm view
  const armCanvas = document.getElementById("armCanvas");
  const sel = document.getElementById("pathSelect");
  const slider = document.getElementById("wpSlider");
  const playBtn = document.getElementById("playBtn");
  const readout = document.getElementById("jointReadout");
  D.paths.forEach((p, i) => sel.add(new Option(p.name, i)));

  let pathIdx = 0, wp = 0, playing = true, yaw = -0.7, pitch = 0.45;

  function project(p, w, h) {
    // rotate about z (yaw), then tilt (pitch); orthographic
    const [x, y, z] = [p[0] - 150, p[1], p[2] - 150];
    const xr = x * Math.cos(yaw) - y * Math.sin(yaw);
    const yr = x * Math.sin(yaw) + y * Math.cos(yaw);
    const zr = z * Math.cos(pitch) - yr * Math.sin(pitch);
    const s = Math.min(w, h) / 540;
    return [w / 2 + xr * s, h / 2 - zr * s];
  }

  function drawArm() {
    const { ctx, w, h } = setup(armCanvas);
    const P = D.paths[pathIdx];
    const pr = (p) => project(p, w, h);

    // floor grid
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 1;
    for (let g = -300; g <= 450; g += 50) {
      let a = pr([g, -300, 0]), b = pr([g, 300, 0]);
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      if (g <= 300) {
        a = pr([-300, g, 0]); b = pr([450, g, 0]);
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      }
    }
    // axes
    [["x", [120, 0, 0], "#d1495b"], ["y", [0, 120, 0], "#1a7f4b"], ["z", [0, 0, 120], "#2f6fb0"]].forEach(([n, v, c]) => {
      const o = pr([0, 0, 0]), e = pr(v);
      ctx.strokeStyle = c; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(...o); ctx.lineTo(...e); ctx.stroke();
      ctx.fillStyle = c; ctx.fillText(n, e[0] + 4, e[1]);
    });

    // desired path
    ctx.setLineDash([6, 4]); ctx.strokeStyle = css("--muted"); ctx.lineWidth = 1.5;
    ctx.beginPath();
    P.desired.forEach((p, i) => { const q = pr(p); i ? ctx.lineTo(...q) : ctx.moveTo(...q); });
    ctx.stroke(); ctx.setLineDash([]);

    // achieved trail so far
    ctx.fillStyle = css("--red");
    for (let i = 0; i <= wp; i++) {
      const q = pr(P.achieved[i]);
      ctx.beginPath(); ctx.arc(q[0], q[1], 2.6, 0, 2 * Math.PI); ctx.fill();
    }

    // arm
    const J = P.joints[wp].map(pr);
    // shadow on floor
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath();
    P.joints[wp].forEach((p, i) => { const q = pr([p[0], p[1], 0]); i ? ctx.lineTo(...q) : ctx.moveTo(...q); });
    ctx.stroke();
    // base
    ctx.fillStyle = css("--muted");
    const b = pr([0, 0, 0]);
    ctx.fillRect(b[0] - 18, b[1] - 4, 36, 8);
    // links
    ctx.strokeStyle = css("--accent"); ctx.lineWidth = 9;
    ctx.beginPath(); J.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke();
    // joints
    J.forEach((q, i) => {
      ctx.fillStyle = i === J.length - 1 ? css("--red") : css("--panel");
      ctx.strokeStyle = css("--text"); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q[0], q[1], i === J.length - 1 ? 6 : 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    });

    const th = P.thetas[wp].map((t) => (t * 180) / Math.PI);
    const ach = P.achieved[wp];
    readout.textContent =
      `waypoint ${wp + 1}/${P.desired.length}   θ1 ${fmt(th[0], 1)}°  θ2 ${fmt(th[1], 1)}°  θ3 ${fmt(th[2], 1)}°   ` +
      `p = (${fmt(ach[0], 1)}, ${fmt(ach[1], 1)}, ${fmt(ach[2], 1)}) mm   error ${fmt(P.errors[wp], 4)} mm`;
  }

  function selectPath(i) {
    pathIdx = i; wp = 0;
    slider.max = D.paths[i].desired.length - 1; slider.value = 0;
    drawArm(); drawPathErr();
  }
  sel.onchange = () => selectPath(+sel.value);
  slider.oninput = () => { wp = +slider.value; playing = false; playBtn.textContent = "Play"; drawArm(); };
  playBtn.onclick = () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; };

  let drag = null;
  armCanvas.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; armCanvas.setPointerCapture(e.pointerId); });
  armCanvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.01;
    pitch = Math.max(-0.2, Math.min(1.4, pitch + (e.clientY - drag[1]) * 0.01));
    drag = [e.clientX, e.clientY]; drawArm();
  });
  armCanvas.addEventListener("pointerup", () => (drag = null));

  setInterval(() => {
    if (!playing) return;
    wp = (wp + 1) % D.paths[pathIdx].desired.length;
    slider.value = wp; drawArm();
  }, 90);

  // ---------------------------------------------------------------- line chart helper
  function lineChart(canvas, series, { logY = false, yLabel = "", xLabel = "", ref = null, colors }) {
    const { ctx, w, h } = setup(canvas);
    const m = { l: 52, r: 12, t: 22, b: 34 };
    const all = series.flat().map((v) => (logY ? Math.max(v, 1e-4) : v));
    let yMin = logY ? Math.floor(Math.log10(Math.min(...all))) : 0;
    let yMax = logY ? Math.ceil(Math.log10(Math.max(...all, ref || 0))) : Math.max(...all, ref || 0) * 1.1;
    if (yMax === yMin) yMax += 1;
    const xMax = Math.max(...series.map((s) => s.length - 1), 1);
    const X = (i) => m.l + (i / xMax) * (w - m.l - m.r);
    const Y = (v) => {
      const t = logY ? Math.log10(Math.max(v, 1e-4)) : v;
      return h - m.b - ((t - yMin) / (yMax - yMin)) * (h - m.t - m.b);
    };
    // grid + y ticks
    ctx.strokeStyle = css("--line"); ctx.fillStyle = css("--muted"); ctx.lineWidth = 1;
    const ticks = logY ? Array.from({ length: yMax - yMin + 1 }, (_, k) => 10 ** (yMin + k))
                       : Array.from({ length: 5 }, (_, k) => (yMax * k) / 4);
    ticks.forEach((t) => {
      const y = Y(t);
      ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(logY ? String(t) : t.toPrecision(2), m.l - 6, y + 4);
    });
    ctx.textAlign = "center"; ctx.fillText(xLabel, (m.l + w - m.r) / 2, h - 6);
    ctx.save(); ctx.translate(12, (m.t + h - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(yLabel, 0, 0); ctx.restore();
    ctx.textAlign = "left";
    [0, Math.round(xMax / 2), xMax].forEach((i) => ctx.fillText(String(i), X(i) - 4, h - m.b + 14));
    if (ref !== null) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = css("--text");
      ctx.beginPath(); ctx.moveTo(m.l, Y(ref)); ctx.lineTo(w - m.r, Y(ref)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = css("--text"); ctx.fillText("1 mm target", w - m.r - 70, Y(ref) - 5);
    }
    series.forEach((s, k) => {
      ctx.strokeStyle = colors[k % colors.length]; ctx.lineWidth = 1.6;
      ctx.beginPath(); s.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)))); ctx.stroke();
    });
  }

  const palette = ["#2f6fb0", "#d1495b", "#1a7f4b", "#e09f3e", "#7b4fa0", "#00798c", "#9e2a2b", "#5f6c7b"];

  function drawConv() {
    lineChart(document.getElementById("convCanvas"), D.convergence,
      { logY: true, yLabel: "error (mm)", xLabel: "iteration", ref: 1, colors: palette });
  }
  function drawPathErr() {
    lineChart(document.getElementById("pathErrCanvas"), [D.paths[pathIdx].errors],
      { logY: true, yLabel: "error (mm)", xLabel: "waypoint", ref: 1, colors: [css("--red")] });
  }
  function drawHist() {
    const { ctx, w, h } = setup(document.getElementById("histCanvas"));
    const m = { l: 40, r: 12, t: 10, b: 34 };
    const logs = D.errors.map((e) => Math.log10(Math.max(e, 1e-4)));
    const lo = Math.floor(Math.min(...logs)), hi = Math.max(1, Math.ceil(Math.max(...logs)));
    const nb = (hi - lo) * 6, bins = new Array(nb).fill(0);
    logs.forEach((v) => bins[Math.min(nb - 1, Math.floor(((v - lo) / (hi - lo)) * nb))]++);
    const maxC = Math.max(...bins);
    const bw = (w - m.l - m.r) / nb;
    const X = (v) => m.l + ((v - lo) / (hi - lo)) * (w - m.l - m.r);
    bins.forEach((c, i) => {
      const bh = (c / maxC) * (h - m.t - m.b);
      ctx.fillStyle = lo + (i + 0.5) / 6 > 0 ? css("--red") : css("--accent");
      ctx.fillRect(m.l + i * bw + 1, h - m.b - bh, bw - 2, bh);
    });
    ctx.fillStyle = css("--muted"); ctx.textAlign = "center";
    for (let k = lo; k <= hi; k++) ctx.fillText(String(10 ** k), X(k), h - m.b + 14);
    ctx.fillText("final error (mm)", (m.l + w - m.r) / 2, h - 6);
    ctx.textAlign = "right"; ctx.fillText(String(maxC), m.l - 6, m.t + 8); ctx.fillText("0", m.l - 6, h - m.b);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = css("--text");
    ctx.beginPath(); ctx.moveTo(X(0), m.t); ctx.lineTo(X(0), h - m.b); ctx.stroke(); ctx.setLineDash([]);
  }

  function drawAll() { drawArm(); drawConv(); drawPathErr(); drawHist(); }
  window.addEventListener("resize", drawAll);
  selectPath(0);
  drawAll();
})();
