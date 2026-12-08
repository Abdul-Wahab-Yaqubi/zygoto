
/**
 * Draw a single snake
 * @param {GameDrawer} gd the game drawer calling this method
 * @param {GameState} state the (old) game state
 * @param {CanvasRenderingContext2D} con the context of the canvas
 * @param {HTMLElement} can the canvas the target should be drawn on
 * @param {number} bSize the size of a single grid cell
 * @param {Function} bCoord a function that takes the x and y coordinates of a grid cell in the game
 * state array as parameters and returns an array with the corresponding x and y coordinates of the
 * center of the grid cell on the canvas
 * @param {Queue} partQ a queue with the body parts of the snake
 * @param {string} color the color of the snake
 * @param {number[]} offset the offset the snake should be moved by
 * @param {number[][]} borderArr an array that will be modified to reflect whether a snake is close
 * to the game board border
 * @param {number} globalTime a number between 0 and 1 that is used for cyclic animations
 * @param {number} globalSlowTime a number between 0 and 1 that is used for slow cyclic animations
 * @param {Function} [zoom] a function that applies a zoom and a translation to the context
 * @param {number} [mvSnProg] if not -1, either between 0 and 1, specifying the progress of the first
 * movement of the snake's head or 2, specifying that the snake already moved its head (if it is -1,
 * this snake only falls but was not actively moved by the player)
 * @param {boolean} [fallThrough] if set to true, snakes that fall out of the board will appear again on the other side of the board
 * @param {number} [disProgr] a number between 0 and 1 indicating the disappearing progress (1 = snake disappeared)
 * @param {any[]} [portation] an array indicating portation: [isBeingPorted, progr, startHeadX, startHeadY, endHeadX, endHeadY, port1X, port1Y, port2X, port2Y]
 * @param {number} [targetProgr] a number between 0 and 1 indicating the disappearing progress when the snake reached the taregt (1 = snake disappeared)
 * @param {boolean} [isActive] whether this snake is the one currently selected by the player
 * @return {object} a zzzInfo object to be passed to drawZZZ
 */
