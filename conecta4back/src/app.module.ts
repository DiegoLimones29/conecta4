import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AppController } from './app.controller';
import { AuthJwtService } from './gateway/auth-jwt.service';
import { AuthController } from './gateway/auth.controller';
import { GamesController } from './gateway/games.controller';
import { JwtAuthGuard } from './gateway/jwt-auth.guard';
import { LongPollService } from './gateway/long-poll.service';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'USERS_SERVICE',
        transport: Transport.TCP,
        options: {
          host: process.env.USERS_MS_HOST ?? '127.0.0.1',
          port: Number(process.env.USERS_MS_PORT ?? 4001),
        },
      },
      {
        name: 'GAMES_SERVICE',
        transport: Transport.TCP,
        options: {
          host: process.env.GAMES_MS_HOST ?? '127.0.0.1',
          port: Number(process.env.GAMES_MS_PORT ?? 4002),
        },
      },
    ]),
  ],
  controllers: [AppController, AuthController, GamesController],
  providers: [AuthJwtService, JwtAuthGuard, LongPollService],
})
export class AppModule {}
