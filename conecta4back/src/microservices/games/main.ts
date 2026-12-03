import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { loadLocalEnv } from '../../common/env';
import { GamesMsModule } from './games-ms.module';

async function bootstrap() {
  loadLocalEnv();
  const port = Number(process.env.GAMES_MS_PORT ?? 4002);
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    GamesMsModule,
    {
      transport: Transport.TCP,
      options: {
        host: '127.0.0.1',
        port,
      },
    },
  );
  await app.listen();
  Logger.log(`games-ms listening on 127.0.0.1:${port}`, 'GamesMicroservice');
}

void bootstrap();
