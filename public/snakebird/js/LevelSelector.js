
/**
 * The minimum size of the level selector
 * @type {number[]}
 */
const LS_MIN_SIZE = [300, 200];

/**
 * This regular expression matches valid variable assignments
 * @type {string}
 */
const LVL_VAR_REGEX = '\\s*(?:let|const|var)\\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\\s*=\\s*';

/**
 * This regular expression matches valid level objects (JSON or pure JS)
 * @type {string}
 */
const LVL_OBJ_REGEX = '\\s*{\\s*"?name"?\\s*:\\s*("|\'|`)((?:\\\\\\1|(?:(?!\\1).))*)\\1\\s*(?:,\\s*"?fallThrough"?\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,\\s*"?changeGravity"?\\s*:\\s*(?:false|true)\\s*)?(?:,\\s*"?options"?\\s*:\\s*{\\s*(?:\\s*"?allowMovingWithoutSpace"?\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,?\\s*"?allowTailBiting"?\\s*:\\s*(?:false|true)\\s*)?}\\s*)?,\\s*"?board"?\\s*:\\s*("|\'|`)((?:\\\\\\3|(?:(?!\\3)(?:.|\\n|\\r)))*)\\3\\s*'
  + '(?:,\\s*"?notFinished"?\\s*:\\s*(?:false|true)\\s*)?}\\s*';

/**
 * This regular expression matches valid level objects (JSON only)
 * @type {string}
 */
const LVL_OBJ_REGEX_JSON = '\\s*{\\s*"name"\\s*:\\s*(")((?:\\\\\\1|(?:(?!\\1).))*)\\1\\s*(?:,\\s*"fallThrough"\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,\\s*"changeGravity"\\s*:\\s*(?:false|true)\\s*)?(?:,\\s*"options"\\s*:\\s*{\\s*(?:\\s*"allowMovingWithoutSpace"\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,?\\s*"allowTailBiting"\\s*:\\s*(?:false|true)\\s*)?}\\s*)?,\\s*"board"\\s*:\\s*(")((?:\\\\\\3|(?:(?!\\3)(?:.|\\n|\\r)))*)\\3\\s*'
  + '(?:,\\s*"notFinished"\\s*:\\s*(?:false|true)\\s*)?}\\s*';

/**
 * This regular expression matches valid level objects (JS only)
 * @type {string}
 */
const LVL_OBJ_REGEX_JS = '\\s*{\\s*name\\s*:\\s*("|\'|`)((?:\\\\\\1|(?:(?!\\1).))*)\\1\\s*(?:,\\s*fallThrough\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,\\s*changeGravity\\s*:\\s*(?:false|true)\\s*)?(?:,\\s*options\\s*:\\s*{\\s*(?:\\s*allowMovingWithoutSpace\\s*:\\s*(?:false|true)\\s*)?'
  + '(?:,?\\s*allowTailBiting\\s*:\\s*(?:false|true)\\s*)?}\\s*)?,\\s*board\\s*:\\s*("|\'|`)((?:\\\\\\3|(?:(?!\\3)(?:.|\\n|\\r)))*)\\3\\s*'
  + '(?:,\\s*notFinished\\s*:\\s*(?:false|true)\\s*)?}\\s*';

/**
 * This regular expression matches valid level boards
 * @type {string}
 */
const BOARD_REGEX = '(?:[0-9]+ [0-9]+\\r?\\n)?[X$?@#|*.A-U<>v^a-u]+(?:\\r?\\n[X$?@#|*.A-U<>v^a-u]+)*(?:\\r?\\n[0-9]+ [0-9]+ (?:won|lost|not over)'
  + '(?: [0-9]+ [0-9]+ [0-9]+ [0-9]+)?)?';

/**
 * Combine multiple regular expressions
 * @param {any[][]} regexArr the regular expressions to combine.
 * Each array entry should look like this [regex, quantifier, captnum] where regex is a regular expression
 * and quantifier is something like *, ?, or a similar quantifier. Quantifier can also be the empty string.
 * captnum specifies the number of capturing groups in this specific regular expression
 * @return {string} the combined regular expression
 */
