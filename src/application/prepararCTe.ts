import { formatDate } from '@brasil-fiscal/core';
import type { CertificateData, XmlSigner } from '@brasil-fiscal/core';
import { validarCTe } from '@cte/domain/schemas/cte-schema';
import type { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { assertValido, comNamespace } from '@cte/infra/schema/assertValido';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import { gerarChaveCTe } from '@cte/shared/helpers/chave-acesso';
import { buildQrCodeUrl, inserirInfCTeSupl } from '@cte/shared/helpers/qrcode';

export type PrepararDeps = {
  readonly xmlBuilder: CTeXmlBuilder;
  readonly xmlSigner: XmlSigner;
  readonly schemaValidator: XsdSchemaValidator;
  readonly ambiente: CTeAmbiente;
};

export type CTePreparado = {
  readonly chave: string;
  /** UF do emitente: define o autorizador. */
  readonly uf: string;
  /** <CTe> assinado, com infCTeSupl, validado no XSD. */
  readonly xml: string;
};

/**
 * Valida a entrada, calcula a chave, monta o XML, assina, insere o QR Code e
 * confere no XSD. Nada aqui fala com a SEFAZ.
 */
export function prepararCTe(
  input: unknown,
  cert: CertificateData,
  deps: PrepararDeps
): CTePreparado {
  const cte = validarCTe(input);
  const id = cte.identificacao;
  const uf = cte.emitente.endereco.uf;
  const dataEmissao = id.dataEmissao ?? new Date();
  const tpAmb = deps.ambiente === 'producao' ? '1' : '2';

  const dhEmi = formatDate(dataEmissao);
  // A chave usa o ano/mes do dhEmi (-03:00), nao o fuso da maquina: num servidor
  // UTC, as 22h do ultimo dia do mes o relogio local ja esta no mes seguinte.
  const mesDoDhEmi = new Date(Number(dhEmi.slice(0, 4)), Number(dhEmi.slice(5, 7)) - 1, 15);

  const { chave, cUF, cCT, cDV } = gerarChaveCTe({
    uf,
    dataEmissao: mesDoDhEmi,
    documentoEmitente: (cte.emitente.cnpj ?? cte.emitente.cpf) as string,
    serie: id.serie,
    numero: id.numero,
    tipoEmissao: 1,
    codigoNumerico: id.codigoNumerico
  });

  const xml = deps.xmlBuilder.build(cte, {
    chave,
    cUF,
    cCT,
    cDV,
    tpAmb,
    dhEmi
  });

  const assinado = deps.xmlSigner.sign(xml, cert);
  const qrCode = buildQrCodeUrl(getCTeUrl(uf, deps.ambiente, 'qrCode'), chave, tpAmb);
  const final = inserirInfCTeSupl(assinado, qrCode);

  assertValido(deps.schemaValidator, final, 'cte');
  const rodo = final.match(/<rodo>[\s\S]*?<\/rodo>/);
  if (rodo) {
    assertValido(deps.schemaValidator, comNamespace(rodo[0]), 'rodo');
  }

  return { chave, uf, xml: final };
}
