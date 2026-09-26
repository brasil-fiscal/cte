import { CTeError } from './CTeError';

export type CampoInvalido = {
  readonly campo: string;
  readonly mensagem: string;
};

export class CTeValidationError extends CTeError {
  constructor(public readonly campos: CampoInvalido[]) {
    super(
      'Dados do CT-e invalidos: ' + campos.map((c) => `${c.campo} (${c.mensagem})`).join('; ')
    );
    this.name = 'CTeValidationError';
  }
}