function drawSnakebird(gd, state, con, can, bSize, bCoord, partQ, color, offset, borderArr, globalTime, globalSlowTime, zoom, mvSnProg = -1,
    fallThrough = false, disProgr = 0, portation = [false], targetProgr = 0, isActive = false) {
  const zzzInfo = {};
  const oscSlow = Math.sin(globalSlowTime * 2 * Math.PI + getAddVar(color));
  let gdAniAteFruit = gd._aniAteFruit;
  disProgr *= disProgr;
  const con2 = getHiddenContext(can);
  if (typeof zoom === 'function') zoom(con2);
  const spermColor = mix(color, 'rgba(255, 240, 222, 1)', 0.2);
  const lightColor = lighten(spermColor, 0.35);
  const shadowColor = mix(spermColor, 'rgba(196, 111, 124, 1)', 0.82);
  const rimColor = mix(spermColor, 'rgba(104, 48, 58, 1)', 0.5);
  let len = partQ.length;
  if (mvSnProg == 2 && !gdAniAteFruit) len--;

  let headAngle = 0; let eyelidsClosed = isActive ? 0 : 0.65;
  if (oscSlow > 0.97) {
    eyelidsClosed = eyelidsClosed + ((oscSlow - 0.97) / 0.03) * (1 - eyelidsClosed);
  }

  let noHead = false; const oldLen = len;
  if (targetProgr > 0) {
    const nPartQ = new Queue();
    for (let i=0; i<partQ.length; i++) nPartQ.pushBack(partQ.get(i));
    partQ = nPartQ;
    mvSnProg = (targetProgr * len) % 1;
    len = Math.ceil((1 - targetProgr) * len);
    if (oldLen - len >= 1) noHead = true;
    gdAniAteFruit = false;
  }

  const origOffset = offset;
  if (targetProgr == 0 || len > 1) {
    for (let i=len-1; i>=0; i--) {
      const [x, y] = partQ.get(i);
      const off = calcOffset(offset, i, mvSnProg, gd, len, partQ, x, y, gdAniAteFruit, targetProgr == 0, targetProgr > 0 ? origOffset : [0, 0]);
      gd._getAllOffsets(state, x, y, off, borderArr);
    } // necessary for correctly filling borderArr
  }

  const [orig_0x, orig_0y] = partQ.get(0);
  const origOff = calcOffset(origOffset, 0, -1, gd, len, partQ, orig_0x, orig_0y, gdAniAteFruit);
  const [orig_0ox, orig_0oy, orig_0drawAt] = gd._getAllOffsets(state, orig_0x, orig_0y, origOff, undefined, fallThrough);
  if (targetProgr > 0) {
    const fPos = partQ.getFront();
    const [lastPos] = getPosDiff(partQ, 0, oldLen); // 0: left, 1: top, 2: right, 3: bottom
    if (lastPos == 0) partQ.pushFront([fPos[0] + 1, fPos[1]]);
    else if (lastPos == 1) partQ.pushFront([fPos[0], fPos[1] + 1]);
    else if (lastPos == 2) partQ.pushFront([fPos[0] - 1, fPos[1]]);
    else partQ.pushFront([fPos[0], fPos[1] - 1]);
    len++;
  }

  const drawArrA = []; const drawArrA_1 = [];
  const drawArrB = [];

  let lx, ly;
  for (let i=len-1; i>=0; i--) { // prepare colored snake array
    const [lastPos, nextPos] = getPosDiff(partQ, i, len); // 0: left, 1: top, 2: right, 3: bottom
    const lastLastPos = i < len-1 ? getPosDiff(partQ, i + 1, len)[0] : lastPos;
    let [x, y] = partQ.get(i);
    if (fallThrough) {
      if (i < len-1) {
        const xd = x - lx, yd = y - ly;
        if (xd >= 2) x -= state.width;
        if (xd <= -2) x += state.width;
        if (yd >= 2) y -= state.height;
        if (yd <= -2) y += state.height;
      }
      lx = x; ly = y;
    }
    const off = calcOffset(offset, i, mvSnProg, gd, len, partQ, x, y, gdAniAteFruit, false, targetProgr > 0 ? origOffset : [0, 0]);
    const [ox, oy, drawAt] = gd._getAllOffsets(state, x, y, off, undefined, fallThrough);
    drawArrA.push([[i, lastLastPos, lastPos, nextPos], [ox, oy, drawAt]]);
    drawArrA_1.push([x, y]);
    if (i == 0 && (len > 2 || (len > 1 && (mvSnProg < -0.5 || mvSnProg > 1.5)))) {
      if (lastPos == 0) headAngle = 0;
      else if (lastPos == 1) headAngle = 0.5 * Math.PI;
      else if (lastPos == 2) headAngle = Math.PI;
      else headAngle = -0.5 * Math.PI;
    }
  }
  drawArrA_1.reverse();

  for (let i=len-1; i>=0; i--) { // prepare snake with rounded corners array
    const [lastPos, nextPos] = getPosDiff(partQ, i, len); // 0: left, 1: top, 2: right, 3: bottom
    const lA = (lastPos == 0 || nextPos == 0) ? -1 : 0; // left add
    const tA = (lastPos == 1 || nextPos == 1) ? -1 : 0; // top add
    const rA = (lastPos == 2 || nextPos == 2) ? 1 : 0; // right add
    const bA = (lastPos == 3 || nextPos == 3) ? 1 : 0; // bottom add
    let [x, y] = partQ.get(i);
    if (fallThrough) {
      if (i < len-1) {
        const xd = x - lx, yd = y - ly;
        if (xd >= 2) x -= state.width;
        if (xd <= -2) x += state.width;
        if (yd >= 2) y -= state.height;
        if (yd <= -2) y += state.height;
      }
      lx = x; ly = y;
    }
    const off = calcOffset(offset, i, mvSnProg, gd, len, partQ, x, y, gdAniAteFruit, true, targetProgr > 0 ? origOffset : [0, 0]);
    const [ox, oy, drawAt] = gd._getAllOffsets(state, x, y, off, undefined, fallThrough);
    drawArrB.push([[i, lastPos, nextPos, lA, tA, rA, bA], [ox, oy, drawAt]]);
  }


  const pA = [];
  let trans = portation[0] ? (portation[1] <= 0.5 ? (0.5 - portation[1]) / 0.5 : (portation[1] - 0.5) / 0.5) : 1;
  trans = 1 - ((1 - trans) * (1 - trans));

  if (len > 1 && drawArrA.length > 1) {
    const [[, headLastLastPos, headLastPos, headNextPos], [headOx, headOy, headDrawAt]] = drawArrA[drawArrA.length - 1];
    const [[, , ,], [nextOx, nextOy, nextDrawAt]] = drawArrA[drawArrA.length - 2];
    let [headX, headY] = bCoord(headOx + headDrawAt[0][0], headOy + headDrawAt[0][1]);
    if (mvSnProg >= 0 && mvSnProg <= 1) {
      [headX, headY] = getEndMoves(headLastLastPos, headLastPos, headNextPos, headX, headY, bSize, mvSnProg)[6];
    }
    const [nextX, nextY] = bCoord(nextOx + nextDrawAt[0][0], nextOy + nextDrawAt[0][1]);
    headAngle = Math.atan2(headY - nextY, headX - nextX);
  }
  const getSpermTail = (k) => {
    let points; let targetTrans = 1;
    if (len > 1) {
      points = [];
      for (let q=drawArrA.length - 1; q>=0; q--) {
        const [[i, lastLastPos, lastPos, nextPos], [ox, oy, drawAt]] = drawArrA[q];
        let [bx, by] = bCoord(ox + drawAt[k][0], oy + drawAt[k][1]);
        if (i == 0 && mvSnProg >= 0 && mvSnProg <= 1) {
          [bx, by] = getEndMoves(lastLastPos, lastPos, nextPos, bx, by, bSize, mvSnProg)[6];
        }
        points.push([bx, by]);
      }
    } else if (len === 1 && !noHead) {
      const [[, lastLastPos, lastPos, nextPos], [ox, oy, drawAt]] = drawArrA[drawArrA.length - 1];
      let [bx, by] = bCoord(ox + drawAt[k][0], oy + drawAt[k][1]);
      if (mvSnProg >= 0 && mvSnProg <= 1) {
        [bx, by] = getEndMoves(lastLastPos, lastPos, nextPos, bx, by, bSize, mvSnProg)[6];
      }
      if (targetProgr > 0) {
        [bx, by] = bCoord(orig_0ox + orig_0drawAt[k][0], orig_0oy + orig_0drawAt[k][1]);
        targetTrans = 1 - mvSnProg;
      }
      const xSign = state.targetXDistance > 0 ? -1 : 1;
      const localPoints = [
        [-0.22 * bSize * xSign, 0],
        [-0.42 * bSize * xSign, 0.035 * bSize],
        [-0.62 * bSize * xSign, -0.055 * bSize],
        [-0.82 * bSize * xSign, 0.035 * bSize],
        [-1.02 * bSize * xSign, -0.02 * bSize],
      ];
      const cos = Math.cos(headAngle), sin = Math.sin(headAngle);
      points = localPoints.map(([x, y]) => [bx + x * cos - y * sin, by + x * sin + y * cos]);
    }
    if (!points || points.length < 2) return null;
    return [points, trans * targetTrans];
  };

  if (disProgr > 0) {
    const shrink = 1 - disProgr;
    const patterns = [
      [[-0.15, -0.1, 1.7], [0.3, 0.4, 0.7], [-0.38, 0.18, 0.55], [0.12, -0.38, 0.6], [0.42, -0.12, 0.45]],
      [[-0.3, 0, 0.7], [0.2, -0.2, 1.3], [0.25, 0.3, 0.9], [-0.42, -0.28, 0.5], [0.38, 0.38, 0.55]],
      [[0, -0.1, 1.9], [0.1, 0.4, 0.8], [-0.28, 0.32, 0.6], [0.3, -0.34, 0.55], [-0.42, -0.12, 0.4]],
      [[0.1, -0.1, 1.6], [-0.3, 0.4, 0.5], [-0.12, 0.38, 0.55], [0.38, 0.28, 0.6], [-0.4, -0.22, 0.45]],
      [[0, 0.2, 1.8], [-0.4, -0.35, 0.5], [0.3, -0.3, 0.7], [-0.25, -0.42, 0.5], [0.38, 0.12, 0.55]],
      [[0, 0, 1.8], [0.28, -0.22, 0.6], [-0.3, 0.25, 0.55], [0.08, 0.38, 0.45], [-0.38, -0.1, 0.4]],
      [[-0.2, 0.2, 1.9], [0, -0.3, 0.9], [0.3, 0, 0.6], [-0.38, 0.12, 0.5], [0.22, 0.34, 0.55], [-0.08, -0.42, 0.45]],
    ];
    const drawParticle = (x, y, radius) => {
      if (radius <= 0.01 || trans <= 0) return;
      const gradient = con2.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.05, x, y, radius);
      gradient.addColorStop(0, transparentize(lightColor, trans));
      gradient.addColorStop(0.62, transparentize(spermColor, trans));
      gradient.addColorStop(1, transparentize(shadowColor, trans));
      con2.fillStyle = gradient;
      con2.beginPath();
      con2.arc(x, y, radius, 0, 2 * Math.PI);
      con2.fill();
    };
    for (let k=0; k<drawArrB[0][1][2].length; k++) {
      for (let q=0; q<drawArrB.length; q++) {
        const [[i, lastPos, nextPos, lA, tA, rA, bA], [ox, oy, drawAt]] = drawArrB[q];
        const [bx, by] = bCoord(ox + drawAt[k][0], oy + drawAt[k][1]);
        for (const [px, py, scale] of patterns[i % 7])
          drawParticle(bx + px * bSize, by + py * bSize, scale * bSize * 0.14 * shrink);
      }
      if (len === 1) {
        const tail = getSpermTail(k);
        if (tail) {
          const sizes = [0.09, 0.075, 0.055, 0.035];
          for (let i=0; i<sizes.length; i++) {
            const point = tail[0][Math.min(i + 1, tail[0].length - 1)];
            drawParticle(point[0], point[1], sizes[i] * bSize * shrink * tail[1]);
          }
        }
      }
    }
    drawHiddenCanvas(con, 0, zoom);
    if (typeof zoom === 'function') con2.restore();
    zzzInfo.vars = [bSize, portation, len, bCoord];
    zzzInfo.arr = [];
    return zzzInfo;
  }

  for (let k=0; k<drawArrA[0][1][2].length; k++) {
    pA[k] = [];
    for (let i=0; i<drawArrA_1.length; i++) pA[k].push([drawArrA_1[i][0] + drawArrA[0][1][2][k][0] + offset[0], drawArrA_1[i][1] + drawArrA[0][1][2][k][1] + offset[1]]);
    scaleCon(con2, state, portation, pA[k], len, bCoord);
    const tail = getSpermTail(k);
    if (tail) drawSpermTail(con2, tail[0], bSize, globalTime, spermColor, lightColor, shadowColor, tail[1], rimColor);
    restoreCon(con2, portation);
  }

  let con3 = getHiddenContext(can, true, 1);
  if (typeof zoom === 'function') zoom(con3);
  con3.fillStyle = 'rgba(255, 255, 255, 1)';
  for (let k=0; k<drawArrB[0][1][2].length; k++) { // draw snake with rounded corners
    scaleCon(con3, state, portation, pA[k], len, bCoord);
    const tail = getSpermTail(k);
    if (tail) {
      const maskColor = 'rgba(255, 255, 255, 1)';
      drawSpermTail(con3, tail[0], bSize, globalTime, maskColor, maskColor, maskColor, 1);
    }
    for (let q=0; q<(targetProgr > 0 ? drawArrB.length - 1 : drawArrB.length); q++) {
      const [[i, lastPos, nextPos, lA, tA, rA, bA], [ox, oy, drawAt]] = drawArrB[q];
      const [bx, by] = bCoord(ox + drawAt[k][0], oy + drawAt[k][1]);
      con3.beginPath();
      con3.moveTo(bx, by - bSize / 2 + tA);
      if ((i == 0 && i == len-1)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 2 && nextPos != 1 && nextPos != 2)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 1)
          || ((mvSnProg >= 0 && mvSnProg <= 0.5 || targetProgr > 0) && i == 1 && lastPos != 1 && lastPos != 2)
          || (mvSnProg >= 0 && mvSnProg <= 0.5 && i == 0)
          || (i == len-1 && nextPos != 1 && nextPos != 2)
          || (i == 0 && lastPos != 1 && lastPos != 2)
          || (lastPos != 1 && lastPos != 2 && nextPos != 1 && nextPos != 2)) // draw top right rounded corner
        con3.arc(bx + bSize / 4 + rA, by - bSize / 4 + tA, bSize / 4, 1.5 * Math.PI, 2 * Math.PI);
      else
        con3.lineTo(bx + bSize / 2 + rA, by - bSize / 2 + tA);
      if ((i == 0 && i == len-1)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 2 && nextPos != 2 && nextPos != 3)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 1)
          || ((mvSnProg >= 0 && mvSnProg <= 0.5 || targetProgr > 0) && i == 1 && lastPos != 2 && lastPos != 3)
          || (mvSnProg >= 0 && mvSnProg <= 0.5 && i == 0)
          || (i == len-1 && nextPos != 2 && nextPos != 3)
          || (i == 0 && lastPos != 2 && lastPos != 3)
          || (lastPos != 2 && lastPos != 3 && nextPos != 2 && nextPos != 3)) // draw bottom right rounded corner
        con3.arc(bx + bSize / 4 + rA, by + bSize / 4 + bA, bSize / 4, 0, 0.5 * Math.PI);
      else
        con3.lineTo(bx + bSize / 2 + rA, by + bSize / 2 + bA);
      if ((i == 0 && i == len-1)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 2 && nextPos != 3 && nextPos != 0)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 1)
          || ((mvSnProg >= 0 && mvSnProg <= 0.5 || targetProgr > 0) && i == 1 && lastPos != 3 && lastPos != 0)
          || (mvSnProg >= 0 && mvSnProg <= 0.5 && i == 0)
          || (i == len-1 && nextPos != 3 && nextPos != 0)
          || (i == 0 && lastPos != 3 && lastPos != 0)
          || (lastPos != 3 && lastPos != 0 && nextPos != 3 && nextPos != 0)) // draw bottom left rounded corner
        con3.arc(bx - bSize / 4 + lA, by + bSize / 4 + bA, bSize / 4, 0.5 * Math.PI, 1 * Math.PI);
      else
        con3.lineTo(bx - bSize / 2 + lA, by + bSize / 2 + bA);
      if ((i == 0 && i == len-1)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 2 && nextPos != 0 && nextPos != 1)
          || (mvSnProg >= 0.5 && mvSnProg <= 1 && !gdAniAteFruit && i == len - 1)
          || ((mvSnProg >= 0 && mvSnProg <= 0.5 || targetProgr > 0) && i == 1 && lastPos != 0 && lastPos != 1)
          || (mvSnProg >= 0 && mvSnProg <= 0.5 && i == 0)
          || (i == len-1 && nextPos != 0 && nextPos != 1)
          || (i == 0 && lastPos != 0 && lastPos != 1)
          || (lastPos != 0 && lastPos != 1 && nextPos != 0 && nextPos != 1)) // draw top left rounded corner
        con3.arc(bx - bSize / 4 + lA, by - bSize / 4 + tA, bSize / 4, 1 * Math.PI, 1.5 * Math.PI);
      else
        con3.lineTo(bx - bSize / 2 + lA, by - bSize / 2 + tA);
      con3.lineTo(bx, by - bSize / 2 + tA);
      con3.closePath();
      con3.fill();
    }
    restoreCon(con3, portation);
  }

  if (typeof zoom === 'function') con2.restore();
  con2.globalCompositeOperation = 'destination-in';
  drawHiddenCanvas(con2, 1); // draw snake with rounded corners
  con2.globalCompositeOperation = 'source-over';

  zzzInfo.vars = [bSize, portation, len, bCoord];
  zzzInfo.arr = [];

  if (state.targetXDistance > 0) headAngle += Math.PI;
  if (typeof zoom === 'function') zoom(con2);
  for (let k=0; k<drawArrA[0][1][2].length; k++) { // draw snake head
    pA[k] = [];
    for (let i=0; i<drawArrA_1.length; i++) pA[k].push([drawArrA_1[i][0] + drawArrA[0][1][2][k][0] + offset[0], drawArrA_1[i][1] + drawArrA[0][1][2][k][1] + offset[1]]);
    scaleCon(con2, state, portation, pA[k], len, bCoord);

    const [[i, lastLastPos, lastPos, nextPos], [ox, oy, drawAt]] = drawArrA[ drawArrA.length - 1 ];
    let [bx, by] = bCoord(ox + drawAt[k][0], oy + drawAt[k][1]);
    if (mvSnProg >= 0 && mvSnProg <= 1) { // draw active snake movement
      let [[fsx1, fsy1, fsx2, fsy2], [fmx1, fmy1, fmx2, fmy2], [fex1, fey1, fex2, fey2],
        [lsx1, lsy1, lsx2, lsy2], [lmx1, lmy1, lmx2, lmy2], [lex1, ley1, lex2, ley2], [cx, cy]]
        = getEndMoves(lastLastPos, lastPos, nextPos, bx, by, bSize, mvSnProg);
      [bx, by] = [cx, cy];
    }
    if (!noHead) { // snake head indicator
      let xSign = 1; // look right
      if (state.targetXDistance > 0) xSign = -1; // look left

      let targetTrans = 1;
      if (targetProgr > 0) { [bx, by] = bCoord(orig_0ox + orig_0drawAt[k][0], orig_0oy + orig_0drawAt[k][1]); targetTrans = 1 - mvSnProg; }
      con2.save();
      con2.translate(bx, by); con2.rotate(headAngle);

      const alpha = trans * targetTrans;
      const shortBody = len <= 3;
      const headRadiusX = (shortBody ? 0.41 : 0.47) * bSize;
      const headRadiusY = (shortBody ? 0.40 : 0.42) * bSize;
      const gradientRadius = (shortBody ? 0.49 : 0.55) * bSize;

      const headGradient = con2.createRadialGradient(-0.14 * bSize * xSign, -0.18 * bSize, 0.02 * bSize, 0, 0, gradientRadius);
      headGradient.addColorStop(0, transparentize(lightColor, alpha));
      headGradient.addColorStop(0.62, transparentize(spermColor, alpha));
      headGradient.addColorStop(1, transparentize(shadowColor, alpha));
      con2.fillStyle = headGradient;
      con2.strokeStyle = transparentize(rimColor, alpha * 0.5);
      con2.lineWidth = bSize * 0.026;
      con2.beginPath();
      con2.ellipse(0, 0, headRadiusX, headRadiusY, 0, 0, 2 * Math.PI);
      con2.fill();
      con2.stroke();

      con2.fillStyle = transparentize('rgba(255, 255, 255, 1)', alpha * 0.42);
      con2.beginPath();
      con2.ellipse(-0.13 * bSize * xSign, -0.2 * bSize, (shortBody ? 0.105 : 0.12) * bSize,
        (shortBody ? 0.058 : 0.065) * bSize, -0.35 * xSign, 0, 2 * Math.PI);
      con2.fill();

      const eyeX = (shortBody ? 0.14 : 0.15) * bSize * xSign;
      const eyeRadius = (shortBody ? 0.066 : 0.073) * bSize;
      const eyeSpacing = (shortBody ? 0.095 : 0.105) * bSize;
      const eyeOpen = 1 - eyelidsClosed * 0.82;
      con2.fillStyle = transparentize('rgba(77, 48, 51, 1)', alpha);
      for (const eyeY of [-eyeSpacing, eyeSpacing]) {
        con2.beginPath();
        con2.ellipse(eyeX, eyeY, eyeRadius, eyeRadius * eyeOpen, 0, 0, 2 * Math.PI);
        con2.fill();
        if (eyeOpen > 0.3) {
          con2.fillStyle = transparentize('rgba(255, 255, 255, 1)', alpha * 0.9);
          con2.beginPath();
          con2.arc(eyeX - 0.02 * bSize * xSign, eyeY - 0.022 * bSize, 0.018 * bSize, 0, 2 * Math.PI);
          con2.fill();
          con2.fillStyle = transparentize('rgba(77, 48, 51, 1)', alpha);
        }
      }
      if (eyeOpen < 0.3) {
        con2.strokeStyle = transparentize('rgba(77, 48, 51, 1)', alpha * 0.75);
        con2.lineWidth = bSize * 0.018;
        con2.lineCap = 'round';
        for (const eyeY of [-eyeSpacing, eyeSpacing]) {
          con2.beginPath();
          con2.moveTo(eyeX - 0.055 * bSize * xSign, eyeY);
          con2.quadraticCurveTo(eyeX, eyeY + 0.025 * bSize, eyeX + 0.055 * bSize * xSign, eyeY);
          con2.stroke();
        }
      }

      con2.restore();
      if (!isActive) zzzInfo.arr.push([bx, by, pA[k]]);
    }
    restoreCon(con2, portation);
  }
  if (typeof zoom === 'function') con2.restore();

  if (typeof zoom === 'function') con3.restore();
  drawHiddenCanvas(con, 0, zoom); // draw snake on main canvas

  if (typeof zoom === 'function') con3.restore();

  return zzzInfo;
}

