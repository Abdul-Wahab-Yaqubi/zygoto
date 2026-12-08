const FRUIT_TYPE_PROTEINS = [2, 0, 1, 2, 1, 0, 2];

function steakOuterPath() {
  const path = new Path2D();
  path.moveTo(-190, -15);
  path.bezierCurveTo(-194, -82, -137, -133, -57, -146);
  path.bezierCurveTo(28, -162, 119, -137, 170, -79);
  path.bezierCurveTo(210, -32, 208, 31, 169, 73);
  path.bezierCurveTo(127, 119, 42, 135, -46, 124);
  path.bezierCurveTo(-132, 113, -187, 53, -190, -15);
  path.closePath();
  return path;
}

function steakFatPath() {
  const path = new Path2D();
  path.moveTo(-165, -12);
  path.bezierCurveTo(-168, -67, -120, -107, -55, -117);
  path.bezierCurveTo(18, -131, 96, -109, 139, -62);
  path.bezierCurveTo(171, -25, 171, 20, 143, 51);
  path.bezierCurveTo(111, 87, 45, 101, -30, 96);
  path.bezierCurveTo(-104, 91, -161, 43, -165, -12);
  path.closePath();
  return path;
}

function steakCenterPath() {
  const path = new Path2D();
  path.moveTo(-137, -8);
  path.bezierCurveTo(-139, -49, -103, -79, -51, -88);
  path.bezierCurveTo(9, -99, 72, -81, 106, -47);
  path.bezierCurveTo(132, -20, 133, 11, 111, 34);
  path.bezierCurveTo(86, 62, 37, 74, -19, 71);
  path.bezierCurveTo(-77, 68, -134, 29, -137, -8);
  path.closePath();
  return path;
}

function drawMeat(con) {
  const outer = steakOuterPath();
  const fat = steakFatPath();
  const center = steakCenterPath();

  con.save();
  con.scale(1 / 200, 1 / 200);
  con.translate(-8, 0);
  con.save();
  con.rotate(-0.1);

  con.save();
  con.translate(0, 24);
  con.fillStyle = '#bd354a';
  con.fill(outer);
  con.restore();

  con.fillStyle = '#f05266';
  con.fill(outer);

  con.save();
  con.clip(outer);
  con.fillStyle = '#fa6074';
  con.beginPath();
  con.ellipse(-18, -48, 166, 92, -0.08, 0, Math.PI * 2);
  con.fill();
  con.restore();

  con.fillStyle = '#ffd9b5';
  con.fill(fat);

  con.fillStyle = '#e9435b';
  con.fill(center);

  con.save();
  con.clip(center);
  con.fillStyle = '#f2586d';
  con.beginPath();
  con.ellipse(-28, -40, 100, 45, -0.12, 0, Math.PI * 2);
  con.fill();
  con.fillStyle = '#d94354';
  con.beginPath();
  con.moveTo(-150, 35);
  con.bezierCurveTo(-82, 70, 12, 82, 84, 57);
  con.bezierCurveTo(116, 48, 139, 31, 151, 12);
  con.lineTo(151, 90);
  con.lineTo(-150, 90);
  con.closePath();
  con.fill();
  con.restore();

  con.fillStyle = '#ffe7c8';
  con.beginPath();
  con.arc(72, -36, 20, 0, Math.PI * 2);
  con.fill();

  con.restore();
  con.restore();
}

function drawEgg(con) {
  const white = new Path2D();
  white.moveTo(-0.95, -0.14);
  white.bezierCurveTo(-1.0, -0.62, -0.56, -0.96, -0.06, -0.9);
  white.bezierCurveTo(0.46, -1.0, 0.98, -0.58, 0.94, -0.12);
  white.bezierCurveTo(1.04, 0.38, 0.66, 0.84, 0.12, 0.88);
  white.bezierCurveTo(-0.46, 0.96, -0.98, 0.56, -0.95, -0.14);
  white.closePath();

  con.save();
  con.translate(0, 0.09);
  con.fillStyle = '#e9cdb8';
  con.fill(white);
  con.restore();

  con.fillStyle = '#fff1dc';
  con.fill(white);
  con.save();
  con.clip(white);
  con.fillStyle = '#f2dcc8';
  con.fillRect(-1.1, 0.42, 2.2, 0.8);
  con.restore();

  con.fillStyle = '#f2a23a';
  con.beginPath();
  con.arc(0.04, 0.08, 0.44, 0, Math.PI * 2);
  con.fill();
  con.fillStyle = '#ffc95c';
  con.beginPath();
  con.arc(0.01, 0.01, 0.36, 0, Math.PI * 2);
  con.fill();
  con.fillStyle = '#ffe7a1';
  con.beginPath();
  con.ellipse(-0.1, -0.13, 0.13, 0.07, -0.35, 0, Math.PI * 2);
  con.fill();
}

