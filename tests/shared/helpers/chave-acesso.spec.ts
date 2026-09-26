import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcMod11 } from '@brasil-fiscal/core';
import { gerarChaveCTe, codigoUF, ufDoCodigo } from '@cte/shared/helpers/chave-acesso';
import { CTeError } from '@cte/shared/errors';

const base = {
  uf: 'MT',
  dataEmissao: new Date(2026, 8, 26, 10, 0, 0),
  documentoEmitente: '11222333000181',
  serie: 1,
  numero: 123,
  tipoEmissao: 1,
  codigoNumerico: '12345678'
};

describe('gerarChaveCTe', () => {
  it('monta os 44 digitos na ordem do leiaute, com modelo 57', () => {
    const r = gerarChaveCTe(base);
    assert.equal(r.chave.length, 44);
    assert.equal(r.chave.slice(0, 2), '51');
    assert.equal(r.chave.slice(2, 6), '2609');
    assert.equal(r.chave.slice(6, 20), '11222333000181');
    assert.equal(r.chave.slice(20, 22), '57');
    assert.equal(r.chave.slice(22, 25), '001');
    assert.equal(r.chave.slice(25, 34), '000000123');
    assert.equal(r.chave.slice(34, 35), '1');
    assert.equal(r.chave.slice(35, 43), '12345678');
    assert.equal(r.cDV, String(calcMod11(r.chave.slice(0, 43))));
    assert.equal(r.cUF, '51');
    assert.equal(r.cCT, '12345678');
  });

  it('completa o CPF do emitente com zeros ate 14 posicoes', () => {
    const r = gerarChaveCTe({ ...base, documentoEmitente: '12345678909' });
    assert.equal(r.chave.slice(6, 20), '00012345678909');
  });

  it('gera cCT de 8 digitos diferente do numero quando nao informado', () => {
    for (let i = 0; i < 20; i++) {
      const r = gerarChaveCTe({ ...base, codigoNumerico: undefined });
      assert.match(r.cCT, /^\d{8}$/);
      assert.notEqual(r.cCT, '00000123');
    }
  });

  it('UF invalida lanca CTeError', () => {
    assert.throws(() => gerarChaveCTe({ ...base, uf: 'XX' }), CTeError);
  });
});

describe('codigoUF / ufDoCodigo', () => {
  it('converte nos dois sentidos', () => {
    assert.equal(codigoUF('mt'), '51');
    assert.equal(ufDoCodigo('51'), 'MT');
  });

  it('codigo inexistente lanca CTeError', () => {
    assert.throws(() => ufDoCodigo('99'), CTeError);
  });
});