function drawSpermTail(con, sourcePoints, bSize, globalTime, color, lightColor, shadowColor, opacity, rimColor = null) {
  if (opacity <= 0 || sourcePoints.length < 2) return;
  const points = [];
  for (const point of sourcePoints) {
    const last = points[points.length - 1];
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) > 0.001) points.push(point);
  }
  if (points.length < 2) return;

  const lengths = [0];
  for (let i=1; i<points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const totalLength = lengths[lengths.length - 1];
  if (totalLength < 0.001) return;
  const waveCycles = totalLength <= bSize * 2.5 ? 1.25 : 2.5;
  const sampleCount = Math.max(24, Math.min(56, Math.ceil(totalLength / (bSize * 0.12))));
  const sampledPoints = [];
  let segment = 1;
  for (let i=0; i<sampleCount; i++) {
    const progress = i / (sampleCount - 1);
    const distance = progress * totalLength;
    while (segment < lengths.length - 1 && lengths[segment] < distance) segment++;
    const segmentLength = lengths[segment] - lengths[segment - 1] || 1;
    const amount = (distance - lengths[segment - 1]) / segmentLength;
    const start = points[segment - 1], end = points[segment];
    sampledPoints.push([
      start[0] + (end[0] - start[0]) * amount,
      start[1] + (end[1] - start[1]) * amount
    ]);
  }

  const wavedPoints = sampledPoints.map((point, i) => {
    if (i === 0 || i === sampledPoints.length - 1) return point;
    const progress = i / (sampleCount - 1);
    const prev = sampledPoints[i - 1], next = sampledPoints[i + 1];
    const dx = next[0] - prev[0], dy = next[1] - prev[1];
    const distance = Math.hypot(dx, dy) || 1;
    const envelope = Math.pow(Math.sin(Math.PI * progress), 0.7);
    const amplitude = bSize * 0.17 * envelope;
    const wave = Math.sin(progress * Math.PI * 2 * waveCycles - globalTime * Math.PI * 2) * amplitude;
    return [point[0] - dy / distance * wave, point[1] + dx / distance * wave];
  });

  const left = [], right = [];
  for (let i=0; i<wavedPoints.length; i++) {
    const prev = wavedPoints[Math.max(0, i - 1)], next = wavedPoints[Math.min(wavedPoints.length - 1, i + 1)];
    const dx = next[0] - prev[0], dy = next[1] - prev[1];
    const distance = Math.hypot(dx, dy) || 1;
    const progress = i / (wavedPoints.length - 1);
    const radius = bSize * (0.018 + 0.17 * Math.pow(1 - progress, 0.85));
    const nx = -dy / distance * radius, ny = dx / distance * radius;
    left.push([wavedPoints[i][0] + nx, wavedPoints[i][1] + ny]);
    right.push([wavedPoints[i][0] - nx, wavedPoints[i][1] - ny]);
  }

  const traceSide = (side, reverse = false) => {
    if (reverse) side = side.slice().reverse();
    con.lineTo(side[0][0], side[0][1]);
    for (let i=1; i<side.length - 1; i++) {
      const next = side[i + 1];
      con.quadraticCurveTo(side[i][0], side[i][1], (side[i][0] + next[0]) / 2, (side[i][1] + next[1]) / 2);
    }
    con.lineTo(side[side.length - 1][0], side[side.length - 1][1]);
  };
  const traceTail = (offsetX = 0, offsetY = 0) => {
    con.beginPath();
    con.moveTo(left[0][0] + offsetX, left[0][1] + offsetY);
    traceSide(left);
    const tip = wavedPoints[wavedPoints.length - 1];
    con.quadraticCurveTo(tip[0] + offsetX, tip[1] + offsetY, right[right.length - 1][0] + offsetX, right[right.length - 1][1] + offsetY);
    traceSide(right, true);
    con.quadraticCurveTo(wavedPoints[0][0] + offsetX, wavedPoints[0][1] + offsetY, left[0][0] + offsetX, left[0][1] + offsetY);
    con.closePath();
  };

  con.save();
  con.lineJoin = 'round';
  traceTail(0, bSize * 0.025);
  con.fillStyle = transparentize(shadowColor, opacity * 0.32);
  con.fill();
  traceTail();
  con.fillStyle = transparentize(color, opacity);
  con.fill();
  if (rimColor) {
    traceTail();
    con.strokeStyle = transparentize(rimColor, opacity * 0.45);
    con.lineWidth = bSize * 0.022;
    con.stroke();
  }

  con.lineCap = 'round';
  for (let i=1; i<wavedPoints.length; i++) {
    const progress = i / (wavedPoints.length - 1);
    const width = bSize * (0.008 + 0.025 * (1 - progress));
    con.beginPath();
    con.moveTo(left[i - 1][0] - bSize * 0.012, left[i - 1][1] - bSize * 0.018);
    con.quadraticCurveTo(left[i][0] - bSize * 0.012, left[i][1] - bSize * 0.018, left[i][0] - bSize * 0.012, left[i][1] - bSize * 0.018);
    con.strokeStyle = transparentize(lightColor, opacity * 0.42);
    con.lineWidth = width;
    con.stroke();
  }
  con.restore();
}

