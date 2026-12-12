// @brasil-fiscal/cte — CT-e modelo 57, modal rodoviario, leiaute 4.00

// Fachada
export { CTeCore } from './core/CTeCore';
export type { CTeCoreConfig } from './core/CTeCore';
export type {
  StatusServicoResult,
  TransmitResult,
  ConsultaResult,
  EventoResult,
  DistribuicaoResult,
  DocumentoDistribuidoResult
} from './core/types';

// Entrada
export type * from './domain/entities';
export type { CancelaInput } from './application/use-cases/CancelaCTeUseCase';
export type {
  CartaCorrecaoInput,
  CorrecaoProps
} from './application/use-cases/CartaCorrecaoUseCase';
export type {
  DesacordoInput,
  CancelaDesacordoInput
} from './application/use-cases/DesacordoCTeUseCase';
export type { DistribuicaoInput } from './application/use-cases/DistribuicaoDFeUseCase';

// Erros
export {
  CTeError,
  CTeValidationError,
  CTeSchemaError,
  CTeEnvioIncertoError,
  CTeTimeoutError,
  SefazRejectError,
  CertificateError
} from './shared/errors';
export type { CampoInvalido } from './shared/errors';

// Utilitarios
export { XsdSchemaValidator } from './infra/schema/XsdSchemaValidator';
export type { CTeSchemaDocument } from './infra/schema/XsdSchemaValidator';
export { getAutorizador, getCTeUrl } from './shared/constants/cte-autorizadores';
export type { CTeAmbiente, CTeAutorizador, CTeServico } from './shared/constants/cte-autorizadores';

// Reexports do core
export {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport,
  DFeError
} from '@brasil-fiscal/core';
export type {
  CertificateProvider,
  CertificateData,
  SefazTransport,
  XmlSigner
} from '@brasil-fiscal/core';