function combineRegex(regexArr) {
  let ret = '^';
  let cCaptNum = 0;
  for (let i=0; i<regexArr.length; i++) {
    let [reg, quan = '', captnum = 0] = regexArr[i];
    if (cCaptNum > 0) {
      const reg2 = /\\[0-9]+/g;
      let res;
      const places = [];
      while((res = reg2.exec(reg)) !== null)
        places.push([res.index, res[0].length, parseInt(res[0].substr(1))]);
      for (let k=places.length-1; k>=0; k--)
        reg = `${reg.substring(0, places[k][0])}\\${(places[k][2] + cCaptNum)}${reg.substring(places[k][0] + places[k][1], reg.length)}`;
    }
    ret += '(?:';
    ret += reg;
    ret += ')';
    ret += quan;
    cCaptNum += captnum;
  }
  ret += '$';
  return ret;
}

/**
 * This regular expression matches valid single level files
 * @type {string}
 */
const SINGLE_LEVEL_MATCH = combineRegex([[LVL_VAR_REGEX, '?', 1], [LVL_OBJ_REGEX, '', 4], ['\\s*;\\s*', '?', 0]]);

/**
 * This regular expression matches valid multiple levels files
 * @type {string}
 */
const MULTI_LEVEL_MATCH = combineRegex([[LVL_VAR_REGEX, '?', 1], ['\\s*\\[\\s*', '', 0], [LVL_OBJ_REGEX, '?', 4],
  [`,${LVL_OBJ_REGEX}`, '*', 4], ['\\]\\s*', '', 0], ['\\s*;\\s*', '?', 0]]);

/**
 * This regular expression matches valid single level files (JS only)
 * @type {string}
 */
const SINGLE_LEVEL_MATCH_JS = combineRegex([[LVL_VAR_REGEX, '', 1], [LVL_OBJ_REGEX_JS, '', 4], ['\\s*;\\s*', '', 0]]);

/**
 * This regular expression matches valid multiple levels files (JS only)
 * @type {string}
 */
const MULTI_LEVEL_MATCH_JS = combineRegex([[LVL_VAR_REGEX, '', 1], ['\\s*\\[\\s*', '', 0], [LVL_OBJ_REGEX_JS, '?', 4],
  [`,${LVL_OBJ_REGEX_JS}`, '*', 4], ['\\]\\s*', '', 0], ['\\s*;\\s*', '', 0]]);

/**
 * This regular expression matches valid single level files (JSON only)
 * @type {string}
 */
const SINGLE_LEVEL_MATCH_JSON = combineRegex([[LVL_OBJ_REGEX_JSON, '', 4]]);

/**
 * This regular expression matches valid multiple levels files (JSON only)
 * @type {string}
 */
const MULTI_LEVEL_MATCH_JSON = combineRegex([['\\s*\\[\\s*', '', 0], [LVL_OBJ_REGEX_JSON, '?', 4],
  [`,${LVL_OBJ_REGEX_JSON}`, '*', 4], ['\\]\\s*', '', 0]]);

/**
 * A collection of levels
 */
class LevelCollection {
  /**
   * Create a new level collection
   * @param {string} name the name of the collection
   * @param {object[]} levels the levels of this collection
   */
  constructor(name, levels) {
    /**
     * The name of this level collection
     * @type {string}
     */
    this.name = name;
    /**
     * An array with the level objects belonging to this collection
     * @type {object[]}
     */
    this.levels = levels;
  }
}

/**
 * A class for displaying all available levels and let the user play them
 */