/**
 * Draw the ZZZ animation for an inactive snakebird
 * @param {GameState} state the (old) game state
 * @param {CanvasRenderingContext2D} con the context of the canvas
 * @param {number} globalSlowTime a number between 0 and 1 that is used for slow cyclic animations
 * @param {object} zzzInfo an info object returned by drawSnakebird
 */
function drawZZZ(state, con, globalSlowTime, zzzInfo) {
  if (zzzInfo != null) {
    const [bSize, portation, len, bCoord] = zzzInfo.vars;
    for (let i=0; i<zzzInfo.arr.length; i++) {
      const [bx, by, pA_k] = zzzInfo.arr[i];
      scaleCon(con, state, portation, pA_k, len, bCoord);
      con.textAlign = 'center';
      con.textBaseline = 'middle';
      for (let i=0; i<3; i++) {
        const oscZ = (globalSlowTime + i / 3) % 1;
        const fontSize = bSize * 0.2 * (1.4 - oscZ * 0.4);
        con.font = `600 ${Math.ceil(fontSize)}px 'Fredoka'`;
        borderedText(con, 'z', bx + (0.1 + oscZ * 0.6) * bSize, by - (0.4 + oscZ * 0.4) * bSize,
          'rgba(255, 255, 255, 1)', 'rgba(55, 117, 161, 1)', fontSize * 0.1);
      }
      restoreCon(con, portation);
    }
  }
}

