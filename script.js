/* =========================================================
   1. DEEP THOCKY SWITCH + PAPER FLIP AUDIO ENGINE (15-B)
   ========================================================= */
const AudioFX = (() => {
  let ctx = null;
  let enabled = true;

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  // Deep mechanical thock + short paper/switch transient
  function thock(baseFreq = 185, clickFreq = 1400, vol = 0.22) {
    if (!enabled) return;
    init();
    const now = ctx.currentTime;

    // Low body thock
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.062);

    // Crisp tactile click transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "triangle";
    clickOsc.frequency.setValueAtTime(clickFreq, now);
    clickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.02);

    clickGain.gain.setValueAtTime(vol * 0.45, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.024);
  }

  // Subtle paper rustle noise burst
  function paperFlip() {
    if (!enabled) return;
    init();
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.035);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2600;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  function slideSound() {
    thock(175, 1250, 0.18);
    paperFlip();
  }

  function mergeSound(tileVal) {
    thock(220, 1650, 0.24);
    if (!enabled) return;
    const chime = 440 + Math.min(Math.log2(tileVal) * 55, 660);
    setTimeout(() => thock(chime, chime * 1.5, 0.12), 26);
  }

  function rankUpSound() {
    if (!enabled) return;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      setTimeout(() => thock(f, f * 1.4, 0.14), idx * 60);
    });
  }

  function lockSound() {
    if (!enabled) return;
    [320, 210, 130].forEach((f, idx) => {
      setTimeout(() => thock(f, 600, 0.2), idx * 75);
    });
  }

  function toggle() {
    enabled = !enabled;
    document.getElementById("sfxToggle").innerText = enabled ? "SFX: ON" : "SFX: OFF";
    if (enabled) thock(240, 1500, 0.2);
  }

  return { thock, slideSound, mergeSound, rankUpSound, lockSound, toggle };
})();

const ThemeMode = (() => {
  const STORAGE_KEY = "dev2048_theme";

  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    document.getElementById("themeToggle").innerText = theme === "dark" ? "DARK" : "PAPER";
  }

  function loadPreference() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.warn("Theme preference could not be read from localStorage.", error);
      return null;
    }
  }

  function savePreference(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      console.warn("Theme preference could not be saved to localStorage.", error);
    }
  }

  function toggle() {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    apply(theme);
    savePreference(theme);
    AudioFX.thock(240, 1500, 0.2);
  }

  const savedTheme = loadPreference();
  const initialTheme = savedTheme === "light" || savedTheme === "dark"
    ? savedTheme
    : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  apply(initialTheme);

  return { toggle };
})();


/* =========================================================
   2. 5x7 OFFLINE CIRCULAR DOT-MATRIX NUMBER RENDERER
   ========================================================= */
