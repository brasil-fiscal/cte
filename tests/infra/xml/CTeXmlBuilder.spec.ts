import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { CTeBuildContext } from '@cte/infra/xml/context';
import { cteValido } from '../../fixtures/cte-props';

const ctx: CTeBuildContext = {
  chave: '51260911222333000181570010000001231123456780',
  cUF: '51',
  cCT: '12345678',
  cDV: '0',
  tpAmb: '2',
  dhEmi: '2026-09-26T11:00:00-03:00'
};

describe('CTeXmlBuilder', () => {
  it('embrulha o infCte com namespace, versao e Id', () => {
    const xml = new CTeXmlBuilder().build(cteValido(), ctx);
    assert.ok(
      xml.startsWith(
        '<CTe xmlns="http://www.portalfiscal.inf.br/cte">' +
          `<infCte versao="4.00" Id="CTe${ctx.chave}"><ide>`
      ),
      xml.slice(0, 200)
    );
    assert.ok(xml.endsWith('</infCte></CTe>'));
  });

  it('grupos na ordem do leiaute', () => {
    const base = cteValido();
    const xml = new CTeXmlBuilder().build(
      {
        ...base,
        observacoes: { observacao: 'OBS' },
        expedidor: base.remetente,
        recebedor: base.destinatario,
        autorizadosXml: [{ cnpj: '11222333000181' }],
        responsavelTecnico: {
          cnpj: '11222333000181',
          contato: 'FULANO',
          email: 'dev@example.com',
          telefone: '6533334444'
        }
      },
      ctx
    );
    const ordem = [
      '<ide>',
      '<compl>',
      '<emit>',
      '<rem>',
      '<exped>',
      '<receb>',
      '<dest>',
      '<vPrest>',
      '<imp>',
      '<infCTeNorm>',
      '<autXML>',
      '<infRespTec>'
    ].map((t) => xml.indexOf(t));
    assert.ok(ordem.every((pos) => pos >= 0), `algum grupo faltou: ${ordem}`);
    assert.deepEqual(
      ordem,
      [...ordem].sort((a, b) => a - b)
    );
  });
});