/**
 * Returns a number to add to globalSlowTime based on the snake color
 * @param {string} color the color of the snake
 * @return {number} the number to add to globalSlowTime
 */
function getAddVar(color) {
  let ret = 0;
  for (let i=0; i<color.length; i++) {
    if (color[i].search(/[0-9]/) != -1)
      ret += parseInt(color[i]);
  }
  return ret;
}

/**
 * Calculate how the end parts of a snake block should move when the snake is moving
 * @param {number} lastLastPos the original end position (0: left, 1: top, 2: right, 3: bottom)
 * @param {number} lastPos the new end position (0: left, 1: top, 2: right, 3: bottom)
 * @param {number} nextPos the new end position of the other end (the end that is closer to the snake head) (0: left, 1: top, 2: right, 3: bottom)
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number} bSize the size of a single grid cell
 * @param {number} mvSnProg a number between 0 and 1 indicating the movement progress of the snake
 * @return {number[][]} an array describing how the end lines should move: [[fsx1, fsy1, fsx2, fsy2], [fmx1, fmy1, fmx2, fmy2], [fex1, fey1, fex2, fey2],
 * [lsx1, lsy1, lsx2, lsy2], [lmx1, lmy1, lmx2, lmy2], [lex1, ley1, lex2, ley2], [cx, cy]] where f indicates the "front" line (closer to the snake head), l the
 * "end" line, s the start positions when the animation begins, m the positions after half the animation and e the final position after the animation
 * completed and cx, cy represent the current center coordinates of the snake block
 */
