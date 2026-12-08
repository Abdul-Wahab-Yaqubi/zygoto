
/**
 * Draws an acid slime hazard on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the hazard should be drawn on
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number[]} adjVals an array containing the values in the adjacent grid cells
 * (0: left, 1: right, 2: top, 3: bottom, 4: top left, 5: top right, 6: bottom right, 7: bottom left)
 * @param {number} bSize the width and height of the grid cell
 * @param {number} sx the x coordinate of the grid cell in the game state array
 * @param {number} sy the y coordinate of the grid cell in the game state array
 * @param {number} globalTime a number between 0 and 1 that is used for cyclic animations
 */
function drawSpike(con, bx, by, adjVals, bSize, sx, sy, globalTime) {
  const baseColor = '#d8ef3c';
  const bodyWidth = bSize * 0.84;
  const bodyHeight = bSize * 0.62;
  const phase = globalTime * 2 * Math.PI;
  const sideAngles = [-Math.PI / 2, Math.PI / 2, 0, Math.PI];

  const heat = con.createRadialGradient(bx, by - bSize * 0.08, bSize * 0.04,
    bx, by, bSize * 0.72);
  heat.addColorStop(0, 'rgba(255, 247, 105, 0.24)');
  heat.addColorStop(0.55, 'rgba(255, 238, 70, 0.1)');
  heat.addColorStop(1, 'rgba(255, 238, 70, 0)');
  con.fillStyle = heat;
  con.fillRect(bx - bSize * 0.75, by - bSize * 0.75, bSize * 1.5, bSize * 1.5);

  for (let side=0; side<4; side++) {
    if (adjVals[side] != SPIKE && adjVals[side] != OBSTACLE) continue;
    const bridgeWidth = bSize * (adjVals[side] == SPIKE ? 0.23 : 0.18);
    con.save();
    con.translate(bx, by);
    con.rotate(sideAngles[side]);
    con.fillStyle = baseColor;
    con.beginPath();
    con.moveTo(-bridgeWidth, -bodyHeight * 0.27);
    con.bezierCurveTo(-bridgeWidth * 0.92, -bSize * 0.38,
      -bridgeWidth * 0.5, -bSize * 0.52, 0, -bSize * 0.52);
    con.bezierCurveTo(bridgeWidth * 0.5, -bSize * 0.52,
      bridgeWidth * 0.92, -bSize * 0.38, bridgeWidth, -bodyHeight * 0.27);
    con.closePath();
    con.fill();
    con.restore();
  }

  for (let side=0; side<4; side++) {
    if (adjVals[side] == SPIKE || adjVals[side] == OBSTACLE) continue;
    const variant = (sx * 3 + sy * 5 + side) % 3;
    const splashHeight = bSize * (0.4 + variant * 0.025);
    con.save();
    con.translate(bx, by);
    con.rotate(sideAngles[side]);
    con.fillStyle = baseColor;
    con.beginPath();
    con.moveTo(-bSize * 0.18, -bodyHeight * 0.25);
    con.bezierCurveTo(-bSize * 0.19, -bSize * 0.32,
      -bSize * 0.11, -splashHeight, 0, -splashHeight);
    con.bezierCurveTo(bSize * 0.11, -splashHeight,
      bSize * 0.19, -bSize * 0.32, bSize * 0.18, -bodyHeight * 0.25);
    con.closePath();
    con.fill();
    con.restore();
  }

  if (adjVals[3] != SPIKE && adjVals[3] != OBSTACLE) {
    const variant = (sx * 7 + sy * 3) % 3;
    const dripCycle = (globalTime + variant * 0.31) % 1;
    const dripLength = bSize * (0.5 + dripCycle * 0.11);
    con.save();
    con.translate(bx, by);
    con.rotate(Math.PI);
    con.fillStyle = baseColor;
    con.beginPath();
    con.moveTo(-bSize * 0.13, -bodyHeight * 0.25);
    con.bezierCurveTo(-bSize * 0.11, -bSize * 0.36,
      -bSize * 0.065, -dripLength + bSize * 0.07,
      -bSize * 0.055, -dripLength + bSize * 0.025);
    con.bezierCurveTo(-bSize * 0.045, -dripLength - bSize * 0.045,
      bSize * 0.045, -dripLength - bSize * 0.045,
      bSize * 0.055, -dripLength + bSize * 0.025);
    con.bezierCurveTo(bSize * 0.065, -dripLength + bSize * 0.07,
      bSize * 0.11, -bSize * 0.36, bSize * 0.13, -bodyHeight * 0.25);
    con.closePath();
    con.fill();

    if (variant == 0) {
      const dropCycle = (globalTime * 1.4 + sx * 0.17 + sy * 0.23) % 1;
      con.globalAlpha = Math.sin(Math.PI * dropCycle) * 0.72;
      con.beginPath();
      con.arc(bSize * 0.08, -bSize * (0.64 + dropCycle * 0.16),
        bSize * (0.022 + dropCycle * 0.018), 0, Math.PI * 2);
      con.fill();
    }
    con.restore();
  }

  if (adjVals[2] != SPIKE && adjVals[2] != OBSTACLE) {
    for (let i=0; i<2; i++) {
      const cycle = (globalTime * 0.42 + sx * 0.17 + sy * 0.11 + i * 0.5) % 1;
      const x = bx + Math.sin(cycle * Math.PI * 2 + i * 2.2) * bSize * (0.08 + cycle * 0.09);
      const y = by - bSize * (0.32 + cycle * 0.42);
      const radius = bSize * (0.11 + cycle * 0.08);
      const alpha = Math.sin(Math.PI * cycle) * 0.2;
      con.save();
      con.translate(x, y);
      con.scale(1, 0.72);
      const fume = con.createRadialGradient(0, 0, 0, 0, 0, radius);
      fume.addColorStop(0, `rgba(255, 249, 151, ${alpha})`);
      fume.addColorStop(0.55, `rgba(255, 246, 128, ${alpha * 0.45})`);
      fume.addColorStop(1, 'rgba(255, 246, 128, 0)');
      con.fillStyle = fume;
      con.fillRect(-radius, -radius, radius * 2, radius * 2);
      con.restore();
    }
  }

  const wobble = Math.sin(phase + sx * 0.7 + sy * 0.4) * bSize * 0.012;
  con.beginPath();
  con.moveTo(bx - bodyWidth * 0.5, by - bodyHeight * 0.04 + wobble);
  con.bezierCurveTo(bx - bodyWidth * 0.53, by - bodyHeight * 0.36,
    bx - bodyWidth * 0.3, by - bodyHeight * 0.52,
    bx - bodyWidth * 0.08, by - bodyHeight * 0.46);
  con.bezierCurveTo(bx + bodyWidth * 0.14, by - bodyHeight * 0.58,
    bx + bodyWidth * 0.43, by - bodyHeight * 0.4,
    bx + bodyWidth * 0.48, by - bodyHeight * 0.08);
  con.bezierCurveTo(bx + bodyWidth * 0.55, by + bodyHeight * 0.23,
    bx + bodyWidth * 0.35, by + bodyHeight * 0.5,
    bx + bodyWidth * 0.08, by + bodyHeight * 0.47);
  con.bezierCurveTo(bx - bodyWidth * 0.14, by + bodyHeight * 0.56,
    bx - bodyWidth * 0.45, by + bodyHeight * 0.38,
    bx - bodyWidth * 0.5, by - bodyHeight * 0.04 + wobble);
  con.closePath();
  con.fillStyle = baseColor;
  con.fill();

  con.save();
  con.clip();
  con.fillStyle = 'rgba(137, 184, 31, 0.32)';
  con.beginPath();
  con.moveTo(bx - bodyWidth * 0.55, by + bodyHeight * 0.04);
  con.bezierCurveTo(bx - bodyWidth * 0.28, by - bodyHeight * 0.12,
    bx + bodyWidth * 0.14, by + bodyHeight * 0.38,
    bx + bodyWidth * 0.55, by - bodyHeight * 0.02);
  con.lineTo(bx + bodyWidth * 0.55, by + bodyHeight * 0.6);
  con.lineTo(bx - bodyWidth * 0.55, by + bodyHeight * 0.6);
  con.closePath();
  con.fill();

  con.fillStyle = 'rgba(255, 255, 150, 0.28)';
  con.beginPath();
  con.ellipse(bx - bodyWidth * 0.17, by - bodyHeight * 0.2,
    bodyWidth * 0.2, bodyHeight * 0.14, -0.18, 0, Math.PI * 2);
  con.fill();
  con.restore();

  if ((sx + sy) % 4 == 0) {
    con.fillStyle = 'rgba(255, 255, 150, 0.3)';
    con.beginPath();
    con.arc(bx + bodyWidth * 0.23, by - bodyHeight * 0.08, bSize * 0.045, 0, Math.PI * 2);
    con.fill();
  }

  if (adjVals[2] != OBSTACLE) {
    for (let i=0; i<2; i++) {
      const cycle = (globalTime * 0.8 + sx * 0.13 + sy * 0.21 + i * 0.5) % 1;
      const x = bx + Math.sin(cycle * Math.PI * 2 + i * 1.7) * bSize * 0.13;
      const y = by - bSize * (0.36 + cycle * 0.34);
      con.globalAlpha = Math.sin(Math.PI * cycle) * 0.5;
      con.fillStyle = '#fff56a';
      con.beginPath();
      con.arc(x, y, bSize * (0.018 + cycle * 0.018), 0, Math.PI * 2);
      con.fill();
    }
    con.globalAlpha = 1;
  }
}
