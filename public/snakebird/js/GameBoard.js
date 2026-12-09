
/**
 * The height of the information bar above the game board (in pixels)
 * @type {number}
 */
const INFO_LINE_HEIGHT = 40;

/**
 * The minimum size of the game board
 * @type {number[]}
 */
const MIN_SIZE = [300, 200];

const BODY_BACKGROUND_COLOR = '#f78898';
const BODY_BACKGROUND_IMAGE_OPACITY = 0.5;
const bodyBackgroundImage = new Image();
bodyBackgroundImage.src = new URL('../../art/zygoto_background.webp', document.currentScript.src).href;

/**
 * The duration of the start animation in milliseconds
 * @type {number}
 */
const START_ANIMATION = 1000;
const OVUM_WAKE_MS = 900;

/**
 * Create a game board from a level description
 * @param {HTMLElement} parentElem the parent element the game board should be added to
 * @param {object} obj a level description object
 * @param {boolean} [noCyclicAni] whether or not to animate grass, clouds etc.
 * @param {boolean} [noAni] whether or not to animate falling snakes
 * @param {number} [boardOffset] vertical space reserved above the game board
 * @return {GameBoard} the correspoinding game board
 */
function fromLevelDescription(parentElem, obj, noCyclicAni = false, noAni = false, boardOffset = INFO_LINE_HEIGHT) {
  const st = new GameState(obj.board);
  return new GameBoard(parentElem, st, obj.fallThrough ? true : false, obj.changeGravity ? true : false,
    obj.options || {}, noCyclicAni, noAni, boardOffset);
}

/**
 * Generate an array with random mountains
 * @param {number} small the number of small mountains
 * @param {number} medium the number of medium-sized mountains
 * @param {number} large the number of large mountains
 * @return {any[]} an array with the mountain information
 */
function generateMountainArr(small, medium, large) {
  const mountainArr = [];
  for (let i=0; i<small + medium + large; i++) {
    let randPosX = 0;
    let randVar = 0.25;
    if (i < small) randVar = 0.125;
    if (i < small) randPosX = (i + 0.5) / small + (Math.random() * randVar - randVar * 0.5);
    else if (i < small + medium)
      randPosX = (i - small + 0.5) / medium + (Math.random() * randVar - randVar * 0.5);
    else randPosX = (i - small - medium + 0.5) / large + (Math.random() * randVar - randVar * 0.5);
    mountainArr.push([randPosX, generateMountain(5 + Math.floor(Math.random() * 5), i >= 7)]);
  }
  return mountainArr;
}

/**
 * Generate an array with random clouds
 * @return {any[]} an array with the cloud information
 */
function generateCloudArr() {
  const clouds = [], cloudPositions = [];
  for (let i=0; i<12; i++) {
    clouds.push(generateCloud(0.7 + Math.random() * 0.6, 12 + Math.floor(Math.random() * 7)));
    let randPosX = 0, randPosY = 0;
    if (i < 6) {
      randPosX = (i + 0.5) / 6 + (Math.random() * 0.125 - 0.01625);
      randPosY = 0.2 + Math.random() * 0.4;
    } else {
      randPosX = (i - 5.5) / 6 + (Math.random() * 0.125 - 0.01625);
      randPosY = 0.1 + Math.random() * 0.3;
    }
    cloudPositions.push([randPosX, randPosY]);
  }
  return [clouds, cloudPositions];
}

/**
 * Calculate the cloud array necessary for drawing the clouds
 * @param {number} width the width of the canvas
 * @param {number} height the height of the canvas
 * @param {any[]} clouds array returned by generateCloudArr() at index 0
 * @param {any[]} cloudPositions array returned by generateCloudArr() at index 1
 * @return {any[]} an array with the cloud information
 */
function calcActClouds(width, height, clouds, cloudPositions) {
  const actualClouds = [];
  const sz = Math.max(width, height);
  for (let i=0; i<clouds.length; i++) {
    actualClouds.push(moveCloudArr(scaleCloudArr(clouds[i], sz / 5),
      0, cloudPositions[i][1] * height));
  }
  return actualClouds;
}

/**
 * Draw clouds and mountains
 * @param {CanvasRenderingContext2D} con the context of the canvas the clouds should be drawn on
 * @param {number} width the width of the canvas
 * @param {number} height the height of the canvas
 * @param {any[]} actualClouds array returned by calcActClouds()
 * @param {any[]} cloudPositions array returned by generateCloudArr() at index 1
 * @param {any[]} mountainArr array returned by generateMountainArr()
 * @param {number} small the number of small mountains
 * @param {number} medium the number of medium-sized mountains
 * @param {boolean} [animate] whether or not to animate the clouds
 */
