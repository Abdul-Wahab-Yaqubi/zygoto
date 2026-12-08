
let ovumWasAwake = null;
let ovumWakeStarted = -1;
let ovumCatchStarted = -1;

/** Colours the ovum core blends between when a sperm arrives. */
const OVUM_CORE_PINK = [247, 143, 166];
const OVUM_CORE_ZYGOTE = [142, 91, 208];
const OVUM_CATCH_MS = 900;

/**
 * Start the zygote reaction. Called the moment a sperm enters the ovum.
 */
function wakeOvumZygote() {
  ovumCatchStarted = performance.now();
}

/**
 * Reset the ovum so a new board starts with the sleeping pink core again.
 */
function resetOvumWake() {
  ovumWasAwake = null;
  ovumWakeStarted = -1;
  ovumCatchStarted = -1;
}

/**
 * Draws the ovum exit target on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the target should be drawn on
 * @param {HTMLElement} can the canvas the target should be drawn on
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number} bSize the width and height of the grid cell
 * @param {number} globalSlowTime a number between 0 and 1 that is used for cyclic animations
 * @param {number} fruits the number of remaining fruits. The ovum wakes when this reaches zero.
 * @param {Function} [zoom] a function that applies a zoom and a translation to the context
 */
function drawTarget(con, can, bx, by, bSize, globalSlowTime, fruits, zoom) {
  const awake = fruits <= 0;
  const now = performance.now();
  if (ovumWasAwake === null) ovumWasAwake = awake;
  else if (awake && !ovumWasAwake) ovumWakeStarted = now;
  ovumWasAwake = awake;

  const wakeProgress = awake && ovumWakeStarted >= 0
    ? Math.min(1, (now - ovumWakeStarted) / 1100) : 1;
  const wakeWave = awake && wakeProgress < 1
    ? Math.sin(wakeProgress * Math.PI * 2) * (1 - wakeProgress) : 0;
  const catchProgress = ovumCatchStarted >= 0
    ? Math.min(1, (now - ovumCatchStarted) / OVUM_CATCH_MS) : 0;
  const catchWave = catchProgress > 0 && catchProgress < 1
    ? Math.sin(catchProgress * Math.PI * 2) * (1 - catchProgress) : 0;
  const scaleX = 1 - wakeWave * 0.09 - catchWave * 0.07;
  const scaleY = 1 + wakeWave * 0.16 + catchWave * 0.11;
  const lift = awake && wakeProgress < 1
    ? Math.sin(wakeProgress * Math.PI) * bSize * 0.07 : 0;
  const eyeT = Math.min(1, Math.max(0, (wakeProgress - 0.16) / 0.44));
  const eyeOpen = awake ? eyeT * eyeT * (3 - 2 * eyeT) : 0;

  const radius = bSize * 0.96;
  const innerRadius = radius * 0.52;
  const innerYOffset = bSize * 0.025;
  const con2 = getHiddenContext(can);
  if (typeof zoom === 'function') zoom(con2);

  con2.save();
  con2.translate(bx, by - lift);
  con2.scale(scaleX, scaleY);
  con2.translate(-bx, -by);

  if (catchProgress > 0) { // halo behind the ovum while it becomes a zygote
    con2.fillStyle = `rgba(185, 139, 224, ${0.42 * catchProgress})`;
    con2.beginPath();
    con2.arc(bx, by, radius * 1.12, 0, Math.PI * 2);
    con2.fill();
    if (catchProgress < 1) {
      con2.strokeStyle = `rgba(142, 91, 208, ${0.6 * (1 - catchProgress)})`;
      con2.lineWidth = bSize * 0.055;
      con2.beginPath();
      con2.arc(bx, by, radius * (1 + catchProgress * 0.5), 0, Math.PI * 2);
      con2.stroke();
    }
  }

  con2.fillStyle = '#ffe4d6';
  con2.beginPath();
  con2.arc(bx, by, radius, 0, Math.PI * 2);
  con2.fill();

  con2.fillStyle = catchProgress > 0
    ? `rgb(${OVUM_CORE_PINK.map((channel, i) =>
      Math.round(channel + (OVUM_CORE_ZYGOTE[i] - channel) * catchProgress)).join(', ')})`
    : '#f78fa6';
  con2.beginPath();
  con2.arc(bx, by + innerYOffset, innerRadius, 0, Math.PI * 2);
  con2.fill();

  con2.save();
  con2.beginPath();
  con2.arc(bx, by + innerYOffset, innerRadius, 0, Math.PI * 2);
  con2.clip();
  con2.fillStyle = 'rgba(202, 47, 86, 0.22)';
  con2.beginPath();
  con2.ellipse(bx - innerRadius * 0.28, by + innerYOffset + innerRadius * 0.42,
    innerRadius * 0.62, innerRadius * 0.4, -0.35, 0, Math.PI * 2);
  con2.fill();
  con2.restore();

  con2.fillStyle = '#ffd7df';
  con2.beginPath();
  con2.ellipse(bx + innerRadius * 0.34, by + innerYOffset - innerRadius * 0.34,
    bSize * 0.075, bSize * 0.045, -0.5, 0, Math.PI * 2);
  con2.fill();

  con2.fillStyle = 'rgba(244, 133, 157, 0.55)';
  con2.beginPath();
  con2.arc(bx, by - radius * 0.79, bSize * 0.03, 0, Math.PI * 2);
  con2.fill();

  con2.fillStyle = 'rgba(202, 47, 86, 0.16)';
  for (const side of [-1, 1]) {
    con2.beginPath();
    con2.ellipse(bx + side * bSize * 0.25, by + innerYOffset + bSize * 0.07,
      bSize * 0.04, bSize * 0.025, 0, 0, Math.PI * 2);
    con2.fill();
  }

  if (!awake) {
    con2.save();
    con2.textAlign = 'center';
    con2.textBaseline = 'middle';
    for (let i=0; i<3; i++) {
      const oscZ = (globalSlowTime + i / 3) % 1;
      const fontSize = bSize * 0.25 * (1.4 - oscZ * 0.4);
      con2.font = `600 ${Math.ceil(fontSize)}px 'Fredoka'`;
      borderedText(con2, 'z', bx + (0.1 + oscZ * 0.6) * bSize,
        by - (0.4 + oscZ * 0.4) * bSize,
        'rgba(55, 117, 161, 1)', 'rgba(255, 255, 255, 1)', fontSize * 0.1);
    }
    con2.restore();
  }

  const eyeY = by + innerYOffset - bSize * 0.06;
  const eyeSpacing = bSize * 0.19;
  const eyeRadius = bSize * 0.075;
  if (eyeOpen < 1) {
    con2.save();
    con2.globalAlpha = 1 - eyeOpen;
    con2.strokeStyle = '#6b3d47';
    con2.lineWidth = bSize * 0.022;
    con2.lineCap = 'round';
    for (const side of [-1, 1]) {
      const eyeX = bx + side * eyeSpacing;
      con2.beginPath();
      con2.moveTo(eyeX - bSize * 0.075, eyeY);
      con2.quadraticCurveTo(eyeX, eyeY + bSize * 0.045, eyeX + bSize * 0.075, eyeY);
      con2.stroke();
    }
    con2.restore();
  }

  if (eyeOpen > 0) {
    con2.save();
    con2.globalAlpha = eyeOpen;
    con2.fillStyle = '#6b3d47';
    for (const side of [-1, 1]) {
      const eyeX = bx + side * eyeSpacing;
      con2.beginPath();
      con2.ellipse(eyeX, eyeY, eyeRadius, eyeRadius * (0.7 + eyeOpen * 0.3),
        0, 0, Math.PI * 2);
      con2.fill();
      con2.fillStyle = '#fff7f2';
      con2.beginPath();
      con2.arc(eyeX - bSize * 0.02, eyeY - bSize * 0.025,
        bSize * 0.018, 0, Math.PI * 2);
      con2.fill();
      con2.fillStyle = '#6b3d47';
    }
    con2.restore();
  }

  const mouthY = by + innerYOffset + bSize * 0.15;
  if (!awake || eyeOpen < 0.55) {
    con2.save();
    con2.globalAlpha = awake ? 1 - eyeOpen : 1;
    con2.fillStyle = '#6b3d47';
    con2.beginPath();
    con2.ellipse(bx, mouthY, bSize * 0.034, bSize * 0.026,
      0, 0, Math.PI * 2);
    con2.fill();
    con2.restore();
  }

  if (awake && eyeOpen > 0.45) {
    con2.save();
    con2.globalAlpha = (eyeOpen - 0.45) / 0.55;
    con2.strokeStyle = '#6b3d47';
    con2.lineWidth = bSize * 0.026;
    con2.lineCap = 'round';
    con2.beginPath();
    con2.moveTo(bx - bSize * 0.09, mouthY - bSize * 0.012);
    con2.quadraticCurveTo(bx, mouthY + bSize * 0.085, bx + bSize * 0.09, mouthY - bSize * 0.012);
    con2.stroke();
    con2.restore();
  }

  con2.restore();
  drawHiddenCanvas(con, 0, zoom);
  if (typeof zoom === 'function') con2.restore();
}
