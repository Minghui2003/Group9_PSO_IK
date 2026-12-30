// Factory-cell animation and charts. Data: window.PSO_DATA.cell (from main.py).
(function () {
  const D = window.PSO_DATA;
  const panel = document.getElementById("cellPanel");
  if (!D || !D.cell) {
    if (panel) panel.innerHTML = "<p class='hint'>Factory cell not run. Run <code>python main.py</code> without --no-cell.</p>";
    return;
  }
  const C = D.cell, L = C.layout, S = C.summary;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const fmt = (x, d = 2) => Number(x).toFixed(d);

  // ------------------------------------------------------------- cards
  const cards = [
    ["Mean cycle time", fmt(S.mean_cycle_time_s) + " s", `${fmt(S.parts_per_minute, 1)} parts per minute`, true],
    ["Collision-free cycles", `${S.collision_free_cycles} / ${S.n_parts}`, `min clearance ${fmt(S.min_clearance_mm, 1)} mm`, S.collision_free_cycles === S.n_parts],
    ["Direct moves that hit the pillar", `${S.direct_moves_colliding} / ${S.n_parts}`, `up to ${fmt(S.direct_worst_penetration_mm, 0)} mm deep`, false],
    ["Extra time for the detour", fmt(S.mean_detour_time_s * 1000, 0) + " ms", `max IK error ${fmt(S.max_ik_error_mm, 3)} mm`, true],
  ];
  document.getElementById("cellCards").innerHTML = cards.map(([l, v, t, ok]) =>
    `<div class="card"><div class="label">${l}</div><div class="value">${v}</div>
     <div class="target ${ok ? "pass" : "fail"}">${t}</div></div>`).join("");

  // ------------------------------------------------------------- kinematics
  const { d1, a2, a3 } = D.arm;
  function joints(t) {
    const [t1, t2, t3] = t;
    const re = a2 * Math.cos(t2), r = re + a3 * Math.cos(t2 + t3);
    return [
      [0, 0, 0], [0, 0, d1],
      [re * Math.cos(t1), re * Math.sin(t1), d1 + a2 * Math.sin(t2)],
      [r * Math.cos(t1), r * Math.sin(t1), d1 + a2 * Math.sin(t2) + a3 * Math.sin(t2 + t3)],
    ];
  }

  // ------------------------------------------------------------- view
  const canvas = document.getElementById("cellCanvas");
  const slider = document.getElementById("cellSlider");
  const readout = document.getElementById("cellReadout");
  const playBtn = document.getElementById("cellPlay");
  const speedSel = document.getElementById("cellSpeed");
  slider.max = C.frames.length - 1;
  let frame = 0, playing = true, yaw = -2.2, pitch = 0.55;

  function setup() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "11px Segoe UI, system-ui, sans-serif";
    return { ctx, w, h };
  }
  function rot(p) {
    const [x, y, z] = [p[0] - 180, p[1], p[2] - 120];
    const xr = x * Math.cos(yaw) - y * Math.sin(yaw);
    const yr = x * Math.sin(yaw) + y * Math.cos(yaw);
    return [xr, z * Math.cos(pitch) - yr * Math.sin(pitch), yr * Math.cos(pitch) + z * Math.sin(pitch)];
  }
  let W = 0, H = 0;
  const pr = (p) => { const r = rot(p), s = Math.min(W, H) / 640; return [W / 2 + r[0] * s, H / 2 - r[1] * s]; };
  const depth = (p) => rot(p)[2];

  function boxFaces(lo, hi) {
    const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    return [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]].map((f) => f.map((i) => v[i]));
  }
  const colors = { Pillar: "#d1495b", Conveyor: "#8a8f98", Tray: "#e09f3e", Part: "#7b4fa0" };

  function partBox(top) {
    const s = 14;
    return [[top[0] - s, top[1] - s, top[2] - L.part_h], [top[0] + s, top[1] + s, top[2]]];
  }

  // pre-compute gripper trail per frame
  const ee = C.frames.map((f) => joints(f.t)[3]);

  function draw() {
    const { ctx, w, h } = setup(); W = w; H = h;
    const f = C.frames[frame];
    const J = joints(f.t);

    // floor grid
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 1;
    for (let g = -300; g <= 500; g += 50) {
      let a = pr([g, -320, 0]), b = pr([g, 320, 0]);
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      if (g <= 300) { a = pr([-300, g, 0]); b = pr([500, g, 0]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
    }

    // collect faces: obstacles + parts
    const faces = [];
    L.obstacles.forEach((b) => boxFaces(b.lo, b.hi).forEach((fc) => faces.push([fc, colors[b.name], b.name === "Pillar" ? 0.75 : 0.85])));
    for (let i = 0; i < f.n; i++) {
      const [lo, hi] = partBox(L.pockets[i]);
      boxFaces(lo, hi).forEach((fc) => faces.push([fc, colors.Part, 1]));
    }
    const held = f.h ? J[3] : null;
    const waiting = !f.h && f.n < L.pockets.length;
    if (held) { const [lo, hi] = partBox(held); boxFaces(lo, hi).forEach((fc) => faces.push([fc, colors.Part, 1])); }
    if (waiting) { const [lo, hi] = partBox(L.pick); boxFaces(lo, hi).forEach((fc) => faces.push([fc, colors.Part, 1])); }

    // painter's algorithm: far faces first
    faces.map(([fc, col, a]) => [fc, col, a, fc.reduce((s, p) => s + depth(p), 0) / 4])
      .sort((A, B) => B[3] - A[3])
      .forEach(([fc, col, a]) => {
        ctx.globalAlpha = a; ctx.fillStyle = col; ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 0.8;
        ctx.beginPath(); fc.map(pr).forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.closePath();
        ctx.fill(); ctx.stroke();
      });
    ctx.globalAlpha = 1;

    // gripper trail for the current cycle
    let start = frame; while (start > 0 && !(C.frames[start].ph === "Descend to pick" && C.frames[start - 1].ph !== "Descend to pick")) start--;
    ctx.strokeStyle = css("--accent"); ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
    ctx.beginPath(); for (let i = start; i <= frame; i++) { const q = pr(ee[i]); i === start ? ctx.moveTo(...q) : ctx.lineTo(...q); } ctx.stroke();
    ctx.globalAlpha = 1;

    // arm: shadow, links, joints
    ctx.lineCap = "round";
    ctx.strokeStyle = css("--line"); ctx.lineWidth = 8;
    ctx.beginPath(); J.forEach((p, i) => { const q = pr([p[0], p[1], 0]); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke();
    const P = J.map(pr);
    ctx.fillStyle = css("--muted"); ctx.fillRect(P[0][0] - 20, P[0][1] - 5, 40, 10);
    ctx.strokeStyle = css("--accent"); ctx.lineWidth = 11;
    ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke();
    P.forEach((q, i) => {
      ctx.fillStyle = i === 3 ? (f.h ? css("--good") : css("--red")) : css("--panel");
      ctx.strokeStyle = css("--text"); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q[0], q[1], i === 3 ? 6 : 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    });

    const deg = f.t.map((t) => fmt((t * 180) / Math.PI, 1));
    const part = Math.min(f.n + (f.h ? 1 : 0) || 1, L.pockets.length);
    readout.textContent = `t = ${fmt(frame / L.fps, 2)} s   part ${part}/${L.pockets.length}   ${f.ph}   θ = (${deg.join("°, ")}°)`;
  }

  slider.oninput = () => { frame = +slider.value; playing = false; playBtn.textContent = "Play"; draw(); };
  playBtn.onclick = () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; };
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag[0]) * 0.01;
    pitch = Math.max(-0.1, Math.min(1.4, pitch + (e.clientY - drag[1]) * 0.01));
    drag = [e.clientX, e.clientY]; draw();
  });
  canvas.addEventListener("pointerup", () => (drag = null));

  let acc = 0, last = performance.now();
  function tick(now) {
    const dt = (now - last) / 1000; last = now;
    if (playing) {
      acc += dt * L.fps * +speedSel.value;
      if (acc >= 1) { frame = (frame + Math.floor(acc)) % C.frames.length; acc %= 1; slider.value = frame; draw(); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ------------------------------------------------------------- bar charts
  function bars(id, groups, colors, labels, refs, yTitle) {
    const cv = document.getElementById(id);
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "11px Segoe UI, system-ui, sans-serif";
    const m = { l: 48, r: 10, t: 24, b: 30 };
    const all = groups.flat().concat(refs);
    const lo = Math.min(0, ...all), hi = Math.max(...all) * 1.1;
    const Y = (v) => h - m.b - ((v - lo) / (hi - lo)) * (h - m.t - m.b);
    const n = groups[0].length, gw = (w - m.l - m.r) / n, bw = (gw * 0.7) / groups.length;
    ctx.fillStyle = css("--muted"); ctx.strokeStyle = css("--line");
    for (let k = 0; k <= 4; k++) {
      const v = lo + ((hi - lo) * k) / 4, y = Y(v);
      ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(v.toFixed(Math.abs(hi - lo) < 10 ? 1 : 0), m.l - 6, y + 4);
    }
    ctx.save(); ctx.translate(12, (m.t + h - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText(yTitle, 0, 0); ctx.restore();
    groups.forEach((g, gi) => g.forEach((v, i) => {
      const x = m.l + i * gw + gw * 0.15 + gi * bw;
      ctx.fillStyle = colors[gi];
      ctx.fillRect(x, Math.min(Y(v), Y(0)), bw - 1, Math.abs(Y(v) - Y(0)));
    }));
    ctx.fillStyle = css("--muted"); ctx.textAlign = "center";
    for (let i = 0; i < n; i++) ctx.fillText(String(i + 1), m.l + (i + 0.5) * gw, h - m.b + 14);
    ctx.fillText("part", (m.l + w - m.r) / 2, h - 4);
    ctx.strokeStyle = css("--text"); ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(w - m.r, Y(0)); ctx.stroke();
    refs.forEach((r) => { ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(m.l, Y(r)); ctx.lineTo(w - m.r, Y(r)); ctx.stroke(); ctx.setLineDash([]); });
    let lx = m.l;
    labels.forEach((lab, i) => {
      ctx.fillStyle = colors[i]; ctx.fillRect(lx, 6, 10, 10);
      ctx.fillStyle = css("--text"); ctx.textAlign = "left"; ctx.fillText(lab, lx + 14, 15);
      lx += ctx.measureText(lab).width + 34;
    });
  }
  function drawCharts() {
    bars("clearCanvas",
      [C.cycles.map((c) => c.direct_min_clearance_mm), C.cycles.map((c) => c.min_clearance_mm)],
      [css("--red"), css("--accent")], ["Direct joint move", "PSO planned path"], [L.safety], "min clearance (mm)");
    bars("cycleCanvas", [C.cycles.map((c) => c.cycle_time_s)], [css("--good")],
      [`Cycle time (mean ${fmt(S.mean_cycle_time_s)} s)`], [], "seconds");
  }
  window.addEventListener("resize", () => { draw(); drawCharts(); });
  draw(); drawCharts();
})();
