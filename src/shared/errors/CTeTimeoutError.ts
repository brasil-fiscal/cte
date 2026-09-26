import { CTeEnvioIncertoError } from './CTeEnvioIncertoError';

/**
 * O envio passou do tempo limite. O CT-e pode ter sido autorizado mesmo assim:
 * quem chama deve consultar pela chave antes de reemitir, para nao gerar duplicidade.
 */
export class CTeTimeoutError extends CTeEnvioIncertoError {
  constructor(chaveAcesso: string, cause?: Error) {
    super(
      chaveAcesso,
      cause,
      `Timeout ao enviar o CT-e ${chaveAcesso}. Nao reenvie sem antes consultar: ` +
        'use consultarProtocolo(chaveAcesso) para saber se ele foi autorizado.'
    );
    this.name = 'CTeTimeoutError';
  }
}
