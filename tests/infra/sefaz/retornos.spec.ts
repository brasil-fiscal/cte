import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRetCTe,
  parseRetConsSitCTe,
  parseRetConsStatServCTe,
  parseRetEventoCTe
} from '@cte/infra/sefaz/retornos';
import { CTeError } from '@cte/shared/errors';
import {
  respostaSoap,
  retCTeAutorizado,
  retCTeRejeitado,
  retConsStatServ,
  retConsSit,
  retEvento
} from '../../fixtures/retornos';

const chave = '51260911222333000181570010000001231123456780';

describe('parseRetCTe', () => {
  it('autorizado: le o protCTe', () => {
    const r = parseRetCTe(respostaSoap(retCTeAutorizado(chave)));
    assert.equal(r.cStat, '100');
    assert.equal(r.nProt, '151260000000001');
    assert.equal(r.chCTe, chave);
    assert.equal(r.dhRecbto, '2026-09-26T11:00:05-03:00');
    assert.ok(r.protCTe?.startsWith('<protCTe versao="4.00">'));
  });

  it('rejeitado sem protCTe: le o cStat da raiz', () => {
    const r = parseRetCTe(respostaSoap(retCTeRejeitado('539', 'Rejeicao: Duplicidade')));
    assert.equal(r.cStat, '539');
    assert.equal(r.xMotivo, 'Rejeicao: Duplicidade');
    assert.equal(r.protCTe, undefined);
  });

  it('funciona com outros prefixos de envelope e de elemento', () => {
    const corpo =
      '<ns2:retCTe xmlns:ns2="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
      '<ns2:tpAmb>2</ns2:tpAmb><ns2:cStat>539</ns2:cStat>' +
      '<ns2:xMotivo>Rejeicao: Duplicidade</ns2:xMotivo></ns2:retCTe>';
    for (const prefixo of ['env', 'soapenv', 'soap12']) {
      const r = parseRetCTe(respostaSoap(corpo, prefixo));
      assert.equal(r.cStat, '539', prefixo);
      assert.equal(r.xMotivo, 'Rejeicao: Duplicidade', prefixo);
    }
  });

  it('resposta sem retCTe lanca CTeError com o inicio da resposta', () => {
    assert.throws(() => parseRetCTe('<html>Service Unavailable</html>'), CTeError);
  });
});

describe('outros retornos', () => {
  it('status do servico', () => {
    const r = parseRetConsStatServCTe(respostaSoap(retConsStatServ()));
    assert.deepEqual(r, { cStat: '107', xMotivo: 'Servico em Operacao', tMed: '1', xObs: undefined });
  });

  it('consulta de CT-e autorizado', () => {
    const r = parseRetConsSitCTe(respostaSoap(retConsSit(chave)));
    assert.equal(r.cStat, '100');
    assert.equal(r.nProt, '151260000000001');
    assert.ok(r.protCTe);
    assert.deepEqual(r.eventos, []);
  });

  it('consulta de CT-e inexistente', () => {
    const r = parseRetConsSitCTe(respostaSoap(retConsSit(chave, '217', 'Rejeicao: CT-e nao consta')));
    assert.equal(r.cStat, '217');
    assert.equal(r.protCTe, undefined);
  });

  it('retorno de evento', () => {
    const r = parseRetEventoCTe(respostaSoap(retEvento(chave)));
    assert.equal(r.cStat, '135');
    assert.equal(r.nProt, '151260000000002');
    assert.equal(r.dhRegEvento, '2026-09-26T12:00:00-03:00');
    assert.ok(r.retEventoCTe.startsWith('<retEventoCTe'));
  });
});
