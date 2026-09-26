import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DefaultXmlSigner } from '@brasil-fiscal/core';
import {
  buildEventoCTe,
  buildEvCancCTe,
  buildEvCCeCTe,
  X_COND_USO_CCE
} from '@cte/infra/xml/evento';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { comNamespace } from '@cte/infra/schema/assertValido';
import { certificadoDeTeste } from '../../helpers/assinatura';

const chave = '51260911222333000181570010000001231123456780';
const validador = new XsdSchemaValidator();

describe('eventoCTe', () => {
  it('Id = ID + tpEvento + chave + sequencia com 3 digitos', () => {
    const xml = buildEventoCTe({
      chave,
      tpAmb: '2',
      autor: { cnpj: '11222333000181' },
      tpEvento: '110111',
      nSeqEvento: 1,
      dhEvento: '2026-09-26T12:00:00-03:00',
      detalhe: buildEvCancCTe('151260000000001', 'ERRO NO VALOR DO FRETE')
    });
    assert.equal(
      xml,
      '<eventoCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        `<infEvento Id="ID110111${chave}001"><cOrgao>51</cOrgao><tpAmb>2</tpAmb>` +
        `<CNPJ>11222333000181</CNPJ><chCTe>${chave}</chCTe>` +
        '<dhEvento>2026-09-26T12:00:00-03:00</dhEvento><tpEvento>110111</tpEvento>' +
        '<nSeqEvento>001</nSeqEvento><detEvento versaoEvento="4.00"><evCancCTe>' +
        '<descEvento>Cancelamento</descEvento><nProt>151260000000001</nProt>' +
        '<xJust>ERRO NO VALOR DO FRETE</xJust></evCancCTe></detEvento></infEvento></eventoCTe>'
    );
  });

  it('evento assinado passa no XSD, e os detalhes nos XSDs proprios', async () => {
    const cert = await certificadoDeTeste();
    const detalhe = buildEvCCeCTe([
      { grupo: 'ide', campo: 'natOp', valor: 'TRANSPORTE DE CARGA' },
      { grupo: 'infQ', campo: 'qCarga', valor: '1300.0000', numeroItem: 1 }
    ]);
    const assinado = new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS).sign(
      buildEventoCTe({
        chave,
        tpAmb: '2',
        autor: { cnpj: '11222333000181' },
        tpEvento: '110110',
        nSeqEvento: 2,
        dhEvento: '2026-09-26T12:00:00-03:00',
        detalhe
      }),
      cert
    );

    assert.deepEqual(validador.validate(assinado, 'eventoCTe'), { valid: true, errors: [] });
    assert.deepEqual(validador.validate(comNamespace(detalhe), 'evCCeCTe'), {
      valid: true,
      errors: []
    });
    assert.deepEqual(
      validador.validate(
        comNamespace(buildEvCancCTe('151260000000001', 'ERRO NO VALOR DO FRETE')),
        'evCancCTe'
      ),
      { valid: true, errors: [] }
    );
  });

  it('CC-e leva cada correcao e o texto legal das condicoes de uso', () => {
    const xml = buildEvCCeCTe([{ grupo: 'compl', campo: 'xObs', valor: 'A & B' }]);
    assert.ok(
      xml.startsWith(
        '<evCCeCTe><descEvento>Carta de Correcao</descEvento><infCorrecao>' +
          '<grupoAlterado>compl</grupoAlterado><campoAlterado>xObs</campoAlterado>' +
          '<valorAlterado>A &amp; B</valorAlterado></infCorrecao>'
      ),
      xml
    );
    assert.ok(xml.endsWith(`<xCondUso>${X_COND_USO_CCE}</xCondUso></evCCeCTe>`));
  });
});
