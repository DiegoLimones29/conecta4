import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class GamesDbService implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.PG_HOST ?? '127.0.0.1',
      port: Number(process.env.PG_PORT ?? 5432),
      user: process.env.PG_USER ?? 'diegolimones',
      password: process.env.PG_PASSWORD || undefined,
      database: process.env.GAMES_DB_NAME ?? 'conecta4_games_db',
    });
  }

  async onModuleInit(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS games (
        id SERIAL PRIMARY KEY,
        code VARCHAR(10) UNIQUE NOT NULL,
        mode VARCHAR(10) NOT NULL CHECK (mode IN ('cpu', 'pvp')),
        status VARCHAR(20) NOT NULL CHECK (status IN ('waiting', 'playing', 'finished')),
        board JSONB NOT NULL,
        current_turn SMALLINT NOT NULL DEFAULT 1,
        player1_id INTEGER NOT NULL,
        player2_id INTEGER NULL,
        winner SMALLINT NULL,
        winning_cells JSONB NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS moves (
        id SERIAL PRIMARY KEY,
        game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        player_slot SMALLINT NOT NULL CHECK (player_slot IN (1, 2)),
        col SMALLINT NOT NULL CHECK (col BETWEEN 0 AND 6),
        row SMALLINT NOT NULL CHECK (row BETWEEN 0 AND 5),
        move_number INTEGER NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
      CREATE INDEX IF NOT EXISTS idx_moves_game_id ON moves(game_id);
    `);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async withTransaction<T>(
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
