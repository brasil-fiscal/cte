import type { ValidationError } from '@brasil-fiscal/core';
import { CTeError } from './CTeError';

export class CTeSchemaError extends CTeError {
  constructor(
    public readonly documento: string,
    public readonly erros: ValidationError[]
  ) {
    super(
      `XML de ${documento} nao passou no XSD: ` +
        erros.map((e) => `${e.field}: ${e.message}`).join('; ')
    );
    this.name = 'CTeSchemaError';
  }
}
