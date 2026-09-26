import { CTeError } from './CTeError';

/**
 * O CT-e foi enviado, mas nao deu para saber a resposta (conexao caiu, pagina de
 * erro, SOAP Fault...). Ele pode ter sido autorizado: consulte pela chave antes de
 * reemitir, senao o mesmo numero pode virar duplicidade.
 */
export class CTeEnvioIncertoError extends CTeError {
  constructor(
    public readonly chaveAcesso: string,
    cause?: Error,
    message?: string
  ) {
    super(
      message ??
        `Nao foi possivel confirmar o envio do CT-e ${chaveAcesso}: ${cause?.message ?? ''}. ` +
          'Nao reenvie sem antes consultar: use consultarProtocolo(chaveAcesso).',
      cause
    );
    this.name = 'CTeEnvioIncertoError';
  }
}
