(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const mainMenu = document.getElementById("main-menu");
  const gameShell = document.getElementById("game-shell");
  const playBtn = document.getElementById("play-btn");
  const menuBtn = document.getElementById("menu-btn");
  const levelGrid = document.getElementById("level-grid");
  const menuScoreDisplay = document.getElementById("menu-score-display");

  const levelDisplay = document.getElementById("level-display");
  const movesDisplay = document.getElementById("moves-display");
  const timerDisplay = document.getElementById("timer-display");
  const scoreDisplay = document.getElementById("score-display");
  const undoBtn = document.getElementById("undo-btn");
  const resetBtn = document.getElementById("reset-btn");
  const nextBtn = document.getElementById("next-btn");
  const winOverlay = document.getElementById("win-overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const winStats = document.getElementById("win-stats");
  const overlayRetryBtn = document.getElementById("overlay-retry-btn");
  const overlayNextBtn = document.getElementById("overlay-next-btn");

  // Legend: '#' wall, 'X' static obstacle, ' ' floor, '.' target, '$' box, '@' player, '*' box on target, '+' player on target
  const LEVELS = [
    [
      "#######",
      "#     #",
      "# @$. #",
      "#  $. #",
      "#     #",
      "#######"
    ],
    [
      "########",
      "#  #   #",
      "#  $ . #",
      "# X#@# #",
      "#  $ . #",
      "#      #",
      "########"
    ],
    [
      "#########",
      "#   #   #",
      "# $ . $ #",
      "# X @ X #",
      "# . $ . #",
      "#   #   #",
      "#########"
    ],
    [
      "###########",
      "#   #     #",
      "# $   .   #",
      "# # X # # #",
      "#   @   $ #",
      "# # # X # #",
      "# .   $ . #",
      "#   $ .   #",
      "###########"
    ],
    [
      "###########",
      "#  . # .  #",
      "# $  X  $ #",
      "# # ### # #",
      "# .  @  . #",
      "# # X # # #",
      "# $  .  $ #",
      "#   $ #   #",
      "###########"
    ],
    [
      "###########",
      "# . #   . #",
      "# # # X # #",
      "# $   $   #",
      "### X # ###",
      "#   @ $   #",
      "# # # X # #",
      "# .   $ . #",
      "###########"
    ],
    [
      "#############",
      "# . #   # . #",
      "# # $ X $ # #",
      "#   #   #   #",
      "### X @ X ###",
      "#   $   $   #",
      "# # # X # # #",
      "# . $   $ . #",
      "#   # . # . #",
      "#############"
    ],
    [
      "#############",
      "#   # . #   #",
      "# $   #   $ #",
      "# # X # X # #",
      "# .   @   . #",
      "# ### X ### #",
      "#   $   $   #",
      "# # # # # # #",
      "# .   $   . #",
      "#############"
    ]
  ];

  const COLORS = {
    boardBg: "#090f1d",
    boardBorder: "#475569",
    floorEven: "#111827",
    floorOdd: "#141d2e",
    floorGrid: "#1e293b",
    wallBase: "#1e293b",
    wallTop: "#334155",
    wallHighlight: "#475569",
    wallBorder: "#0f172a",
    target: "#38bdf8",
    box: "#d97706",
    boxBorder: "#fbbf24",
    boxOnTarget: "#16a34a",
    boxOnTargetBorder: "#4ade80",
    hazard: "#ef4444",
    hazardBorder: "#fca5a5",
    hazardTrack: "rgba(239, 68, 68, 0.28)",
    player: "#e2e8f0",
    playerAccent: "#38bdf8"
  };

  const state = {
    levelIndex: 0,
    grid: [],
    targets: new Map(),
    boxes: new Map(),
    hazards: [],
    player: { x: 0, y: 0, dir: "down" },
    moves: 0,
    elapsedSeconds: 0,
    score: 0,
    completedLevels: new Set(),
    history: [],
    won: false,
    lost: false,
    tileSize: 48,
    offsetX: 0,
    offsetY: 0
  };

  const keyFor = (x, y) => `${x},${y}`;

  // Optional per-level patrol hazards: { x, y, dx, dy }
  const LEVEL_HAZARDS = {
    2: [{ x: 4, y: 1, dx: 0, dy: 1 }],
    3: [{ x: 5, y: 2, dx: 1, dy: 0 }],
    4: [{ x: 5, y: 4, dx: 0, dy: 1 }, { x: 3, y: 7, dx: 1, dy: 0 }],
    6: [{ x: 6, y: 3, dx: 1, dy: 0 }, { x: 6, y: 5, dx: -1, dy: 0 }],
    7: [
      { x: 4, y: 2, dx: 1, dy: 0 },
      { x: 8, y: 6, dx: -1, dy: 0 },
      { x: 1, y: 5, dx: 0, dy: 1 }
    ]
  };

  function loadLevel(index) {
    state.levelIndex = index % LEVELS.length;
    const raw = LEVELS[state.levelIndex];
    state.grid = [];
    state.targets.clear();
    state.boxes.clear();
    state.hazards = (LEVEL_HAZARDS[state.levelIndex] || []).map((h) => ({ ...h }));
    state.history = [];
    state.moves = 0;
    state.elapsedSeconds = 0;
    state.won = false;
    state.lost = false;

    let crateId = 1;
    let targetId = 1;
    for (let y = 0; y < raw.length; y++) {
      const row = [];
      for (let x = 0; x < raw[y].length; x++) {
        const ch = raw[y][x];
        row.push(ch === "#" || ch === "X" ? ch : " ");
        if (ch === "." || ch === "*" || ch === "+") state.targets.set(keyFor(x, y), targetId++);
        if (ch === "$" || ch === "*") state.boxes.set(keyFor(x, y), crateId++);
        if (ch === "@" || ch === "+") state.player = { x, y, dir: "down" };
      }
      state.grid.push(row);
    }

    winOverlay.classList.add("hidden");
    nextBtn.disabled = true;
    updateHUD();
    resizeCanvas();
  }

  function resizeCanvas() {
    if (state.grid.length === 0) return;
    const stage = canvas.parentElement;
    const rect = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(240, Math.floor(rect.height));

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rows = state.grid.length;
    const cols = state.grid[0].length;
    const padding = 32;
    state.tileSize = Math.floor(Math.min((width - padding) / cols, (height - padding) / rows));
    state.offsetX = Math.floor((width - cols * state.tileSize) / 2);
    state.offsetY = Math.floor((height - rows * state.tileSize) / 2);
  }

  function formatTime(totalSeconds) {
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const secs = String(totalSeconds % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function updateHUD() {
    levelDisplay.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
    movesDisplay.textContent = String(state.moves);
    timerDisplay.textContent = formatTime(state.elapsedSeconds);
    scoreDisplay.textContent = String(state.score);
    undoBtn.disabled = state.history.length === 0 || state.won;
  }

  function triggerLose(reason) {
    state.lost = true;
    overlayTitle.textContent = "Level Failed!";
    overlayTitle.style.color = "#ef4444";
    winStats.textContent = reason;
    overlayNextBtn.style.display = "none";
    winOverlay.classList.remove("hidden");
    updateHUD();
  }
  function checkWin() {
    for (const [targetKey, targetNum] of state.targets.entries()) {
      if (state.boxes.get(targetKey) !== targetNum) return false;
    }
    return state.targets.size > 0;
  }

  function isBlocked(x, y) {
    const cell = state.grid[y]?.[x];
    return cell === undefined || cell === "#" || cell === "X";
  }

  function wouldDeadlockCrate(x, y, crateNum) {
    const key = keyFor(x, y);
    if (state.targets.get(key) === crateNum) return false;

    const blockedVert = isBlocked(x, y - 1) || isBlocked(x, y + 1);
    const blockedHoriz = isBlocked(x - 1, y) || isBlocked(x + 1, y);
    return blockedVert && blockedHoriz;
  }

  function tryMove(dx, dy) {
    if (state.won || state.lost) return;

    if (dy < 0) state.player.dir = "up";
    else if (dy > 0) state.player.dir = "down";
    else if (dx < 0) state.player.dir = "left";
    else if (dx > 0) state.player.dir = "right";

    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (isBlocked(nx, ny)) return;

    const nextKey = keyFor(nx, ny);
    const hasBox = state.boxes.has(nextKey);

    if (hasBox) {
      const bx = nx + dx;
      const by = ny + dy;
      const beyondKey = keyFor(bx, by);
      if (isBlocked(bx, by) || state.boxes.has(beyondKey)) return;

      const crateNum = state.boxes.get(nextKey);
      // Prevent pushing a crate onto a mismatched numbered target zone
      if (state.targets.has(beyondKey) && state.targets.get(beyondKey) !== crateNum) {
        return;
      }
      // Prevent pushing a crate into a corner deadlock (unless it's its matching target)
      if (wouldDeadlockCrate(bx, by, crateNum)) {
        return;
      }

      state.history.push({
        player: { ...state.player },
        boxes: new Map(state.boxes),
        hazards: state.hazards.map((h) => ({ ...h })),
        moves: state.moves
      });

      state.boxes.delete(nextKey);
      state.boxes.set(beyondKey, crateNum);
      if (state.targets.get(beyondKey) === crateNum) {
        state.score += 50;
      }
    } else {
      state.history.push({
        player: { ...state.player },
        boxes: new Map(state.boxes),
        hazards: state.hazards.map((h) => ({ ...h })),
        moves: state.moves
      });
    }

    state.player = { x: nx, y: ny, dir: state.player.dir };
    state.moves += 1;

    // Check if player stepped onto a hazard or pushed a crate onto a hazard
    const playerHitBeforePatrol = state.hazards.some(
      (h) => h.x === state.player.x && h.y === state.player.y
    );
    const crateHitHazard = state.hazards.some((h) => state.boxes.has(keyFor(h.x, h.y)));
    if (playerHitBeforePatrol || crateHitHazard) {
      triggerLose("A moving hazard hit you or a crate.");
      return;
    }

    // Advance each hazard 1 step along its patrol, reversing at walls/obstacles/crates
    for (const h of state.hazards) {
      const hx = h.x + h.dx;
      const hy = h.y + h.dy;
      if (isBlocked(hx, hy) || state.boxes.has(keyFor(hx, hy))) {
        h.dx = -h.dx;
        h.dy = -h.dy;
      } else {
        h.x = hx;
        h.y = hy;
      }
    }

    // Check hazard collision after patrol
    if (state.hazards.some((h) => h.x === state.player.x && h.y === state.player.y)) {
      triggerLose("Caught by a moving hazard!");
      return;
    }

    if (checkWin()) {
      state.won = true;
      state.completedLevels.add(state.levelIndex);
      const levelBonus = Math.max(100, 500 - state.moves * 10 - state.elapsedSeconds * 2);
      state.score += levelBonus;
      overlayTitle.textContent = "Level Complete!";
      overlayTitle.style.color = "#22c55e";
      overlayNextBtn.style.display = "";
      winStats.textContent = `Solved in ${state.moves} move${state.moves === 1 ? "" : "s"} • ${formatTime(state.elapsedSeconds)} • +${levelBonus} pts`;
      winOverlay.classList.remove("hidden");
      nextBtn.disabled = false;
    }

    updateHUD();
  }

  function undo() {
    if (state.history.length === 0 || state.won) return;
    const prev = state.history.pop();
    state.player = prev.player;
    state.boxes = prev.boxes;
    state.hazards = prev.hazards || state.hazards;
    state.moves = prev.moves;
    state.lost = false;
    winOverlay.classList.add("hidden");
    updateHUD();
  }

  function render() {
    if (state.grid.length === 0 || gameShell.classList.contains("hidden")) {
      requestAnimationFrame(render);
      return;
    }
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    const ts = state.tileSize;
    const ox = state.offsetX;
    const oy = state.offsetY;
    const rows = state.grid.length;
    const cols = state.grid[0].length;
    const boardW = cols * ts;
    const boardH = rows * ts;

    // Outer boundary frame defining the playable puzzle board
    const framePad = 6;
    ctx.fillStyle = COLORS.boardBg;
    ctx.strokeStyle = COLORS.boardBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ox - framePad, oy - framePad, boardW + framePad * 2, boardH + framePad * 2, 8);
    ctx.fill();
    ctx.stroke();

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = ox + x * ts;
        const py = oy + y * ts;
        const cell = state.grid[y][x];

        if (cell === "#") {
          // Wall tile with beveled top face and clear border
          ctx.fillStyle = COLORS.wallBase;
          ctx.fillRect(px, py, ts, ts);

          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 6);

          ctx.fillStyle = COLORS.wallHighlight;
          ctx.fillRect(px + 2, py + 2, ts - 4, 3);

          ctx.strokeStyle = COLORS.wallBorder;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        } else if (cell === "X") {
          // Static obstacle pillar
          ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floorEven : COLORS.floorOdd;
          ctx.fillRect(px, py, ts, ts);

          const pad = Math.max(4, ts * 0.12);
          ctx.fillStyle = "#475569";
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(px + pad, py + pad, ts - pad * 2, ts - pad * 2, 4);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + pad + 4, py + pad + 4);
          ctx.lineTo(px + ts - pad - 4, py + ts - pad - 4);
          ctx.moveTo(px + ts - pad - 4, py + pad + 4);
          ctx.lineTo(px + pad + 4, py + ts - pad - 4);
          ctx.stroke();
        } else {
          // Subtle checkerboard floor tile with crisp grid lines
          ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floorEven : COLORS.floorOdd;
          ctx.fillRect(px, py, ts, ts);

          ctx.strokeStyle = COLORS.floorGrid;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
        }

        const tileKey = keyFor(x, y);
        if (state.targets.has(tileKey)) {
          const targetNum = state.targets.get(tileKey);
          const pad = Math.max(6, ts * 0.16);
          ctx.strokeStyle = COLORS.target;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(px + pad, py + pad, ts - pad * 2, ts - pad * 2);
          ctx.setLineDash([]);

          ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
          ctx.fillRect(px + pad, py + pad, ts - pad * 2, ts - pad * 2);

          ctx.fillStyle = COLORS.target;
          ctx.font = `700 ${Math.max(11, Math.floor(ts * 0.34))}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(targetNum), px + ts / 2, py + ts / 2 + 1);
        }
      }
    }

    for (const [boxKey, crateNum] of state.boxes.entries()) {
      const [bx, by] = boxKey.split(",").map(Number);
      const px = ox + bx * ts;
      const py = oy + by * ts;
      const onTarget = state.targets.get(boxKey) === crateNum;
      const pad = Math.max(4, ts * 0.1);
      const size = ts - pad * 2;

      // Crate body
      ctx.fillStyle = onTarget ? COLORS.boxOnTarget : COLORS.box;
      ctx.strokeStyle = onTarget ? COLORS.boxOnTargetBorder : COLORS.boxBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px + pad, py + pad, size, size, 6);
      ctx.fill();
      ctx.stroke();

      // Inner crate bevel
      const innerPad = pad + Math.max(3, ts * 0.06);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + innerPad, py + innerPad, ts - innerPad * 2, ts - innerPad * 2);

      // Unique crate number
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.max(12, Math.floor(ts * 0.42))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(crateNum), px + ts / 2, py + ts / 2 + 1);
    }

    // Draw moving hazards and their next-step indicator
    for (const h of state.hazards) {
      const cx = ox + h.x * ts + ts / 2;
      const cy = oy + h.y * ts + ts / 2;
      const r = ts * 0.3;

      // Next-step direction indicator
      const nx = cx + h.dx * ts * 0.45;
      const ny = cy + h.dy * ts * 0.45;
      ctx.strokeStyle = COLORS.hazardTrack;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      // Hazard diamond body
      ctx.fillStyle = COLORS.hazard;
      ctx.strokeStyle = COLORS.hazardBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const ppx = ox + state.player.x * ts + ts / 2;
    const ppy = oy + state.player.y * ts + ts / 2;
    const radius = ts * 0.32;

    // Player body
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(ppx, ppy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.playerAccent;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Directional eyes/visor
    const dirOffsets = {
      up: { x: 0, y: -radius * 0.35 },
      down: { x: 0, y: radius * 0.35 },
      left: { x: -radius * 0.35, y: 0 },
      right: { x: radius * 0.35, y: 0 }
    };
    const look = dirOffsets[state.player.dir] || dirOffsets.down;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(ppx + look.x, ppy + look.y, Math.max(2.5, radius * 0.28), 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(render);
  }

  function renderLevelGrid() {
    levelGrid.innerHTML = "";
    LEVELS.forEach((_, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-btn" + (state.completedLevels.has(idx) ? " completed" : "");
      btn.textContent = state.completedLevels.has(idx) ? `Level ${idx + 1} ✓` : `Level ${idx + 1}`;
      btn.addEventListener("click", () => startLevel(idx));
      levelGrid.appendChild(btn);
    });
    menuScoreDisplay.textContent = String(state.score);
  }

  function showMenu() {
    renderLevelGrid();
    gameShell.classList.add("hidden");
    mainMenu.classList.remove("hidden");
  }

  function startLevel(index) {
    mainMenu.classList.add("hidden");
    gameShell.classList.remove("hidden");
    loadLevel(index);
  }

  window.addEventListener("keydown", (e) => {
    if (e.repeat || gameShell.classList.contains("hidden")) return;
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      e.preventDefault();
    }
    if (key === "arrowup" || key === "w") tryMove(0, -1);
    else if (key === "arrowdown" || key === "s") tryMove(0, 1);
    else if (key === "arrowleft" || key === "a") tryMove(-1, 0);
    else if (key === "arrowright" || key === "d") tryMove(1, 0);
    else if (key === "z" || key === "u") undo();
    else if (key === "r") loadLevel(state.levelIndex);
  });

  playBtn.addEventListener("click", () => startLevel(0));
  menuBtn.addEventListener("click", showMenu);
  window.addEventListener("resize", resizeCanvas);
  undoBtn.addEventListener("click", undo);
  resetBtn.addEventListener("click", () => loadLevel(state.levelIndex));
  overlayRetryBtn.addEventListener("click", () => loadLevel(state.levelIndex));
  nextBtn.addEventListener("click", () => loadLevel(state.levelIndex + 1));
  overlayNextBtn.addEventListener("click", () => loadLevel(state.levelIndex + 1));

  setInterval(() => {
    if (!gameShell.classList.contains("hidden") && !state.won && !state.lost) {
      state.elapsedSeconds += 1;
      timerDisplay.textContent = formatTime(state.elapsedSeconds);
    }
  }, 1000);

  showMenu();
  requestAnimationFrame(render);
})();
