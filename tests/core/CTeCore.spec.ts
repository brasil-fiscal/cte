import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SefazRequest } from '@brasil-fiscal/core';
import { gunzipSync } from 'node:zlib';
import { CTeCore } from '@cte/core/CTeCore';
import { CTeError } from '@cte/shared/errors';
import { cteValido } from '../fixtures/cte-props';
import {
  respostaSoap,
  retConsStatServ,
  retCTeAutorizado,
  retEvento
} from '../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../helpers/transport-fake';
import { certificadoDeTeste } from '../helpers/assinatura';

/** Responde conforme o servico chamado, como faria a SEFAZ de MT em homologacao. */
function sefazFake(req: SefazRequest): string {
  if (req.url.endsWith('CTeStatusServicoV4')) return respostaSoap(retConsStatServ());
  if (req.url.endsWith('CTeRecepcaoSincV4')) {
    const cte = gunzipSync(Buffer.from(dadosDoEnvelope(req), 'base64')).toString('utf-8');
    const chave = cte.match(/Id="CTe(\d{44})"/)?.[1] ?? '';
    return respostaSoap(retCTeAutorizado(chave, cte.match(/<DigestValue>([^<]+)/)?.[1]));
  }
  if (req.url.endsWith('CTeRecepcaoEventoV4')) {
    const chave = dadosDoEnvelope(req).match(/<chCTe>(\d{44})<\/chCTe>/)?.[1] ?? '';
    return respostaSoap(retEvento(chave));
  }
  throw new Error(`servico inesperado: ${req.url}`);
}

function criarCore(): CTeCore {
  return CTeCore.create({
    pfx: Buffer.alloc(0),
    senha: '',
    ambiente: 'homologacao',
    uf: 'mt',
    certificate: { load: certificadoDeTeste },
    transport: transportFake(sefazFake)
  });
}

describe('CTeCore', () => {
  it('fluxo completo: status, emissao, cancelamento e DACTE', async () => {
    const cte = criarCore();

    const status = await cte.statusServico();
    assert.equal(status.online, true);

    const emitido = await cte.transmitir(cteValido());
    assert.equal(emitido.autorizada, true);

    const cancelado = await cte.cancelar({
      chaveAcesso: emitido.chaveAcesso,
      protocolo: emitido.protocolo,
      justificativa: 'FRETE EMITIDO EM DUPLICIDADE'
    });
    assert.equal(cancelado.codigoStatus, '135');

    const pdf = await cte.dacte(emitido.xmlProtocolado);
    assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  });

  it('UF sem autorizador falha ja na criacao', () => {
    assert.throws(
      () => CTeCore.create({ pfx: Buffer.alloc(0), senha: '', ambiente: 'homologacao', uf: 'XX' }),
      CTeError
    );
  });
});
