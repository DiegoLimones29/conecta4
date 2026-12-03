import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { mapRpcErrorToHttp } from '../common/rpc-error.util';
import type { GameRecord, GameView, UserPublic } from '../common/types';
import type { AuthenticatedRequest } from './jwt-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { LongPollService } from './long-poll.service';

@UseGuards(JwtAuthGuard)
@Controller('games')
export class GamesController {
  constructor(
    @Inject('GAMES_SERVICE') private readonly gamesClient: ClientProxy,
    @Inject('USERS_SERVICE') private readonly usersClient: ClientProxy,
    private readonly longPoll: LongPollService,
  ) {}

  private async enrichGames(games: GameRecord[]): Promise<GameView[]> {
    if (games.length === 0) {
      return [];
    }

    const userIds = Array.from(
      new Set(
        games
          .flatMap((g) => [g.player1Id, g.player2Id])
          .filter((id): id is number => typeof id === 'number' && id > 0),
      ),
    );

    let users: UserPublic[] = [];
    if (userIds.length > 0) {
      users = await firstValueFrom(
        this.usersClient.send<UserPublic[]>('users.find_by_ids', {
          ids: userIds,
        }),
      );
    }

    const namesById = new Map(users.map((u) => [u.id, u.name]));

    return games.map((game) => ({
      ...game,
      player1Name: namesById.get(game.player1Id) ?? `Jugador #${game.player1Id}`,
      player2Name:
        game.mode === 'cpu'
          ? 'Máquina'
          : game.player2Id
            ? (namesById.get(game.player2Id) ?? `Jugador #${game.player2Id}`)
            : null,
    }));
  }

  private async enrichGame(game: GameRecord): Promise<GameView> {
    const [enriched] = await this.enrichGames([game]);
    return enriched;
  }

  private async fetchLobby(userId: number) {
    const [openGames, myGames] = await Promise.all([
      firstValueFrom(
        this.gamesClient.send<GameRecord[]>('games.list_open', {}),
      ),
      firstValueFrom(
        this.gamesClient.send<GameRecord[]>('games.list_mine', { userId }),
      ),
    ]);

    const [enrichedOpen, enrichedMine] = await Promise.all([
      this.enrichGames(openGames),
      this.enrichGames(myGames),
    ]);

    return {
      lobbyVersion: this.longPoll.getLobbyVersion(),
      openGames: enrichedOpen,
      myGames: enrichedMine,
    };
  }

  @Post()
  async createGame(
    @Req() req: AuthenticatedRequest,
    @Body() body: { mode?: string },
  ) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.create', {
          userId: req.user.sub,
          mode: body?.mode,
        }),
      );
      if (game.mode === 'pvp') {
        this.longPoll.notifyLobby();
      }
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  // Static routes MUST appear before parameterized ':id' routes
  @Get('lobby')
  async getLobby(@Req() req: AuthenticatedRequest) {
    try {
      return await this.fetchLobby(req.user.sub);
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @Get('lobby/poll')
  async pollLobby(
    @Req() req: AuthenticatedRequest,
    @Query('sinceVersion') sinceVersionRaw?: string,
  ) {
    const sinceVersion = Number(sinceVersionRaw ?? 0);
    const controller = new AbortController();
    const onClose = () => controller.abort();
    req.on('close', onClose);

    try {
      const changed = await this.longPoll.waitForLobbyUpdate(
        Number.isFinite(sinceVersion) ? sinceVersion : 0,
        controller.signal,
        25000,
      );

      if (!changed) {
        return {
          changed: false,
          lobbyVersion: this.longPoll.getLobbyVersion(),
        };
      }

      const lobby = await this.fetchLobby(req.user.sub);
      return {
        changed: true,
        ...lobby,
      };
    } catch (error) {
      mapRpcErrorToHttp(error);
    } finally {
      req.off('close', onClose);
    }
  }

  @Post('join-by-code')
  async joinByCode(
    @Req() req: AuthenticatedRequest,
    @Body() body: { code?: string },
  ) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.join_by_code', {
          userId: req.user.sub,
          code: body?.code ?? '',
        }),
      );
      this.longPoll.notifyGame(game.id);
      this.longPoll.notifyLobby();
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @Get(':id/poll')
  async pollGame(
    @Param('id', ParseIntPipe) id: number,
    @Query('sinceVersion') sinceVersionRaw: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const sinceVersion = Number(sinceVersionRaw ?? 0);
    const controller = new AbortController();
    const onClose = () => controller.abort();
    req.on('close', onClose);

    try {
      const current = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.get', { gameId: id }),
      );

      if (
        current.version > (Number.isFinite(sinceVersion) ? sinceVersion : 0)
      ) {
        return {
          changed: true,
          game: await this.enrichGame(current),
        };
      }

      if (current.status === 'finished') {
        return {
          changed: false,
          version: current.version,
        };
      }

      const changed = await this.longPoll.waitForGameUpdate(
        id,
        controller.signal,
        25000,
      );

      if (!changed) {
        return {
          changed: false,
          version: current.version,
        };
      }

      const updated = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.get', { gameId: id }),
      );
      return {
        changed: true,
        game: await this.enrichGame(updated),
      };
    } catch (error) {
      mapRpcErrorToHttp(error);
    } finally {
      req.off('close', onClose);
    }
  }

  @Get(':id')
  async getGame(@Param('id', ParseIntPipe) id: number) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.get', { gameId: id }),
      );
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @Post(':id/join')
  async joinGame(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.join', {
          userId: req.user.sub,
          gameId: id,
        }),
      );
      this.longPoll.notifyGame(game.id);
      this.longPoll.notifyLobby();
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @Post(':id/move')
  async makeMove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() body: { col?: number },
  ) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.move', {
          gameId: id,
          userId: req.user.sub,
          col: Number(body?.col),
        }),
      );
      this.longPoll.notifyGame(game.id);
      if (game.status === 'finished' && game.mode === 'pvp') {
        this.longPoll.notifyLobby();
      }
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @Post(':id/forfeit')
  async forfeitGame(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    try {
      const game = await firstValueFrom(
        this.gamesClient.send<GameRecord>('games.forfeit', {
          gameId: id,
          userId: req.user.sub,
        }),
      );
      this.longPoll.notifyGame(game.id);
      this.longPoll.notifyLobby();
      return { game: await this.enrichGame(game) };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }
}
