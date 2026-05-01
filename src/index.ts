// Core
export { CTeCore } from './core/CTeCore';
export type { CTeCoreConfig, CTeAmbiente } from './core/CTeCore';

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
