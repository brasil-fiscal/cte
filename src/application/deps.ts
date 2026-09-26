import type { CertificateProvider, SefazTransport, XmlSigner } from '@brasil-fiscal/core';
import type { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';

export type CTeDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly xmlSigner: XmlSigner;
  readonly schemaValidator: XsdSchemaValidator;
  readonly xmlBuilder: CTeXmlBuilder;
  readonly ambiente: CTeAmbiente;
  /** UF do emitente configurada no CTeCore (usada no status do servico). */
  readonly uf: string;
};

export function tpAmbDe(ambiente: CTeAmbiente): '1' | '2' {
  return ambiente === 'producao' ? '1' : '2';
}
