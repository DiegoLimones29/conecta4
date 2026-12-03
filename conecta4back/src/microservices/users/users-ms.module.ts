import { Module } from '@nestjs/common';
import { UsersDbService } from './users-db.service';
import { UsersMsController } from './users-ms.controller';
import { UsersMsService } from './users-ms.service';

@Module({
  controllers: [UsersMsController],
  providers: [UsersDbService, UsersMsService],
})
export class UsersMsModule {}
