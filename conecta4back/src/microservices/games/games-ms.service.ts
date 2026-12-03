import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { randomBytes } from 'node:crypto';
import type {
  GameMode,
  GameRecord,
  GameStatus,
} from '../../common/types';
import {
  checkWinner,
  chooseBestCpuCol,
  cloneBoard,
  createEmptyBoard,
  getAvailableRow,
  isBoardFull,
} from './connect4-logic';
import { GamesDbService } from './games-db.service';

interface GameRow {
  id: number;
  code: string;
  mode: GameMode;
  status: GameStatus;
  board: number[][];
  current_turn: number;
  player1_id: number;
  player2_id: number | null;
  winner: number | null;
  winning_cells: [number, number][] | null;
  version: number;
  created_at: Date;
  updated_at: Date;
}

function mapGameRow(row: GameRow): GameRecord {
  return {
    id: row.id,
    code: row.code,
    mode: row.mode,
    status: row.status,
    board: row.board,
    currentTurn: row.current_turn as 1 | 2,
    player1Id: row.player1_id,
    player2Id: row.player2_id,
    winner: row.winner as 0 | 1 | 2 | null,
    winningCells: row.winning_cells,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

@Injectable()
export class GamesMsService {
  constructor(private readonly db: GamesDbService) {}

  async createGame(input: {
    userId: number;
    mode?: string;
  }): Promise<GameRecord> {
    const mode = input.mode;
    if (mode !== 'cpu' && mode !== 'pvp') {
      throw new RpcException({
        statusCode: 400,
        message: 'Modo de juego inválido (usa "cpu" o "pvp")',
      });
    }

    const board = createEmptyBoard();
    const status: GameStatus = mode === 'cpu' ? 'playing' : 'waiting';

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      try {
        const result = await this.db.query<GameRow>(
          `INSERT INTO games (code, mode, status, board, current_turn, player1_id, player2_id, version)
           VALUES ($1, $2, $3, $4::jsonb, 1, $5, NULL, 1)
           RETURNING *`,
          [code, mode, status, JSON.stringify(board), input.userId],
        );
        return mapGameRow(result.rows[0]);
      } catch (err) {
        const pgErr = err as { code?: string };
        if (pgErr.code !== '23505' || attempt === 4) {
          throw err;
        }
      }
    }

    throw new RpcException({
      statusCode: 500,
      message: 'No se pudo generar código de sala',
    });
  }

  async listOpenGames(): Promise<GameRecord[]> {
    const result = await this.db.query<GameRow>(
      `SELECT * FROM games
       WHERE mode = 'pvp' AND status = 'waiting'
       ORDER BY created_at DESC
       LIMIT 30`,
    );
    return result.rows.map(mapGameRow);
  }

  async listMyGames(userId: number): Promise<GameRecord[]> {
    const result = await this.db.query<GameRow>(
      `(
         SELECT * FROM games
         WHERE (player1_id = $1 OR player2_id = $1)
           AND status IN ('waiting', 'playing')
         ORDER BY updated_at DESC
       )
       UNION ALL
       (
         SELECT * FROM games
         WHERE (player1_id = $1 OR player2_id = $1)
           AND status = 'finished'
         ORDER BY updated_at DESC
         LIMIT 10
       )`,
      [userId],
    );
    return result.rows.map(mapGameRow);
  }

  async getGame(gameId: number): Promise<GameRecord> {
    if (!Number.isInteger(gameId) || gameId <= 0) {
      throw new RpcException({
        statusCode: 400,
        message: 'ID de partida inválido',
      });
    }

    const result = await this.db.query<GameRow>(
      'SELECT * FROM games WHERE id = $1',
      [gameId],
    );
    if (result.rows.length === 0) {
      throw new RpcException({
        statusCode: 404,
        message: 'Partida no encontrada',
      });
    }
    return mapGameRow(result.rows[0]);
  }

  async joinGame(input: {
    userId: number;
    gameId?: number;
    code?: string;
  }): Promise<GameRecord> {
    return this.db.withTransaction(async (client) => {
      let queryResult;
      if (typeof input.gameId === 'number') {
        queryResult = await client.query<GameRow>(
          'SELECT * FROM games WHERE id = $1 FOR UPDATE',
          [input.gameId],
        );
      } else {
        const normalizedCode = (input.code ?? '').trim().toUpperCase();
        if (!normalizedCode) {
          throw new RpcException({
            statusCode: 400,
            message: 'Debes indicar el código de la sala',
          });
        }
        queryResult = await client.query<GameRow>(
          'SELECT * FROM games WHERE code = $1 FOR UPDATE',
          [normalizedCode],
        );
      }

      if (queryResult.rows.length === 0) {
        throw new RpcException({
          statusCode: 404,
          message: 'Partida no encontrada',
        });
      }

      const game = queryResult.rows[0];
      if (game.mode !== 'pvp') {
        throw new RpcException({
          statusCode: 400,
          message: 'Solo puedes unirte a partidas contra otro jugador',
        });
      }

      if (game.player1_id === input.userId || game.player2_id === input.userId) {
        return mapGameRow(game);
      }

      if (game.status !== 'waiting' || game.player2_id !== null) {
        throw new RpcException({
          statusCode: 409,
          message: 'La partida ya está llena o finalizada',
        });
      }

      const updated = await client.query<GameRow>(
        `UPDATE games
         SET player2_id = $1,
             status = 'playing',
             version = version + 1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [input.userId, game.id],
      );

      return mapGameRow(updated.rows[0]);
    });
  }

  async makeMove(input: {
    gameId: number;
    userId: number;
    col: number;
  }): Promise<GameRecord> {
    if (!Number.isInteger(input.col) || input.col < 0 || input.col > 6) {
      throw new RpcException({
        statusCode: 400,
        message: 'Columna inválida (debe estar entre 0 y 6)',
      });
    }

    return this.db.withTransaction(async (client) => {
      const gameResult = await client.query<GameRow>(
        'SELECT * FROM games WHERE id = $1 FOR UPDATE',
        [input.gameId],
      );

      if (gameResult.rows.length === 0) {
        throw new RpcException({
          statusCode: 404,
          message: 'Partida no encontrada',
        });
      }

      const game = gameResult.rows[0];
      if (game.status !== 'playing') {
        throw new RpcException({
          statusCode: 400,
          message: 'La partida no está en curso',
        });
      }

      let playerSlot: 1 | 2 | null = null;
      if (game.player1_id === input.userId) {
        playerSlot = 1;
      } else if (game.player2_id === input.userId) {
        playerSlot = 2;
      }

      if (playerSlot === null) {
        throw new RpcException({
          statusCode: 403,
          message: 'No formas parte de esta partida',
        });
      }

      if (game.current_turn !== playerSlot) {
        throw new RpcException({
          statusCode: 400,
          message: 'No es tu turno',
        });
      }

      const board = cloneBoard(game.board);
      const row = getAvailableRow(board, input.col);
      if (row === -1) {
        throw new RpcException({
          statusCode: 400,
          message: 'Esa columna está llena',
        });
      }

      const countResult = await client.query<{ count: string }>(
        'SELECT COUNT(*) AS count FROM moves WHERE game_id = $1',
        [game.id],
      );
      let moveNumber = Number(countResult.rows[0].count);

      // Apply human player move
      board[row][input.col] = playerSlot;
      moveNumber += 1;
      await client.query(
        `INSERT INTO moves (game_id, player_slot, col, row, move_number)
         VALUES ($1, $2, $3, $4, $5)`,
        [game.id, playerSlot, input.col, row, moveNumber],
      );

      let nextStatus: GameStatus = 'playing';
      let nextTurn: 1 | 2 = playerSlot === 1 ? 2 : 1;
      let winner: number | null = null;
      let winningCells: [number, number][] | null = null;

      const humanWin = checkWinner(board);
      if (humanWin) {
        nextStatus = 'finished';
        winner = humanWin.winner;
        winningCells = humanWin.winningCells;
      } else if (isBoardFull(board)) {
        nextStatus = 'finished';
        winner = 0;
      } else if (game.mode === 'cpu') {
        const cpuCol = chooseBestCpuCol(board);
        if (cpuCol !== -1) {
          const cpuRow = getAvailableRow(board, cpuCol);
          if (cpuRow !== -1) {
            board[cpuRow][cpuCol] = 2;
            moveNumber += 1;
            await client.query(
              `INSERT INTO moves (game_id, player_slot, col, row, move_number)
               VALUES ($1, 2, $2, $3, $4)`,
              [game.id, cpuCol, cpuRow, moveNumber],
            );

            const cpuWin = checkWinner(board);
            if (cpuWin) {
              nextStatus = 'finished';
              winner = cpuWin.winner;
              winningCells = cpuWin.winningCells;
            } else if (isBoardFull(board)) {
              nextStatus = 'finished';
              winner = 0;
            } else {
              nextTurn = 1;
            }
          }
        }
      }

      const updated = await client.query<GameRow>(
        `UPDATE games
         SET board = $1::jsonb,
             current_turn = $2,
             status = $3,
             winner = $4,
             winning_cells = $5::jsonb,
             version = version + 1,
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [
          JSON.stringify(board),
          nextTurn,
          nextStatus,
          winner,
          winningCells ? JSON.stringify(winningCells) : null,
          game.id,
        ],
      );

      return mapGameRow(updated.rows[0]);
    });
  }

  async forfeitGame(input: {
    gameId: number;
    userId: number;
  }): Promise<GameRecord> {
    return this.db.withTransaction(async (client) => {
      const gameResult = await client.query<GameRow>(
        'SELECT * FROM games WHERE id = $1 FOR UPDATE',
        [input.gameId],
      );

      if (gameResult.rows.length === 0) {
        throw new RpcException({
          statusCode: 404,
          message: 'Partida no encontrada',
        });
      }

      const game = gameResult.rows[0];
      if (game.status === 'finished') {
        return mapGameRow(game);
      }

      let playerSlot: 1 | 2 | null = null;
      if (game.player1_id === input.userId) {
        playerSlot = 1;
      } else if (game.player2_id === input.userId) {
        playerSlot = 2;
      }

      if (playerSlot === null) {
        throw new RpcException({
          statusCode: 403,
          message: 'No formas parte de esta partida',
        });
      }

      const winner =
        game.status === 'waiting' ? null : playerSlot === 1 ? 2 : 1;

      const updated = await client.query<GameRow>(
        `UPDATE games
         SET status = 'finished',
             winner = $1,
             version = version + 1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [winner, game.id],
      );

      return mapGameRow(updated.rows[0]);
    });
  }
}
