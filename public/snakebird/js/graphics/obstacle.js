
/**
 * Draws an obstacle on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the obstacle should be drawn on
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number[]} adjVals an array containing the values in the adjacent grid cells
 * (0: left, 1: right, 2: top, 3: bottom, 4: top left, 5: top right, 6: bottom right, 7: bottom left)
 * @param {number} bSize the width and height of the grid cell
 * @param {number} sx the x coordinate of the grid cell in the game state array
 * @param {number} sy the y coordinate of the grid cell in the game state array
 */
function drawObstacle(con, bx, by, adjVals, bSize, sx, sy) {
  const [ssbx, ssby] = [(sx + 900) % 5, (sy + 900) % 5];

  // block
  con.fillStyle = 'rgba(207, 47, 91, 1)';
  con.beginPath();
  con.moveTo(bx - bSize / 2, by - bSize / 2);
  if (adjVals[2] == OBSTACLE) { // top
    con.lineTo(bx - bSize / 2, by - bSize / 2 - 1);
    con.lineTo(bx + bSize / 2, by - bSize / 2 - 1);
  }
  con.lineTo(bx + bSize / 2, by - bSize / 2);
  if (adjVals[1] != OBSTACLE && adjVals[3] != OBSTACLE && adjVals[6] != OBSTACLE) { // round bottom right corner
    con.lineTo(bx + bSize / 2, by + bSize / 3);
    con.arc(bx + bSize / 3, by + bSize / 3, bSize / 6, 0, 0.5 * Math.PI);
  } else {
    if (adjVals[1] == OBSTACLE) { // right
      con.lineTo(bx + bSize / 2 + 1, by - bSize / 2);
      con.lineTo(bx + bSize / 2 + 1, by + bSize / 2);
    }
    con.lineTo(bx + bSize / 2, by + bSize / 2);
  }
  if (adjVals[0] != OBSTACLE && adjVals[3] != OBSTACLE && adjVals[7] != OBSTACLE) { // round bottom left corner
    con.lineTo(bx - bSize / 3, by + bSize / 2);
    con.arc(bx - bSize / 3, by + bSize / 3, bSize / 6, 0.5 * Math.PI, Math.PI);
  } else {
    if (adjVals[3] == OBSTACLE) { // bottom
      con.lineTo(bx + bSize / 4, by + bSize / 2 + 1);
      con.lineTo(bx - bSize / 4, by + bSize / 2 + 1);
    }
    con.lineTo(bx - bSize / 2, by + bSize / 2);
    if (adjVals[0] == OBSTACLE) { // left
      con.lineTo(bx - bSize / 2 - 1, by + bSize / 2);
      con.lineTo(bx - bSize / 2 - 1, by - bSize / 2);
    }
  }
  con.lineTo(bx - bSize / 2, by - bSize / 2);
  con.closePath();
  con.fill();

  // connection to other blocks, if present
  if (adjVals[4] == OBSTACLE) { // top left
    con.beginPath();
    con.moveTo(bx - bSize / 2 + 1, by - bSize / 2 - 1);
    con.arc(bx - 7 * bSize / 10 + 1, by - 3 * bSize / 10 - 1, bSize / 5, 1.5 * Math.PI, 2 * Math.PI);
    con.closePath();
    con.fill();
  }
  if (adjVals[5] == OBSTACLE) { // top right
    con.beginPath();
    con.moveTo(bx + bSize / 2 - 1, by - bSize / 2 - 1);
    con.arc(bx + 7 * bSize / 10 - 1, by - 3 * bSize / 10 - 1, bSize / 5, Math.PI, 1.5 * Math.PI);
    con.closePath();
    con.fill();
  }

  // spots
  const spotVariant = (ssbx * 7 + ssby * 11) % 6;
  if (spotVariant < 3) {
    con.fillStyle = 'rgba(132, 18, 55, 0.3)';
    con.beginPath();
    con.ellipse(bx - bSize * 0.16, by - bSize * 0.12, bSize * 0.16, bSize * 0.1,
      -0.25, 0, Math.PI * 2);
    con.fill();
  } else if (spotVariant < 5) {
    con.fillStyle = 'rgba(255, 166, 191, 0.18)';
    con.beginPath();
    con.ellipse(bx + bSize * 0.14, by + bSize * 0.08, bSize * 0.13, bSize * 0.09,
      0.35, 0, Math.PI * 2);
    con.fill();
  }
}

