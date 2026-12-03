export const ROWS = 6;
export const COLS = 7;

export type PlayerDisc = 1 | 2;

export interface WinResult {
  winner: PlayerDisc;
  winningCells: [number, number][];
}

export function createEmptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array<number>(COLS).fill(0));
}

export function cloneBoard(board: number[][]): number[][] {
  return board.map((row) => [...row]);
}

export function getAvailableRow(board: number[][], col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= COLS) {
    return -1;
  }
  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[row][col] === 0) {
      return row;
    }
  }
  return -1;
}

export function isBoardFull(board: number[][]): boolean {
  for (let col = 0; col < COLS; col++) {
    if (board[0][col] === 0) {
      return false;
    }
  }
  return true;
}

export function checkWinner(board: number[][]): WinResult | null {
  const directions: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1],
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const piece = board[r][c];
      if (piece !== 1 && piece !== 2) {
        continue;
      }

      for (const [dr, dc] of directions) {
        const endR = r + dr * 3;
        const endC = c + dc * 3;
        if (endR < 0 || endR >= ROWS || endC < 0 || endC >= COLS) {
          continue;
        }

        const cells: [number, number][] = [[r, c]];
        let matched = true;
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (board[nr][nc] !== piece) {
            matched = false;
            break;
          }
          cells.push([nr, nc]);
        }

        if (matched) {
          return {
            winner: piece,
            winningCells: cells,
          };
        }
      }
    }
  }

  return null;
}

const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];
const CPU_PLAYER: PlayerDisc = 2;
const HUMAN_PLAYER: PlayerDisc = 1;

function getValidCols(board: number[][]): number[] {
  return COLUMN_ORDER.filter((col) => board[0][col] === 0);
}

function evaluateWindow(windowCells: number[], aiPiece: PlayerDisc): number {
  const oppPiece: PlayerDisc = aiPiece === 2 ? 1 : 2;
  let aiCount = 0;
  let oppCount = 0;
  let emptyCount = 0;

  for (const cell of windowCells) {
    if (cell === aiPiece) aiCount++;
    else if (cell === oppPiece) oppCount++;
    else emptyCount++;
  }

  if (aiCount === 4) return 10000;
  if (oppCount === 4) return -10000;
  if (aiCount === 3 && emptyCount === 1) return 12;
  if (aiCount === 2 && emptyCount === 2) return 3;
  if (oppCount === 3 && emptyCount === 1) return -15;
  if (oppCount === 2 && emptyCount === 2) return -2;
  return 0;
}

function scoreBoard(board: number[][], aiPiece: PlayerDisc): number {
  let score = 0;
  const centerCol = Math.floor(COLS / 2);
  let centerCount = 0;
  for (let r = 0; r < ROWS; r++) {
    if (board[r][centerCol] === aiPiece) {
      centerCount++;
    }
  }
  score += centerCount * 4;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]],
        aiPiece,
      );
    }
  }

  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += evaluateWindow(
        [board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]],
        aiPiece,
      );
    }
  }

  // Diagonal down-right
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [
          board[r][c],
          board[r + 1][c + 1],
          board[r + 2][c + 2],
          board[r + 3][c + 3],
        ],
        aiPiece,
      );
    }
  }

  // Diagonal up-right
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += evaluateWindow(
        [
          board[r][c],
          board[r - 1][c + 1],
          board[r - 2][c + 2],
          board[r - 3][c + 3],
        ],
        aiPiece,
      );
    }
  }

  return score;
}

function minimax(
  board: number[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
): { col: number; score: number } {
  const validCols = getValidCols(board);
  const win = checkWinner(board);

  if (win) {
    if (win.winner === CPU_PLAYER) {
      return { col: -1, score: 1_000_000 + depth };
    }
    return { col: -1, score: -1_000_000 - depth };
  }

  if (validCols.length === 0) {
    return { col: -1, score: 0 };
  }

  if (depth === 0) {
    return { col: -1, score: scoreBoard(board, CPU_PLAYER) };
  }

  if (maximizing) {
    let bestScore = -Infinity;
    let bestCol = validCols[0];

    for (const col of validCols) {
      const row = getAvailableRow(board, col);
      board[row][col] = CPU_PLAYER;
      const result = minimax(board, depth - 1, alpha, beta, false);
      board[row][col] = 0;

      if (result.score > bestScore) {
        bestScore = result.score;
        bestCol = col;
      }
      alpha = Math.max(alpha, bestScore);
      if (alpha >= beta) {
        break;
      }
    }
    return { col: bestCol, score: bestScore };
  }

  let bestScore = Infinity;
  let bestCol = validCols[0];

  for (const col of validCols) {
    const row = getAvailableRow(board, col);
    board[row][col] = HUMAN_PLAYER;
    const result = minimax(board, depth - 1, alpha, beta, true);
    board[row][col] = 0;

    if (result.score < bestScore) {
      bestScore = result.score;
      bestCol = col;
    }
    beta = Math.min(beta, bestScore);
    if (alpha >= beta) {
      break;
    }
  }
  return { col: bestCol, score: bestScore };
}

export function chooseBestCpuCol(board: number[][]): number {
  const validCols = getValidCols(board);
  if (validCols.length === 0) {
    return -1;
  }

  const working = cloneBoard(board);

  // Immediate win check
  for (const col of validCols) {
    const row = getAvailableRow(working, col);
    working[row][col] = CPU_PLAYER;
    const win = checkWinner(working);
    working[row][col] = 0;
    if (win?.winner === CPU_PLAYER) {
      return col;
    }
  }

  // Immediate block check
  for (const col of validCols) {
    const row = getAvailableRow(working, col);
    working[row][col] = HUMAN_PLAYER;
    const win = checkWinner(working);
    working[row][col] = 0;
    if (win?.winner === HUMAN_PLAYER) {
      return col;
    }
  }

  return minimax(working, 4, -Infinity, Infinity, true).col;
}