function drawCloudsAndMountains(con, width, height, actualClouds, cloudPositions, mountainArr, small, medium, animate = false) {
  const cloud_sz = 1.3 * Math.max(width, height) / 10;
  con.clearRect(0, 0, width, height);
  let bgGrad = con.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, 'rgba(76, 174, 236, 1)');
  bgGrad.addColorStop(1, 'rgba(188, 232, 251, 1)');
  con.fillStyle = bgGrad;
  con.fillRect(0, 0, width, height);

  let aMove = ( ((new Date()).getTime() % 50000) / 50000 ) * (width + 2 * cloud_sz);
  let bMove = ( ((new Date()).getTime() % 80000) / 80000 ) * (width + 2 * cloud_sz);
  if (!animate) aMove = bMove = 0;

  for (let i=0; i<actualClouds.length; i++) {
    let xp = cloudPositions[i][0] * (width + 2 * cloud_sz);
    if (i < 6) con.fillStyle = 'rgba(211, 239, 250, 1)';
    else con.fillStyle = 'rgba(255, 255, 255, 1)';
    if (i < 6) xp += bMove;
    else xp += aMove;
    xp %= width + 2 * cloud_sz; xp -= cloud_sz;
    drawCloudPath(con, actualClouds[i], xp);
    con.fill();
  }

  const mountain_sz = Math.max(width, height) / 6;
  const yp = height;
  for (let i=0; i<mountainArr.length; i++) {
    const xp = mountainArr[i][0] * width;
    if (i < small) con.fillStyle = 'rgba(143, 213, 247, 1)';
    else if (i < small + medium) con.fillStyle = 'rgba(120, 199, 243, 1)';
    else con.fillStyle = 'rgba(76, 176, 241, 1)';
    drawMountainPath(con, mountainArr[i][1], xp, yp, mountain_sz, mountain_sz * 1.3);
    con.fill();
  }
}

function generateBloodCellArr() {
  const slots = [
    [0.08, 0.2], [0.36, 0.12], [0.64, 0.22], [0.9, 0.16],
    [0.14, 0.5], [0.42, 0.62], [0.7, 0.52], [0.92, 0.68]
  ];
  const cells = [];
  for (let i=0; i<slots.length; i++) {
    cells.push({
      x: slots[i][0] + (Math.random() - 0.5) * 0.02,
      y: slots[i][1] + (Math.random() - 0.5) * 0.03,
      size: 0.72 + Math.random() * 0.58,
      speed: 1,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI,
      alpha: 0.88 + Math.random() * 0.1
    });
  }
  return cells;
}

function drawBloodCellShape(con, x, y, size, rotation, alpha) {
  con.save();
  con.globalAlpha = alpha;
  con.translate(x, y);
  con.rotate(rotation);
  con.scale(1.28, 0.78);

  con.fillStyle = '#ee6373';
  con.beginPath();
  con.arc(0, 0, size, 0, Math.PI * 2);
  con.fill();

  con.fillStyle = '#e25161';
  con.beginPath();
  con.ellipse(-size * 0.07, size * 0.035, size * 0.59, size * 0.37, -0.18, 0, Math.PI * 2);
  con.fill();

  con.fillStyle = '#f9909c';
  con.beginPath();
  con.ellipse(size * 0.56, -size * 0.12, size * 0.13, size * 0.19, -0.18, 0, Math.PI * 2);
  con.fill();
  con.restore();
}