function getEndMoves(lastLastPos, lastPos, nextPos, bx, by, bSize, mvSnProg) {
  const [xAdd, yAdd] = lastPos == 0 ? [-bSize, 0] : (lastPos == 1 ? [0, -bSize] : (lastPos == 2 ? [bSize, 0] : [0, bSize]));
  const [llx1, lly1, llx2, lly2] = getEndLineCoords(lastLastPos, bx + xAdd, by + yAdd, bSize);
  const [lx1, ly1, lx2, ly2] = getEndLineCoords(lastPos, bx, by, bSize);
  const [lnx1, lny1, lnx2, lny2] = getEndLineCoords((lastPos + 2) % 4, bx + xAdd, by + yAdd, bSize);
  const [nx1, ny1, nx2, ny2] = getEndLineCoords(nextPos, bx, by, bSize);
  let [cx, cy] = [bx, by];
  if (nextPos == 0) cx += (1 - mvSnProg) * bSize;
  else if (nextPos == 1) cy += (1 - mvSnProg) * bSize;
  else if (nextPos == 2) cx -= (1 - mvSnProg) * bSize;
  else if (nextPos == 3) cy -= (1 - mvSnProg) * bSize;
  let lmx1, lmy1, lmx2, lmy2;
  let fmx1, fmy1, fmx2, fmy2;
  if (lastPos == lastLastPos) {
    lmx1 = 0.5 * llx1 + 0.5 * lx1; lmy1 = 0.5 * lly1 + 0.5 * ly1;
    lmx2 = 0.5 * llx2 + 0.5 * lx2; lmy2 = 0.5 * lly2 + 0.5 * ly2;
  } else if (Math.abs(llx1 - lx1) < 1e-6 && Math.abs(lly1 - ly1) < 1e-6) {
    lmx1 = llx1; lmy1 = lly1;
    if (lastLastPos == 0 || lastLastPos == 2) { lmx2 = lx2; lmy2 = lly2; }
    else { lmx2 = llx2; lmy2 = ly2; }
  } else {
    lmx2 = llx2; lmy2 = lly2;
    if (lastLastPos == 0 || lastLastPos == 2) { lmx1 = lx1; lmy1 = lly1; }
    else { lmx1 = llx1; lmy1 = ly1; }
  }
  if (Math.abs(nextPos - lastPos) == 2) {
    fmx1 = 0.5 * lnx1 + 0.5 * nx1; fmy1 = 0.5 * lny1 + 0.5 * ny1;
    fmx2 = 0.5 * lnx2 + 0.5 * nx2; fmy2 = 0.5 * lny2 + 0.5 * ny2;
  } else if (Math.abs(lnx1 - nx1) < 1e-6 && Math.abs(lny1 - ny1) < 1e-6) {
    fmx1 = lnx1; fmy1 = lny1;
    if (lastPos == 0 || lastPos == 2) { fmx2 = nx2; fmy2 = lny2; }
    else { fmx2 = lnx2; fmy2 = ny2; }
  } else {
    fmx2 = lnx2; fmy2 = lny2;
    if (lastPos == 0 || lastPos == 2) { fmx1 = nx1; fmy1 = lny1; }
    else { fmx1 = lnx1; fmy1 = ny1; }
  }
  return [[lnx1, lny1, lnx2, lny2], [fmx1, fmy1, fmx2, fmy2], [nx1, ny1, nx2, ny2],
    [llx1, lly1, llx2, lly2], [lmx1, lmy1, lmx2, lmy2], [lx1, ly1, lx2, ly2], [cx, cy]];
}

