const ZYGOTO_CREATOR_STORAGE = 'zygotoCustomLevels';

class ZygotoCreator {
  constructor(parent, callbacks = {}, snapshot = null) {
    this.parent = parent;
    this.callbacks = callbacks;
    this.selected = 'platform';
    this.history = [];
    this.historyIndex = -1;
    this.currentId = null;
    this.strokeChanged = false;
    this.painting = false;
    this.spermStroke = null;
    this.tailStroke = null;
    this.riverDragging = false;
    this.riverGrabOffset = 0;
    this.riverPointerId = null;
    this.sidebarOpen = false;
    this._isShutDown = false;
    this._resizeFrame = 0;
    this.moveRiver = this.moveRiver.bind(this);
    this.endRiverDrag = event => {
      if (!this.riverDragging) return;
      this.riverDragging = false;
      if (this.riverPointerId !== null && this.riverHandle.hasPointerCapture(this.riverPointerId)) {
        this.riverHandle.releasePointerCapture(this.riverPointerId);
      }
      this.riverPointerId = null;
      this.commit();
    };
    this.onOutsidePointer = event => {
      if (!this.sidebarOpen) return;
      if (this.sidebar?.contains(event.target) || this.assetsButton?.contains(event.target)) return;
      this.setSidebarOpen(false);
    };
    this.snapshot = snapshot;
    this.root = document.createElement('div');
    this.root.className = 'zygoto-app zygoto-creator';
    parent.appendChild(this.root);
    this.build();
    this.loadSnapshot(snapshot);
    this.resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(this._resizeFrame);
      this._resizeFrame = requestAnimationFrame(() => this.resize());
    });
    this.resizeObserver.observe(this.stage);
    requestAnimationFrame(() => this.resize());
  }

  el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  icon(name) {
    return createLucideIcon(name);
  }

  button(label, icon, className, action) {
    const button = this.el('button', `lvl-menu-button ${className || ''}`.trim());
    button.type = 'button';
    if (icon) button.appendChild(this.icon(icon));
    if (label) button.appendChild(this.el('span', '', label));
    button.addEventListener('click', action);
    return button;
  }

  build() {
    const header = this.el('header', 'zygoto-creator-header');
    const back = this.button('Back', 'arrowLeft', 'zygoto-creator-back', () => this.callbacks.onBack?.());
    const title = this.el('div', 'zygoto-creator-title');
    title.appendChild(this.el('strong', '', 'Puzzle creator'));
    title.appendChild(this.el('small', '', 'Build a Zygoto of your own.'));
    this.nameInput = this.el('input', 'zygoto-creator-name');
    this.nameInput.type = 'text';
    this.nameInput.maxLength = 40;
    this.nameInput.value = 'My Zygoto';
    this.nameInput.setAttribute('aria-label', 'Puzzle name');

    const actions = this.el('div', 'zygoto-creator-header-actions');
    this.assetsButton = this.button('Assets', 'blocks', 'zygoto-creator-assets-toggle', () => {
      this.setSidebarOpen(!this.sidebarOpen);
    });
    this.assetsButton.setAttribute('aria-controls', 'zygoto-creator-sidebar');
    this.assetsButton.setAttribute('aria-expanded', 'false');
    const clear = this.button('', 'trash', 'zygoto-creator-header-button', () => this.clear());
    clear.title = 'Clear';
    clear.setAttribute('aria-label', 'Clear board');
    const open = this.button('', 'folderOpen', 'zygoto-creator-header-button', () => this.openLibrary());
    open.title = 'Open';
    open.setAttribute('aria-label', 'Open saved puzzles');
    const save = this.button('', 'save', 'zygoto-creator-header-button', () => this.save());
    save.title = 'Save';
    save.setAttribute('aria-label', 'Save puzzle');
    const playtest = this.button('Playtest', 'play', 'zygoto-creator-playtest', () => this.playtest());
    actions.append(this.assetsButton, clear, open, save, playtest);
    header.append(back, title, this.nameInput, actions);

    const body = this.el('div', 'zygoto-creator-body');
    const sidebar = this.el('aside', 'zygoto-creator-sidebar');
    sidebar.id = 'zygoto-creator-sidebar';
    sidebar.setAttribute('aria-hidden', 'true');
    this.sidebar = sidebar;
    const sidebarHeading = this.el('div', 'zygoto-creator-sidebar-heading');
    sidebarHeading.appendChild(this.el('h2', '', 'Assets'));
    const closeSidebar = this.button('', 'xmark', 'zygoto-creator-icon-button', () => this.setSidebarOpen(false));
    closeSidebar.setAttribute('aria-label', 'Close assets sidebar');
    sidebarHeading.appendChild(closeSidebar);
    sidebar.appendChild(sidebarHeading);

    const assetGrid = this.el('div', 'zygoto-creator-assets');
    const assets = [
      ['platform', 'Platform'],
      ['sperm', 'Sperm'],
      ['tail', 'Tail'],
      ['ovum', 'Ovum'],
      ['meat', 'Meat'],
      ['egg', 'Egg'],
      ['fish', 'Fish'],
      ['acid', 'Acid slime'],
      ['block', 'Block'],
      ['portal', 'Portal'],
      ['erase', 'Erase'],
    ];
    for (const [id, label] of assets) {
      const button = this.el('button', 'zygoto-creator-asset');
      button.type = 'button';
      button.dataset.asset = id;
      button.setAttribute('aria-pressed', String(id === this.selected));
      button.appendChild(this.createAssetPreview(id));
      button.appendChild(this.el('span', '', label));
      button.addEventListener('click', () => this.selectAsset(id));
      assetGrid.appendChild(button);
    }
    sidebar.appendChild(assetGrid);

    const boardTitle = this.el('h2', '', 'Board');
    const sizeRow = this.el('div', 'zygoto-creator-size-row');
    this.widthInput = this.el('input', 'zygoto-creator-number');
    this.widthInput.type = 'number';
    this.widthInput.min = '6';
    this.widthInput.max = '20';
    this.widthInput.value = '10';
    this.widthInput.setAttribute('aria-label', 'Board width');
    this.heightInput = this.el('input', 'zygoto-creator-number');
    this.heightInput.type = 'number';
    this.heightInput.min = '6';
    this.heightInput.max = '20';
    this.heightInput.value = '10';
    this.heightInput.setAttribute('aria-label', 'Board height');
    const sizeLabel = value => {
      const label = this.el('label', 'zygoto-creator-number-field');
      label.appendChild(this.el('span', '', value));
      label.appendChild(value === 'Width' ? this.widthInput : this.heightInput);
      return label;
    };
    sizeRow.append(sizeLabel('Width'), sizeLabel('Height'));
    this.widthInput.addEventListener('change', () => this.resizeBoard());
    this.heightInput.addEventListener('change', () => this.resizeBoard());
    sidebar.appendChild(boardTitle);
    sidebar.appendChild(sizeRow);

    const rulesTitle = this.el('h2', '', 'Rules');
    const rules = this.el('div', 'zygoto-creator-rules');
    this.ruleInputs = {};
    const rule = (key, label) => {
      const row = this.el('label', 'zygoto-creator-rule');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.addEventListener('change', () => this.mutate(() => { this.rules[key] = input.checked; }));
      this.ruleInputs[key] = input;
      row.appendChild(input);
      row.appendChild(this.el('span', '', label));
      rules.appendChild(row);
    };
    rule('fallThrough', 'Wrap around edges');
    rule('changeGravity', 'Rotate gravity after protein');
    rule('allowMovingWithoutSpace', 'Push blocks while moving');
    rule('allowTailBiting', 'Allow tail-biting pushes');
    sidebar.appendChild(rulesTitle);
    sidebar.appendChild(rules);
    const tip = this.el('p', 'zygoto-creator-tip',
      'Drag the acid handle to set the death line. Everything below it is lethal.');
    sidebar.appendChild(tip);

    const stage = this.el('div', 'zygoto-creator-stage');
    this.stage = stage;
    this.bgCanvas = document.createElement('canvas');
    this.boardCanvas = document.createElement('canvas');
    this.gridCanvas = document.createElement('canvas');
    this.bgCanvas.className = 'zygoto-creator-canvas';
    this.boardCanvas.className = 'zygoto-creator-canvas';
    this.gridCanvas.className = 'zygoto-creator-canvas zygoto-creator-grid';
    stage.append(this.bgCanvas, this.boardCanvas, this.gridCanvas);
    this.hint = this.el('div', 'zygoto-creator-hint', 'Choose an asset, then paint the board.');
    stage.appendChild(this.hint);

    this.undoButton = this.button('', 'undo', 'zygoto-creator-icon-button zygoto-creator-undo', () => this.undo());
    this.undoButton.title = 'Undo';
    this.undoButton.setAttribute('aria-label', 'Undo');
    this.redoButton = this.button('', 'redo', 'zygoto-creator-icon-button zygoto-creator-redo', () => this.redo());
    this.redoButton.title = 'Redo';
    this.redoButton.setAttribute('aria-label', 'Redo');
    stage.append(this.undoButton, this.redoButton);

    this.riverHandle = this.el('button', 'zygoto-creator-river-handle');
    this.riverHandle.type = 'button';
    this.riverHandle.setAttribute('role', 'slider');
    this.riverHandle.setAttribute('aria-label', 'Acid river height');
    this.riverHandle.setAttribute('aria-valuemin', '1');
    this.riverHandle.setAttribute('aria-valuemax', '20');
    this.riverHandle.appendChild(this.el('span', '', 'ACID'));
    this.riverHandle.appendChild(this.icon('arrowUp'));
    this.riverHandle.appendChild(this.icon('arrowDown'));
    stage.appendChild(this.riverHandle);
    this.riverHandle.addEventListener('pointerdown', event => this.startRiverDrag(event));
    this.riverHandle.addEventListener('keydown', event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const row = Math.round(this.height * this.riverRatio) + (event.key === 'ArrowUp' ? -1 : 1);
      this.setRiverRow(row, true);
    });

    this.library = this.el('div', 'zygoto-creator-library');
    this.library.hidden = true;
    const libraryHeader = this.el('div', 'zygoto-creator-library-header');
    libraryHeader.appendChild(this.el('h2', '', 'Your puzzles'));
    const closeLibrary = this.button('', 'xmark', 'zygoto-creator-icon-button', () => {
      this.library.hidden = true;
    });
    closeLibrary.setAttribute('aria-label', 'Close saved puzzles');
    libraryHeader.appendChild(closeLibrary);
    this.libraryList = this.el('div', 'zygoto-creator-library-list');
    this.library.append(libraryHeader, this.libraryList);
    stage.appendChild(this.library);

    body.append(sidebar, stage);
    this.root.append(header, body);
    this.boardCanvas.addEventListener('pointerdown', event => this.startPaint(event));
    this.boardCanvas.addEventListener('pointermove', event => this.paint(event));
    this.boardCanvas.addEventListener('pointerup', event => this.endPaint(event));
    this.boardCanvas.addEventListener('pointercancel', event => this.endPaint(event));
    window.addEventListener('pointermove', this.moveRiver);
    window.addEventListener('pointerup', this.endRiverDrag);
    window.addEventListener('pointercancel', this.endRiverDrag);
    document.addEventListener('pointerdown', this.onOutsidePointer);
  }

  createAssetPreview(id) {
    const canvas = document.createElement('canvas');
    canvas.className = 'zygoto-creator-asset-preview';
    resizeCanvas(canvas, 144, 144, 2);
    const con = canvas.getContext('2d');
    const center = 72;

    if (id === 'meat' || id === 'egg' || id === 'fish') {
      const type = id === 'meat' ? 0 : id === 'egg' ? 1 : 2;
      drawProtein(con, center, center, 150, 0, type, 1.15);
      return canvas;
    }
    if (id === 'ovum') {
      drawTarget(con, canvas, center, center, 72, 0, 0);
      return canvas;
    }
    if (id === 'platform') {
      drawObstacle(con, center, center, [0, 0, 0, 0, 0, 0, 0, 0], 122, 0, 0);
      return canvas;
    }
    if (id === 'acid') {
      drawSpike(con, center, center, [0, 0, 0, 0, 0, 0, 0, 0], 112, 0, 0, 0.18);
      return canvas;
    }
    if (id === 'portal') {
      drawPortalBack(con, center, center, 112, 0.12);
      drawPortalFront(con, center, center, 112, 0.35);
      return canvas;
    }
    if (id === 'sperm' || id === 'tail') {
      const board = id === 'sperm'
        ? '1 4\n>R.X\n0 0 not over'
        : '1 5\n>>R.X\n0 0 not over';
      const drawer = new GameDrawer(canvas, 0, 0, 144, 144, new GameState(board), null,
        false, false, { dontUseMargin: true, dontDrawTarget: true, dontDraw2ndPortal: true }, true, true);
      drawer.shutDown();
      return canvas;
    }

    con.save();
    if (id === 'block') {
      con.translate(center, center);
      con.rotate(-0.08);
      con.fillStyle = '#a89d28';
      this.roundRect(con, -48, -42, 96, 88, 18);
      con.fill();
      con.fillStyle = '#dbd731';
      this.roundRect(con, -48, -50, 96, 88, 18);
      con.fill();
      con.fillStyle = 'rgba(255, 255, 255, .22)';
      this.roundRect(con, -38, -40, 76, 20, 10);
      con.fill();
      con.fillStyle = 'rgba(111, 92, 15, .18)';
      this.roundRect(con, -34, 18, 68, 12, 6);
      con.fill();
    } else {
      con.translate(center, center);
      con.rotate(-0.45);
      con.fillStyle = '#7e213a';
      this.roundRect(con, -48, -34, 96, 68, 14);
      con.fill();
      con.fillStyle = '#fff8ef';
      this.roundRect(con, -48, -42, 96, 68, 14);
      con.fill();
      con.fillStyle = '#f3a6b5';
      con.fillRect(-48, -4, 96, 30);
      con.fillStyle = '#cf2f5b';
      con.fillRect(-14, -42, 28, 68);
    }
    con.restore();
    return canvas;
  }

  roundRect(con, x, y, width, height, radius) {
    con.beginPath();
    con.roundRect(x, y, width, height, radius);
  }

  setSidebarOpen(open) {
    this.sidebarOpen = Boolean(open);
    this.sidebar.classList.toggle('is-open', this.sidebarOpen);
    this.sidebar.setAttribute('aria-hidden', String(!this.sidebarOpen));
    this.assetsButton.setAttribute('aria-expanded', String(this.sidebarOpen));
  }

  loadSnapshot(snapshot) {
    if (snapshot) {
      this.nameInput.value = snapshot.name || 'My Zygoto';
      this.lines = snapshot.lines.map(line => line.padEnd(snapshot.width, '.').slice(0, snapshot.width));
      this.proteinTypes = { ...(snapshot.proteinTypes || {}) };
      this.riverRatio = snapshot.riverRatio ?? 0.9;
      this.rules = { ...this.defaultRules(), ...(snapshot.rules || {}) };
      this.currentId = snapshot.id || null;
    } else {
      this.nameInput.value = 'My Zygoto';
      this.lines = [
        '..........',
        '..........',
        '....X.....',
        '..........',
        '....@.....',
        '..........',
        '..>R......',
        '..######..',
        '..........',
        '..........',
      ];
      this.proteinTypes = { '4,4': 0 };
      this.riverRatio = 0.9;
      this.rules = this.defaultRules();
      this.currentId = null;
    }
    this.width = this.lines[0].length;
    this.height = this.lines.length;
    this.widthInput.value = String(this.width);
    this.heightInput.value = String(this.height);
    for (const [key, input] of Object.entries(this.ruleInputs)) input.checked = Boolean(this.rules[key]);
    this.history = [];
    this.historyIndex = -1;
    this.commit();
    this.refresh();
  }

  defaultRules() {
    return {
      fallThrough: false,
      changeGravity: false,
      allowMovingWithoutSpace: false,
      allowTailBiting: false,
    };
  }

  capture() {
    return {
      name: this.nameInput.value.trim() || 'My Zygoto',
      width: this.width,
      height: this.height,
      lines: [...this.lines],
      proteinTypes: { ...this.proteinTypes },
      riverRatio: this.riverRatio,
      rules: { ...this.rules },
      id: this.currentId,
    };
  }

  commit() {
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(this.capture());
    if (this.history.length > 80) this.history.shift();
    this.historyIndex = this.history.length - 1;
    this.updateHistoryButtons();
  }

  mutate(action) {
    action();
    this.commit();
    this.refresh();
  }

  undo() {
    if (this.historyIndex <= 0) return;
    this.historyIndex--;
    this.applySnapshot(this.history[this.historyIndex]);
  }

  redo() {
    if (this.historyIndex >= this.history.length - 1) return;
    this.historyIndex++;
    this.applySnapshot(this.history[this.historyIndex]);
  }

  applySnapshot(snapshot) {
    this.nameInput.value = snapshot.name;
    this.width = snapshot.width;
    this.height = snapshot.height;
    this.lines = [...snapshot.lines];
    this.proteinTypes = { ...snapshot.proteinTypes };
    this.riverRatio = snapshot.riverRatio;
    this.rules = { ...snapshot.rules };
    this.currentId = snapshot.id;
    this.spermStroke = null;
    this.tailStroke = null;
    this.widthInput.value = String(this.width);
    this.heightInput.value = String(this.height);
    for (const [key, input] of Object.entries(this.ruleInputs)) input.checked = Boolean(this.rules[key]);
    this.updateHistoryButtons();
    this.refresh();
  }

  updateHistoryButtons() {
    this.undoButton.disabled = this.historyIndex <= 0;
    this.redoButton.disabled = this.historyIndex >= this.history.length - 1;
  }

  selectAsset(id) {
    this.selected = id;
    this.spermStroke = null;
    this.tailStroke = null;
    this.root.querySelectorAll('.zygoto-creator-asset').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.asset === id));
    });
    if (id === 'sperm') this.hint.textContent = 'Place a sperm, then drag to extend its tail.';
    else if (id === 'tail') this.hint.textContent = 'Drag from a sperm tail to extend it.';
    else this.hint.textContent = 'Choose an asset, then paint the board.';
  }

  startPaint(event) {
    if (event.button !== 0 || !this.drawer) return;
    event.preventDefault();
    this.painting = true;
    this.strokeChanged = false;
    this.spermStroke = null;
    this.tailStroke = null;
    this.boardCanvas.setPointerCapture(event.pointerId);
    this.paint(event);
  }

  paint(event) {
    if (!this.painting || !this.drawer) return;
    event.preventDefault();
    const rect = this.boardCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const [, , ax, ay, bSize] = this.drawer.getDimVars();
    const col = Math.floor((x - ax) / bSize);
    const row = Math.floor((y - ay) / bSize);
    if (col < 0 || row < 0 || col >= this.width || row >= this.height) return;
    this.paintCell(col, row);
  }

  endPaint(event) {
    if (!this.painting) return;
    this.painting = false;
    if (this.selected === 'sperm' && this.spermStroke && !this.spermStroke.extended) {
      this.addDefaultTail(this.spermStroke);
    }
    this.spermStroke = null;
    this.tailStroke = null;
    if (this.boardCanvas.hasPointerCapture(event.pointerId)) this.boardCanvas.releasePointerCapture(event.pointerId);
    if (this.strokeChanged) {
      this.commit();
      this.refresh();
    }
  }

  paintCell(col, row) {
    if (this.selected === 'sperm') {
      this.paintSperm(col, row);
      return;
    }
    if (this.selected === 'tail') {
      this.paintTail(col, row);
      return;
    }
    const before = this.lines[row];
    const chars = [...before];
    const current = chars[col];
    let next = current;
    if (this.selected === 'erase') next = '.';
    else if (this.selected === 'platform') next = '#';
    else if (this.selected === 'acid') next = '|';
    else if (this.selected === 'meat' || this.selected === 'egg' || this.selected === 'fish') {
      next = '@';
      this.proteinTypes[`${col},${row}`] = this.selected === 'meat' ? 0 : this.selected === 'egg' ? 1 : 2;
    } else if (this.selected === 'ovum') {
      for (let y = 0; y < this.height; y++) {
        this.lines[y] = this.lines[y].replace('X', '.');
      }
      next = 'X';
    } else if (this.selected === 'block') {
      const used = new Set(this.lines.join('').match(/[a-u]/g) || []);
      const block = 'abcdefghijklmnopqrstu'.split('').find(char => !used.has(char));
      if (!block) return;
      next = block;
    } else if (this.selected === 'portal') {
      const portals = [];
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) if (this.lines[y][x] === '*') portals.push([x, y]);
      }
      if (portals.length >= 2) {
        const [oldX, oldY] = portals.shift();
        const oldChars = [...this.lines[oldY]];
        oldChars[oldX] = '.';
        this.lines[oldY] = oldChars.join('');
      }
      next = '*';
    }
    if (next !== '@') delete this.proteinTypes[`${col},${row}`];
    chars[col] = next;
    this.lines[row] = chars.join('');
    this.strokeChanged = true;
    this.refresh();
  }

  paintSperm(col, row) {
    if (!this.spermStroke) {
      if (this.lines[row][col] !== '.') return;
      const used = new Set(this.lines.join('').match(/[A-U]/g) || []);
      const head = 'ABCDEFGHIJKLMNOPQRSTU'.split('').find(char => !used.has(char));
      if (!head) return;
      this.setCell(col, row, head);
      this.spermStroke = { head, lastCell: [col, row], extended: false };
      this.strokeChanged = true;
      this.refresh();
      return;
    }
    this.extendTail(col, row, this.spermStroke);
  }

  paintTail(col, row) {
    if (!this.tailStroke) {
      const anchor = this.findTailAnchor(col, row);
      if (!anchor) return;
      this.tailStroke = { lastCell: anchor, extended: false };
      if (this.lines[row][col] !== '.') return;
    }
    this.extendTail(col, row, this.tailStroke);
  }

  findTailAnchor(col, row) {
    const current = this.lines[row][col];
    if (/[A-U]/.test(current)) return [col, row];
    if (/[<>^v]/.test(current)) return [col, row];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of directions) {
      const x = col + dx;
      const y = row + dy;
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
      const neighbor = this.lines[y][x];
      if (/[A-U]/.test(neighbor)) return [x, y];
      if (/[<>^v]/.test(neighbor)) {
        const towardHead = this.arrowVector(neighbor);
        if (col - x === -towardHead[0] && row - y === -towardHead[1]) return [x, y];
      }
    }
    return null;
  }

  extendTail(col, row, stroke) {
    const path = this.lineCells(stroke.lastCell, [col, row]);
    let changed = false;
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i];
      const [px, py] = path[i - 1];
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) break;
      if (this.lines[y][x] !== '.') break;
      const arrow = this.arrowBetween(px, py, x, y);
      if (!arrow) break;
      this.setCell(x, y, arrow);
      stroke.lastCell = [x, y];
      stroke.extended = true;
      changed = true;
    }
    if (changed) {
      this.strokeChanged = true;
      this.refresh();
    }
  }

  addDefaultTail(stroke) {
    const [x, y] = stroke.lastCell;
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of directions) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) continue;
      if (this.lines[ty][tx] !== '.') continue;
      this.setCell(tx, ty, this.arrowBetween(x, y, tx, ty));
      stroke.lastCell = [tx, ty];
      stroke.extended = true;
      this.strokeChanged = true;
      return;
    }
  }

  arrowVector(arrow) {
    if (arrow === '>') return [1, 0];
    if (arrow === '<') return [-1, 0];
    if (arrow === '^') return [0, 1];
    return [0, -1];
  }

  arrowBetween(fromX, fromY, toX, toY) {
    const dx = toX - fromX;
    const dy = toY - fromY;
    if (dx === 1 && dy === 0) return '<';
    if (dx === -1 && dy === 0) return '>';
    if (dx === 0 && dy === 1) return '^';
    if (dx === 0 && dy === -1) return 'v';
    return null;
  }

  lineCells(from, to) {
    const cells = [];
    let x = from[0];
    let y = from[1];
    cells.push([x, y]);
    while (x !== to[0] || y !== to[1]) {
      const dx = to[0] - x;
      const dy = to[1] - y;
      if (Math.abs(dx) >= Math.abs(dy)) x += Math.sign(dx);
      else y += Math.sign(dy);
      cells.push([x, y]);
    }
    return cells;
  }

  setCell(col, row, value) {
    const chars = [...this.lines[row]];
    chars[col] = value;
    this.lines[row] = chars.join('');
    if (value !== '@') delete this.proteinTypes[`${col},${row}`];
  }

  clear() {
    this.mutate(() => {
      this.lines = Array.from({ length: this.height }, () => '.'.repeat(this.width));
      this.proteinTypes = {};
      this.spermStroke = null;
      this.tailStroke = null;
    });
    this.callbacks.toast?.('Board cleared. Undo brings it back.');
  }

  resizeBoard() {
    const width = Math.min(20, Math.max(6, Number(this.widthInput.value) || 10));
    const height = Math.min(20, Math.max(6, Number(this.heightInput.value) || 10));
    if (width === this.width && height === this.height) return;
    this.mutate(() => {
      const lines = Array.from({ length: height }, (_, y) =>
        (this.lines[y] || '').padEnd(width, '.').slice(0, width));
      this.lines = lines;
      this.width = width;
      this.height = height;
      this.proteinTypes = Object.fromEntries(Object.entries(this.proteinTypes).filter(([key]) => {
        const [x, y] = key.split(',').map(Number);
        return x < width && y < height;
      }));
      this.spermStroke = null;
      this.tailStroke = null;
      this.setRiverRow(Math.round(height * this.riverRatio), false);
    });
    this.widthInput.value = String(width);
    this.heightInput.value = String(height);
  }

  startRiverDrag(event) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.riverDragging = true;
    const rect = this.riverHandle.getBoundingClientRect();
    this.riverGrabOffset = event.clientY - (rect.top + rect.height / 2);
    this.riverPointerId = event.pointerId;
    this.riverHandle.setPointerCapture(event.pointerId);
  }

  moveRiver(event) {
    if (!this.riverDragging || !this.drawer) return;
    event.preventDefault();
    const rect = this.stage.getBoundingClientRect();
    const [, , , ay, bSize] = this.drawer.getDimVars();
    const pointerY = event.clientY - this.riverGrabOffset;
    const row = Math.round((pointerY - rect.top - ay) / bSize - 0.5);
    this.setRiverRow(row, false);
  }

  setRiverRow(row, record) {
    const next = Math.min(this.height, Math.max(1, row));
    const ratio = next / this.height;
    if (ratio === this.riverRatio) return;
    if (record) this.mutate(() => { this.riverRatio = ratio; });
    else {
      this.riverRatio = ratio;
      this.refresh();
    }
  }

  getBoardString() {
    let target = null;
    for (let y = 0; y < this.height; y++) {
      const x = this.lines[y].indexOf('X');
      if (x >= 0) target = [x, y];
    }
    return `${this.height} ${this.width}\n${this.lines.join('\n')}\n${target ? target.join(' ') : '0 0'} not over`;
  }

  getOptions() {
    return {
      proteinTypes: { ...this.proteinTypes },
      riverRatio: this.riverRatio,
      ...this.rules,
    };
  }

  refresh() {
    if (this._isShutDown || !this.drawer) return;
    try {
      const state = new GameState(this.getBoardString());
      this.drawer._options = { ...this.getOptions(), deathRow: Math.round(this.height * this.riverRatio) };
      this.drawer._proteinTypes = this.proteinTypes;
      this.drawer._riverRatio = this.riverRatio;
      this.drawer.setState(state);
      this.drawGrid();
      this.updateRiverHandle();
    } catch {
      this.callbacks.toast?.('Finish the current shape, then try again.');
    }
  }

  resize() {
    if (this._isShutDown) return;
    const rect = this.stage.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    resizeCanvas(this.bgCanvas, rect.width, rect.height, ratio);
    resizeCanvas(this.boardCanvas, rect.width, rect.height, ratio);
    resizeCanvas(this.gridCanvas, rect.width, rect.height, ratio);
    this.pixelRatio = ratio;
    this.texture = createBodyTexture(rect.width, rect.height, ratio);
    this.cells = generateBloodCellArr();
    if (!this.drawer) {
      this.drawer = new GameDrawer(this.boardCanvas, 0, 0, rect.width, rect.height,
        new GameState(this.getBoardString()), null, false, false,
        { ...this.getOptions(), dontUseMargin: true }, false, true);
    } else {
      this.drawer._x = 0;
      this.drawer._y = 0;
      this.drawer._width = rect.width;
      this.drawer._height = rect.height;
      this.drawer._pixelRatio = ratio;
      this.drawer._canvas = this.boardCanvas;
      this.drawer._context = this.boardCanvas.getContext('2d');
      this.drawer.setState(new GameState(this.getBoardString()));
    }
    this.drawGrid();
    this.updateRiverHandle();
    cancelAnimationFrame(this._backgroundFrame);
    this.animateBackground();
  }

  drawGrid() {
    if (!this.drawer || !this.gridCanvas) return;
    const con = this.gridCanvas.getContext('2d');
    const width = this.gridCanvas._logicalWidth;
    const height = this.gridCanvas._logicalHeight;
    con.setTransform(1, 0, 0, 1, 0, 0);
    con.clearRect(0, 0, this.gridCanvas.width, this.gridCanvas.height);
    con.scale(this.pixelRatio, this.pixelRatio);
    const [, , ax, ay, bSize] = this.drawer.getDimVars();
    con.strokeStyle = 'rgba(107, 61, 71, 0.13)';
    con.lineWidth = 1;
    con.beginPath();
    for (let x = 0; x <= this.width; x++) {
      con.moveTo(ax + x * bSize, ay);
      con.lineTo(ax + x * bSize, ay + this.height * bSize);
    }
    for (let y = 0; y <= this.height; y++) {
      con.moveTo(ax, ay + y * bSize);
      con.lineTo(ax + this.width * bSize, ay + y * bSize);
    }
    con.stroke();
  }

  updateRiverHandle() {
    if (!this.drawer) return;
    const [, , ax, ay, bSize] = this.drawer.getDimVars();
    const row = Math.round(this.height * this.riverRatio);
    this.riverHandle.style.top = `${ay + (row + 0.5) * bSize}px`;
    this.riverHandle.setAttribute('aria-valuenow', String(row));
    this.riverHandle.setAttribute('aria-valuemax', String(this.height));
  }

  animateBackground() {
    if (this._isShutDown || !this.texture) return;
    const con = this.bgCanvas.getContext('2d');
    const width = this.bgCanvas._logicalWidth;
    const height = this.bgCanvas._logicalHeight;
    con.setTransform(1, 0, 0, 1, 0, 0);
    con.scale(this.pixelRatio, this.pixelRatio);
    const [, , ax, ay, bSize] = this.drawer.getDimVars();
    const riverY = ay + (Math.round(this.height * this.riverRatio) + 0.5) * bSize;
    drawBodyBackground(con, width, height, this.texture, this.cells, true, riverY, this.drawer);
    this._backgroundFrame = requestAnimationFrame(() => this.animateBackground());
  }

  validate() {
    const text = this.lines.join('');
    if (!/[A-U]/.test(text)) return 'Add at least one sperm.';
    if (!text.includes('X')) return 'Add an ovum for the sperm to reach.';
    if ((text.match(/\*/g) || []).length === 1) return 'Portals need a matching pair.';
    try {
      new GameState(this.getBoardString());
    } catch {
      return 'This board has an invalid shape. Check the sperm tails and try again.';
    }
    return null;
  }

  playtest() {
    const error = this.validate();
    if (error) {
      this.callbacks.toast?.(error);
      return;
    }
    this.callbacks.onPlaytest?.({
      name: this.nameInput.value.trim() || 'My Zygoto',
      board: this.getBoardString(),
      fallThrough: Boolean(this.rules.fallThrough),
      changeGravity: Boolean(this.rules.changeGravity),
      options: this.getOptions(),
    });
  }

  save() {
    const error = this.validate();
    if (error) {
      this.callbacks.toast?.(error);
      return;
    }
    const saved = STORAGE.get(ZYGOTO_CREATOR_STORAGE) || [];
    const now = new Date().toISOString();
    const entry = {
      ...this.capture(),
      id: this.currentId || `custom-${Date.now()}`,
      board: this.getBoardString(),
      fallThrough: Boolean(this.rules.fallThrough),
      changeGravity: Boolean(this.rules.changeGravity),
      options: this.getOptions(),
      updatedAt: now,
    };
    const index = saved.findIndex(item => item.id === entry.id);
    if (index >= 0) saved[index] = entry;
    else saved.unshift(entry);
    STORAGE.set(ZYGOTO_CREATOR_STORAGE, saved.slice(0, 30));
    this.currentId = entry.id;
    this.callbacks.toast?.(index >= 0 ? 'Puzzle updated.' : 'Puzzle saved on this device.');
  }

  openLibrary() {
    this.library.hidden = false;
    const saved = STORAGE.get(ZYGOTO_CREATOR_STORAGE) || [];
    this.libraryList.replaceChildren();
    if (!saved.length) {
      this.libraryList.appendChild(this.el('p', 'zygoto-empty-state', 'No saved puzzles yet. Build one and press Save.'));
      return;
    }
    for (const entry of saved) {
      const row = this.el('div', 'zygoto-creator-saved-row');
      const open = this.el('button', 'zygoto-creator-saved-open');
      open.type = 'button';
      open.appendChild(this.el('strong', '', entry.name || 'My Zygoto'));
      open.appendChild(this.el('small', '', `${entry.width} × ${entry.height} · ${new Date(entry.updatedAt).toLocaleDateString()}`));
      open.addEventListener('click', () => {
        this.currentId = entry.id;
        this.nameInput.value = entry.name || 'My Zygoto';
        const state = new GameState(entry.board);
        this.width = state.width;
        this.height = state.height;
        this.lines = state.lines.map(line => line.padEnd(this.width, '.').slice(0, this.width));
        this.proteinTypes = { ...(entry.options?.proteinTypes || entry.proteinTypes || {}) };
        this.riverRatio = entry.options?.riverRatio ?? entry.riverRatio ?? 0.9;
        this.rules = { ...this.defaultRules(), ...(entry.rules || {}),
          fallThrough: Boolean(entry.fallThrough), changeGravity: Boolean(entry.changeGravity) };
        this.widthInput.value = String(this.width);
        this.heightInput.value = String(this.height);
        for (const [key, input] of Object.entries(this.ruleInputs)) input.checked = Boolean(this.rules[key]);
        this.commit();
        this.refresh();
        this.library.hidden = true;
        this.callbacks.toast?.('Puzzle loaded.');
      });
      const remove = this.button('', 'trash', 'zygoto-creator-icon-button', () => {
        STORAGE.set(ZYGOTO_CREATOR_STORAGE, saved.filter(item => item.id !== entry.id));
        if (this.currentId === entry.id) this.currentId = null;
        this.openLibrary();
      });
      remove.setAttribute('aria-label', `Delete ${entry.name || 'puzzle'}`);
      row.append(open, remove);
      this.libraryList.appendChild(row);
    }
  }

  shutDown() {
    this._isShutDown = true;
    cancelAnimationFrame(this._resizeFrame);
    cancelAnimationFrame(this._backgroundFrame);
    this.resizeObserver?.disconnect();
    window.removeEventListener('pointermove', this.moveRiver);
    window.removeEventListener('pointerup', this.endRiverDrag);
    window.removeEventListener('pointercancel', this.endRiverDrag);
    document.removeEventListener('pointerdown', this.onOutsidePointer);
    this.drawer?.shutDown();
    this.root.remove();
  }
}
