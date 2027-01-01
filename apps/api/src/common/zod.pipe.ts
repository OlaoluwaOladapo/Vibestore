import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { zodFieldErrors } from '@vibestore/shared';
import type { ZodTypeAny } from 'zod';
import { AppError } from './errors';

/**
 * Validates and coerces a request value (body, query or params) with a Zod
 * schema. Invalid input produces a 400 with a `{ field: message }` map.
 */
@Injectable()
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodTypeAny) {}

  transform(value: unknown): unknown {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Please check the highlighted fields.',
        HttpStatus.BAD_REQUEST,
        zodFieldErrors(result.error),
      );
    }
    return result.data;
  }
}

export const zod = (schema: ZodTypeAny) => new ZodPipe(schema);
