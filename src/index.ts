// Core
export { CTeCore } from './core/CTeCore';
export type {
  CTeCoreConfig,
  CTeAmbiente,
  RegistrarDesacordoInput,
  CancelarDesacordoInput,
  EventoCTeResult,
  StatusServicoResult,
  ConsultarCTeResult,
  DistribuicaoResult,
  DFeDocument,
  DacteData
} from './core/CTeCore';

// Use cases (uso direto, sem passar pelo CTeCore)
export { StatusServicoUseCase } from './application/use-cases/StatusServicoUseCase';
export { ConsultarCTeUseCase } from './application/use-cases/ConsultarCTeUseCase';
export { DesacordoCTeUseCase } from './application/use-cases/DesacordoCTeUseCase';
export { DistribuicaoDFeUseCase } from './application/use-cases/DistribuicaoDFeUseCase';
export { GerarDacteUseCase } from './application/use-cases/GerarDacteUseCase';

// Erros
export { CTeError } from './shared/errors/CTeError';

// Domain entities
export { CTe } from './domain/entities/CTe';
export type { CTeProps, CTeIdentificacao } from './domain/entities/CTe';
export type { EmitenteProps } from './domain/entities/Emitente';
export type { RemetenteProps } from './domain/entities/Remetente';
export type { DestinatarioProps } from './domain/entities/Destinatario';
export type { CargaProps, QuantidadeCargaProps } from './domain/entities/Carga';

// Re-export core utilities
export {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport,
  DFeError,
  CertificateError,
  SefazRejectError
} from '@brasil-fiscal/core';
export type {
  CertificateProvider,
  CertificateData,
  SefazTransport,
  XmlSigner
} from '@brasil-fiscal/core';