const DotDigits = (() => {
  const MAP = {
    "0": [0,1,1,1,0, 1,0,0,0,1, 1,0,0,1,1, 1,0,1,0,1, 1,1,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
    "1": [0,0,1,0,0, 0,1,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,0,1,0,0, 0,1,1,1,0],
    "2": [0,1,1,1,0, 1,0,0,0,1, 0,0,0,0,1, 0,0,1,1,0, 0,1,0,0,0, 1,0,0,0,0, 1,1,1,1,1],
    "3": [1,1,1,1,0, 0,0,0,0,1, 0,0,0,0,1, 0,1,1,1,0, 0,0,0,0,1, 0,0,0,0,1, 1,1,1,1,0],
    "4": [0,0,0,1,0, 0,0,1,1,0, 0,1,0,1,0, 1,0,0,1,0, 1,1,1,1,1, 0,0,0,1,0, 0,0,0,1,0],
    "5": [1,1,1,1,1, 1,0,0,0,0, 1,1,1,1,0, 0,0,0,0,1, 0,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
    "6": [0,1,1,1,0, 1,0,0,0,0, 1,0,0,0,0, 1,1,1,1,0, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
    "7": [1,1,1,1,1, 0,0,0,0,1, 0,0,0,1,0, 0,0,1,0,0, 0,1,0,0,0, 0,1,0,0,0, 0,1,0,0,0],
    "8": [0,1,1,1,0, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,0],
    "9": [0,1,1,1,0, 1,0,0,0,1, 1,0,0,0,1, 0,1,1,1,1, 0,0,0,0,1, 0,0,0,0,1, 0,1,1,1,0]
  };

  function render(num) {
    const str = String(num);
    const wrap = document.createElement("div");
    wrap.className = `dot-num len-${Math.min(str.length, 4)}`;

    for (const ch of str) {
      const bits = MAP[ch];
      if (!bits) continue;
      const digit = document.createElement("div");
      digit.className = "dot-digit";
      for (let i = 0; i < 35; i++) {
        const dot = document.createElement("i");
        dot.className = bits[i] ? "d on" : "d";
        digit.appendChild(dot);
      }
      wrap.appendChild(digit);
    }
    return wrap;
  }

  return { render };
})();


/* =========================================================
   3. HYBRID PERFORMANCE POINTER (SCORE + MAX TILE) (12-B)
   ========================================================= */
const RankGauge = (() => {
  const LEVELS = [
    { label: "WARMUP", minScore: 0, minTile: 2, pct: 4, red: false },
    { label: "GOOD", minScore: 300, minTile: 64, pct: 26, red: false },
    { label: "BETTER", minScore: 1000, minTile: 256, pct: 50, red: false },
    { label: "EXCELLENT", minScore: 2500, minTile: 512, pct: 76, red: true },
    { label: "BEST", minScore: 5000, minTile: 1024, pct: 98, red: true }
  ];

  let currentIdx = 0;

  function update(score, maxTile, silent = false) {
    let idx = 0;
    for (let i = 0; i < LEVELS.length; i++) {
      if (score >= LEVELS[i].minScore || maxTile >= LEVELS[i].minTile) {
        idx = i;
      }
    }

    const lvl = LEVELS[idx];
    const next = LEVELS[idx + 1];
    let pct = lvl.pct;
    if (next) {
      const ratio = Math.min(1, Math.max(0, (score - lvl.minScore) / (next.minScore - lvl.minScore)));
      pct = lvl.pct + ratio * (next.pct - lvl.pct);
    }

    const badge = document.getElementById("tierBadge");
    const pointer = document.getElementById("gaugePointer");
    const fill = document.getElementById("gaugeFill");

    badge.innerText = lvl.label;
    badge.classList.toggle("red-rank", lvl.red);
    pointer.style.left = `${pct}%`;
    fill.style.width = `${pct}%`;
    fill.classList.toggle("red-fill", lvl.red);

    if (!silent && idx > currentIdx) {
      AudioFX.rankUpSound();
      App.log(`SYS.LOG // PERFORMANCE STAMP -> ${lvl.label}`);
    }
    currentIdx = idx;
    return lvl.label;
  }

  function reset() {
    currentIdx = 0;
    update(0, 2, true);
  }

  return { update, reset };
})();


/* =========================================================
   4. '+' NICKNAME TRIGGER & SESSION SCORECARD (Q9 + Q14)
   ========================================================= */
const ScoreBoard = (() => {
  let activePlayer = "PLAYER 01";
  let entries = JSON.parse(localStorage.getItem("dev2048_scores") || "[]");

  function setPlayer(name) {
    activePlayer = (name.trim() || "PLAYER 01").toUpperCase();
    document.getElementById("activePlayerDisplay").innerText = activePlayer;
  }

  function getPlayer() {
    return activePlayer;
  }

  function openInput() {
    AudioFX.thock(220, 1450, 0.18);
    document.getElementById("addPlayerTrigger").classList.add("hidden");
    document.getElementById("nicknameForm").classList.remove("hidden");
    const inp = document.getElementById("nicknameInput");
    inp.value = "";
    inp.focus();
  }

  function closeInput() {
    document.getElementById("nicknameForm").classList.add("hidden");
    document.getElementById("addPlayerTrigger").classList.remove("hidden");
  }

  function confirmPlayer() {
    const val = document.getElementById("nicknameInput").value.trim();
    if (!val) {
      closeInput();
      return;
    }
    AudioFX.thock(260, 1600, 0.22);
    setPlayer(val);
    closeInput();
    App.restartCurrentPlayer(true);
    App.log(`SYS.LOG // NEW PLAYER LOADED: ${activePlayer}`);
  }

  function record(score, rankLabel) {
    // Update existing player's entry if higher, or add new player entry
    const existingIdx = entries.findIndex(e => e.name === activePlayer);
    if (existingIdx >= 0) {
      if (score > entries[existingIdx].score) {
        entries[existingIdx].score = score;
        entries[existingIdx].rank = rankLabel;
      }
    } else {
      entries.push({ name: activePlayer, score, rank: rankLabel });
    }

    entries.sort((a, b) => b.score - a.score);
    entries = entries.slice(0, 10);
    localStorage.setItem("dev2048_scores", JSON.stringify(entries));
    render();
  }

  function clear() {
    AudioFX.thock(150, 900, 0.18);
    entries = [];
    localStorage.removeItem("dev2048_scores");
    render();
  }

  function render() {
    const list = document.getElementById("scorecardList");
    if (!entries.length) {
      list.innerHTML = `<div class="sc-item"><span style="color:var(--ink-muted)">NO SCORES YET — CLICK + TO ADD PLAYER</span></div>`;
      return;
    }
    list.innerHTML = entries.map((item, i) => `
      <div class="sc-item ${i === 0 ? "rank-1" : ""}">
        <div>
          <span class="sc-rank">#0${i + 1}</span>
          <strong>${item.name}</strong>
        </div>
        <div>
          <strong>${String(item.score).padStart(5, "0")}</strong>
          <span class="sc-tier">${item.rank}</span>
        </div>
      </div>
    `).join("");
  }

  return { setPlayer, getPlayer, openInput, closeInput, confirmPlayer, record, clear, render };
})();


/* =========================================================
   5. CORE MULTI-SIZE 2048 ENGINE + MOVE/TIME CONSTRAINTS
   ========================================================= */
const App = (() => {
  let gridSize = 4;
  let constraintType = "endless"; // 'endless' | 'moves' | 'time'
  let moveCap = 35;
  let timeCapSec = 60;

  let grid = [];
  let score = 0;
  let best = Number(localStorage.getItem("dev2048_best") || 0);
  let moves = 0;
  let undosLeft = 3;
  let undoStack = [];
  let locked = false;
  let turnLogged = false;

  let timerInterval = null;
  let secondsLeft = 0;

  /* SETUP CONTROLS */
  function setGridSize(sz) {
    AudioFX.thock(210, 1350, 0.16);
    gridSize = sz;
    document.querySelectorAll("#gridSizeGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.size) === sz);
    });
  }

  function setConstraintType(type) {
    AudioFX.thock(210, 1350, 0.16);
    constraintType = type;
    document.querySelectorAll("#constraintTypeGroup .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.type === type);
    });
    document.getElementById("movePresets").classList.toggle("hidden", type !== "moves");
    document.getElementById("timePresets").classList.toggle("hidden", type !== "time");
  }

  function setMoveLimit(m) {
    AudioFX.thock(230, 1400, 0.16);
    moveCap = m;
    document.querySelectorAll("#movePresets .seg-btn").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.moves) === m);
    });
  }

  function setTimeLimit(sec) {
    AudioFX.thock(230, 1400, 0.16);
    timeCapSec = sec;
    document.getElementById("customSecInput").value = "";
    document.querySelectorAll("#timePresets .seg-btn").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.sec) === sec);
    });
  }

  function setCustomTime(val) {
    const parsed = Math.max(15, Math.min(900, Number(val) || 60));
    timeCapSec = parsed;
    document.querySelectorAll("#timePresets .seg-btn").forEach(b => b.classList.remove("active"));
  }

  function enterArena() {
    AudioFX.thock(260, 1600, 0.22);
    const coverName = document.getElementById("coverPlayerInput").value.trim();
    if (coverName) ScoreBoard.setPlayer(coverName);

    document.getElementById("coverScreen").classList.remove("active");
    document.getElementById("arenaScreen").classList.add("active");

    document.getElementById("gridBadge").innerText = `MATRIX: ${gridSize}×${gridSize}`;
    const modeText = constraintType === "moves"
      ? `MODE: ${moveCap} MOVES`
      : constraintType === "time"
        ? `MODE: ${timeCapSec}S TIMER`
        : "MODE: ENDLESS";
    document.getElementById("modeBadge").innerText = modeText;

    restartCurrentPlayer(true);
  }

  function backToCover() {
    AudioFX.thock(180, 1100, 0.18);
    stopTimer();
    document.getElementById("arenaScreen").classList.remove("active");
    document.getElementById("coverScreen").classList.add("active");
  }

  function restartCurrentPlayer(silent = false) {
    if (!silent) AudioFX.thock(200, 1300, 0.18);
    stopTimer();

    grid = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
    score = 0;
    moves = 0;
    undosLeft = 3;
    undoStack = [];
    locked = false;
    turnLogged = false;

    document.getElementById("stampOverlay").classList.add("hidden");
    RankGauge.reset();

    if (constraintType === "time") {
      secondsLeft = timeCapSec;
      startTimer();
    }

    spawnTile();
    spawnTile();
    render();
    log(`SYS.LOG // ${ScoreBoard.getPlayer()} READY ON ${gridSize}×${gridSize}`);
  }

  function startTimer() {
    updateTelemetry();
    timerInterval = setInterval(() => {
      if (locked) {
        stopTimer();
        return;
      }
      secondsLeft--;
      updateTelemetry();
      if (secondsLeft <= 0) {
        stopTimer();
        lockMatch("TIME UP");
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function spawnTile() {
    const empty = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c] === 0) empty.push([r, c]);
      }
    }
    if (!empty.length) return null;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    return [r, c];
  }

  function getMaxTile() {
    return Math.max(...grid.flat());
  }

  function render(spawned = null, merged = []) {
    const board = document.getElementById("board");
    board.className = `board size-${gridSize}`;
    board.innerHTML = "";

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const val = grid[r][c];
        const cell = document.createElement("div");
        cell.className = val > 0 ? "tile" : "tile empty";

        if (val > 0) {
          cell.classList.add(`v${val}`);
          cell.appendChild(DotDigits.render(val));
        }
        if (spawned && spawned[0] === r && spawned[1] === c) cell.classList.add("new");
        if (merged.some(m => m[0] === r && m[1] === c)) cell.classList.add("merged");

        board.appendChild(cell);
      }
    }

    updateTelemetry();
  }

  function updateTelemetry() {
    const maxTile = getMaxTile();
    document.getElementById("scoreVal").innerText = String(score).padStart(5, "0");
    document.getElementById("bestVal").innerText = String(best).padStart(5, "0");
    document.getElementById("movesVal").innerText = String(moves).padStart(3, "0");
    document.getElementById("undoCount").innerText = undosLeft;

    const limitLabel = document.getElementById("limitLabel");
    const limitVal = document.getElementById("limitVal");

    if (constraintType === "moves") {
      limitLabel.innerText = "MOVES LEFT";
      limitVal.innerText = String(Math.max(0, moveCap - moves)).padStart(3, "0");
    } else if (constraintType === "time") {
      limitLabel.innerText = "TIME LEFT";
      const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
      const secs = String(secondsLeft % 60).padStart(2, "0");
      limitVal.innerText = `${mins}:${secs}`;
    } else {
      limitLabel.innerText = "MAX TILE";
      limitVal.innerText = String(maxTile).padStart(4, "0");
    }

    RankGauge.update(score, maxTile);
  }

  function compressLine(line) {
    const nums = line.filter(x => x !== 0);
    const res = [];
    const mergedIdx = [];
    let gained = 0;
    let peak = 0;

    for (let i = 0; i < nums.length; i++) {
      if (i < nums.length - 1 && nums[i] === nums[i + 1]) {
        const mergedVal = nums[i] * 2;
        res.push(mergedVal);
        mergedIdx.push(res.length - 1);
        gained += mergedVal;
        peak = Math.max(peak, mergedVal);
        i++;
      } else {
        res.push(nums[i]);
      }
    }
    while (res.length < gridSize) res.push(0);
    return { line: res, mergedIdx, gained, peak };
  }

  // Floating red-ink popup anchored to a merged cell inside the board stage
  function showScorePopups(cells, gained) {
    const stage = document.querySelector(".board-stage");
    const board = document.getElementById("board");
    if (!stage || !board || gained <= 0) return;

    const stageRect = stage.getBoundingClientRect();

    cells.forEach(([r, c], i) => {
      const cellEl = board.children[r * gridSize + c];
      if (!cellEl) return;
      const rect = cellEl.getBoundingClientRect();

      const pop = document.createElement("span");
      pop.className = "score-popup";
      pop.innerText = `+${gained}`;
      pop.style.left = `${rect.left - stageRect.left + rect.width / 2}px`;
      pop.style.top = `${rect.top - stageRect.top}px`;
      if (cells.length > 1) pop.style.animationDelay = `${i * 40}ms`;

      stage.appendChild(pop);
      setTimeout(() => pop.remove(), 800 + i * 40);
    });
  }

  function move(dir) {
    if (locked) return;
    flashKey(dir);

    const prevGrid = grid.map(r => [...r]);
    let totalGained = 0;
    let peakMerge = 0;
    const mergedCells = [];

    if (dir === "left" || dir === "right") {
      for (let r = 0; r < gridSize; r++) {
        const raw = dir === "right" ? [...grid[r]].reverse() : [...grid[r]];
        const out = compressLine(raw);
        grid[r] = dir === "right" ? [...out.line].reverse() : out.line;

        out.mergedIdx.forEach(idx => {
          const col = dir === "right" ? (gridSize - 1) - idx : idx;
          mergedCells.push([r, col]);
        });
        totalGained += out.gained;
        peakMerge = Math.max(peakMerge, out.peak);
      }
    } else {
      for (let c = 0; c < gridSize; c++) {
        const colArr = grid.map(row => row[c]);
        const raw = dir === "down" ? [...colArr].reverse() : colArr;
        const out = compressLine(raw);
        const finalCol = dir === "down" ? [...out.line].reverse() : out.line;

        out.mergedIdx.forEach(idx => {
          const row = dir === "down" ? (gridSize - 1) - idx : idx;
          mergedCells.push([row, c]);
        });
        for (let r = 0; r < gridSize; r++) grid[r][c] = finalCol[r];
        totalGained += out.gained;
        peakMerge = Math.max(peakMerge, out.peak);
      }
    }

    if (JSON.stringify(prevGrid) === JSON.stringify(grid)) return;

    undoStack.push({ grid: prevGrid, score, moves });
    if (undoStack.length > 3) undoStack.shift();

    score += totalGained;
    moves++;

    if (score > best) {
      best = score;
      localStorage.setItem("dev2048_best", best);
    }

    const spawned = spawnTile();
    render(spawned, mergedCells);

    if (mergedCells.length > 0) {
      AudioFX.mergeSound(peakMerge);
      showScorePopups(mergedCells, totalGained);
      log(`SYS.LOG // ${dir.toUpperCase()} -> MERGED [${peakMerge}] (+${totalGained})`);
    } else {
      AudioFX.slideSound();
      log(`SYS.LOG // ${dir.toUpperCase()} -> MOVE #${String(moves).padStart(3, "0")}`);
    }

    // Check Move Cap constraint
    if (constraintType === "moves" && moves >= moveCap) {
      lockMatch("MOVE CAP HIT");
      return;
    }

    // Check No Moves Left
    if (!canMove()) {
      lockMatch("MATRIX LOCKED");
    }
  }

  function undo() {
    if (locked || undosLeft <= 0 || !undoStack.length) return;
    AudioFX.thock(160, 1000, 0.2);
    const last = undoStack.pop();
    grid = last.grid.map(r => [...r]);
    score = last.score;
    moves = last.moves;
    undosLeft--;
    render();
    log(`SYS.LOG // UNDO APPLIED (${undosLeft} REMAINING)`);
  }

  function canMove() {
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (grid[r][c] === 0) return true;
        if (c < gridSize - 1 && grid[r][c] === grid[r][c + 1]) return true;
        if (r < gridSize - 1 && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  function lockMatch(stampTitle) {
    locked = true;
    stopTimer();
    AudioFX.lockSound();

    const rank = RankGauge.update(score, getMaxTile(), true);
    document.getElementById("stampMain").innerText = stampTitle;
    document.getElementById("stampSub").innerText = `RANK: ${rank} // ${String(score).padStart(5, "0")} PTS`;
    document.getElementById("stampOverlay").classList.remove("hidden");
    log(`SYS.LOG // ${stampTitle} — FINAL ${String(score).padStart(5, "0")} PTS`);
  }

  function log(msg) {
    const el = document.getElementById("sysLog");
    if (el) el.innerText = msg;
  }

  function flashKey(dir) {
    const cap = document.querySelector(`.keycap[data-dir="${dir}"]`);
    if (!cap) return;
    cap.classList.add("pressed");
    setTimeout(() => cap.classList.remove("pressed"), 110);
  }

  function finishAndLogTurn() {
    if (turnLogged) {
      log("SYS.LOG // SCORE ALREADY SAVED THIS TURN");
      return;
    }
    turnLogged = true;
    const rank = RankGauge.update(score, getMaxTile(), true);
    ScoreBoard.record(score, rank);
    AudioFX.rankUpSound();
    log(`SYS.LOG // SCORE SAVED // ${ScoreBoard.getPlayer()} -> ${String(score).padStart(5, "0")} PTS [${rank}]`);
  }

  /* KEYBOARD: ARROWS, WASD, Z (UNDO), R (RESET) */
  function isTypingTarget(e) {
    const tag = e.target && e.target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA";
  }

  function bindKeyboard() {
    document.addEventListener("keydown", e => {
      if (isTypingTarget(e)) return;
      const key = e.key.toLowerCase();
      const dirMap = {
        arrowleft: "left", a: "left",
        arrowup: "up", w: "up",
        arrowdown: "down", s: "down",
        arrowright: "right", d: "right"
      };
      if (dirMap[key]) {
        e.preventDefault();
        move(dirMap[key]);
      } else if (key === "z") {
        e.preventDefault();
        undo();
      } else if (key === "r") {
        e.preventDefault();
        restartCurrentPlayer();
      }
    });
  }

  /* TOUCH SWIPE + MOUSE DRAG ON BOARD (POINTER EVENTS) */
  function bindPointer() {
    const board = document.getElementById("board");
    let startX = 0;
    let startY = 0;
    let dragging = false;

    board.addEventListener("pointerdown", e => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
    });

    board.addEventListener("pointerup", e => {
      if (!dragging) return;
      dragging = false;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        move(dx > 0 ? "right" : "left");
      } else {
        move(dy > 0 ? "down" : "up");
      }
    });

    board.addEventListener("pointercancel", () => { dragging = false; });
    board.addEventListener("pointerleave", () => { dragging = false; });
  }

  /* BOOT */
  function boot() {
    const hero = document.getElementById("heroDotLogo");
    if (hero) hero.appendChild(DotDigits.render(2048));

    ScoreBoard.render();
    bindKeyboard();
    bindPointer();
  }

  boot();

  return {
    setGridSize, setConstraintType, setMoveLimit, setTimeLimit, setCustomTime,
    enterArena, backToCover, restartCurrentPlayer, move, undo, finishAndLogTurn, log
  };
})();