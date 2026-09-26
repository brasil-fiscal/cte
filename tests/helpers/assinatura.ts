import { A1CertificateProvider, DefaultXmlSigner } from '@brasil-fiscal/core';
import type { CertificateData } from '@brasil-fiscal/core';
import { generateTestCertificate } from './generate-test-certificate';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import type { PrepararDeps } from '@cte/application/prepararCTe';

let certificado: Promise<CertificateData> | undefined;

/** Certificado autoassinado gerado uma vez por execucao (openssl). */
export function certificadoDeTeste(): Promise<CertificateData> {
  if (!certificado) {
    const { pfx, password } = generateTestCertificate({ cn: 'TRANSPORTADORA TESTE:11222333000181' });
    certificado = new A1CertificateProvider(pfx, password).load();
  }
  return certificado;
}

export function depsPreparo(): PrepararDeps {
  return {
    xmlBuilder: new CTeXmlBuilder(),
    xmlSigner: new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
    schemaValidator: new XsdSchemaValidator(),
    ambiente: 'homologacao'
  };
}
