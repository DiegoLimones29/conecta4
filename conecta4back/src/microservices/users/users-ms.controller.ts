import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { UserPublic } from '../../common/types';
import { UsersMsService } from './users-ms.service';

@Controller()
export class UsersMsController {
  constructor(private readonly usersService: UsersMsService) {}

  @MessagePattern('users.register')
  register(
    @Payload() payload: { name?: string; email?: string; password?: string },
  ): Promise<UserPublic> {
    return this.usersService.register(payload);
  }

  @MessagePattern('users.validate')
  validate(
    @Payload() payload: { email?: string; password?: string },
  ): Promise<UserPublic> {
    return this.usersService.validate(payload);
  }

  @MessagePattern('users.find_by_id')
  findById(@Payload() payload: { id: number }): Promise<UserPublic | null> {
    return this.usersService.findById(payload.id);
  }

  @MessagePattern('users.find_by_ids')
  findByIds(@Payload() payload: { ids: number[] }): Promise<UserPublic[]> {
    return this.usersService.findByIds(payload.ids ?? []);
  }
}
