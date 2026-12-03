import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

export function mapRpcErrorToHttp(error: unknown): never {
  if (error instanceof HttpException) {
    throw error;
  }

  const errObj =
    typeof error === 'object' && error !== null
      ? (error as Record<string, unknown>)
      : {};

  const nested =
    typeof errObj.error === 'object' && errObj.error !== null
      ? (errObj.error as Record<string, unknown>)
      : errObj;

  const statusCode =
    typeof nested.statusCode === 'number'
      ? nested.statusCode
      : typeof errObj.status === 'number'
        ? errObj.status
        : 500;

  const message =
    typeof nested.message === 'string'
      ? nested.message
      : typeof errObj.message === 'string'
        ? errObj.message
        : 'Error interno en el microservicio';

  switch (statusCode) {
    case 400:
      throw new BadRequestException(message);
    case 401:
      throw new UnauthorizedException(message);
    case 403:
      throw new ForbiddenException(message);
    case 404:
      throw new NotFoundException(message);
    case 409:
      throw new ConflictException(message);
    default:
      throw new InternalServerErrorException(message);
  }
}