function drawPlatformPillars(con, state, bSize, bCoord, height) {
  let lowestObstacleRow = -1;
  for (let sy=0; sy<state.height; sy++) {
    for (let sx=0; sx<state.width; sx++) {
      if (state.getVal(sx, sy) == OBSTACLE) lowestObstacleRow = sy;
    }
  }

  con.save();
  for (let sy=0; sy<state.height; sy++) {
    if (sy !== lowestObstacleRow) continue;
    let sx=0;
    while (sx<state.width) {
      if (state.getVal(sx, sy) != OBSTACLE || state.getVal(sx, sy + 1) == OBSTACLE) {
        sx++;
        continue;
      }
      const start = sx;
      while (sx<state.width && state.getVal(sx, sy) == OBSTACLE
          && state.getVal(sx, sy + 1) != OBSTACLE) sx++;
      const runWidth = (sx - start) * bSize;
      const pillarCount = Math.ceil((sx - start) / 5);
      const slotWidth = runWidth / pillarCount;
      const pillarWidth = Math.min(bSize * 1.45, slotWidth * 0.72);
      const [runCenterX, runCenterY] = bCoord(start, sy);
      const runX = runCenterX - bSize / 2;
      const top = runCenterY + bSize / 2 - 0.5;
      const bottom = height + bSize;
      for (let i=0; i<pillarCount; i++) {
        const centerX = runX + slotWidth * (i + 0.5);
        const left = centerX - pillarWidth / 2;
        const right = centerX + pillarWidth / 2;
        const taper = pillarWidth * 0.12;
        con.fillStyle = 'rgba(207, 47, 91, 1)';
        con.beginPath();
        con.moveTo(left, top);
        con.lineTo(right, top);
        con.lineTo(right - taper, bottom);
        con.lineTo(left + taper, bottom);
        con.closePath();
        con.fill();

        con.fillStyle = 'rgba(132, 18, 55, 0.22)';
        con.beginPath();
        con.moveTo(right - pillarWidth * 0.18, top);
        con.lineTo(right, top);
        con.lineTo(right - taper, bottom);
        con.lineTo(right - taper - pillarWidth * 0.12, bottom);
        con.closePath();
        con.fill();

        const spotCount = Math.max(1, Math.floor((height - top) / (bSize * 1.6)));
        for (let k=0; k<spotCount; k++) {
          const y = top + bSize * (0.75 + k * 1.45);
          if (y > height) break;
          const phase = (start * 7 + sy * 11 + i * 5 + k * 3) % 6;
          con.fillStyle = phase < 3 ? 'rgba(132, 18, 55, 0.24)' : 'rgba(255, 166, 191, 0.14)';
          con.beginPath();
          con.ellipse(centerX + Math.sin(phase * 1.7) * pillarWidth * 0.12, y,
            pillarWidth * 0.13, bSize * 0.09, -0.25, 0, Math.PI * 2);
          con.fill();
        }
      }
    }
  }
  con.restore();
}

/**
 * Draws the grass on top of the obstacle on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the grass should be drawn on
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number[]} adjVals an array containing the values in the adjacent grid cells
 * (0: left, 1: right, 2: top, 3: bottom, 4: top left, 5: top right, 6: bottom right, 7: bottom left)
 * @param {number} bSize the width and height of the grid cell
 * @param {number} sx the x coordinate of the grid cell in the game state array
 * @param {number} sy the y coordinate of the grid cell in the game state array
 * @param {number} globalTime a number between 0 and 1 that is used for cyclic animations
 */
function drawGrass(con, bx, by, adjVals, bSize, sx, sy, globalTime) {
  if (adjVals[2] == OBSTACLE) return;

  const phase = globalTime * 2 * Math.PI;
  const left = bx - bSize / 2 - 0.5;
  const right = bx + bSize / 2 + 0.5;
  const top = by - bSize / 2;
  const bottom = by + bSize * 0.08;
  const steps = 10;
  const waveAt = (x, depth = 0, bandPhase = 0) => {
    const gridX = sx + (x - (bx - bSize / 2)) / bSize;
    return top + depth * bSize
      + Math.sin(gridX * 1.8 + phase + sy * 0.35) * bSize * 0.04
      + Math.sin(gridX * 3.4 + phase * 2 + sy * 0.6 + bandPhase) * bSize * 0.012;
  };
  const traceEdge = (depth = 0, bandPhase = 0) => {
    con.moveTo(left, waveAt(left, depth, bandPhase));
    for (let i=1; i<=steps; i++) {
      const x = left + (right - left) * i / steps;
      con.lineTo(x, waveAt(x, depth, bandPhase));
    }
  };
  const fillBand = (topDepth, bottomDepth, color, bandPhase = 0) => {
    con.beginPath();
    traceEdge(topDepth, bandPhase);
    for (let i=steps; i>=0; i--) {
      const x = left + (right - left) * i / steps;
      con.lineTo(x, waveAt(x, bottomDepth, bandPhase + 0.7));
    }
    con.closePath();
    con.fillStyle = color;
    con.fill();
  };

  con.save();
  con.beginPath();
  traceEdge();
  con.lineTo(right, bottom);
  con.lineTo(left, bottom);
  con.closePath();
  con.fillStyle = '#b3214d';
  con.fill();
  con.clip();

  fillBand(0.32, 0.58, '#ce345f', 0.4);
  fillBand(0.16, 0.38, '#e84b73', 0.1);
  fillBand(0, 0.2, '#fa6586');
  fillBand(0.02, 0.09, 'rgba(255, 183, 201, 0.34)', 0.3);
  con.restore();
}
