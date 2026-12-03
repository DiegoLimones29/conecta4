import {
  checkWinner,
  chooseBestCpuCol,
  createEmptyBoard,
  getAvailableRow,
  isBoardFull,
} from './microservices/games/connect4-logic';

describe('Connect 4 logic', () => {
  it('creates an empty 6x7 board and drops pieces to the bottom row', () => {
    const board = createEmptyBoard();
    expect(board).toHaveLength(6);
    expect(board[0]).toHaveLength(7);

    const r1 = getAvailableRow(board, 3);
    expect(r1).toBe(5);
    board[r1][3] = 1;

    const r2 = getAvailableRow(board, 3);
    expect(r2).toBe(4);
    board[r2][3] = 2;

    expect(getAvailableRow(board, -1)).toBe(-1);
    expect(getAvailableRow(board, 7)).toBe(-1);
  });

  it('detects horizontal, vertical, and diagonal wins', () => {
    const horiz = createEmptyBoard();
    horiz[5][1] = 1;
    horiz[5][2] = 1;
    horiz[5][3] = 1;
    horiz[5][4] = 1;
    expect(checkWinner(horiz)?.winner).toBe(1);
    expect(checkWinner(horiz)?.winningCells).toHaveLength(4);

    const vert = createEmptyBoard();
    vert[2][0] = 2;
    vert[3][0] = 2;
    vert[4][0] = 2;
    vert[5][0] = 2;
    expect(checkWinner(vert)?.winner).toBe(2);

    const diag = createEmptyBoard();
    diag[5][0] = 1;
    diag[4][1] = 1;
    diag[3][2] = 1;
    diag[2][3] = 1;
    expect(checkWinner(diag)?.winner).toBe(1);
  });

  it('detects a full board draw', () => {
    const board = createEmptyBoard();
    expect(isBoardFull(board)).toBe(false);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        board[r][c] = ((r + c) % 2) + 1;
      }
    }
    expect(isBoardFull(board)).toBe(true);
  });

  it('CPU takes an immediate winning move or blocks an immediate opponent win', () => {
    const winBoard = createEmptyBoard();
    winBoard[5][0] = 2;
    winBoard[5][1] = 2;
    winBoard[5][2] = 2;
    expect(chooseBestCpuCol(winBoard)).toBe(3);

    const blockBoard = createEmptyBoard();
    blockBoard[5][1] = 2;
    blockBoard[5][2] = 1;
    blockBoard[5][3] = 1;
    blockBoard[5][4] = 1;
    expect(chooseBestCpuCol(blockBoard)).toBe(5);
  });
});
