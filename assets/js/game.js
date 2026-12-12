/* ==========================================================================
   Play My CV - 2048 Drop Engine
   Features:
   - Smooth vertical falling slide animation when dropping tiles
   - Gravity cascade animation when blocks settle after a merge
   - Pop/scale animation on merged tiles + floating score popups
   - Full keyboard (Left/Right/A/D, Down/S/Space/Enter) & mobile touch/swipe/tap
   - Milestone CV unlocks at 500, 1000, 1500, 2000, and 3000 points
   ========================================================================== */

(() => {
  const COLS = 5;
  const ROWS = 6;
  const SPAWN_VALUES = [2, 4, 8, 16, 32];
  const MILESTONES = [500, 1000, 1500, 2000, 3000];
  const BEST_KEY = "yusif_play_cv_best_v1";

  let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  let selectedCol = 2;
  let currentVal = 2;
  let nextVal = 4;
  let score = 0;
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
  let isAnimating = false;
  let isGameOver = false;
  let unlockedSet = new Set();

  // DOM References
  const launcherRail = document.getElementById("launcherRail");
  const boardStage = document.getElementById("boardStage");
  const boardGrid = document.getElementById("boardGrid");
  const tileLayer = document.getElementById("tileLayer");
  const scoreDisplay = document.getElementById("scoreDisplay");
  const bestDisplay = document.getElementById("bestDisplay");
  const nextTileChip = document.getElementById("nextTileChip");
  const progressText = document.getElementById("progressText");
  const progressFill = document.getElementById("progressFill");
  const unlockToast = document.getElementById("unlockToast");
  const unlockToastText = document.getElementById("unlockToastText");
  const gameOverlay = document.getElementById("gameOverlay");
  const finalScoreText = document.getElementById("finalScoreText");

  const btnLeft = document.getElementById("btnLeft");
  const btnRight = document.getElementById("btnRight");
  const btnDrop = document.getElementById("btnDrop");
  const btnRestart = document.getElementById("btnRestart");
  const btnOverlayRestart = document.getElementById("btnOverlayRestart");
  const btnBoost = document.getElementById("btnBoost");

  if (!boardGrid || !tileLayer) return;

  function pickSpawnValue() {
    const weights = score < 400 ? [0.45, 0.35, 0.15, 0.05, 0] : [0.3, 0.3, 0.22, 0.12, 0.06];
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < SPAWN_VALUES.length; i++) {
      acc += weights[i];
      if (r <= acc) return SPAWN_VALUES[i];
    }
    return 2;
  }

  function tileClass(val) {
    if (val <= 2048) return `tile-${val}`;
    return "tile-high";
  }

  function buildStaticGrid() {
    launcherRail.innerHTML = "";
    for (let c = 0; c < COLS; c++) {
      const slot = document.createElement("div");
      slot.className = "launcher-slot";
      slot.dataset.col = String(c);
      slot.setAttribute("role", "button");
      slot.setAttribute("aria-label", `Drop in lane ${c + 1}`);
      slot.addEventListener("mouseenter", () => {
        if (!isAnimating && !isGameOver) setLane(c);
      });
      slot.addEventListener("click", () => {
        if (!isAnimating && !isGameOver) {
          setLane(c);
          dropTile();
        }
      });
      launcherRail.appendChild(slot);
    }

    boardGrid.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement("div");
        cell.className = "grid-cell";
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        cell.addEventListener("mouseenter", () => {
          if (!isAnimating && !isGameOver) setLane(c);
        });
        cell.addEventListener("click", () => {
          if (!isAnimating && !isGameOver) {
            setLane(c);
            dropTile();
          }
        });
        boardGrid.appendChild(cell);
      }
    }
  }

  function getLandingRow(col, val) {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r][col] === 0) return r;
    }
    // Column is full: allow drop onto top row only if it merges immediately
    if (board[0][col] === val) return 0;
    return -1;
  }

  function getCellMetrics() {
    const stageWidth = tileLayer.clientWidth;
    const stageHeight = tileLayer.clientHeight;
    const gap = window.innerWidth <= 420 ? 6 : 8;
    const cellW = (stageWidth - gap * (COLS - 1)) / COLS;
    const cellH = (stageHeight - gap * (ROWS - 1)) / ROWS;
    return { cellW, cellH, gap };
  }

  function cellCoords(row, col, metrics) {
    const x = col * (metrics.cellW + metrics.gap);
    const y = row * (metrics.cellH + metrics.gap);
    return { x, y };
  }

  function createTileEl(val, row, col, metrics, extraClass = "") {
    const el = document.createElement("div");
    el.className = `game-tile ${tileClass(val)} ${extraClass}`.trim();
    el.textContent = String(val);
    el.style.width = `${metrics.cellW}px`;
    el.style.height = `${metrics.cellH}px`;
    const { x, y } = cellCoords(row, col, metrics);
    el.style.setProperty("--tx", `${x}px`);
    el.style.setProperty("--ty", `${y}px`);
    el.style.transform = `translate(${x}px, ${y}px)`;
    return el;
  }

  function renderBoard(mergedCells = new Set()) {
    const metrics = getCellMetrics();
    tileLayer.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = board[r][c];
        if (val > 0) {
          const isMerged = mergedCells.has(`${r},${c}`);
          const el = createTileEl(val, r, c, metrics, isMerged ? "merged" : "");
          tileLayer.appendChild(el);
        }
      }
    }
    renderLauncher();
  }

  function renderLauncher() {
    const slots = launcherRail.querySelectorAll(".launcher-slot");
    slots.forEach((slot, idx) => {
      slot.innerHTML = "";
      slot.classList.toggle("active-lane", idx === selectedCol && !isGameOver);
      if (idx === selectedCol && !isGameOver) {
        const piece = document.createElement("div");
        piece.className = `active-piece ${tileClass(currentVal)}`;
        piece.textContent = String(currentVal);
        slot.appendChild(piece);
      }
    });

    // Highlight active column & ghost landing cell
    const ghostRow = getLandingRow(selectedCol, currentVal);
    boardGrid.querySelectorAll(".grid-cell").forEach((cell) => {
      const r = Number(cell.dataset.row);
      const c = Number(cell.dataset.col);
      cell.classList.toggle("lane-highlight", c === selectedCol && !isGameOver);
      cell.classList.toggle("ghost-target", c === selectedCol && r === ghostRow && !isGameOver);
    });
  }

  function spawnScorePopup(row, col, text) {
    const metrics = getCellMetrics();
    const { x, y } = cellCoords(row, col, metrics);
    const pop = document.createElement("div");
    pop.className = "score-popup";
    pop.textContent = text;
    pop.style.left = `${x + metrics.cellW / 2}px`;
    pop.style.top = `${y + 6}px`;
    tileLayer.appendChild(pop);
    setTimeout(() => pop.remove(), 720);
  }

  function setLane(col) {
    selectedCol = Math.max(0, Math.min(COLS - 1, col));
    renderLauncher();
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function showToast(message) {
    if (!unlockToast || !unlockToastText) return;
    unlockToastText.textContent = message;
    unlockToast.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      unlockToast.classList.remove("show");
    }, 3600);
  }

  function updateHUD() {
    scoreDisplay.textContent = score.toLocaleString();
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(BEST_KEY, String(bestScore));
    }
    bestDisplay.textContent = bestScore.toLocaleString();

    nextTileChip.textContent = String(nextVal);
    nextTileChip.className = `next-chip ${tileClass(nextVal)}`;

    // Progress bar toward 3000 pts
    const pct = Math.min(100, Math.round((score / 3000) * 100));
    progressFill.style.width = `${pct}%`;

    const nextTarget = MILESTONES.find((m) => score < m);
    if (nextTarget) {
      progressText.textContent = `Next CV Unlock: ${nextTarget.toLocaleString()} pts (${pct}% complete)`;
    } else {
      progressText.textContent = "All 5 CV Sections Unlocked (100%)!";
    }

    // Unlock milestone cards
    const names = {
      500: "01. About Me",
      1000: "02. Education & Olympiads",
      1500: "03. Skills & Athletics",
      2000: "04. Featured Projects",
      3000: "05. Full CV & Future Goals"
    };

    MILESTONES.forEach((m) => {
      const card = document.querySelector(`.milestone-card[data-milestone="${m}"]`);
      if (card && score >= m) {
        card.classList.remove("locked");
        card.classList.add("unlocked");
        const badge = card.querySelector(".milestone-badge");
        if (badge) badge.textContent = "Unlocked ✓";
        if (!unlockedSet.has(m)) {
          unlockedSet.add(m);
          showToast(`Milestone Unlocked: ${names[m]}!`);
        }
      }
    });
  }

  function applyGravityWithAnimation() {
    return new Promise((resolve) => {
      const metrics = getCellMetrics();
      const moves = [];
      const nextBoard = Array.from({ length: ROWS }, () => Array(COLS).fill(0));

      for (let c = 0; c < COLS; c++) {
        let writeRow = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (board[r][c] > 0) {
            nextBoard[writeRow][c] = board[r][c];
            moves.push({ fromR: r, toR: writeRow, col: c, val: board[r][c] });
            writeRow--;
          }
        }
      }

      const anyMoved = moves.some((m) => m.fromR !== m.toR);
      if (!anyMoved) {
        resolve(false);
        return;
      }

      tileLayer.innerHTML = "";
      moves.forEach((m) => {
        const el = createTileEl(m.val, m.fromR, m.col, metrics, m.fromR !== m.toR ? "settling" : "");
        tileLayer.appendChild(el);
        if (m.fromR !== m.toR) {
          const dest = cellCoords(m.toR, m.col, metrics);
          requestAnimationFrame(() => {
            el.style.setProperty("--tx", `${dest.x}px`);
            el.style.setProperty("--ty", `${dest.y}px`);
            el.style.transform = `translate(${dest.x}px, ${dest.y}px)`;
          });
        }
      });

      board = nextBoard;
      setTimeout(() => resolve(true), 190);
    });
  }

  function findAndResolveMerges(priorityCells = []) {
    const dirs = [
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, 0]
    ];

    // Check priority cells first, then scan bottom-to-top
    const orderedCoords = [];
    const seen = new Set();

    priorityCells.forEach(([r, c]) => {
      const k = `${r},${c}`;
      if (!seen.has(k)) {
        seen.add(k);
        orderedCoords.push([r, c]);
      }
    });

    for (let r = ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        const k = `${r},${c}`;
        if (!seen.has(k)) {
          seen.add(k);
          orderedCoords.push([r, c]);
        }
      }
    }

    for (const [r, c] of orderedCoords) {
      const val = board[r][c];
      if (val === 0) continue;

      const neighbors = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === val) {
          neighbors.push([nr, nc]);
        }
      }

      if (neighbors.length > 0) {
        neighbors.forEach(([nr, nc]) => {
          board[nr][nc] = 0;
        });
        const newVal = val * Math.pow(2, neighbors.length);
        board[r][c] = newVal;
        return {
          merged: true,
          row: r,
          col: c,
          gained: newVal,
          comboCount: neighbors.length
        };
      }
    }

    return { merged: false };
  }

  function checkGameOver() {
    for (let c = 0; c < COLS; c++) {
      if (board[0][c] === 0 || board[0][c] === currentVal) {
        return false;
      }
    }
    return true;
  }

  async function dropTile() {
    if (isAnimating || isGameOver) return;

    const targetCol = selectedCol;
    const targetRow = getLandingRow(targetCol, currentVal);

    if (targetRow === -1) {
      // Lane is full: briefly pulse launcher piece
      const activePiece = launcherRail.querySelector(".active-piece");
      if (activePiece) {
        activePiece.style.transform = "translateX(-4px)";
        setTimeout(() => (activePiece.style.transform = "translateX(4px)"), 70);
        setTimeout(() => (activePiece.style.transform = "translateX(0)"), 140);
      }
      return;
    }

    isAnimating = true;
    const droppedVal = currentVal;
    currentVal = nextVal;
    nextVal = pickSpawnValue();

    // Hide active piece in launcher while falling
    const slots = launcherRail.querySelectorAll(".launcher-slot");
    if (slots[targetCol]) slots[targetCol].innerHTML = "";

    // 1. Smooth Falling Slide Animation from above top row down to targetRow
    const metrics = getCellMetrics();
    const fallDuration = 120 + targetRow * 32;
    const fallingEl = createTileEl(droppedVal, -1.05, targetCol, metrics, "falling");
    fallingEl.style.setProperty("--fall-duration", `${fallDuration}ms`);
    tileLayer.appendChild(fallingEl);

    const dest = cellCoords(targetRow, targetCol, metrics);
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          fallingEl.style.setProperty("--tx", `${dest.x}px`);
          fallingEl.style.setProperty("--ty", `${dest.y}px`);
          fallingEl.style.transform = `translate(${dest.x}px, ${dest.y}px)`;
        });
      });
      setTimeout(resolve, fallDuration + 15);
    });

    // Place or merge on top if column was full with matching top tile
    if (board[targetRow][targetCol] === droppedVal && targetRow === 0) {
      const doubled = droppedVal * 2;
      board[0][targetCol] = doubled;
      score += doubled;
      renderBoard(new Set(["0," + targetCol]));
      spawnScorePopup(0, targetCol, `+${doubled}`);
      updateHUD();
      await sleep(250);
    } else {
      board[targetRow][targetCol] = droppedVal;
      renderBoard();
    }

    // 2. Resolve Chain Merges with Pop/Scale Animation & Gravity Cascade
    let chain = 0;
    let focusCells = [[targetRow, targetCol]];

    while (true) {
      const res = findAndResolveMerges(focusCells);
      if (!res.merged) break;

      chain++;
      const bonus = res.gained * chain;
      score += bonus;

      const mergedSet = new Set([`${res.row},${res.col}`]);
      renderBoard(mergedSet);
      spawnScorePopup(res.row, res.col, chain > 1 ? `+${bonus} (${chain}x!)` : `+${bonus}`);
      updateHUD();

      await sleep(260);
      await applyGravityWithAnimation();
      renderBoard();
      focusCells = [[res.row, res.col]];
    }

    // 3. Check Game Over & Ready Next Drop
    if (checkGameOver()) {
      isGameOver = true;
      finalScoreText.textContent = `Final Score: ${score.toLocaleString()} pts`;
      gameOverlay.classList.add("visible");
    }

    isAnimating = false;
    renderLauncher();
  }

  function resetGame() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    selectedCol = 2;
    currentVal = 2;
    nextVal = 4;
    score = 0;
    isAnimating = false;
    isGameOver = false;
    gameOverlay.classList.remove("visible");
    renderBoard();
    updateHUD();
  }

  // Keyboard Controls
  document.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowDown", " "].includes(e.key)) {
      e.preventDefault();
    }
    if (isAnimating || isGameOver) return;

    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      setLane(selectedCol - 1);
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      setLane(selectedCol + 1);
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === " " || e.key === "Enter") {
      dropTile();
    }
  });

  // On-Screen Touch / Click Buttons
  if (btnLeft) btnLeft.addEventListener("click", () => setLane(selectedCol - 1));
  if (btnRight) btnRight.addEventListener("click", () => setLane(selectedCol + 1));
  if (btnDrop) btnDrop.addEventListener("click", () => dropTile());
  if (btnRestart) btnRestart.addEventListener("click", resetGame);
  if (btnOverlayRestart) btnOverlayRestart.addEventListener("click", resetGame);

  if (btnBoost) {
    btnBoost.addEventListener("click", () => {
      score += 500;
      updateHUD();
    });
  }

  // Mobile Swipe Gesture Support on Board Stage
  let touchStartX = 0;
  let touchStartY = 0;

  boardStage.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  boardStage.addEventListener(
    "touchend",
    (e) => {
      if (isAnimating || isGameOver || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;

      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
        setLane(selectedCol + (dx > 0 ? 1 : -1));
      } else if (dy > 34 && Math.abs(dy) > Math.abs(dx)) {
        dropTile();
      }
    },
    { passive: true }
  );

  window.addEventListener("resize", () => renderBoard());

  // Initialize
  buildStaticGrid();
  resetGame();
})();
