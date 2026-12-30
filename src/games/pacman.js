const TILE = 16;
const COLS = 15;
const ROWS = 17;
const STEP_MS = 150;
const GHOST_MS = 300;
const GRACE_MS = 1600;

const MAZE = [
  "###############",
  "#.............#",
  "#.###.#.#.###.#",
  "#.............#",
  "#.#.#####.#.#.#",
  "#.............#",
  "###.#.#.#.#.###",
  "#.............#",
  "#.###.#.#.###.#",
  "#.............#",
  "#.#.#####.#.#.#",
  "#.............#",
  "###.#.#.#.#.###",
  "#.............#",
  "#.###.#.#.###.#",
  "#.............#",
  "###############",
];

const DIRS = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 },
};

function isWall(row, col) {
  if (row < 0 || col < 0 || row >= ROWS || col >= COLS) return true;
  return MAZE[row][col] === "#";
}

function walkableCells() {
  const cells = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (!isWall(r, c)) cells.push([r, c]);
    }
  }
  return cells;
}

function placePellets() {
  const reserved = new Set(["15:7", "1:1", "1:13"]);
  const open = walkableCells().filter(([r, c]) => !reserved.has(`${r}:${c}`));
  const pellets = new Set();
  const step = open.length / 30;
  for (let i = 0; i < 30; i += 1) {
    const [r, c] = open[Math.min(open.length - 1, Math.floor(i * step))];
    pellets.add(`${r}:${c}`);
  }
  return pellets;
}

function keyOf(row, col) {
  return `${row}:${col}`;
}

