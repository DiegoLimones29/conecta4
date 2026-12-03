import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { GameRecord } from '../../common/types';
import { GamesMsService } from './games-ms.service';

@Controller()
export class GamesMsController {
  constructor(private readonly gamesService: GamesMsService) {}

  @MessagePattern('games.create')
  createGame(
    @Payload() payload: { userId: number; mode?: string },
  ): Promise<GameRecord> {
    return this.gamesService.createGame(payload);
  }

  @MessagePattern('games.list_open')
  listOpenGames(): Promise<GameRecord[]> {
    return this.gamesService.listOpenGames();
  }

  @MessagePattern('games.list_mine')
  listMyGames(@Payload() payload: { userId: number }): Promise<GameRecord[]> {
    return this.gamesService.listMyGames(payload.userId);
  }

  @MessagePattern('games.get')
  getGame(@Payload() payload: { gameId: number }): Promise<GameRecord> {
    return this.gamesService.getGame(payload.gameId);
  }

  @MessagePattern('games.join')
  joinGame(
    @Payload() payload: { userId: number; gameId: number },
  ): Promise<GameRecord> {
    return this.gamesService.joinGame(payload);
  }

  @MessagePattern('games.join_by_code')
  joinByCode(
    @Payload() payload: { userId: number; code: string },
  ): Promise<GameRecord> {
    return this.gamesService.joinGame(payload);
  }

  @MessagePattern('games.move')
  makeMove(
    @Payload() payload: { gameId: number; userId: number; col: number },
  ): Promise<GameRecord> {
    return this.gamesService.makeMove(payload);
  }

  @MessagePattern('games.forfeit')
  forfeitGame(
    @Payload() payload: { gameId: number; userId: number },
  ): Promise<GameRecord> {
    return this.gamesService.forfeitGame(payload);
  }
}
