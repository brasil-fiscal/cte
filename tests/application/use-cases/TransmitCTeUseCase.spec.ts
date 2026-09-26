import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { DFeError, SefazRejectError } from '@brasil-fiscal/core';
import type { SefazRequest } from '@brasil-fiscal/core';
import { TransmitCTeUseCase } from '@cte/application/use-cases/TransmitCTeUseCase';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { CTeEnvioIncertoError, CTeTimeoutError, CTeValidationError } from '@cte/shared/errors';
import { cteValido } from '../../fixtures/cte-props';
import { respostaSoap, retCTeAutorizado, retCTeRejeitado } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

function cteEnviado(req: SefazRequest): string {
  return gunzipSync(Buffer.from(dadosDoEnvelope(req), 'base64')).toString('utf-8');
}

/** Responde "autorizado" com a chave e o digest do CT-e que chegou. */
function autorizaOQueChegar(req: SefazRequest): string {
  const cte = cteEnviado(req);
  const chave = cte.match(/Id="CTe(\d{44})"/)?.[1] ?? '';
  const digVal = cte.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];
  return respostaSoap(retCTeAutorizado(chave, digVal));
}

describe('TransmitCTeUseCase', () => {
  it('envia o CT-e compactado e devolve o cteProc', async () => {
    const transport = transportFake(autorizaOQueChegar);
    const r = await new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido());

    assert.equal(r.autorizada, true);
    assert.equal(r.codigoStatus, '100');
    assert.equal(r.protocolo, '151260000000001');
    assert.match(r.chaveAcesso, /^51\d{42}$/);
    assert.deepEqual(r.dataAutorizacao, new Date('2026-09-26T11:00:05-03:00'));
    assert.deepEqual(new XsdSchemaValidator().validate(r.xmlProtocolado, 'cteProc'), {
      valid: true,
      errors: []
    });

    const req = transport.enviados[0];
    assert.equal(
      req.url,
      'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4'
    );
    assert.equal(
      req.soapAction,
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoSincV4/cteRecepcao'
    );
    assert.ok(req.xml.includes('<cUF>51</cUF><versaoDados>4.00</versaoDados>'));
    assert.ok(cteEnviado(req).startsWith('<CTe xmlns="http://www.portalfiscal.inf.br/cte">'));
  });

  it('rejeicao lanca SefazRejectError com cStat e motivo', async () => {
    const transport = transportFake(respostaSoap(retCTeRejeitado('539', 'Rejeicao: Duplicidade')));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) =>
        err instanceof SefazRejectError && err.cStat === '539' && err.uf === 'MT'
    );
  });

  it('timeout vira CTeTimeoutError com a chave, para consultar antes de reenviar', async () => {
    const transport = transportFake(new DFeError('Timeout ao comunicar com SEFAZ'));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) => err instanceof CTeTimeoutError && /^51\d{42}$/.test(err.chaveAcesso)
    );
  });

  it('queda de conexao depois do envio preserva a chave para consultar', async () => {
    const transport = transportFake(new DFeError('Erro ao ler resposta da SEFAZ: socket hang up'));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) =>
        err instanceof CTeEnvioIncertoError &&
        !(err instanceof CTeTimeoutError) &&
        /^51\d{42}$/.test(err.chaveAcesso) &&
        err.cause instanceof DFeError
    );
  });

  it('resposta que nao e retCTe (pagina de erro, SOAP Fault) preserva a chave', async () => {
    const transport = transportFake('<html>502 Bad Gateway</html>');
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) => err instanceof CTeEnvioIncertoError && /^51\d{42}$/.test(err.chaveAcesso)
    );
  });

  it('timeout tambem e envio incerto', async () => {
    const transport = transportFake(new DFeError('Timeout ao comunicar com SEFAZ'));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      CTeEnvioIncertoError
    );
  });

  it('entrada invalida nao chega a SEFAZ', async () => {
    const transport = transportFake(autorizaOQueChegar);
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(
        cteValido({ rodoviario: { rntrc: 'ABC' } })
      ),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });
});
