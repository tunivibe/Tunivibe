import { BadRequestException } from '@nestjs/common';
import { signInSchema } from '@tunivibe/schemas';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  it('returns the checked value', () => {
    expect(new ZodValidationPipe(signInSchema).transform({ email: ' A@B.TN ', password: 'p' })).toEqual({
      email: 'a@b.tn',
      password: 'p',
    });
  });

  it('turns invalid input into a 400', () => {
    expect(() => new ZodValidationPipe(signInSchema).transform({ email: 'x' })).toThrow(BadRequestException);
  });
});