function goldfishTailPath() {
  const path = new Path2D();
  path.moveTo(-125, -40);
  path.bezierCurveTo(-155, -70, -185, -115, -225, -138);
  path.bezierCurveTo(-258, -156, -278, -140, -273, -116);
  path.bezierCurveTo(-268, -93, -250, -78, -226, -66);
  path.bezierCurveTo(-200, -53, -184, -43, -173, -28);
  path.bezierCurveTo(-192, -8, -215, 10, -233, 34);
  path.bezierCurveTo(-254, 61, -266, 85, -257, 107);
  path.bezierCurveTo(-247, 130, -222, 139, -199, 132);
  path.bezierCurveTo(-166, 122, -140, 95, -125, 65);
  path.bezierCurveTo(-115, 48, -112, 10, -125, -40);
  path.closePath();
  return path;
}

function goldfishDorsalFinPath() {
  const path = new Path2D();
  path.moveTo(-100, -100);
  path.bezierCurveTo(-112, -125, -112, -162, -90, -186);
  path.bezierCurveTo(-67, -211, -15, -226, 22, -214);
  path.bezierCurveTo(52, -205, 62, -185, 52, -168);
  path.bezierCurveTo(43, -153, 25, -147, 8, -150);
  path.bezierCurveTo(48, -170, 87, -171, 109, -150);
  path.bezierCurveTo(133, -127, 122, -98, 94, -88);
  path.bezierCurveTo(52, -73, 5, -73, -42, -82);
  path.bezierCurveTo(-65, -86, -85, -90, -100, -100);
  path.closePath();
  return path;
}

function goldfishBodyPath() {
  const path = new Path2D();
  path.moveTo(-145, -55);
  path.bezierCurveTo(-135, -125, -70, -170, 15, -165);
  path.bezierCurveTo(105, -160, 175, -105, 205, -35);
  path.bezierCurveTo(225, 10, 210, 70, 165, 115);
  path.bezierCurveTo(110, 170, 20, 185, -70, 155);
  path.bezierCurveTo(-135, 135, -175, 75, -165, 10);
  path.bezierCurveTo(-160, -20, -155, -40, -145, -55);
  path.closePath();
  return path;
}

function goldfishSideFinPath() {
  const path = new Path2D();
  path.moveTo(5, 35);
  path.bezierCurveTo(35, 10, 80, 25, 105, 55);
  path.bezierCurveTo(128, 84, 108, 122, 75, 135);
  path.bezierCurveTo(40, 148, 5, 120, -10, 85);
  path.bezierCurveTo(-18, 65, -10, 50, 5, 35);
  path.closePath();
  return path;
}

function goldfishBellyPath() {
  const path = new Path2D();
  path.moveTo(-145, 80);
  path.bezierCurveTo(-95, 45, -35, 50, 20, 60);
  path.bezierCurveTo(90, 72, 160, 75, 195, 105);
  path.bezierCurveTo(230, 125, 215, 165, 165, 178);
  path.bezierCurveTo(95, 198, 5, 205, -80, 175);
  path.bezierCurveTo(-145, 155, -170, 110, -145, 80);
  path.closePath();
  return path;
}

