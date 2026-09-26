import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { prepararCTe } from '@cte/application/prepararCTe';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { cteValido } from '../../fixtures/cte-props';
import { protCTe, respostaSoap, retCTeAutorizado, retEvento } from '../../fixtures/retornos';
import { parseRetCTe } from '@cte/infra/sefaz/retornos';
import { CancelaCTeUseCase } from '@cte/application/use-cases/CancelaCTeUseCase';
import { transportFake } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';

describe('montarCteProc', () => {
  it('junta CTe assinado e protCTe num cteProc valido no XSD', async () => {
    const cert = await certificadoDeTeste();
    const { chave, xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const digVal = xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];

    const proc = montarCteProc(xml, protCTe(chave, digVal));

    assert.ok(
      proc.startsWith(
        '<?xml version="1.0" encoding="UTF-8"?>' +
          '<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><CTe'
      )
    );
    assert.deepEqual(new XsdSchemaValidator().validate(proc, 'cteProc'), {
      valid: true,
      errors: []
    });
  });
});

function comPrefixo(xml: string): string {
  return xml.replace(/<(\/?)(\w)/g, '<$1ns2:$2').replace(/ xmlns="[^"]*"/g, '');
}

describe('proc com retorno prefixado (xmlns:ns2 declarado no pai)', () => {
  it('cteProc continua valido no XSD', async () => {
    const cert = await certificadoDeTeste();
    const { chave, xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const digVal = xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];
    const corpo = comPrefixo(retCTeAutorizado(chave, digVal)).replace(
      '<ns2:retCTe',
      '<ns2:retCTe xmlns:ns2="http://www.portalfiscal.inf.br/cte"'
    );
    const r = parseRetCTe(respostaSoap(corpo, 'env'));
    assert.equal(r.cStat, '100');
    const proc = montarCteProc(xml, r.protCTe ?? '');
    assert.deepEqual(new XsdSchemaValidator().validate(proc, 'cteProc'), {
      valid: true,
      errors: []
    });
  });

  it('procEventoCTe continua valido no XSD', async () => {
    const chave = '51260911222333000181570010000001231123456780';
    const corpo = `<ns2:wrap xmlns:ns2="http://www.portalfiscal.inf.br/cte">${comPrefixo(
      retEvento(chave)
    )}</ns2:wrap>`;
    const transport = transportFake(respostaSoap(corpo));
    const r = await new CancelaCTeUseCase(depsDeTeste(transport)).execute({
      chaveAcesso: chave,
      protocolo: '151260000000001',
      justificativa: 'ERRO NO VALOR DO FRETE'
    });
    assert.deepEqual(new XsdSchemaValidator().validate(r.xmlProtocolado, 'procEventoCTe'), {
      valid: true,
      errors: []
    });
  });
});