function createBodyTexture(width, height, pixelRatio) {
  const canvas = document.createElement('canvas');
  resizeCanvas(canvas, width, height, pixelRatio);
  const con = canvas.getContext('2d');
  con.fillStyle = BODY_BACKGROUND_COLOR;
  con.fillRect(0, 0, canvas.width, canvas.height);
  con.scale(pixelRatio, pixelRatio);

  if (!bodyBackgroundImage.complete || bodyBackgroundImage.naturalWidth === 0) return canvas;
  const scale = Math.max(width / bodyBackgroundImage.naturalWidth, height / bodyBackgroundImage.naturalHeight);
  const drawWidth = bodyBackgroundImage.naturalWidth * scale;
  const drawHeight = bodyBackgroundImage.naturalHeight * scale;
  con.save();
  con.globalAlpha = BODY_BACKGROUND_IMAGE_OPACITY;
  con.drawImage(bodyBackgroundImage, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  con.restore();
  return canvas;
}

function drawBodyBackground(con, width, height, texture, cells, animate = false, riverY = height * 0.915, drawer = null) {
  con.clearRect(0, 0, width, height);
  con.drawImage(texture, 0, 0, width, height);

  const now = animate ? (new Date()).getTime() : 0;
  const baseSize = Math.max(20, Math.min(width, height) * 0.08);
  const margin = baseSize * 2.6;
  const span = width + margin * 2;
  for (let i=0; i<cells.length; i++) {
    const cell = cells[i];
    const size = baseSize * cell.size;
    const travel = animate ? ((now / 52000 * cell.speed) % 1) * span : 0;
    const x = ((cell.x * span + travel) % span) - size * 2;
    const y = cell.y * height + (animate ? Math.sin(now / 3600 + cell.phase) * height * 0.012 : 0);
    drawBloodCellShape(con, x, y, size, cell.rotation, cell.alpha);
  }

  if (drawer) {
    const [, , , , bSize, bCoord] = drawer.getDimVars();
    drawer._applyZoom(con);
    drawPlatformPillars(con, drawer._state, bSize, bCoord, height);
    con.restore();
  }

  const waveTime = animate ? now / 1400 : 0;
  const riverYAt = (x) => riverY + height * 0.011
    + Math.sin(x / width * Math.PI * 5 + waveTime) * height * 0.008
    + Math.sin(x / width * Math.PI * 11 - waveTime * 0.7) * height * 0.003;
  con.beginPath();
  con.moveTo(-1, height);
  con.lineTo(-1, riverYAt(0));
  for (let x=0; x<=width + 1; x+=12) {
    const px = Math.min(x, width + 1);
    con.lineTo(px, riverYAt(px));
    if (px >= width + 1) break;
  }
  con.lineTo(width + 1, height);
  con.closePath();
  const acid = con.createLinearGradient(0, riverY, 0, height);
  acid.addColorStop(0, 'rgba(255, 247, 78, 0.56)');
  acid.addColorStop(0.45, 'rgba(255, 231, 32, 0.64)');
  acid.addColorStop(1, 'rgba(225, 190, 0, 0.7)');
  con.fillStyle = acid;
  con.fill();

  con.beginPath();
  for (let x=0; x<=width + 1; x+=12) {
    const px = Math.min(x, width + 1);
    if (px === 0) con.moveTo(px, riverYAt(px));
    else con.lineTo(px, riverYAt(px));
    if (px >= width + 1) break;
  }
  con.strokeStyle = 'rgba(255, 255, 176, 0.96)';
  con.lineWidth = Math.max(5, height * 0.009);
  con.lineJoin = 'round';
  con.lineCap = 'round';
  con.stroke();

  for (let i=0; i<14; i++) {
    const x = ((i * 0.173 + waveTime * 0.008) % 1) * width;
    const y = riverY + height * (0.018 + (i % 4) * 0.014) + Math.sin(waveTime + i) * height * 0.003;
    const radius = 2 + (i % 3) * 1.5;
    con.fillStyle = 'rgba(255, 255, 190, 0.24)';
    con.beginPath();
    con.arc(x, y, radius, 0, Math.PI * 2);
    con.fill();
  }

  const mistTime = animate ? now / 8000 : 0;
  const mistMargin = Math.max(80, width * 0.16);
  for (let i=0; i<7; i++) {
    const drift = (i * 0.147 + mistTime * 0.18) % 1;
    const x = drift * (width + mistMargin * 2) - mistMargin;
    const y = riverYAt(x) - height * (0.012 + Math.sin(mistTime * 2 + i * 1.7) * 0.006);
    const radius = Math.max(70, width * 0.14);
    con.save();
    con.translate(x, y);
    con.scale(1, Math.max(0.12, height * 0.025 / radius));
    const mist = con.createRadialGradient(0, 0, 0, 0, 0, radius);
    mist.addColorStop(0, 'rgba(255, 250, 170, 0.17)');
    mist.addColorStop(0.55, 'rgba(255, 248, 150, 0.08)');
    mist.addColorStop(1, 'rgba(255, 248, 150, 0)');
    con.fillStyle = mist;
    con.fillRect(-radius, -radius, radius * 2, radius * 2);
    con.restore();
  }
}

/**
 * Represents a snake bird game board
 */
class GameBoard {
  /**
   * Create a new game board
   * @param {HTMLElement} parentElem the parent element the game board should be added to
   * @param {GameState} gameState the current game state (the initial game state)
   * @param {boolean} [fallThrough] if set to true, snakes and objects that fall out of the board
   * will appear again at the top (and if they leave the board through the left border, they appear
   * again at the right side of the board)
   * @param {boolean} [changeGravity] whether to change the direction of gravity in clockwise order
   * when the snake eats a fruit
   * @param {object} [options] additional options to be taken into account when calculating the next state
   * @param {boolean} [options.allowMovingWithoutSpace] if set to true, a snake can move without space
   * if the object blocking its path is moved at the same time
   * @param {boolean} [options.allowTailBiting] if allowMovingWithoutSpace is set to true, but this
   * parameter is set to false, a snake can move without space if it is not blocking itself
   * @param {boolean} [noCyclicAni] whether or not to animate grass, clouds etc.
   * @param {boolean} [noAni] whether or not to animate falling snakes
   * @param {number} [boardOffset] vertical space reserved above the game board
   */
  constructor(parentElem, gameState, fallThrough = false, changeGravity = false, options = {}, noCyclicAni = false, noAni = false,
    boardOffset = INFO_LINE_HEIGHT) {
    const { allowMovingWithoutSpace = false, allowTailBiting = false,
      proteinTypes = {}, riverRatio = 1 } = options;
    const deathRow = Math.round(gameState.height * Math.min(1, Math.max(0.1, riverRatio)));
    this._options = { allowMovingWithoutSpace, allowTailBiting, proteinTypes, riverRatio, deathRow };
    this.resize = this.resize.bind(this);
    this.click = this.click.bind(this);
    this.press = this.press.bind(this);
    this.mouseWheel = this.mouseWheel.bind(this);
    this.drawForeground = this.drawForeground.bind(this);
    /**
     * Counts the number of moves needed to reach the current state
     * @type {number}
     */
    this.moveCounter = 0;
    /**
     * Counts the number of extra moves needed (moves that were undone again) to reach the current state
     * @type {number}
     */
    this.extraMoveCounter = 0;
    this._isShutDown = false; // if set to true, this game board shouldn't do anything anymore
    this._noOps = true; // if set to true, do not process any user input
    this._gameStartTime = (new Date()).getTime();
    this._gameWon = false; this._gameWonTime = 0;
    this._stateStack = [gameState.clone()];
    this._moveTrace = [null];
    this._pendingDirection = null;
    this._stateStackIdx = 0;
    this._fallThrough = fallThrough;
    this._changeGravity = changeGravity;
    this._initialState = gameState.toString();
    this._state = gameState;
    this._noCyclicAni = noCyclicAni;
    this._noAni = noAni;
    this._boardOffset = Math.max(INFO_LINE_HEIGHT, boardOffset);
    this._parent = parentElem;
    this._wonListeners = [];
    this._moveListeners = [];
    this._blockedMoveListeners = [];
    this._menuOpenListeners = [];
    this._bodyTexture = null;
    this._bodyBackgroundLoadListener = () => {
      this._bodyTexture = null;
      if (!this._isShutDown) this.drawBackground(false);
    };
    if (!bodyBackgroundImage.complete || bodyBackgroundImage.naturalWidth === 0)
      bodyBackgroundImage.addEventListener('load', this._bodyBackgroundLoadListener, { once: true });
    this._bloodCells = generateBloodCellArr();
    this._cloudOverlayPoints = 8;
    this._cloudOverlayArr = []; // [angle, radScale, leftAng, rightAng, leftSc, rightSc]
    for (let i=0; i<4; i++) {
      this._cloudOverlayArr[i] = [];
      for (let k=0; k<this._cloudOverlayPoints; k++) {
        if (k == 0) this._cloudOverlayArr[i].push([-0.005 * Math.PI, 1]);
        else {
          let angle = (k / (this._cloudOverlayPoints - 1)) * 0.5 * Math.PI;
          if (k < this._cloudOverlayPoints - 1) angle += (0.02 * Math.random() - 0.01) * Math.PI;
          let radScale = 1;
          if (k < this._cloudOverlayPoints - 1) radScale += Math.random() * 0.2 - 0.1;
          const lAng = (0.2 * Math.random() - 0.05) * Math.PI;
          const rAng = (-0.2 * Math.random() + 0.05) * Math.PI;
          const lScale = 0.8 + Math.random() * 0.4;
          const rScale = 0.8 + Math.random() * 0.4;
          this._cloudOverlayArr[i].push([angle, radScale, lAng, rAng, lScale, rScale]);
        }
      }
    }
    this._canvasArr = [];
    this._width = Math.max(window.innerWidth, MIN_SIZE[0]);
    this._height = Math.max(window.innerHeight, MIN_SIZE[1]);
    this._pixelRatio = window.devicePixelRatio || 1;
    for (let i=0; i<3; i++) {
      this._canvasArr[i] = document.createElement('canvas');
      this._canvasArr[i].style.position = 'absolute';
      this._canvasArr[i].style.left = '0px';
      this._canvasArr[i].style.top = '0px';
      resizeCanvas(this._canvasArr[i], this._width, this._height, this._pixelRatio);
      this._canvasArr[i].style.zIndex = i;
      if (i == 2)
        this._canvasArr[i].style.pointerEvents = 'none';
      this._parent.appendChild(this._canvasArr[i]);
    }
    this._drawer = new GameDrawer(this._canvasArr[1], 0, this._boardOffset, this._width,
      this._height - this._boardOffset, this._state, this, this._fallThrough, this._changeGravity,
      this._options, this._noCyclicAni, this._noAni);
    this._drawer.draw(true);
    this._activeSnake = this._state.snakeToCharacter[0];
    this._drawer.setActiveSnake(this._activeSnake);
    this._drawer.addEventListener('click', this.click);
    window.addEventListener('resize', this.resize);
    window.addEventListener('keyup', this.press);
    window.addEventListener('wheel', this.mouseWheel, { passive: false });
    this.drawForeground(true);
  }

  /**
   * Set the animation variables
   * @param {boolean} [noCyclicAni] whether or not to animate grass, clouds etc.
   * @param {boolean} [noAni] whether or not to animate falling snakes
   */
  setAniVars(noCyclicAni = false, noAni = false) {
    if (this._isShutDown) return;
    this._noCyclicAni = noCyclicAni;
    this._noAni = noAni;
    this._drawer.setAniVars(noCyclicAni, noAni);
  }

  /**
   * Add an event listener to this game board
   * @param {string} type a string specifying the type of event the listener should listen to. Currently,
   * only 'game won' and 'open menu' are supported - 'game won' listeners are evoked when the user finished
   * and won the level; 'open menu' when the user opens the menu by pressing 'Escape' or 'm'.
   * @param {Function} listener the event listener that will be called when the specified event occurred
   */
  addEventListener(type, listener) {
    if (this._isShutDown) return;
    if (type === 'game won') {
      this._wonListeners.push(listener);
    } else if (type === 'move recorded') {
      this._moveListeners.push(listener);
    } else if (type === 'move blocked') {
      this._blockedMoveListeners.push(listener);
    } else if (type === 'open menu') {
      this._menuOpenListeners.push(listener);
    }
  }

  /**
   * Should be called when the user completed the level
   */
  gameWon() {
    if (this._isShutDown) return;
    this._gameWon = true; this._gameWonTime = (new Date()).getTime();
    this._noOps = true;
    this.drawForeground(true);
  }

  /**
   * Redraw the game board
   */
  redraw() {
    if (this._isShutDown) return;
    this._drawer.draw();
    this.drawForeground();
    this.drawBackground(!this._noCyclicAni);
  }

  /**
   * Draw the information bar and any other overlays
   * @param {boolean} [animate] if set to true, the call is treated as an animation frame
   */
  drawForeground(animate = false) {
    if (this._isShutDown) return;
    const cx = this._width / 2; const cy = INFO_LINE_HEIGHT / 2;
    const con = this._canvasArr[2].getContext('2d');
    con.setTransform(1, 0, 0, 1, 0, 0);
    con.clearRect(0, 0, this._canvasArr[2].width, this._canvasArr[2].height);
    con.scale(this._pixelRatio, this._pixelRatio);
    con.font = `600 ${Math.ceil(INFO_LINE_HEIGHT / 2)}px 'Fredoka'`;
    con.fillStyle = 'rgba(255, 248, 239, 1)';
    con.textAlign = 'center';
    con.textBaseline = 'middle';
    let moveTxt = `${this.moveCounter} move${(this.moveCounter == 1 ? '' : 's')}`;
    if (this._width >= INFO_LINE_HEIGHT * 15) {
      moveTxt += ` / ${this.extraMoveCounter} move${(this.extraMoveCounter == 1 ? '' : 's')} undone`;
    }
    borderedText(con, moveTxt, cx, cy, 'rgba(255, 248, 239, 1)', 'rgba(186, 63, 76, 1)',
      INFO_LINE_HEIGHT / 18);
    if (!FONTS_WERE_LOADED) {
      con.font = `600 ${Math.ceil(INFO_LINE_HEIGHT / 4)}px 'Fredoka'`;
      con.fillText('(loading fonts)', cx, cy + 0.7 * INFO_LINE_HEIGHT / 2);
    }

    let continueAnimation = false; let drawCloudOverlay = 0; let gameWonTextProgr = 0; let callWonListeners = false;
    const cTime = (new Date()).getTime();
    if (this._gameWon) {
      // The ovum turns into a zygote first, then the win message appears.
      const timePassed = cTime - this._gameWonTime - OVUM_WAKE_MS;
      if (timePassed < 3 * START_ANIMATION) {
        continueAnimation = true;
        if (timePassed < 0) gameWonTextProgr = 0;
        else if (timePassed < START_ANIMATION) gameWonTextProgr = timePassed / START_ANIMATION;
        else gameWonTextProgr = 1;
        if (timePassed > 2 * START_ANIMATION) drawCloudOverlay = (timePassed - 2 * START_ANIMATION) / START_ANIMATION;
      } else {
        drawCloudOverlay = 1;
        callWonListeners = true;
      }
    } else {
      const timePassed = cTime - this._gameStartTime;
      if (timePassed < START_ANIMATION) {
        continueAnimation = true;
        drawCloudOverlay = 1 - timePassed / START_ANIMATION;
      } else {
        this._noOps = false;
      }
    }
    if (gameWonTextProgr > 0) {
      const fontSize = Math.min(this._width * 0.15, this._height * 0.5);
      borderedTextAppear(con, 'Well done!', this._width / 2, this._height / 2, 'rgba(255, 255, 255, 1)', 'rgba(255, 153, 51, 1)',
        fontSize, "'Fredoka'", gameWonTextProgr);
    }
    if (drawCloudOverlay > 0) {
      con.fillStyle = 'rgba(255, 255, 255, 1)';
      const circleRad = 1.2 * Math.sqrt(this._width * this._width / 4 + this._height * this._height / 4);
      const cCircleRad = (1 - drawCloudOverlay) * circleRad;
      for (let i=0; i<4; i++) { // [angle, radScale, leftAng, rightAng, leftSc, rightSc]
        con.beginPath();
        if (i == 0) // top right
          con.moveTo(this._width / 2 + 2 * circleRad, this._height / 2 + 5);
        else if (i == 1) // top left
          con.moveTo(this._width / 2 + 5, this._height / 2 - 2 * circleRad);
        else if (i == 2) // bottom left
          con.moveTo(this._width / 2 - 2 * circleRad, this._height / 2 - 5);
        else // bottom right
          con.moveTo(this._width / 2 - 5, this._height / 2 + 2 * circleRad);
        let lx, ly;
        for (let k=0; k<this._cloudOverlayPoints; k++) {
          const [cAng, cRad] = [-i * 0.5 * Math.PI - this._cloudOverlayArr[i][k][0], this._cloudOverlayArr[i][k][1]];
          const [x, y] = [this._width / 2 + Math.cos(cAng) * cCircleRad * cRad, this._height / 2 + Math.sin(cAng) * cCircleRad * cRad];
          if (k == 0) con.lineTo(x, y);
          else bezierCurve(con, lx, ly, x, y, this._cloudOverlayArr[i][k][2], this._cloudOverlayArr[i][k][3],
            this._cloudOverlayArr[i][k][4], this._cloudOverlayArr[i][k][5]);
          [lx, ly] = [x, y];
        }
        if (i == 0) { // top right
          con.lineTo(this._width / 2 - 5, this._height / 2 - 2 * circleRad);
          con.lineTo(this._width / 2 + 2 * circleRad, this._height / 2 - 2 * circleRad);
          con.lineTo(this._width / 2 + 2 * circleRad, this._height / 2 + 5);
        } else if (i == 1) { // top left
          con.lineTo(this._width / 2 - 2 * circleRad, this._height / 2 + 5);
          con.lineTo(this._width / 2 - 2 * circleRad, this._height / 2 - 2 * circleRad);
          con.lineTo(this._width / 2 + 5, this._height / 2 - 2 * circleRad);
        } else if (i == 2) { // bottom left
          con.lineTo(this._width / 2 + 5, this._height / 2 + 2 * circleRad);
          con.lineTo(this._width / 2 - 2 * circleRad, this._height / 2 + 2 * circleRad);
          con.lineTo(this._width / 2 - 2 * circleRad, this._height / 2 - 5);
        } else { // bottom right
          con.lineTo(this._width / 2 + 2 * circleRad, this._height / 2 - 5);
          con.lineTo(this._width / 2 + 2 * circleRad, this._height / 2 + 2 * circleRad);
          con.lineTo(this._width / 2 - 5, this._height / 2 + 2 * circleRad);
        }
        con.closePath();
        con.fill();
      }
    }
    if (continueAnimation && animate)
      window.requestAnimationFrame(() => this.drawForeground(true));

    if (callWonListeners && this._wonListeners.length > 0) {
      const listeners = this._wonListeners;
      this._wonListeners = [];
      for (let i=0; i<listeners.length; i++)
        listeners[i](this.moveCounter, this.extraMoveCounter);
    }
  }

  /**
   * Draw the background
   * @param {boolean} [animate] whether or not to animate the blood cells and acid
   * @param {number} [riverY] the gameplay boundary where falling snakes are undone
   */
  drawBackground(animate = true, riverY = null) {
    if (this._isShutDown) return;
    if (!this._bodyTexture || this._bodyTexture.width !== Math.round(this._width * this._pixelRatio)
        || this._bodyTexture.height !== Math.round(this._height * this._pixelRatio)
        || this._bodyTexture._pixelRatio !== this._pixelRatio) {
      this._bodyTexture = createBodyTexture(this._width, this._height, this._pixelRatio);
    }
    if (riverY === null && this._drawer) {
      const [, h, , ay, bSize] = this._drawer.getDimVars();
      riverY = ay + h + bSize / 2;
    }
    const con = this._canvasArr[0].getContext('2d');
    con.setTransform(1, 0, 0, 1, 0, 0);
    con.clearRect(0, 0, this._canvasArr[0].width, this._canvasArr[0].height);
    con.scale(this._pixelRatio, this._pixelRatio);
    drawBodyBackground(con, this._width, this._height, this._bodyTexture, this._bloodCells,
      animate, riverY ?? this._height * 0.915, this._drawer);
  }

  getMoveTrace() {
    return this._moveTrace.slice(1, this._stateStackIdx + 1).map(move =>
      move ? { snake: move.snake, direction: move.direction } : null
    ).filter(Boolean);
  }

  restoreMoveTrace(moves) {
    if (this._isShutDown || !Array.isArray(moves) || moves.length > 2048) return false;
    const directionVectors = { left: LEFT, right: RIGHT, up: UP, down: DOWN };
    try {
      let state = new GameState(this._initialState);
      let activeSnake = state.snakeToCharacter[0];
      const states = [state.clone()];
      const trace = [null];
      for (const move of moves) {
        if (!move || !state.snakeToCharacter.includes(move.snake) || !directionVectors[move.direction]) return false;
        if (state.gameEnded) return false;
        const next = gameTransition(state, move.snake, directionVectors[move.direction],
          this._fallThrough, state.gravity, false, this._changeGravity, { ...this._options });
        if (!next) return false;
        state = next;
        activeSnake = move.snake;
        states.push(state.clone());
        trace.push({ snake: move.snake, direction: move.direction });
      }
      this._noOps = false;
      this._stateStack = states;
      this._moveTrace = trace;
      this._stateStackIdx = states.length - 1;
      this._state = state.clone();
      this.extraMoveCounter = 0;
      this.moveCounter = moves.length;
      this._activeSnake = activeSnake;
      this._drawer.setActiveSnake(this._activeSnake);
      this._drawer.setState(this._state, true);
      if (state.gameWon) this.gameWon();
      else this.drawForeground(true);
      this._emitMove();
      return true;
    } catch {
      return false;
    }
  }

  _emitMove() {
    if (this._isShutDown) return;
    const trace = this.getMoveTrace();
    for (let i = 0; i < this._moveListeners.length; i++)
      this._moveListeners[i](trace, this.moveCounter, this.extraMoveCounter);
  }

  /**
   * Restart with the initial state
   */
  restart() {
    if (this._isShutDown) return;
    if (this._noOps) return;
    this._stateStackIdx = 0;
    this._state = this._stateStack[this._stateStackIdx].clone();
    this._drawer.setState(this._state, true);
    this.extraMoveCounter += this.moveCounter;
    this.moveCounter = 0;
    this.drawForeground();
    this._emitMove();
  }

  /**
   * Undo the last move irrevocably
   */
  finalUndo() {
    if (this._isShutDown) return;
    if (this._noOps) return;
    if (this._stateStackIdx > 0) {
      this.undo();
      this._stateStack.pop();
      this._moveTrace.pop();
      this.drawForeground();
      this._emitMove();
    }
  }

  canUndo() {
    return !this._isShutDown && this._stateStackIdx > 0;
  }

  canRedo() {
    return !this._isShutDown && this._stateStackIdx < this._stateStack.length - 1;
  }

  /**
   * Undo the last move
   */
  undo() {
    if (this._isShutDown) return;
    if (this._noOps) return;
    if (this._stateStackIdx > 0) {
      this._stateStackIdx--;
      this._state = this._stateStack[this._stateStackIdx].clone();
      this._drawer.setState(this._state, true);
      this.moveCounter--;
      this.extraMoveCounter++;
      this.drawForeground();
      this._emitMove();
    }
  }

  /**
   * Redo the last undone move
   */
  redo() {
    if (this._isShutDown) return;
    if (this._noOps) return;
    if (this._stateStackIdx < this._stateStack.length - 1) {
      this._stateStackIdx++;
      this._state = this._stateStack[this._stateStackIdx].clone();
      this._drawer.setState(this._state, true);
      this.moveCounter++;
      this.extraMoveCounter--;
      this.drawForeground();
      this._emitMove();
    }
  }

  /**
   * Shut this game board down -- that is, remove all game board elements from the parent element
   */
  shutDown() {
    if (!this._isShutDown) {
      bodyBackgroundImage.removeEventListener('load', this._bodyBackgroundLoadListener);
      window.removeEventListener('resize', this.resize);
      window.removeEventListener('keyup', this.press);
      window.removeEventListener('wheel', this.mouseWheel);
      this._wonListeners = [];
      this._moveListeners = [];
      this._blockedMoveListeners = [];
      this._menuOpenListeners = [];
      this._drawer.shutDown();
      for (let i=0; i<3; i++)
        this._parent.removeChild(this._canvasArr[i]);
    }
    this._isShutDown = true;
  }

  /**
   * This method will adapt the game board size to the window size
   */
  resize() {
    if (this._isShutDown) return;
    this._width = Math.max(window.innerWidth, MIN_SIZE[0]);
    this._height = Math.max(window.innerHeight, MIN_SIZE[1]);
    this._pixelRatio = window.devicePixelRatio || 1;
    const toolbar = this._parent.querySelector('.zygoto-game-hud');
    if (toolbar) this._boardOffset = Math.max(INFO_LINE_HEIGHT, Math.ceil(toolbar.getBoundingClientRect().bottom + 8));
    for (let i=0; i<3; i++)
      resizeCanvas(this._canvasArr[i], this._width, this._height, this._pixelRatio);
    this._drawer.resize(0, this._boardOffset, this._width, this._height - this._boardOffset);
    this.drawForeground();
    this.drawBackground(!this._noCyclicAni);
  }

  /**
   * This method should be called when a cell on the game board is clicked
   * @param {number} x the x coordinate of the clicked cell in the game state array
   * @param {number} y the y coordinate of the clicked cell in the game state array
   */
  click(x, y) {
    if (this._isShutDown) return;
    if (this._noOps) return;
    const val = this._state.getVal(x, y);
    if (val > 0 && val < 32) {
      const sn = GET_SNAKE(val);
      this._activeSnake = this._state.snakeToCharacter[sn];
      this._drawer.setActiveSnake(this._activeSnake);
      if (this._noCyclicAni) this._drawer.draw();
    }
  }

  /**
   * This method should be called when a the mouse wheel was turned
   * @param {object} event the event object
   */
  mouseWheel(event) {
    if (this._isShutDown) return;
    if (this._noOps) return;
    if (event.deltaY < 0) {
      event.preventDefault();
      this._drawer.zoomIn();
    } else if (event.deltaY > 0) {
      event.preventDefault();
      this._drawer.zoomOut();
    }
  }

  /**
   * This method should be called when a key was pressed
   * @param {object} event the event object
   */
  press(event) {
    if (this._isShutDown) return;
    if (this._noOps) return;
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') {
      event.preventDefault();
      this.move('left');
    } else if (key === 'd' || key === 'arrowright') {
      event.preventDefault();
      this.move('right');
    } else if (key === 'w' || key === 'arrowup') {
      event.preventDefault();
      this.move('up');
    } else if (key === 's' || key === 'arrowdown') {
      event.preventDefault();
      this.move('down');
    } else if (key === 'z' && (event.ctrlKey || event.shiftKey)) {
      event.preventDefault();
      this.undo();
    } else if (key === 'y' && (event.ctrlKey || event.shiftKey)) {
      event.preventDefault();
      this.redo();
    } else if (key === 'r' && (event.ctrlKey || event.shiftKey)) {
      event.preventDefault();
      this.restart();
    } else if (key === '+') {
      event.preventDefault();
      this._drawer.zoomIn();
    } else if (key === '-') {
      event.preventDefault();
      this._drawer.zoomOut();
    } else if (key === 'escape' || key === 'm') {
      for (let i=0; i<this._menuOpenListeners.length; i++)
        this._menuOpenListeners[i](this._initialState, this._state.toString(), this._fallThrough, this._changeGravity, this._options);
      this._noOps = true;
    }
  }

  move(direction) {
    if (this._isShutDown || this._noOps) return false;
    const directionVectors = { left: LEFT, right: RIGHT, up: UP, down: DOWN };
    const vector = directionVectors[direction];
    if (!vector) return false;
    const oldState = this._state.toString();
    const next = this._drawer.tryMove(this._activeSnake, vector);
    if (!next || next.toString() === oldState) {
      for (let i=0; i<this._blockedMoveListeners.length; i++)
        this._blockedMoveListeners[i](direction);
      return false;
    }
    this._pendingDirection = direction;
    this._state = next;
    while (this._stateStackIdx != this._stateStack.length - 1) {
      this._stateStack.pop();
      this._moveTrace.pop();
    }
    this._stateStackIdx++;
    this._stateStack.push(this._state.clone());
    this._moveTrace.push({ snake: this._activeSnake, direction });
    this._pendingDirection = null;
    this.moveCounter++;
    this.drawForeground();
    this._emitMove();
    return oldState !== this._state.toString();
  }

  isTrapped() {
    if (this._isShutDown || this._state.gameEnded) return false;
    const directions = [LEFT, RIGHT, UP, DOWN];
    return directions.every(direction => gameTransition(this._state, this._activeSnake, direction,
      this._fallThrough, this._state.gravity, true, this._changeGravity, this._options) === null);
  }

  /**
   * Should be called when the menu is closed
   */
  menuClosed() {
    this._noOps = false;
  }
}