/**
 * Calculate the coordinates of an end line of a snake block
 * @param {number} pos the position of the end line (0: left, 1: top, 2: right, 3: bottom)
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number} bSize the size of a single grid cell
 * @return {number[]} an array containing the x and y coordinates of the start and end point of the line: [x1, y1, x2, y2]
 */
function getEndLineCoords(pos, bx, by, bSize) {
  if (pos == 0)
    return [bx - bSize / 2, by + bSize / 2, bx - bSize / 2, by - bSize / 2];
  else if (pos == 1)
    return [bx - bSize / 2, by - bSize / 2, bx + bSize / 2, by - bSize / 2];
  else if (pos == 2)
    return [bx + bSize / 2, by - bSize / 2, bx + bSize / 2, by + bSize / 2];
  else
    return [bx + bSize / 2, by + bSize / 2, bx - bSize / 2, by + bSize / 2];
}

/**
 * Calculates the offset for a given body part of the snake (if the snake is currently actively moving; not only falling)
 * @param {number[]} off the current offset
 * @param {number} i the loop counter (indicating the index of the body part)
 * @param {number} mvSnProg if not -1, either between 0 and 1, specifying the progress of the first
 * movement of the snake's head or 2, specifying that the snake already moved its head (if it is -1,
 * this snake only falls but was not actively moved by the player)
 * @param {number} len the length of the snake
 * @param {Queue} partQ a queue with the body parts of the snake
 * @param {number} x the x coordinate of the current body part
 * @param {number} y the y coordinate of the current body part
 * @param {boolean} gdAniAteFruit whether the moving snake ate a fruit
 * @param {boolean} [specialHeadTreatment] whether to calculate special head offset coordinates based on the progress of the snake movement
 * @param {number[]} [additionalOffset] an additional offset to add in all cases
 * @return {number[]} the new calculated offset
 */