class LevelSelector {
  /**
   * Create a new level selector
   * @param {HTMLElement} parentElem the parent element the level selector should be added to
   * @param {LevelCollection[]} levelCollections an array with level collections
   */
  constructor(parentElem, levelCollections) {
    this.resize = this.resize.bind(this);
    this.openLevel = this.openLevel.bind(this);
    this.levelWon = this.levelWon.bind(this);
    this.returnToMainMenu = this.returnToMainMenu.bind(this);
    this.closeMenu = this.closeMenu.bind(this);
    this.cyclicAnis = this.cyclicAnis.bind(this);
    this.anis = this.anis.bind(this);
    this.openEditor = this.openEditor.bind(this);
    this.openInitialEditor = this.openInitialEditor.bind(this);
    this.openCurrentEditor = this.openCurrentEditor.bind(this);
    this._parent = parentElem;
    this._lvlCollections = levelCollections;
    this._isShutDown = false;
    this._lastLvlName = '';
    this._activeSelectorPanel = null;
    this._lastPanelTrigger = null;

    this._parentDiv = document.createElement('div');
    this._parentDiv.style.position = 'absolute';
    this._parentDiv.style.left = '0px';
    this._parentDiv.style.top = '0px';
    this._parentDiv.style.zIndex = '10';
    this._parentDiv.style.backgroundColor = 'rgba(255, 255, 255, 1)';
    this._parentDiv.style.overflow = 'auto';
    this._parentDiv.style.fontFamily = "'Fredoka', 'Trebuchet MS', sans-serif";
    this._parentDiv.style.fontWeight = '600';
    this._parentDiv.setAttribute('class', 'lvl-sel-outer-container');
    this._parent.appendChild(this._parentDiv);

    this._menuParentDiv = document.createElement('div');
    this._menuParentDiv.style.position = 'absolute';
    this._menuParentDiv.style.left = '0px';
    this._menuParentDiv.style.top = '0px';
    this._menuParentDiv.style.zIndex = '11';
    this._menuParentDiv.style.backgroundImage = 'linear-gradient(rgba(114, 35, 61, 0.94), rgba(69, 21, 38, 0.9))';
    this._menuParentDiv.style.overflow = 'auto';
    this._menuParentDiv.style.fontFamily = "'Fredoka', 'Trebuchet MS', sans-serif";
    this._menuParentDiv.style.fontWeight = '600';
    this._menuParentDiv.style.display = 'none';
    this._menuParentDiv.setAttribute('class', 'lvl-menu-outer-container');
    this._parent.appendChild(this._menuParentDiv);

    this._returnToLevelEditor = false;
    window.addEventListener('resize', this.resize);
    this._cGameBoard = null;
    this._lvlEditor = null;
    this.resize();
    this.rebuildHTML();

    const cLinkArr = location.href.split(/\?/g);
    if (cLinkArr.length >= 2) {
      const posLvl = decodeURIComponent(cLinkArr[1]);
      window.history.pushState({}, 'Zygoto', cLinkArr[0]);
      const objRegex = combineRegex([[LVL_OBJ_REGEX_JSON, '', 4]]);
      const boardRegex = combineRegex([[BOARD_REGEX, '']]);
      if (posLvl.search(new RegExp(objRegex)) != -1) {
        const lvlObj = JSON.parse(posLvl);
        if (lvlObj.board.search(new RegExp(boardRegex)) != -1) {
          try {
            if (lvlObj.notFinished) {
              this._parentDiv.style.display = 'none';
              if (this._lvlEditor != null) this._lvlEditor.shutDown();
              this._lvlEditor = new LevelEditor(document.body, this, lvlObj.board, lvlObj.fallThrough ? true : false,
                lvlObj.changeGravity ? true : false, lvlObj.options || {}, lvlObj.name);
              this._lvlEditor.show();
            } else {
              if (this._lvlEditor != null) this._lvlEditor.shutDown();
              this._lvlEditor = new LevelEditor(document.body, this, lvlObj.board, lvlObj.fallThrough ? true : false,
                lvlObj.changeGravity ? true : false, lvlObj.options || {}, lvlObj.name);
              this.openRawLevel(new GameState(lvlObj.board), lvlObj.fallThrough ? true : false,
                lvlObj.changeGravity ? true : false, lvlObj.options || {}, lvlObj.name);
            }
          } catch (exc) {
            console.warn('Level link was detected but game state construction resulted in exception!');
            console.log(exc);
          }
        } else console.warn('Level link was detected but board description was invalid!');
      }
    }
  }
  
