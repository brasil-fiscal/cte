import { DFeError } from '@brasil-fiscal/core';

export class CTeError extends DFeError {
  constructor(message: string, cause?: Error) {
    super(message, cause);
    this.name = 'CTeError';
  }
}