function drawFish(con) {
  const tail = goldfishTailPath();
  const dorsal = goldfishDorsalFinPath();
  const body = goldfishBodyPath();
  const sideFin = goldfishSideFinPath();
  const belly = goldfishBellyPath();

  con.save();
  con.scale(1 / 240, 1 / 240);
  con.translate(26.5, 10.5);

  const tailGradient = con.createLinearGradient(-255, -130, -130, 130);
  tailGradient.addColorStop(0, '#9be8ff');
  tailGradient.addColorStop(0.35, '#36bdf0');
  tailGradient.addColorStop(0.72, '#1687d1');
  tailGradient.addColorStop(1, '#0b4f91');
  con.fillStyle = tailGradient;
  con.fill(tail);

  con.save();
  con.clip(tail);
  const tailLight = con.createRadialGradient(-246, -108, 5, -246, -108, 105);
  tailLight.addColorStop(0, 'rgba(205, 250, 255, 0.58)');
  tailLight.addColorStop(1, 'rgba(90, 215, 255, 0)');
  con.fillStyle = tailLight;
  con.fillRect(-285, -165, 180, 145);
  const tailShade = con.createLinearGradient(0, 15, 0, 140);
  tailShade.addColorStop(0, 'rgba(8, 55, 120, 0)');
  tailShade.addColorStop(1, 'rgba(5, 38, 92, 0.28)');
  con.fillStyle = tailShade;
  con.fillRect(-285, 0, 180, 150);
  con.restore();

  const finGradient = con.createLinearGradient(-65, -215, 95, -85);
  finGradient.addColorStop(0, '#a8edff');
  finGradient.addColorStop(0.48, '#42c9f4');
  finGradient.addColorStop(1, '#178bd6');
  con.fillStyle = finGradient;
  con.fill(dorsal);

  con.save();
  con.clip(dorsal);
  const dorsalLight = con.createRadialGradient(-45, -190, 5, -45, -190, 100);
  dorsalLight.addColorStop(0, 'rgba(220, 252, 255, 0.48)');
  dorsalLight.addColorStop(1, 'rgba(100, 220, 255, 0)');
  con.fillStyle = dorsalLight;
  con.fillRect(-125, -235, 275, 175);
  con.restore();

  const bodyGradient = con.createRadialGradient(55, -70, 15, 10, 15, 245);
  bodyGradient.addColorStop(0, '#4cc9f2');
  bodyGradient.addColorStop(0.42, '#219fe0');
  bodyGradient.addColorStop(0.76, '#1674c5');
  bodyGradient.addColorStop(1, '#0b4f92');
  con.fillStyle = bodyGradient;
  con.fill(body);

  con.save();
  con.clip(body);

  const lowerShade = con.createLinearGradient(0, -160, 0, 195);
  lowerShade.addColorStop(0, 'rgba(120, 220, 255, 0)');
  lowerShade.addColorStop(0.58, 'rgba(10, 65, 130, 0)');
  lowerShade.addColorStop(1, 'rgba(5, 35, 85, 0.25)');
  con.fillStyle = lowerShade;
  con.fillRect(-190, -180, 430, 395);

  const coolSpot = con.createRadialGradient(-78, -30, 5, -78, -30, 95);
  coolSpot.addColorStop(0, 'rgba(130, 225, 255, 0.6)');
  coolSpot.addColorStop(1, 'rgba(50, 180, 240, 0)');
  con.fillStyle = coolSpot;
  con.fillRect(-180, -135, 210, 220);

  const topLight = con.createRadialGradient(15, -125, 5, 15, -125, 145);
  topLight.addColorStop(0, 'rgba(190, 245, 255, 0.35)');
  topLight.addColorStop(1, 'rgba(110, 215, 255, 0)');
  con.fillStyle = topLight;
  con.fillRect(-140, -180, 360, 190);

  con.fillStyle = 'rgba(10, 75, 140, 0.14)';
  con.beginPath();
  con.ellipse(-95, -15, 31, 35, 0.08, 0, Math.PI * 2);
  con.fill();

  con.strokeStyle = 'rgba(8, 55, 105, 0.24)';
  con.lineWidth = 5;
  con.lineCap = 'round';
  con.beginPath();
  con.moveTo(86, -96);
  con.bezierCurveTo(74, -42, 75, 42, 92, 94);
  con.stroke();

  const bellyGradient = con.createLinearGradient(20, 60, 155, 195);
  bellyGradient.addColorStop(0, '#f0fdff');
  bellyGradient.addColorStop(0.55, '#d5f3fc');
  bellyGradient.addColorStop(1, '#9bdff2');
  con.fillStyle = bellyGradient;
  con.fill(belly);

  const bellyShade = con.createRadialGradient(125, 165, 5, 125, 165, 100);
  bellyShade.addColorStop(0, 'rgba(45, 150, 205, 0.2)');
  bellyShade.addColorStop(1, 'rgba(45, 150, 205, 0)');
  con.fillStyle = bellyShade;
  con.fillRect(20, 70, 210, 135);
  con.restore();

  const sideFinGradient = con.createLinearGradient(5, 35, 110, 130);
  sideFinGradient.addColorStop(0, '#9be8ff');
  sideFinGradient.addColorStop(0.5, '#35bde9');
  sideFinGradient.addColorStop(1, '#1479bd');
  con.fillStyle = sideFinGradient;
  con.fill(sideFin);

  con.save();
  con.clip(sideFin);
  const finLight = con.createRadialGradient(35, 48, 5, 35, 48, 75);
  finLight.addColorStop(0, 'rgba(215, 252, 255, 0.48)');
  finLight.addColorStop(1, 'rgba(120, 225, 255, 0)');
  con.fillStyle = finLight;
  con.fillRect(-25, 5, 165, 155);
  const finShade = con.createRadialGradient(100, 115, 5, 100, 115, 75);
  finShade.addColorStop(0, 'rgba(8, 80, 140, 0.34)');
  finShade.addColorStop(1, 'rgba(8, 80, 140, 0)');
  con.fillStyle = finShade;
  con.fillRect(20, 35, 130, 125);
  con.restore();

  con.fillStyle = 'rgba(10, 55, 100, 0.24)';
  con.beginPath();
  con.ellipse(124, -50, 49, 51, 0, 0, Math.PI * 2);
  con.fill();

  const eyeWhite = con.createRadialGradient(108, -70, 5, 120, -55, 52);
  eyeWhite.addColorStop(0, '#f8feff');
  eyeWhite.addColorStop(0.7, '#e6f8ff');
  eyeWhite.addColorStop(1, '#b9e4f2');
  con.fillStyle = eyeWhite;
  con.beginPath();
  con.ellipse(120, -58, 45, 48, -0.08, 0, Math.PI * 2);
  con.fill();

  const pupil = con.createRadialGradient(126, -64, 4, 132, -50, 29);
  pupil.addColorStop(0, '#123a5c');
  pupil.addColorStop(0.6, '#0a243d');
  pupil.addColorStop(1, '#041422');
  con.fillStyle = pupil;
  con.beginPath();
  con.arc(132, -50, 27, 0, Math.PI * 2);
  con.fill();

  con.fillStyle = 'rgba(245, 253, 255, 0.95)';
  con.beginPath();
  con.ellipse(123, -61, 7, 9, -0.3, 0, Math.PI * 2);
  con.fill();

  con.fillStyle = '#0b5f9e';
  con.beginPath();
  con.ellipse(210, 22, 15, 10, -0.12, 0, Math.PI * 2);
  con.fill();
  con.fillStyle = '#39bcec';
  con.beginPath();
  con.ellipse(214, 18, 10, 5, -0.12, 0, Math.PI * 2);
  con.fill();

  con.restore();
}

