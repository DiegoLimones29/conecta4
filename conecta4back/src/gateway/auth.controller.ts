import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { mapRpcErrorToHttp } from '../common/rpc-error.util';
import type { UserPublic } from '../common/types';
import { AuthJwtService } from './auth-jwt.service';
import type { AuthenticatedRequest } from './jwt-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject('USERS_SERVICE') private readonly usersClient: ClientProxy,
    private readonly jwtService: AuthJwtService,
  ) {}

  @Post('register')
  async register(
    @Body() body: { name?: string; email?: string; password?: string },
  ) {
    try {
      const user = await firstValueFrom(
        this.usersClient.send<UserPublic>('users.register', body ?? {}),
      );
      const token = this.jwtService.signUser(user);
      return { token, user };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() body: { email?: string; password?: string }) {
    try {
      const user = await firstValueFrom(
        this.usersClient.send<UserPublic>('users.validate', body ?? {}),
      );
      const token = this.jwtService.signUser(user);
      return { token, user };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@Req() req: AuthenticatedRequest) {
    try {
      const user = await firstValueFrom(
        this.usersClient.send<UserPublic | null>('users.find_by_id', {
          id: req.user.sub,
        }),
      );
      if (!user) {
        throw new NotFoundException('Usuario no encontrado');
      }
      return { user };
    } catch (error) {
      mapRpcErrorToHttp(error);
    }
  }
}