function calcOffset(off, i, mvSnProg, gd, len, partQ, x, y, gdAniAteFruit, specialHeadTreatment = true, additionalOffset = [0, 0]) {
  if ((i != 0 || !specialHeadTreatment) && mvSnProg >= 0 && mvSnProg <= 1) {
    if (i == len - 1 && !gdAniAteFruit) {
      let [nx, ny] = partQ.get(i-1);
      if (gd._fallThrough) {
        [nx, ny] = gd._checkPosChange([x, y], [nx, ny]);
      }
      off = [(nx - x) * mvSnProg, (ny - y) * mvSnProg];
    } else off = [0, 0];
  }
  return [off[0] + additionalOffset[0], off[1] + additionalOffset[1]];
}

/**
 * Get the directions of the two adjacent body parts for a specific body part
 * @param {Queue} partQ a queue with the body parts of the snake
 * @param {number} idx the index of the body part
 * @param {number} len the length of the snake
 * @return {number[]} an array containing [position of last body part, position of next body part] - where the next body part is the one that is closer
 * to the snake head. The position is given as one of 0: left, 1: top, 2: right, 3: bottom
 */
function getPosDiff(partQ, idx, len) {
  const [x, y] = partQ.get(idx);
  let lpdiff = [-1, 0], npdiff = [1, 0];
  if (idx > 0 && idx < len - 1) {
    lpdiff = [partQ.get(idx+1)[0] - x, partQ.get(idx+1)[1] - y];
    npdiff = [partQ.get(idx-1)[0] - x, partQ.get(idx-1)[1] - y];
  } else if (idx == 0 && idx < len - 1) {
    lpdiff = [partQ.get(idx+1)[0] - x, partQ.get(idx+1)[1] - y];
    npdiff = [-lpdiff[0], -lpdiff[1]];
  } else if (idx == len - 1 && idx > 0) {
    npdiff = [partQ.get(idx-1)[0] - x, partQ.get(idx-1)[1] - y];
    lpdiff = [-npdiff[0], -npdiff[1]];
  }
  const lastPos = (lpdiff[0] == -1 || lpdiff[0] >= 2) ? 0
    : ((lpdiff[0] == 1 || lpdiff[0] <= -2) ? 2
    : ((lpdiff[1] == -1 || lpdiff[1] >= 2) ? 1 : 3)); // 0: left, 1: top, 2: right, 3: bottom
  const nextPos = (npdiff[0] == -1 || npdiff[0] >= 2) ? 0
    : ((npdiff[0] == 1 || npdiff[0] <= -2) ? 2
    : ((npdiff[1] == -1 || npdiff[1] >= 2) ? 1 : 3)); // 0: left, 1: top, 2: right, 3: bottom
  return [lastPos, nextPos];
}
