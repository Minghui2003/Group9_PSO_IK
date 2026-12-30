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
  const palette = ["#2f6fb0", "#d1495b", "#1a7f4b", "#e09f3e", "#7b4fa0", "#00798c", "#9e2a2b", "#5f6c7b"];
  const pathNames = Object.keys(D.paths);
  const S = D.summary;

  // ---------------------------------------------------------------- cards
  const s1 = S.objective_i;
  const [line, circle] = S.objective_ii;
  const cal = D.cal.summary["Flat circle"];
  const cards = [
    ["Mean position error", fmt(s1.mean_error_mm, 3) + " mm", `Target ≤ 1 mm · ${fmt(s1.success_rate_pct, 1)} % success`, s1.meets_target],
    ["Line / circle RMS error", `${fmt(line.rms_error_mm, 3)} / ${fmt(circle.rms_error_mm, 3)} mm`, "Target ≤ 1 mm", line.meets_target && circle.meets_target],
    ["Fastest circle within 1 mm", D.max_speed["Flat circle"] + " mm/s", `Line past the base: only ${D.max_speed["Line past the base"]} mm/s`, true],
    ["Circle error after calibration", `${fmt(cal.before_mean, 2)} → ${fmt(cal.after_mean, 2)} mm`, `PSO calibration, ${D.cal.rows.length} simulated arms`, cal.after_mean <= 1],
  ];
  document.getElementById("cards").innerHTML = cards.map(([l, v, t, ok]) =>
    `<div class="card"><div class="label">${l}</div><div class="value">${v}</div>
     <div class="target ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"} ${t}</div></div>`).join("");

  // ---------------------------------------------------------------- setup table
  const L = D.arm.limits_deg;
  const rows = [
    ["Link lengths d1, a2, a3", `${D.arm.d1}, ${D.arm.a2}, ${D.arm.a3} mm`],
    ["Joint limits θ1 / θ2 / θ3", `${L[0][0]}…${L[0][1]}° / ${L[1][0]}…${L[1][1]}° / ${L[2][0]}…${L[2][1]}°`],
    ["Max joint speed", D.arm.vel_max_deg.join(" / ") + " °/s"],
    ["Max joint acceleration", D.arm.acc_max_deg.join(" / ") + " °/s²"],
    ["Controller rate", D.arm.control_hz + " Hz (one PSO solve per tick)"],
    ["Swarm size / max iterations", `${D.pso.swarm_size} / ${D.pso.max_iter}`],
    ["Inertia weight w, c1, c2", `${D.pso.w_start} → ${D.pso.w_end}, ${D.pso.c1}, ${D.pso.c2}`],
    ["Mean solve time", `${fmt(s1.mean_time_ms, 1)} ms per target`],
  ];
  document.getElementById("setupTable").innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("");
  document.getElementById("hz").textContent = D.arm.control_hz;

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

  // ---------------------------------------------------------------- kinematics
  const { d1, a2, a3 } = D.arm;
  function joints(t) {
    const [t1, t2, t3] = t;
    const re = a2 * Math.cos(t2), r = re + a3 * Math.cos(t2 + t3);
    return [[0, 0, 0], [0, 0, d1],
      [re * Math.cos(t1), re * Math.sin(t1), d1 + a2 * Math.sin(t2)],
      [r * Math.cos(t1), r * Math.sin(t1), d1 + a2 * Math.sin(t2) + a3 * Math.sin(t2 + t3)]];
  }

  // ---------------------------------------------------------------- arm view
  const armCanvas = document.getElementById("armCanvas");
  const pathSel = document.getElementById("pathSelect");
  const speedSel = document.getElementById("speedSelect");
  const slider = document.getElementById("wpSlider");
  const playBtn = document.getElementById("playBtn");
  const readout = document.getElementById("jointReadout");
  pathNames.forEach((n) => pathSel.add(new Option(n, n)));
  function fillSpeeds() {
    const keep = speedSel.value;
    speedSel.innerHTML = "";
    Object.keys(D.anim[pathSel.value]).forEach((s) => speedSel.add(new Option(s + " mm/s", s)));
    speedSel.value = D.anim[pathSel.value][keep] ? keep : "200";
  }

  let frame = 0, playing = true, yaw = -0.7, pitch = 0.45, A = null, ach = [];
  function load() {
    A = D.anim[pathSel.value][speedSel.value];
    ach = A.thetas.map((t) => joints(t)[3]);
    frame = 0; slider.max = A.thetas.length - 1; slider.value = 0;
    drawArm();
  }

  let W = 0, H = 0;
  function pr(p) {
    const [x, y, z] = [p[0] - 150, p[1], p[2] - 170];
    const xr = x * Math.cos(yaw) - y * Math.sin(yaw);
    const yr = x * Math.sin(yaw) + y * Math.cos(yaw);
    const zr = z * Math.cos(pitch) - yr * Math.sin(pitch);
    const s = Math.min(W, H) / 560;
    return [W / 2 + xr * s, H / 2 - zr * s];
  }

  function drawArm() {
    const { ctx, w, h } = setup(armCanvas); W = w; H = h;
    // grid
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 1;
    for (let g = -300; g <= 450; g += 50) {
      let a = pr([g, -300, 0]), b = pr([g, 300, 0]);
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      if (g <= 300) { a = pr([-300, g, 0]); b = pr([450, g, 0]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
    }
    [["x", [120, 0, 0], "#d1495b"], ["y", [0, 120, 0], "#1a7f4b"], ["z", [0, 0, 120], "#2f6fb0"]].forEach(([n, v, c]) => {
      const o = pr([0, 0, 0]), e = pr(v);
      ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...o); ctx.lineTo(...e); ctx.stroke();
      ctx.fillStyle = c; ctx.fillText(n, e[0] + 4, e[1]);
    });
    // desired path
    ctx.setLineDash([6, 4]); ctx.strokeStyle = css("--muted"); ctx.lineWidth = 1.5;
    ctx.beginPath(); D.paths[pathSel.value].forEach((p, i) => { const q = pr(p); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke();
    ctx.setLineDash([]);
    // achieved trail
    ctx.strokeStyle = css("--red"); ctx.lineWidth = 2.5;
    ctx.beginPath(); for (let i = 0; i <= frame; i++) { const q = pr(ach[i]); i ? ctx.lineTo(...q) : ctx.moveTo(...q); } ctx.stroke();
    // target point now
    const tq = pr(A.desired[frame]);
    ctx.strokeStyle = css("--text"); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(tq[0], tq[1], 7, 0, 2 * Math.PI); ctx.stroke();
    // arm
    const J = joints(A.thetas[frame]);
    ctx.lineCap = "round"; ctx.strokeStyle = css("--line"); ctx.lineWidth = 6;
    ctx.beginPath(); J.forEach((p, i) => { const q = pr([p[0], p[1], 0]); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke();
    const P = J.map(pr);
    ctx.fillStyle = css("--muted"); ctx.fillRect(P[0][0] - 18, P[0][1] - 4, 36, 8);
    ctx.strokeStyle = css("--accent"); ctx.lineWidth = 9;
    ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke();
    P.forEach((q, i) => {
      ctx.fillStyle = i === 3 ? css("--red") : css("--panel"); ctx.strokeStyle = css("--text"); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q[0], q[1], i === 3 ? 6 : 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    });

    // side panel
    const om = A.omega[frame];
    document.getElementById("jointBars").innerHTML = om.map((o, j) => {
      const pct = Math.min(100, (100 * Math.abs(o)) / D.arm.vel_max_deg[j]);
      return `<div class="jbar"><span>θ${j + 1}</span><div class="track"><div class="fill ${pct > 97 ? "hot" : ""}" style="width:${pct}%"></div></div><span>${Math.round(pct)}%</span></div>`;
    }).join("");
    const e = A.errors[frame];
    document.getElementById("errNow").textContent = fmt(e, e < 1 ? 3 : 1) + " mm";
    const maxE = Math.max(...A.errors);
    const v = document.getElementById("verdict");
    v.className = "verdict " + (maxE <= 1 ? "pass" : "fail");
    v.textContent = maxE <= 1 ? `✓ max ${fmt(maxE, 3)} mm over the whole path` : `✗ max ${fmt(maxE, 1)} mm: a motor hit its limit`;
    const th = A.thetas[frame].map((t) => fmt((t * 180) / Math.PI, 1));
    readout.textContent = `t = ${fmt(frame * A.dt, 2)} s   θ1 ${th[0]}°  θ2 ${th[1]}°  θ3 ${th[2]}°`;
  }

  pathSel.onchange = () => { fillSpeeds(); load(); };
  speedSel.onchange = load;
  slider.oninput = () => { frame = +slider.value; playing = false; playBtn.textContent = "Play"; drawArm(); };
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

  // real-time playback (animation runs at the true speed of the arm)
  let acc = 0, last = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing && A) {
      acc += dt / A.dt;
      if (acc >= 1) {
        frame += Math.floor(acc); acc %= 1;
        if (frame >= A.thetas.length) frame = 0;
        slider.value = frame; drawArm();
      }
    }
    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- generic line chart
  function lineChart(canvas, series, o) {
    const { ctx, w, h } = setup(canvas);
    const m = { l: 52, r: o.xLabels ? 30 : 12, t: o.legend ? 28 : 14, b: 34 };
    const xs = series.flatMap((s) => s.x), ys = series.flatMap((s) => s.y.map((v) => (o.logY ? Math.max(v, 1e-3) : v)));
    const xMin = o.xMin ?? Math.min(...xs), xMax = Math.max(...xs);
    let yMin = o.logY ? Math.floor(Math.log10(Math.min(...ys))) : 0;
    let yMax = o.logY ? Math.ceil(Math.log10(Math.max(...ys, ...(o.refs || [])))) : Math.max(...ys, ...(o.refs || [])) * 1.1;
    if (yMax === yMin) yMax += 1;
    const X = (v) => m.l + ((v - xMin) / (xMax - xMin || 1)) * (w - m.l - m.r);
    const Y = (v) => { const t = o.logY ? Math.log10(Math.max(v, 1e-3)) : v; return h - m.b - ((t - yMin) / (yMax - yMin)) * (h - m.t - m.b); };
    ctx.strokeStyle = css("--line"); ctx.fillStyle = css("--muted"); ctx.lineWidth = 1;
    const ticks = o.logY ? Array.from({ length: yMax - yMin + 1 }, (_, k) => 10 ** (yMin + k)) : Array.from({ length: 5 }, (_, k) => (yMax * k) / 4);
    ticks.forEach((t) => { const y = Y(t); ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke(); ctx.textAlign = "right"; ctx.fillText(o.logY ? String(t) : t.toPrecision(2), m.l - 6, y + 4); });
    ctx.textAlign = "center";
    (o.xTicks || [xMin, (xMin + xMax) / 2, xMax]).forEach((t, i) => ctx.fillText(o.xLabels ? o.xLabels[i] : String(Math.round(t)), X(t), h - m.b + 14));
    ctx.fillText(o.xTitle || "", (m.l + w - m.r) / 2, h - 4);
    ctx.save(); ctx.translate(12, (m.t + h - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(o.yTitle || "", 0, 0); ctx.restore();
    (o.refs || []).forEach((r) => { ctx.setLineDash([5, 4]); ctx.strokeStyle = css("--text"); ctx.beginPath(); ctx.moveTo(m.l, Y(r)); ctx.lineTo(w - m.r, Y(r)); ctx.stroke(); ctx.setLineDash([]); });
    series.forEach((s) => {
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 1.8; ctx.setLineDash(s.dash || []);
      ctx.beginPath(); s.x.forEach((x, i) => (i ? ctx.lineTo(X(x), Y(s.y[i])) : ctx.moveTo(X(x), Y(s.y[i])))); ctx.stroke();
      ctx.setLineDash([]);
      if (s.dots) { ctx.fillStyle = s.color; s.x.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(s.y[i]), 2.5, 0, 2 * Math.PI); ctx.fill(); }); }
    });
    if (o.legend) {
      let lx = m.l, ly = 10;
      series.filter((s) => s.label).forEach((s) => {
        const tw = ctx.measureText(s.label).width;
        if (lx + tw + 30 > w) { lx = m.l; ly += 14; }
        ctx.fillStyle = s.color; ctx.fillRect(lx, ly - 4, 12, 3);
        ctx.fillStyle = css("--text"); ctx.textAlign = "left"; ctx.fillText(s.label, lx + 16, ly);
        lx += tw + 30;
      });
    }
  }

  function drawSweep() {
    const series = pathNames.map((n, i) => ({ x: D.sweep[n].map((r) => r.speed), y: D.sweep[n].map((r) => r.max_mm), color: palette[i], label: n, dots: true }));
    lineChart(document.getElementById("sweepCanvas"), series, { logY: true, refs: [1], xTitle: "path speed (mm/s)", yTitle: "max error (mm)", legend: true, xMin: 0 });
  }

  function drawMaxSpeed() {
    const { ctx, w, h } = setup(document.getElementById("maxSpeedCanvas"));
    const m = { l: 140, r: 46, t: 10, b: 24 };
    const vals = pathNames.map((n) => D.max_speed[n]), mx = Math.max(...vals) * 1.05;
    const bh = (h - m.t - m.b) / pathNames.length;
    pathNames.forEach((n, i) => {
      const y = m.t + i * bh, bw = (vals[i] / mx) * (w - m.l - m.r);
      ctx.fillStyle = palette[i]; ctx.fillRect(m.l, y + bh * 0.18, bw, bh * 0.64);
      ctx.fillStyle = css("--text"); ctx.textAlign = "right"; ctx.fillText(n, m.l - 8, y + bh / 2 + 4);
      ctx.textAlign = "left"; ctx.fillText(vals[i] + " mm/s", m.l + bw + 6, y + bh / 2 + 4);
    });
  }

  function drawMC() {
    const lv = D.mc.map((m) => m.sigma_len_mm);
    const idx = lv.map((_, i) => i);
    const series = [];
    ["Straight line", "Flat circle"].forEach((n, k) => {
      series.push({ x: idx, y: D.mc.map((m) => m.per_path[n].mean), color: palette[k], label: n + " mean", dots: true });
      series.push({ x: idx, y: D.mc.map((m) => m.per_path[n].p95), color: palette[k], label: n + " worst 5%", dash: [5, 4], width: 1.2 });
    });
    lineChart(document.getElementById("mcCanvas"), series, {
      refs: [0.5, 1], xTitle: "build error: link length (mm) / joint offset (°), 1 sigma", yTitle: "RMS error (mm)", legend: true,
      xTicks: idx, xLabels: D.mc.map((m) => `±${m.sigma_len_mm}/${m.sigma_offset_deg}°`),
    });
  }

  function drawCal() {
    const { ctx, w, h } = setup(document.getElementById("calCanvas"));
    const rowsC = D.cal.rows, n = rowsC.length;
    const m = { l: 44, r: 10, t: 26, b: 30 };
    const before = rowsC.map((r) => r["Flat circle"].before), after = rowsC.map((r) => r["Flat circle"].after);
    const mx = Math.max(...before, 1) * 1.1;
    const Y = (v) => h - m.b - (v / mx) * (h - m.t - m.b);
    const gw = (w - m.l - m.r) / n, bw = gw * 0.38;
    ctx.strokeStyle = css("--line"); ctx.fillStyle = css("--muted");
    for (let k = 0; k <= 4; k++) { const v = (mx * k) / 4, y = Y(v); ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke(); ctx.textAlign = "right"; ctx.fillText(v.toFixed(1), m.l - 6, y + 4); }
    before.forEach((b, i) => {
      const x = m.l + i * gw + gw * 0.12;
      ctx.fillStyle = css("--red"); ctx.fillRect(x, Y(b), bw, Y(0) - Y(b));
      ctx.fillStyle = css("--accent"); ctx.fillRect(x + bw, Y(after[i]), bw, Y(0) - Y(after[i]));
    });
    ctx.setLineDash([5, 4]); ctx.strokeStyle = css("--text"); ctx.beginPath(); ctx.moveTo(m.l, Y(1)); ctx.lineTo(w - m.r, Y(1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = css("--muted"); ctx.textAlign = "center"; ctx.fillText("simulated arm", (m.l + w - m.r) / 2, h - 6);
    ctx.save(); ctx.translate(12, (m.t + h - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("RMS circle error (mm)", 0, 0); ctx.restore();
    [["Before calibration", css("--red")], ["After PSO calibration", css("--accent")]].forEach(([lab, c], i) => {
      const lx = m.l + i * 150; ctx.fillStyle = c; ctx.fillRect(lx, 8, 10, 10); ctx.fillStyle = css("--text"); ctx.textAlign = "left"; ctx.fillText(lab, lx + 14, 17);
    });
    const lv = D.cal.level;
    document.getElementById("calHint").textContent =
      `Each arm has ±${lv.sigma_len_mm} mm link and ±${lv.sigma_offset_deg}° offset errors. A second PSO (6 unknowns) finds them from 15 measured poses; the path is then re-planned with the calibrated model. Mean RMS ${fmt(cal.before_mean, 2)} → ${fmt(cal.after_mean, 2)} mm.`;
  }

  function drawConv() {
    const series = D.convergence.map((c, i) => ({ x: c.map((_, k) => k), y: c, color: palette[i % palette.length] }));
    lineChart(document.getElementById("convCanvas"), series, { logY: true, refs: [1], xTitle: "iteration", yTitle: "error (mm)" });
  }

  function drawAll() { if (A) drawArm(); drawSweep(); drawMaxSpeed(); drawMC(); drawCal(); drawConv(); }
  window.addEventListener("resize", drawAll);
  fillSpeeds(); load(); drawAll();
  requestAnimationFrame(tick);
})();
