import { Module } from '@nestjs/common';
import { GamesDbService } from './games-db.service';
import { GamesMsController } from './games-ms.controller';
import { GamesMsService } from './games-ms.service';

@Module({
  controllers: [GamesMsController],
  providers: [GamesDbService, GamesMsService],
})
export class GamesMsModule {}
