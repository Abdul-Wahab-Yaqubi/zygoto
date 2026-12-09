/*
 * Standalone page that draws one big zygote: the ovum with the purple core
 * that the game shows after a sperm reaches it.
 */
(function () {
  const canvas = document.getElementById('zygote');
  const con = canvas.getContext('2d');
  const CORE_PURPLE = '#8e5bd0';
  const CORE_PURPLE_LIGHT = '#a678e0';
  const CORE_PURPLE_DARK = '#6b3fa5';
  const CORE_PINK_SHADE = 'rgba(92, 48, 140, 0.28)';

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    con.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    con.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.34;
    const innerRadius = radius * 0.52;
    const innerYOffset = radius * 0.03;
    const breathe = 1 + Math.sin(now / 1400) * 0.012;

    con.save();
    con.translate(cx, cy);
    con.scale(breathe, breathe);
    con.translate(-cx, -cy);

    // Soft halo.
    const halo = con.createRadialGradient(cx, cy, radius * 0.82, cx, cy, radius * 1.7);
    halo.addColorStop(0, 'rgba(185, 139, 224, 0.36)');
    halo.addColorStop(0.55, 'rgba(142, 91, 208, 0.14)');
    halo.addColorStop(1, 'rgba(142, 91, 208, 0)');
    con.fillStyle = halo;
    con.beginPath();
    con.arc(cx, cy, radius * 1.7, 0, Math.PI * 2);
    con.fill();

    // Ovum shell.
    const shell = con.createRadialGradient(
      cx - radius * 0.32, cy - radius * 0.4, radius * 0.08,
      cx, cy, radius
    );
    shell.addColorStop(0, '#fff6ee');
    shell.addColorStop(0.62, '#ffe4d6');
    shell.addColorStop(1, '#f6cbb8');
    con.fillStyle = shell;
    con.beginPath();
    con.arc(cx, cy, radius, 0, Math.PI * 2);
    con.fill();

    con.strokeStyle = 'rgba(255, 236, 224, 0.9)';
    con.lineWidth = radius * 0.02;
    con.beginPath();
    con.arc(cx, cy, radius * 0.97, 0, Math.PI * 2);
    con.stroke();

    // Purple core.
    const coreY = cy + innerYOffset;
    const core = con.createRadialGradient(
      cx - innerRadius * 0.34, coreY - innerRadius * 0.42, innerRadius * 0.06,
      cx, coreY, innerRadius
    );
    core.addColorStop(0, CORE_PURPLE_LIGHT);
    core.addColorStop(0.68, CORE_PURPLE);
    core.addColorStop(1, CORE_PURPLE_DARK);
    con.fillStyle = core;
    con.beginPath();
    con.arc(cx, coreY, innerRadius, 0, Math.PI * 2);
    con.fill();

    // Shadow inside the core.
    con.save();
    con.beginPath();
    con.arc(cx, coreY, innerRadius, 0, Math.PI * 2);
    con.clip();
    con.fillStyle = CORE_PINK_SHADE;
    con.beginPath();
    con.ellipse(
      cx - innerRadius * 0.22,
      coreY + innerRadius * 0.46,
      innerRadius * 0.74,
      innerRadius * 0.44,
      -0.32,
      0,
      Math.PI * 2
    );
    con.fill();
    con.restore();

    con.strokeStyle = 'rgba(255, 244, 255, 0.35)';
    con.lineWidth = innerRadius * 0.045;
    con.beginPath();
    con.arc(cx, coreY, innerRadius * 0.96, 0, Math.PI * 2);
    con.stroke();

    // Highlight on the core.
    con.fillStyle = 'rgba(255, 226, 250, 0.75)';
    con.beginPath();
    con.ellipse(
      cx - innerRadius * 0.36,
      coreY - innerRadius * 0.42,
      innerRadius * 0.2,
      innerRadius * 0.12,
      -0.6,
      0,
      Math.PI * 2
    );
    con.fill();

    // Tiny granules around the core.
    con.fillStyle = 'rgba(247, 143, 166, 0.6)';
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r = radius * (0.74 + (i % 3) * 0.035);
      con.beginPath();
      con.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, radius * 0.018, 0, Math.PI * 2);
      con.fill();
    }

    // Face on the core.
    const eyeY = coreY - innerRadius * 0.18;
    const eyeSpacing = innerRadius * 0.36;
    const eyeRadius = innerRadius * 0.14;
    con.fillStyle = '#fdf3ff';
    for (const side of [-1, 1]) {
      con.beginPath();
      con.arc(cx + side * eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
      con.fill();
    }
    con.fillStyle = '#3d2258';
    for (const side of [-1, 1]) {
      con.beginPath();
      con.arc(cx + side * eyeSpacing, eyeY, eyeRadius * 0.55, 0, Math.PI * 2);
      con.fill();
    }

    con.strokeStyle = '#fdf3ff';
    con.lineWidth = innerRadius * 0.09;
    con.lineCap = 'round';
    con.beginPath();
    con.arc(cx, coreY + innerRadius * 0.12, innerRadius * 0.3, 0.18 * Math.PI, 0.82 * Math.PI);
    con.stroke();

    con.restore();
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(draw);
})();
