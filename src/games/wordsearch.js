const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [-1, 1],
];

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const PUZZLE_SEED = 3019;

function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function randomLetter(rng) {
  return ALPHABET[Math.floor(rng() * ALPHABET.length)];
}

function inBounds(size, row, col) {
  return row >= 0 && col >= 0 && row < size && col < size;
}

function canPlace(grid, word, row, col, dRow, dCol) {
  const size = grid.length;
  for (let i = 0; i < word.length; i += 1) {
    const r = row + dRow * i;
    const c = col + dCol * i;
    if (!inBounds(size, r, c)) return false;
    const current = grid[r][c];
    if (current && current !== word[i]) return false;
  }
  return true;
}

function placeWord(grid, word, rng) {
  const size = grid.length;
  const attempts = 250;
  for (let n = 0; n < attempts; n += 1) {
    const [dRow, dCol] = DIRECTIONS[Math.floor(rng() * DIRECTIONS.length)];
    const row = Math.floor(rng() * size);
    const col = Math.floor(rng() * size);
    if (!canPlace(grid, word, row, col, dRow, dCol)) continue;
    const cells = [];
    for (let i = 0; i < word.length; i += 1) {
      const r = row + dRow * i;
      const c = col + dCol * i;
      grid[r][c] = word[i];
      cells.push([r, c]);
    }
    return cells;
  }
  return null;
}

function fillGrid(grid, rng) {
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid.length; c += 1) {
      if (!grid[r][c]) grid[r][c] = randomLetter(rng);
    }
  }
}

function readLine(grid, r1, c1, r2, c2) {
  const dRow = Math.sign(r2 - r1);
  const dCol = Math.sign(c2 - c1);
  const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (steps === 0) return { text: grid[r1][c1], cells: [[r1, c1]] };
  if (r1 !== r2 && c1 !== c2 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) {
    return null;
  }
  const cells = [];
  let text = "";
  for (let i = 0; i <= steps; i += 1) {
    const r = r1 + dRow * i;
    const c = c1 + dCol * i;
    cells.push([r, c]);
    text += grid[r][c];
  }
  return { text, cells };
}

function countOccurrences(grid, word) {
  const size = grid.length;
  let count = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      for (const [dRow, dCol] of DIRECTIONS) {
        let match = true;
        for (let i = 0; i < word.length; i += 1) {
          const rr = r + dRow * i;
          const cc = c + dCol * i;
          if (!inBounds(size, rr, cc) || grid[rr][cc] !== word[i]) {
            match = false;
            break;
          }
        }
        if (match) count += 1;
      }
    }
  }
  return count;
}

export function generatePuzzle(words, size = 12) {
  const longest = Math.max(...words.map((word) => word.length));
  const gridSize = Math.max(size, longest);

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const rng = mulberry32(PUZZLE_SEED + attempt * 97);
    const grid = Array.from({ length: gridSize }, () => Array(gridSize).fill(""));
    const placements = {};
    const ordered = [...words].sort((a, b) => b.length - a.length);
    let ok = true;
    for (const word of ordered) {
      const cells = placeWord(grid, word, rng);
      if (!cells) {
        ok = false;
        break;
      }
      placements[word] = cells;
    }
    if (!ok) continue;
    fillGrid(grid, rng);
    const extras = words.filter((word) => countOccurrences(grid, word) > 2);
    if (extras.length) continue;
    return { grid, placements, size: gridSize };
  }

  const rng = mulberry32(PUZZLE_SEED);
  const grid = Array.from({ length: gridSize }, () => Array(gridSize).fill(""));
  const placements = {};
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    placements[word] = placeWord(grid, word, rng) ?? [];
  }
  fillGrid(grid, rng);
  return { grid, placements, size: gridSize };
}

export function matchSelection(grid, start, end, remainingWords) {
  if (!start || !end) return null;
  const line = readLine(grid, start[0], start[1], end[0], end[1]);
  if (!line) return null;
  const reversed = [...line.text].reverse().join("");
  const found = remainingWords.find((word) => word === line.text || word === reversed);
  if (!found) return null;
  return { word: found, cells: line.cells };
}

export function mountWordSearch(root, { words, foundWords, onFound, onComplete }) {
  const values = words.map((word) => word.value);
  const puzzle = generatePuzzle(values, 12);
  const found = new Set(foundWords);
  let start = null;
  let selected = [];

  root.innerHTML = `
    <div class="wordsearch">
      <div class="letter-grid" role="grid" aria-label="Sopa de lletres"></div>
      <ul class="word-list"></ul>
    </div>
  `;

  const gridEl = root.querySelector(".letter-grid");
  const listEl = root.querySelector(".word-list");
  gridEl.style.setProperty("--grid-size", String(puzzle.size));

  function cellKey(row, col) {
    return `${row}:${col}`;
  }

  function paint() {
    const selectedKeys = new Set(selected.map(([r, c]) => cellKey(r, c)));
    const foundKeys = new Set();
    for (const word of found) {
      for (const [r, c] of puzzle.placements[word] ?? []) {
        foundKeys.add(cellKey(r, c));
      }
    }

    gridEl.querySelectorAll(".letter-cell").forEach((cell) => {
      const key = cellKey(cell.dataset.row, cell.dataset.col);
      cell.classList.toggle("is-selected", selectedKeys.has(key));
      cell.classList.toggle("is-found", foundKeys.has(key));
      cell.classList.toggle(
        "is-start",
        Boolean(start) && Number(cell.dataset.row) === start[0] && Number(cell.dataset.col) === start[1],
      );
    });

    listEl.querySelectorAll("li").forEach((item) => {
      item.classList.toggle("is-found", found.has(item.dataset.word));
    });
  }

  puzzle.grid.forEach((row, r) => {
    row.forEach((letter, c) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "letter-cell";
      button.dataset.row = String(r);
      button.dataset.col = String(c);
      button.textContent = letter;
      button.setAttribute("aria-label", `Lletra ${letter}, fila ${r + 1}, columna ${c + 1}`);
      gridEl.appendChild(button);
    });
  });

  words.forEach((word) => {
    const item = document.createElement("li");
    item.dataset.word = word.value;
    item.textContent = word.display;
    listEl.appendChild(item);
  });

  function chooseCell(row, col) {
    if (!start) {
      start = [row, col];
      selected = [start];
      paint();
      return;
    }

    if (start[0] === row && start[1] === col) {
      start = null;
      selected = [];
      paint();
      return;
    }

    const remaining = values.filter((word) => !found.has(word));
    const match = matchSelection(puzzle.grid, start, [row, col], remaining);
    if (match) {
      found.add(match.word);
      selected = match.cells;
      start = null;
      paint();
      onFound?.(match.word);
      if (found.size === values.length) onComplete?.([...found]);
      return;
    }

    start = [row, col];
    selected = [start];
    paint();
  }

  gridEl.addEventListener("click", (event) => {
    const cell = event.target.closest(".letter-cell");
    if (!cell) return;
    chooseCell(Number(cell.dataset.row), Number(cell.dataset.col));
  });

  paint();

  return {
    getPuzzle: () => puzzle,
    destroy() {
      root.innerHTML = "";
    },
  };
}
