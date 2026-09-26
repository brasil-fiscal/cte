import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DefaultXmlSigner } from '@brasil-fiscal/core';
import { prepararCTe } from '@cte/application/prepararCTe';
import { buildEventoCTe, buildEvCancCTe } from '@cte/infra/xml/evento';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { cteValido } from '../../fixtures/cte-props';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';
import { digestAssinado, digestC14N } from '../../helpers/c14n';

describe('assinatura confere com a C14N da SEFAZ', () => {
  it('CT-e de exemplo', async () => {
    const { xml } = prepararCTe(cteValido(), await certificadoDeTeste(), depsPreparo());
    assert.equal(digestAssinado(xml), digestC14N(xml, 'infCte'));
  });

  it("CT-e com apostrofo e aspas em textos e atributos (SANTA BARBARA D'OESTE)", async () => {
    const base = cteValido();
    const { xml } = prepararCTe(
      {
        ...base,
        remetente: {
          ...base.remetente,
          nome: `PADARIA D'OESTE "CENTRAL"`,
          endereco: { ...base.remetente.endereco, municipio: "SANTA BARBARA D'OESTE" }
        },
        observacoes: {
          observacao: `ENTREGA "URGENTE" NA D'AVILA`,
          contribuinte: [{ campo: `REF "A" D'X`, texto: 'OK' }]
        }
      },
      await certificadoDeTeste(),
      depsPreparo()
    );
    assert.equal(digestAssinado(xml), digestC14N(xml, 'infCte'));
  });

  it('evento de cancelamento com apostrofo na justificativa', async () => {
    const chave = '51260911222333000181570010000001231123456780';
    const assinado = new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS).sign(
      buildEventoCTe({
        chave,
        tpAmb: '2',
        autor: { cnpj: '11222333000181' },
        tpEvento: '110111',
        nSeqEvento: 1,
        dhEvento: '2026-09-26T12:00:00-03:00',
        detalhe: buildEvCancCTe('151260000000001', `ERRO NO FRETE DE D'OESTE "X"`)
      }),
      await certificadoDeTeste()
    );
    assert.equal(digestAssinado(assinado), digestC14N(assinado, 'infEvento'));
  });
});