function drawProtein(con, bx, by, bSize, globalTime, proteinType = 0, scale = 1) {
  const osc = Math.sin(globalTime * 2 * Math.PI);
  const size = scale * bSize * 0.46 * (1 + osc * 0.04);
  if (size <= 0) return;
  con.save();
  con.translate(bx, by);
  con.scale(size, size);
  const type = ((proteinType % 3) + 3) % 3;
  if (type === 0) drawMeat(con);
  else if (type === 1) drawEgg(con);
  else drawFish(con);
  con.restore();
}

/**
 * Draws a protein food on the given canvas
 * @param {CanvasRenderingContext2D} con the context of the canvas the protein should be drawn on
 * @param {number} bx the x coordinate of the center of the grid cell
 * @param {number} by the y coordinate of the center of the grid cell
 * @param {number} bSize the width and height of the grid cell
 * @param {number} globalTime a number between 0 and 1 that is used for cyclic animations
 * @param {number} [fruitType] specifies the original fruit type (currently available: 0 to 6)
 * @param {number} [scale] an optional factor for scaling the protein
 */
function drawFruit(con, bx, by, bSize, globalTime, fruitType = 0, scale = 1) {
  const idx = fruitType % FRUIT_TYPE_PROTEINS.length;
  drawProtein(con, bx, by, bSize, globalTime, FRUIT_TYPE_PROTEINS[idx], scale);
}
