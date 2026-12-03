export interface UserPublic {
  id: number;
  name: string;
  email: string;
  createdAt?: string;
}

export type GameMode = 'cpu' | 'pvp';
export type GameStatus = 'waiting' | 'playing' | 'finished';

export interface GameRecord {
  id: number;
  code: string;
  mode: GameMode;
  status: GameStatus;
  board: number[][];
  currentTurn: 1 | 2;
  player1Id: number;
  player2Id: number | null;
  winner: 0 | 1 | 2 | null;
  winningCells: [number, number][] | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface GameView extends GameRecord {
  player1Name: string;
  player2Name: string | null;
}

export interface JwtPayload {
  sub: number;
  email: string;
  name: string;
}

export interface RpcErrorPayload {
  statusCode: number;
  message: string;
}