  /**
   * Create the HTML structure for this level selector
   */
  rebuildHTML() {
    if (this._isShutDown) return;
    this._parentDiv.innerHTML = '';
    this._containerDiv = document.createElement('div');
    this._parentDiv.appendChild(this._containerDiv);
    this._containerDiv.setAttribute('class', 'lvl-sel-inner-container');
    const logoTitle = document.createElement('div');
    logoTitle.setAttribute('class', 'zygoto-logo-title');
    const logo = createZygotoLogo();
    logoTitle.appendChild(logo);
    this._containerDiv.appendChild(logoTitle);
    const intro = document.createElement('div');
    intro.setAttribute('class', 'sb-home-copy');
    intro.textContent = 'Eat every protein, then guide each sperm into the egg.';
    this._containerDiv.appendChild(intro);

    const menu = document.createElement('div');
    menu.setAttribute('class', 'sb-home-actions');
    this._containerDiv.appendChild(menu);
    const panelOverlay = document.createElement('div');
    panelOverlay.setAttribute('class', 'sb-panel-overlay');
    panelOverlay.setAttribute('role', 'presentation');
    panelOverlay.style.display = 'none';
    this._parentDiv.appendChild(panelOverlay);
    this._selectorPanel = panelOverlay;

    const panel = document.createElement('section');
    panel.setAttribute('class', 'sb-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panelOverlay.appendChild(panel);

    const panelHeader = document.createElement('header');
    panelHeader.setAttribute('class', 'sb-panel-header');
    panel.appendChild(panelHeader);
    const panelTitle = document.createElement('h2');
    panelTitle.setAttribute('class', 'sb-panel-title');
    panelTitle.setAttribute('id', 'sb-panel-title');
    panel.setAttribute('aria-labelledby', 'sb-panel-title');
    panelHeader.appendChild(panelTitle);
    const closeButton = document.createElement('button');
    closeButton.setAttribute('type', 'button');
    closeButton.setAttribute('class', 'sb-panel-close');
    closeButton.setAttribute('aria-label', 'Close panel');
    closeButton.appendChild(createLucideIcon('xmark'));
    closeButton.addEventListener('click', () => this.showSelectorPanel(null));
    panelHeader.appendChild(closeButton);

    const panelContent = document.createElement('div');
    panelContent.setAttribute('class', 'sb-panel-content');
    panel.appendChild(panelContent);
    const originalLevels = this._lvlCollections[0].levels;
    const levelTable = document.createElement('table');
    levelTable.setAttribute('class', 'lvl-sel-collection sb-level-list');
    const levelHeader = document.createElement('tr');
    levelHeader.innerHTML = '<th>Zygoto Puzzles</th>';
    levelTable.appendChild(levelHeader);
    for (let k = 0; k < originalLevels.length; k++) {
      if (originalLevels[k].notFinished) continue;
      const row = document.createElement('tr');
      row.innerHTML = `<td>${MFhtmlescape(originalLevels[k].name)}</td>`;
      row.setAttribute('tabindex', '0');
      row.setAttribute('role', 'button');
      row.addEventListener('click', () => this.openLevel(0, k));
      row.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.openLevel(0, k);
        }
      });
      levelTable.appendChild(row);
    }

    const instructions = document.createElement('div');
    instructions.innerHTML = '<p>Eat every protein on the board. Once all sperm are full, guide each one to the ovum to finish the level.</p>'
      + '<p>Use blocks and portals to find a safe route. Avoid the acid and plan each move before you grow too long.</p>';

    const controls = document.createElement('div');
    controls.innerHTML = '<p>Click a sperm to select it. Use the arrow keys or WASD to move, swipe anywhere on the game screen, or use the on-screen buttons on a touchscreen.</p>';
    const controlsTable = document.createElement('table');
    controlsTable.setAttribute('class', 'controls-table');
    controlsTable.innerHTML = `
      <tr><th>Input</th><th>Action</th></tr>
      <tr><td>Arrow keys / WASD</td><td>Move</td></tr>
      <tr><td>Swipe anywhere</td><td>Move</td></tr>
      <tr><td>Click a sperm</td><td>Select sperm</td></tr>
      <tr><td>Ctrl+Z / Shift+Z</td><td>Undo</td></tr>
      <tr><td>Ctrl+Y / Shift+Y</td><td>Redo</td></tr>
      <tr><td>Ctrl+R / Shift+R</td><td>Restart level</td></tr>
      <tr><td>+ / − / scroll</td><td>Zoom</td></tr>
      <tr><td>Drag</td><td>Move the view</td></tr>
      <tr><td>Esc / M</td><td>Open game menu</td></tr>
    `;
    controls.appendChild(controlsTable);

    const panelContentByName = {
      levels: levelTable,
      instructions,
      controls,
    };
    const panelTitleByName = {
      levels: 'Puzzles',
      instructions: 'Instructions',
      controls: 'Controls',
    };
    this.showSelectorPanel = (name, trigger) => {
      this._activeSelectorPanel = name;
      if (trigger) this._lastPanelTrigger = trigger;
      panelOverlay.style.display = name ? 'flex' : 'none';
      if (name) {
        panelTitle.textContent = panelTitleByName[name];
        panelContent.replaceChildren(panelContentByName[name]);
        closeButton.focus();
      } else if (this._lastPanelTrigger) {
        this._lastPanelTrigger.focus();
      }
    };
    const actions = [
      ['Puzzles', 'list', 'levels'],
      ['Instructions', 'info', 'instructions'],
      ['Controls', 'keyboard', 'controls'],
    ];
    for (const [label, icon, panelName] of actions) {
      const button = document.createElement('button');
      button.setAttribute('type', 'button');
      button.setAttribute('class', 'sb-home-button');
      button.append(createLucideIcon(icon), document.createTextNode(label));
      button.addEventListener('click', () => this.showSelectorPanel(panelName, button));
      menu.appendChild(button);
    }
    panelOverlay.addEventListener('click', event => {
      if (event.target === panelOverlay) this.showSelectorPanel(null);
    });
    this._panelEscapeHandler = event => {
      if (event.key === 'Escape' && this._activeSelectorPanel) {
        event.preventDefault();
        this.showSelectorPanel(null);
      }
    };
    window.addEventListener('keydown', this._panelEscapeHandler);

    this._menuParentDiv.innerHTML = '';
    this._menuContainerDiv = document.createElement('div');
    this._menuParentDiv.appendChild(this._menuContainerDiv);
    this._menuContainerDiv.setAttribute('class', 'lvl-menu-inner-container');
    const menuLogoTitle = document.createElement('div');
    menuLogoTitle.setAttribute('class', 'zygoto-logo-title');
    const menuLogo = createZygotoLogo();
    menuLogoTitle.appendChild(menuLogo);
    this._menuContainerDiv.appendChild(menuLogoTitle);
    const menuActions = [
      ['Continue', 'play', () => this.closeMenu()],
      ['Quit', 'quit', () => this.returnToMainMenu()],
    ];
    for (let i=0; i<menuActions.length; i++) {
      const button = document.createElement('button');
      button.setAttribute('type', 'button');
      button.setAttribute('class', 'lvl-menu-button');
      button.append(createLucideIcon(menuActions[i][1]), document.createTextNode(menuActions[i][0]));
      button.addEventListener('click', menuActions[i][2]);
      this._menuContainerDiv.appendChild(button);
    }
    
    const menuH2 = document.createElement('h2');
    menuH2.innerHTML = 'Settings';
    this._menuContainerDiv.appendChild(menuH2);
    const toggleActions = [
      ['Cyclic animations', checked => this.cyclicAnis(checked), !STORAGE.get('noCyclicAni')],
      ['Movement animations', checked => this.anis(checked), !STORAGE.get('noAni')]
    ];
    for (let i=0; i<toggleActions.length; i++) {
      const checkbox = document.createElement('input');
      checkbox.setAttribute('type', 'checkbox');
      checkbox.setAttribute('id', `menu-checkbox-${i}`);
      checkbox.setAttribute('value', toggleActions[i][0]);
      if (toggleActions[i][2]) checkbox.setAttribute('checked', 'true');
      checkbox.setAttribute('class', 'lvl-menu-checkbox');
      checkbox.addEventListener('change', () => toggleActions[i][1](checkbox.checked));
      this._menuContainerDiv.appendChild(checkbox);
      const label = document.createElement('label');
      label.setAttribute('for', `menu-checkbox-${i}`);
      label.setAttribute('class', 'lvl-menu-checkbox-label');
      const updateCheckboxLabel = () => {
        label.replaceChildren(
          createLucideIcon(checkbox.checked ? 'squareCheck' : 'square'),
          document.createTextNode(toggleActions[i][0]),
        );
      };
      checkbox.addEventListener('change', updateCheckboxLabel);
      updateCheckboxLabel();
      this._menuContainerDiv.appendChild(label);
    }
  }

  /**
   * Opens the level editor with the current level
   */
  openInitialEditor() {
    if (this._isShutDown) return;
    if (this._lastInitialState) {
      this._returnToLevelEditor = false;
      this.returnToMainMenu();
      this._parentDiv.style.display = 'none';
      if (this._lvlEditor != null) this._lvlEditor.shutDown();
      this._lvlEditor = new LevelEditor(document.body, this, this._lastInitialState, this._lastFallThrough,
        this._lastChangeGravity, this._lastOptions, this._lastLvlName);
      this._lvlEditor.show();
    }
  }

  /**
   * Opens the level editor with the current game state
   */
  openCurrentEditor() {
    if (this._isShutDown) return;
    if (this._lastCurrentState) {
      this._returnToLevelEditor = false;
      this.returnToMainMenu();
      this._parentDiv.style.display = 'none';
      if (this._lvlEditor != null) this._lvlEditor.shutDown();
      this._lvlEditor = new LevelEditor(document.body, this, this._lastCurrentState, this._lastFallThrough,
        this._lastChangeGravity, this._lastOptions, this._lastLvlName);
      this._lvlEditor.show();
    }
  }

  /**
   * Opens the level editor
   */
  openEditor() {
    if (this._isShutDown) return;
    this._parentDiv.style.display = 'none';
    if (this._lvlEditor === null) this._lvlEditor = new LevelEditor(document.body, this);
    this._lvlEditor.show();
  }

  /**
   * Closes the level editor
   */
  closeEditor() {
    if (this._isShutDown) return;
    this._parentDiv.style.display = 'block';
    this._lvlEditor.hide();
    this._returnToLevelEditor = false;
  }

  /**
   * Whether cyclic animations should be played
   * @param {boolean} value if set to true, cyclic animations will be played
   */
  cyclicAnis(value) {
    if (this._isShutDown) return;
    STORAGE.set('noCyclicAni', !value);
    this._updateAniVars();
  }

  /**
   * Whether movement animations should be played
   * @param {boolean} value if set to true, movement animations will be played
   */
  anis(value) {
    if (this._isShutDown) return;
    STORAGE.set('noAni', !value);
    this._updateAniVars();
  }

  _updateAniVars() {
    if (this._isShutDown) return;
    if (this._cGameBoard != null) this._cGameBoard.setAniVars(STORAGE.get('noCyclicAni'), STORAGE.get('noAni'));
  }

  /**
   * Redraw the current game board
   */
  redraw() {
    if (this._isShutDown) return;
    if (this._cGameBoard != null) this._cGameBoard.redraw();
  }

  /**
   * Open a level
   * @param {number} col the index of the level collection
   * @param {number} idx the index of the level in the collection
   */
  openLevel(col, idx) {
    if (this._isShutDown) return;
    this._selectorPanel.style.display = 'none';
    this._parentDiv.style.display = 'none';
    this._lastLvlName = this._lvlCollections[col].levels[idx].name;
    if (this._cGameBoard != null) this._cGameBoard.shutDown();
    this._cGameBoard = fromLevelDescription(document.body, this._lvlCollections[col].levels[idx], STORAGE.get('noCyclicAni'), STORAGE.get('noAni'));
    this._cGameBoard.addEventListener('game won', () => this.levelWon());
    this._cGameBoard.addEventListener('open menu',
      (initialState, currentState, fallThrough, changeGravity, options) =>
        this.openMenu(initialState, currentState, fallThrough, changeGravity, options));
    this._returnToLevelEditor = false;
  }

  /**
   * Open a level by passing all required arguments
   * @param {GameState} state the initial state
   * @param {boolean} fallThrough whether the objects that fall out of the board appear again
   * on the other side of the board
   * @param {boolean} changeGravity whether to change the direction of gravity in clockwise order
   * when the snake eats a fruit
   * @param {object} options additional options to be taken into account when calculating the next state
   * @param {boolean} options.allowMovingWithoutSpace if set to true, a snake can move without space
   * if the object blocking its path is moved at the same time
   * @param {boolean} options.allowTailBiting if allowMovingWithoutSpace is set to true, but this
   * parameter is set to false, a snake can move without space if it is not blocking itself
   * @param {string} [name] the name of the opened level
   */
  openRawLevel(state, fallThrough, changeGravity, options, name = '') {
    if (this._isShutDown) return;
    this._parentDiv.style.display = 'none';
    this._lastLvlName = name;
    if (this._cGameBoard != null) this._cGameBoard.shutDown();
    this._cGameBoard = new GameBoard(document.body, state, fallThrough, changeGravity, options, STORAGE.get('noCyclicAni'), STORAGE.get('noAni'));
    this._cGameBoard.addEventListener('game won', () => this.levelWon());
    this._cGameBoard.addEventListener('open menu',
      (initialState, currentState, fallThrough, changeGravity, options) =>
        this.openMenu(initialState, currentState, fallThrough, changeGravity, options));
    this._returnToLevelEditor = true;
  }

  /**
   * Open the level pause menu
   * @param {string} initialState the initial level state
   * @param {string} currentState the current game state
   * @param {boolean} fallThrough whether the objects that fall out of the board appear again
   * on the other side of the board
   * @param {boolean} changeGravity whether to change the direction of gravity in clockwise order
   * when the snake eats a fruit
   * @param {object} options additional options to be taken into account when calculating the next state
   * @param {boolean} options.allowMovingWithoutSpace if set to true, a snake can move without space
   * if the object blocking its path is moved at the same time
   * @param {boolean} options.allowTailBiting if allowMovingWithoutSpace is set to true, but this
   * parameter is set to false, a snake can move without space if it is not blocking itself
   */
  openMenu(initialState, currentState, fallThrough, changeGravity, options) {
    if (this._isShutDown) return;
    this._menuParentDiv.style.display = 'block';
    this._lastInitialState = initialState;
    this._lastCurrentState = currentState;
    this._lastFallThrough = fallThrough;
    this._lastChangeGravity = changeGravity;
    this._lastOptions = options;
  }

  /**
   * Close the level pause menu
   */
  closeMenu() {
    if (this._isShutDown) return;
    this._menuParentDiv.style.display = 'none';
    if (this._cGameBoard != null) this._cGameBoard.menuClosed();
  }

  /**
   * Should be called when the user aborts the level
   */
  returnToMainMenu() {
    if (this._isShutDown) return;
    this.closeMenu();
    this.levelFinished();
  }

  /**
   * Should be called when the level was won
   * @param {number} moves the number of moves needed
   * @param {number} undoneMoves the number of moves that were undone
   */
  levelWon(moves, undoneMoves) {
    if (this._isShutDown) return;
    this.levelFinished();
  }

  /**
   * Should be called when the user exited the level (won or aborted)
   */
  levelFinished() {
    if (this._isShutDown) return;
    this._parentDiv.style.display = 'block';
    if (this._activeSelectorPanel === 'levels') this.showSelectorPanel('levels');
    if (this._cGameBoard != null) this._cGameBoard.shutDown();
    this._cGameBoard = null;
    if (this._returnToLevelEditor) {
      this.openEditor();
      this._returnToLevelEditor = false;
    }
  }

  /**
   * This method will adapt the level selector size to the window size
   */
  resize() {
    if (this._isShutDown) return;
    this._width = Math.max(window.innerWidth, LS_MIN_SIZE[0]);
    this._height = Math.max(window.innerHeight, LS_MIN_SIZE[1]);

    this._parentDiv.style.width = `${this._width}px`;
    this._parentDiv.style.minWidth = `${this._width}px`;
    this._parentDiv.style.maxWidth = `${this._width}px`;
    this._parentDiv.style.height = `${this._height}px`;
    this._parentDiv.style.minHeight = `${this._height}px`;
    this._parentDiv.style.maxHeight = `${this._height}px`;
    
    this._menuParentDiv.style.width = `${this._width}px`;
    this._menuParentDiv.style.minWidth = `${this._width}px`;
    this._menuParentDiv.style.maxWidth = `${this._width}px`;
    this._menuParentDiv.style.height = `${this._height}px`;
    this._menuParentDiv.style.minHeight = `${this._height}px`;
    this._menuParentDiv.style.maxHeight = `${this._height}px`;
  }

  /**
   * Shut this level selector down -- that is, remove all level selector elements from the parent element
   */
  shutDown() {
    if (!this._isShutDown) {
      if (this._panelEscapeHandler) window.removeEventListener('keydown', this._panelEscapeHandler);
      if (this._cGameBoard != null) this._cGameBoard.shutDown();
      if (this._lvlEditor != null) this._lvlEditor.shutDown();
      this._parent.removeChild(this._parentDiv);
      this._parent.removeChild(this._menuParentDiv);
    }
    this._isShutDown = true;
  }
}
