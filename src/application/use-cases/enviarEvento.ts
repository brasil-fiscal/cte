import { formatDate, isValidCnpj, isValidCpf, SefazRejectError } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { assertValido, comNamespace } from '@cte/infra/schema/assertValido';
import { buildEventoCTe } from '@cte/infra/xml/evento';
import type { TpEvento } from '@cte/infra/xml/evento';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetEventoCTe } from '@cte/infra/sefaz/retornos';
import { montarProcEventoCTe } from '@cte/infra/sefaz/proc';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { ufDoCodigo } from '@cte/shared/helpers/chave-acesso';

/** 135 registrado e vinculado; 134 e 136 registrado com ressalva/sem vinculo. */
const REGISTRADO = new Set(['134', '135', '136']);

export type EventoEnvio = {
  readonly chave: string;
  readonly tpEvento: TpEvento;
  readonly nSeqEvento: number;
  readonly detalhe: string;
  readonly schemaDetalhe: 'evCancCTe' | 'evCCeCTe' | 'evPrestDesacordo' | 'evCancPrestDesacordo';
  /** Padrao: documento do emitente, tirado da chave. No desacordo e o tomador. */
  readonly autor?: DocumentoProps;
};

/**
 * O autor do evento e o emitente, cujo documento esta na chave (posicoes 7 a 20).
 * CPF entra na chave completado com 000 a esquerda.
 */
function autorDaChave(chave: string): DocumentoProps {
  const documento = chave.slice(6, 20);
  const cpf = documento.slice(3);
  if (documento.startsWith('000') && !isValidCnpj(documento) && isValidCpf(cpf)) {
    return { cpf };
  }
  return { cnpj: documento };
}

export async function enviarEvento(deps: CTeDeps, e: EventoEnvio): Promise<EventoResult> {
  const { certificate, transport, xmlSigner, schemaValidator, ambiente } = deps;
  const cUF = e.chave.slice(0, 2);
  const uf = ufDoCodigo(cUF);

  assertValido(schemaValidator, comNamespace(e.detalhe), e.schemaDetalhe);

  const evento = buildEventoCTe({
    chave: e.chave,
    tpAmb: tpAmbDe(ambiente),
    autor: e.autor ?? autorDaChave(e.chave),
    tpEvento: e.tpEvento,
    nSeqEvento: e.nSeqEvento,
    dhEvento: formatDate(new Date()),
    detalhe: e.detalhe
  });

  const cert = await certificate.load();
  const assinado = xmlSigner.sign(evento, cert);
  assertValido(schemaValidator, assinado, 'eventoCTe');

  const resposta = await transport.send({
    url: getCTeUrl(uf, ambiente, 'evento'),
    soapAction: soapAction('CTeRecepcaoEventoV4'),
    xml: buildEnvelope('CTeRecepcaoEventoV4', cUF, assinado),
    pfx: cert.pfx,
    password: cert.password
  });

  const r = parseRetEventoCTe(resposta.xml);
  if (!REGISTRADO.has(r.cStat)) {
    throw new SefazRejectError(r.cStat, r.xMotivo, uf);
  }

  return {
    sucesso: true,
    codigoStatus: r.cStat,
    motivo: r.xMotivo,
    protocolo: r.nProt,
    dataRegistro: r.dhRegEvento ? new Date(r.dhRegEvento) : undefined,
    xmlProtocolado: montarProcEventoCTe(assinado, r.retEventoCTe)
  };
}
