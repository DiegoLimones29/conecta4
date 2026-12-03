import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import bcrypt from 'bcryptjs';
import type { UserPublic } from '../../common/types';
import { UsersDbService } from './users-db.service';

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
}

@Injectable()
export class UsersMsService {
  constructor(private readonly db: UsersDbService) {}

  async register(input: {
    name?: string;
    email?: string;
    password?: string;
  }): Promise<UserPublic> {
    const name = (input.name ?? '').trim();
    const email = (input.email ?? '').trim().toLowerCase();
    const password = input.password ?? '';

    if (name.length < 2) {
      throw new RpcException({
        statusCode: 400,
        message: 'El nombre debe tener al menos 2 caracteres',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new RpcException({
        statusCode: 400,
        message: 'El correo electrónico no es válido',
      });
    }

    if (password.length < 6) {
      throw new RpcException({
        statusCode: 400,
        message: 'La contraseña debe tener al menos 6 caracteres',
      });
    }

    const existing = await this.db.query<{ id: number }>(
      'SELECT id FROM users WHERE email = $1',
      [email],
    );
    if (existing.rows.length > 0) {
      throw new RpcException({
        statusCode: 409,
        message: 'Ya existe una cuenta registrada con este correo',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const inserted = await this.db.query<UserRow>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [name, email, passwordHash],
    );

    const user = inserted.rows[0];
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.created_at.toISOString(),
    };
  }

  async validate(input: {
    email?: string;
    password?: string;
  }): Promise<UserPublic> {
    const email = (input.email ?? '').trim().toLowerCase();
    const password = input.password ?? '';

    if (!email || !password) {
      throw new RpcException({
        statusCode: 400,
        message: 'Debes ingresar correo y contraseña',
      });
    }

    const result = await this.db.query<UserRow>(
      'SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1',
      [email],
    );

    if (result.rows.length === 0) {
      throw new RpcException({
        statusCode: 401,
        message: 'Correo o contraseña incorrectos',
      });
    }

    const user = result.rows[0];
    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      throw new RpcException({
        statusCode: 401,
        message: 'Correo o contraseña incorrectos',
      });
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.created_at.toISOString(),
    };
  }

  async findById(id: number): Promise<UserPublic | null> {
    const result = await this.db.query<Omit<UserRow, 'password_hash'>>(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [id],
    );
    if (result.rows.length === 0) {
      return null;
    }
    const user = result.rows[0];
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.created_at.toISOString(),
    };
  }

  async findByIds(ids: number[]): Promise<UserPublic[]> {
    const uniqueIds = Array.from(
      new Set(ids.filter((id) => Number.isInteger(id) && id > 0)),
    );
    if (uniqueIds.length === 0) {
      return [];
    }

    const result = await this.db.query<Omit<UserRow, 'password_hash'>>(
      'SELECT id, name, email, created_at FROM users WHERE id = ANY($1::int[])',
      [uniqueIds],
    );

    return result.rows.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.created_at.toISOString(),
    }));
  }
}
