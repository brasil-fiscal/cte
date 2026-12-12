import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SefazRejectError } from '@brasil-fiscal/core';
import { DesacordoCTeUseCase } from '@cte/application/use-cases/DesacordoCTeUseCase';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retEvento } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

/** Emitente 11222333000181 (MT); tomador e outra empresa. */
const chave = '51260911222333000181570010000001231123456780';
const tomador = { cnpj: '11444777000161' };
const entrada = {
  chaveAcesso: chave,
  tomador,
  observacao: '  MERCADORIA ENTREGUE AVARIADA NO DESTINO  '
};

describe('DesacordoCTeUseCase.registrar', () => {
  it('envia o evento 610110 com o tomador como autor e devolve o procEventoCTe', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '610110')));
    const r = await new DesacordoCTeUseCase(depsDeTeste(transport)).registrar(entrada);

    assert.equal(r.sucesso, true);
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
    assert.ok(evento.includes(`Id="ID610110${chave}001"`), 'Id do evento');
    assert.ok(evento.includes('<cOrgao>51</cOrgao>'), 'cOrgao = UF da chave');
    assert.ok(evento.includes('<tpAmb>2</tpAmb><CNPJ>11444777000161</CNPJ>'), 'autor = tomador');
    assert.ok(
      evento.includes(
        '<evPrestDesacordo><descEvento>Prestacao do Servico em Desacordo</descEvento>' +
          '<indDesacordoOper>1</indDesacordoOper>' +
          '<xObs>MERCADORIA ENTREGUE AVARIADA NO DESTINO</xObs></evPrestDesacordo>'
      ),
      'detalhe no leiaute do XSD, observacao aparada'
    );
    assert.ok(evento.includes('<Signature'), 'evento assinado');
  });

  it('tomador pessoa fisica sai como <CPF>', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '610110')));
    await new DesacordoCTeUseCase(depsDeTeste(transport)).registrar({
      ...entrada,
      tomador: { cpf: '12345678909' }
    });
    assert.ok(
      dadosDoEnvelope(transport.enviados[0]).includes('<tpAmb>2</tpAmb><CPF>12345678909</CPF>')
    );
  });

  it('observacao curta, tomador sem documento ou com os dois nao chegam a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '610110')));
    const uc = new DesacordoCTeUseCase(depsDeTeste(transport));
    const casos = [
      { entrada: { ...entrada, observacao: 'CURTA' }, campo: 'observacao' },
      { entrada: { ...entrada, tomador: {} }, campo: 'tomador' },
      {
        entrada: { ...entrada, tomador: { cnpj: '11444777000161', cpf: '12345678909' } },
        campo: 'tomador'
      },
      { entrada: { ...entrada, tomador: { cnpj: '11444777000199' } }, campo: 'tomador.cnpj' },
      { entrada: { ...entrada, chaveAcesso: '123' }, campo: 'chaveAcesso' }
    ];
    for (const c of casos) {
      await assert.rejects(
        uc.registrar(c.entrada),
        (err: unknown) => err instanceof CTeValidationError && err.campos[0].campo === c.campo,
        c.campo
      );
    }
    assert.equal(transport.enviados.length, 0);
  });

  it('rejeicao lanca SefazRejectError', async () => {
    const transport = transportFake(
      respostaSoap(retEvento(chave, '610110', '631', 'Rejeicao: Duplicidade de evento'))
    );
    await assert.rejects(
      new DesacordoCTeUseCase(depsDeTeste(transport)).registrar(entrada),
      (err: unknown) => err instanceof SefazRejectError && err.cStat === '631'
    );
  });
});

describe('DesacordoCTeUseCase.cancelar', () => {
  it('envia o evento 610111 com o protocolo do desacordo', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '610111')));
    const r = await new DesacordoCTeUseCase(depsDeTeste(transport)).cancelar({
      chaveAcesso: chave,
      tomador,
      protocoloDesacordo: '151260000000002'
    });
    assert.equal(r.sucesso, true);

    const evento = dadosDoEnvelope(transport.enviados[0]);
    assert.ok(evento.includes(`Id="ID610111${chave}001"`));
    assert.ok(
      evento.includes(
        '<evCancPrestDesacordo><descEvento>Cancelamento Prestacao do Servico em Desacordo' +
          '</descEvento><nProtEvPrestDes>151260000000002</nProtEvPrestDes></evCancPrestDesacordo>'
      )
    );
  });

  it('protocolo com tamanho errado nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '610111')));
    await assert.rejects(
      new DesacordoCTeUseCase(depsDeTeste(transport)).cancelar({
        chaveAcesso: chave,
        tomador,
        protocoloDesacordo: '123'
      }),
      (err: unknown) =>
        err instanceof CTeValidationError && err.campos[0].campo === 'protocoloDesacordo'
    );
    assert.equal(transport.enviados.length, 0);
  });
});
