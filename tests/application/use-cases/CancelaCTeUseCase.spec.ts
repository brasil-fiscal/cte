import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SefazRejectError } from '@brasil-fiscal/core';
import { CancelaCTeUseCase } from '@cte/application/use-cases/CancelaCTeUseCase';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retEvento } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const chave = '51260911222333000181570010000001231123456780';
const entrada = {
  chaveAcesso: chave,
  protocolo: '151260000000001',
  justificativa: '  ERRO NO VALOR DO FRETE  '
};

describe('CancelaCTeUseCase', () => {
  it('registra o cancelamento e devolve o procEventoCTe', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    const r = await new CancelaCTeUseCase(depsDeTeste(transport)).execute(entrada);

    assert.equal(r.sucesso, true);
    assert.equal(r.codigoStatus, '135');
    assert.equal(r.protocolo, '151260000000002');
    assert.deepEqual(new XsdSchemaValidator().validate(r.xmlProtocolado, 'procEventoCTe'), {
      valid: true,
      errors: []
    });

    const req = transport.enviados[0];
    assert.equal(
      req.url,
      'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4'
    );
    const evento = dadosDoEnvelope(req);
    assert.ok(evento.includes('<CNPJ>11222333000181</CNPJ>'), 'autor = CNPJ da chave');
    assert.ok(evento.includes('<xJust>ERRO NO VALOR DO FRETE</xJust>'), 'justificativa aparada');
    assert.ok(evento.includes('<Signature'), 'evento assinado');
  });

  it('justificativa curta nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute({ ...entrada, justificativa: 'ERRO' }),
      (err: unknown) =>
        err instanceof CTeValidationError && err.campos[0].campo === 'justificativa'
    );
    assert.equal(transport.enviados.length, 0);
  });

  it('protocolo com tamanho errado nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute({ ...entrada, protocolo: '123' }),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });

  it('rejeicao do evento lanca SefazRejectError', async () => {
    const transport = transportFake(
      respostaSoap(retEvento(chave, '110111', '220', 'Rejeicao: CT-e autorizado ha mais de 7 dias'))
    );
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute(entrada),
      (err: unknown) => err instanceof SefazRejectError && err.cStat === '220'
    );
  });

  it('emitente com CPF: o autor do evento sai como <CPF>, tirado da chave', async () => {
    const chaveCpf = '51260900012345678909570010000001231123456780';
    const transport = transportFake(respostaSoap(retEvento(chaveCpf)));
    await new CancelaCTeUseCase(depsDeTeste(transport)).execute({ ...entrada, chaveAcesso: chaveCpf });
    const evento = dadosDoEnvelope(transport.enviados[0]);
    assert.ok(evento.includes('<tpAmb>2</tpAmb><CPF>12345678909</CPF>'), evento.slice(0, 300));
  });
});
