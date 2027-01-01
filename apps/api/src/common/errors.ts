import { HttpException, HttpStatus } from '@nestjs/common';

/** Domain error with a stable machine-readable code and safe details. */
export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super({ code, message, details }, status);
  }
}

export const badRequest = (code: string, message: string, details?: unknown) =>
  new AppError(code, message, HttpStatus.BAD_REQUEST, details);

export const unauthorized = (message = 'Please sign in to continue.') =>
  new AppError('UNAUTHORIZED', message, HttpStatus.UNAUTHORIZED);

export const forbidden = (message = 'You do not have permission to perform this action.') =>
  new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN);

export const notFound = (entity = 'Resource') =>
  new AppError('NOT_FOUND', `${entity} was not found.`, HttpStatus.NOT_FOUND);

export const conflict = (code: string, message: string, details?: unknown) =>
  new AppError(code, message, HttpStatus.CONFLICT, details);

export const tooManyRequests = (message = 'Too many attempts. Please wait and try again.') =>
  new AppError('RATE_LIMITED', message, HttpStatus.TOO_MANY_REQUESTS);

export const serviceUnavailable = (message = 'This service is temporarily unavailable.') =>
  new AppError('UNAVAILABLE', message, HttpStatus.SERVICE_UNAVAILABLE);
