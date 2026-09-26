import { DefaultXmlSigner } from '@brasil-fiscal/core';
import type { SefazTransport } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { certificadoDeTeste } from './assinatura';

export function depsDeTeste(
  transport: SefazTransport,
  ambiente: CTeAmbiente = 'homologacao'
): CTeDeps {
  return {
    certificate: { load: certificadoDeTeste },
    transport,
    xmlSigner: new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
    schemaValidator: new XsdSchemaValidator(),
    xmlBuilder: new CTeXmlBuilder(),
    ambiente,
    uf: 'MT'
  };
}