export function mountPacman(root, { onWin, onStatus }) {
  root.innerHTML = `
    <div class="pacman">
      <canvas class="pacman-canvas" width="${COLS * TILE}" height="${ROWS * TILE}" aria-label="Laberint"></canvas>
      <div class="dpad" aria-label="Controls">
        <button type="button" class="dpad-btn" data-dir="up" aria-label="Amunt">▲</button>
        <button type="button" class="dpad-btn" data-dir="left" aria-label="Esquerra">◀</button>
        <button type="button" class="dpad-btn dpad-center" tabindex="-1" aria-hidden="true"></button>
        <button type="button" class="dpad-btn" data-dir="right" aria-label="Dreta">▶</button>
        <button type="button" class="dpad-btn" data-dir="down" aria-label="Avall">▼</button>
      </div>
    </div>
  `;

  const canvas = root.querySelector(".pacman-canvas");
  const ctx = canvas.getContext("2d");
  const pellets = placePellets();
  const player = { r: 15, c: 7, dir: "left", next: "left", mouth: 0 };
  const ghosts = [
    { r: 1, c: 1, dir: "right", color: "#ff4d8d" },
    { r: 1, c: 13, dir: "left", color: "#3ee0d0" },
  ];

  let lives = 3;
  let eaten = 0;
  let running = false;
  let lastStep = 0;
  let lastGhost = 0;
  let raf = 0;
  let deadUntil = 0;
  let graceUntil = 0;
  let won = false;

  function emit() {
    onStatus?.({ lives, eaten, total: 30, won });
  }

  function resetActors() {
    player.r = 15;
    player.c = 7;
    player.dir = "left";
    player.next = "left";
    ghosts[0].r = 1;
    ghosts[0].c = 1;
    ghosts[0].dir = "right";
    ghosts[1].r = 1;
    ghosts[1].c = 13;
    ghosts[1].dir = "left";
  }

  function tryMove(actor, dirName) {
    const dir = DIRS[dirName];
    const nr = actor.r + dir.r;
    const nc = actor.c + dir.c;
    if (isWall(nr, nc)) return false;
    actor.r = nr;
    actor.c = nc;
    actor.dir = dirName;
    return true;
  }

  function chooseGhostDir(ghost) {
    const options = Object.keys(DIRS).filter((name) => {
      const dir = DIRS[name];
      return !isWall(ghost.r + dir.r, ghost.c + dir.c);
    });
    if (!options.length) return ghost.dir;
    const reverse = { up: "down", down: "up", left: "right", right: "left" }[ghost.dir];
    const forward = options.filter((name) => name !== reverse);
    const pool = forward.length ? forward : options;
    pool.sort((a, b) => {
      const da = DIRS[a];
      const db = DIRS[b];
      const distA = Math.abs(ghost.r + da.r - player.r) + Math.abs(ghost.c + da.c - player.c);
      const distB = Math.abs(ghost.r + db.r - player.r) + Math.abs(ghost.c + db.c - player.c);
      return distA - distB;
    });
    if (Math.random() < 0.62) return pool[Math.floor(Math.random() * pool.length)];
    return pool[0];
  }

  function collide() {
    return ghosts.some((ghost) => ghost.r === player.r && ghost.c === player.c);
  }

  function beginGrace(now) {
    graceUntil = now + GRACE_MS;
  }

  function loseLife(now) {
    lives -= 1;
    deadUntil = now + 900;
    emit();
    if (lives <= 0) {
      running = false;
      emit();
    } else {
      resetActors();
      beginGrace(now);
    }
  }

  function step(now) {
    if (!running || won) return;
    if (now < deadUntil) return;

    if (now - lastStep >= STEP_MS) {
      lastStep = now;
      if (!tryMove(player, player.next)) tryMove(player, player.dir);
      player.mouth = (player.mouth + 1) % 8;
      const pelletKey = keyOf(player.r, player.c);
      if (pellets.has(pelletKey)) {
        pellets.delete(pelletKey);
        eaten += 1;
        emit();
        if (eaten >= 30) {
          won = true;
          running = false;
          emit();
          onWin?.();
          return;
        }
      }
      if (now >= graceUntil && collide()) {
        loseLife(now);
        return;
      }
    }

    if (now - lastGhost >= GHOST_MS) {
      lastGhost = now;
      for (const ghost of ghosts) {
        tryMove(ghost, chooseGhostDir(ghost));
      }
      if (now >= graceUntil && collide()) loseLife(now);
    }
  }

  function drawWall(r, c) {
    ctx.fillStyle = "#2a1d6e";
    ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    ctx.strokeStyle = "#6f7dff";
    ctx.lineWidth = 1;
    ctx.strokeRect(c * TILE + 1.5, r * TILE + 1.5, TILE - 3, TILE - 3);
  }

  function draw() {
    ctx.fillStyle = "#070414";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        if (isWall(r, c)) drawWall(r, c);
      }
    }

    ctx.fillStyle = "#ffe9a3";
    for (const key of pellets) {
      const [r, c] = key.split(":").map(Number);
      ctx.beginPath();
      ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = player.c * TILE + TILE / 2;
    const py = player.r * TILE + TILE / 2;
    const mouth = 0.18 + (player.mouth < 4 ? player.mouth : 8 - player.mouth) * 0.08;
    const angle = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[player.dir];
    ctx.fillStyle = performance.now() < graceUntil ? "#fff4a8" : "#ffe14a";
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 6.2, angle + mouth, angle + Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();

    for (const ghost of ghosts) {
      const gx = ghost.c * TILE + TILE / 2;
      const gy = ghost.r * TILE + TILE / 2;
      ctx.fillStyle = ghost.color;
      ctx.beginPath();
      ctx.arc(gx, gy - 1, 6, Math.PI, 0);
      ctx.lineTo(gx + 6, gy + 6);
      ctx.lineTo(gx + 3, gy + 3);
      ctx.lineTo(gx, gy + 6);
      ctx.lineTo(gx - 3, gy + 3);
      ctx.lineTo(gx - 6, gy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(gx - 3.5, gy - 3, 2.4, 3.2);
      ctx.fillRect(gx + 1.1, gy - 3, 2.4, 3.2);
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(gx - 2.7, gy - 2, 1.3, 1.8);
      ctx.fillRect(gx + 1.9, gy - 2, 1.3, 1.8);
    }
  }

  function loop(now) {
    step(now);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function setDir(dir) {
    if (!DIRS[dir] || won) return;
    player.next = dir;
    if (!running && lives <= 0) return;
    if (!running) beginGrace(performance.now());
    running = true;
  }

  function onKey(event) {
    const map = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      a: "left",
      s: "down",
      d: "right",
    };
    const dir = map[event.key];
    if (!dir) return;
    event.preventDefault();
    setDir(dir);
  }

  let swipeStart = null;
  canvas.addEventListener("pointerdown", (event) => {
    swipeStart = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? "right" : "left");
    else setDir(dy > 0 ? "down" : "up");
  });

  root.querySelectorAll(".dpad-btn[data-dir]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setDir(button.dataset.dir);
    });
  });

  window.addEventListener("keydown", onKey);
  emit();
  raf = requestAnimationFrame(loop);

  return {
    setDir,
    getStatus: () => ({ lives, eaten, total: 30, won, pellets: pellets.size }),
    restart() {
      lives = 3;
      eaten = 0;
      won = false;
      running = false;
      graceUntil = 0;
      pellets.clear();
      for (const key of placePellets()) pellets.add(key);
      resetActors();
      emit();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    },
  };
}
