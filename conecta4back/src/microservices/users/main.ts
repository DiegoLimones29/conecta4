import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { loadLocalEnv } from '../../common/env';
import { UsersMsModule } from './users-ms.module';

async function bootstrap() {
  loadLocalEnv();
  const port = Number(process.env.USERS_MS_PORT ?? 4001);
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    UsersMsModule,
    {
      transport: Transport.TCP,
      options: {
        host: '127.0.0.1',
        port,
      },
    },
  );
  await app.listen();
  Logger.log(`users-ms listening on 127.0.0.1:${port}`, 'UsersMicroservice');
}

void bootstrap();
