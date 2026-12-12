import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcMod11 } from '@brasil-fiscal/core';
import { prepararCTe } from '@cte/application/prepararCTe';
import type { CTeProps } from '@cte/domain/entities';
import { CTeSchemaError, CTeValidationError } from '@cte/shared/errors';
import { cteValido } from '../fixtures/cte-props';
import { certificadoDeTeste, depsPreparo } from '../helpers/assinatura';

type Variante = [string, (base: CTeProps) => CTeProps];

const variantes: Variante[] = [
  [
    'tomador outros (toma4)',
    (b): CTeProps => ({
      ...b,
      tomador: {
        tipo: 'outros',
        indicadorIE: 9,
        cpf: '12345678909',
        nome: 'PAGADOR TERCEIRO',
        endereco: b.destinatario.endereco
      }
    })
  ],
  [
    'expedidor e recebedor, tomador recebedor',
    (b): CTeProps => ({
      ...b,
      expedidor: b.remetente,
      recebedor: b.destinatario,
      tomador: { tipo: 'recebedor', indicadorIE: 9 }
    })
  ],
  [
    'ICMS 20 com desoneracao',
    (b): CTeProps => ({
      ...b,
      imposto: {
        icms: {
          cst: '20',
          percentualReducao: 20,
          baseCalculo: 1200,
          aliquota: 12,
          valor: 144,
          desoneracao: { valor: 36, codigoBeneficio: 'MT000001' }
        }
      }
    })
  ],
  ['ICMS 40 (grupo ICMS45)', (b): CTeProps => ({ ...b, imposto: { icms: { cst: '40' } } })],
  [
    'ICMS 60',
    (b): CTeProps => ({
      ...b,
      imposto: {
        icms: { cst: '60', baseCalculoSTRetido: 1500, valorSTRetido: 180, aliquotaSTRetido: 12 }
      }
    })
  ],
  [
    'ICMS 90 com reducao e credito',
    (b): CTeProps => ({
      ...b,
      imposto: {
        icms: {
          cst: '90',
          percentualReducao: 10,
          baseCalculo: 1350,
          aliquota: 12,
          valor: 162,
          valorCredito: 5
        }
      }
    })
  ],
  [
    'ICMS OutraUF',
    (b): CTeProps => ({
      ...b,
      imposto: { icms: { cst: 'OutraUF', baseCalculo: 1500, aliquota: 12, valor: 180 } }
    })
  ],
  [
    'Simples Nacional',
    (b): CTeProps => ({ ...b, emitente: { ...b.emitente, crt: 1 }, imposto: { icms: { cst: 'SN' } } })
  ],
  [
    'IBS/CBS',
    (b): CTeProps => ({
      ...b,
      imposto: {
        ...b.imposto,
        ibsCbs: { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 }
      }
    })
  ],
  [
    'partilha com a UF de fim e vTotTrib',
    (b): CTeProps => ({
      ...b,
      imposto: {
        ...b.imposto,
        valorTotalTributos: 300,
        informacoesFisco: 'INFORMACAO AO FISCO',
        partilhaUFFim: {
          baseCalculo: 1500,
          percentualFCP: 2,
          aliquotaInterna: 17,
          aliquotaInterestadual: 12,
          valorFCP: 30,
          valorUFFim: 75,
          valorUFInicio: 0
        }
      }
    })
  ],
  [
    'notas fiscais modelo 01',
    (b): CTeProps => ({
      ...b,
      documentos: {
        tipo: 'nf',
        itens: [
          {
            modelo: '01',
            serie: '1',
            numero: '555',
            dataEmissao: new Date(2026, 8, 20),
            baseCalculo: 100,
            valorICMS: 12,
            baseCalculoST: 0,
            valorST: 0,
            valorProdutos: 100,
            valorNota: 100,
            cfop: '5102',
            peso: 10.5
          }
        ]
      }
    })
  ],
  [
    'outros documentos',
    (b): CTeProps => ({
      ...b,
      documentos: {
        tipo: 'outros',
        itens: [{ tipo: '99', descricao: 'DECLARACAO DE CONTEUDO', numero: '42', valor: 300 }]
      }
    })
  ],
  [
    'observacoes, autXML e responsavel tecnico com CSRT',
    (b): CTeProps => ({
      ...b,
      observacoes: {
        observacao: 'ENTREGAR PELA MANHA',
        contribuinte: [{ campo: 'PEDIDO', texto: '123' }],
        fisco: [{ campo: 'LEI', texto: 'ART 1' }]
      },
      autorizadosXml: [{ cnpj: '11222333000181' }, { cpf: '12345678909' }],
      responsavelTecnico: {
        cnpj: '11222333000181',
        contato: 'FULANO DE TAL',
        email: 'dev@example.com',
        telefone: '6533334444',
        idCSRT: '001',
        csrt: 'SEGREDO'
      }
    })
  ],
  [
    'emitente com CPF',
    (b): CTeProps => ({ ...b, emitente: { ...b.emitente, cnpj: undefined, cpf: '12345678909' } })
  ],
  [
    'textos com &, acento e espacos nas pontas',
    (b): CTeProps => ({
      ...b,
      remetente: { ...b.remetente, nome: '  Transportes & Cia São João  ' },
      observacoes: { observacao: ' Frágil & urgente ' }
    })
  ]
];

describe('prepararCTe', () => {
  it('CT-e de exemplo passa no XSD, com infCTeSupl entre infCte e Signature', async () => {
    const cert = await certificadoDeTeste();
    const r = prepararCTe(cteValido(), cert, depsPreparo());

    assert.match(r.chave, /^51\d{42}$/);
    assert.equal(r.uf, 'MT');
    assert.ok(
      r.xml.includes(
        '</infCte><infCTeSupl><qrCodCTe>https://homologacao.sefaz.mt.gov.br/cte/qrcode' +
          `?chCTe=${r.chave}&amp;tpAmb=2</qrCodCTe></infCTeSupl><Signature`
      ),
      r.xml.slice(-1500)
    );
  });

  for (const [nome, variar] of variantes) {
    it(`passa no XSD: ${nome}`, async () => {
      const cert = await certificadoDeTeste();
      const r = prepararCTe(variar(cteValido()), cert, depsPreparo());
      assert.ok(r.xml.includes('<Signature'));
    });
  }

  it('emitente com CPF vai para a chave completado com zeros e sai como <CPF>', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    const r = prepararCTe(
      { ...base, emitente: { ...base.emitente, cnpj: undefined, cpf: '12345678909' } },
      cert,
      depsPreparo()
    );
    assert.equal(r.chave.slice(6, 20), '00012345678909');
    assert.ok(r.xml.includes('<emit><CPF>12345678909</CPF>'));
  });

  it('texto fora do Latin-1 (emoji) vira CTeSchemaError antes de ir a SEFAZ', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    assert.throws(
      () =>
        prepararCTe(
          { ...base, remetente: { ...base.remetente, nome: 'LOJA 🚚 EXPRESSA' } },
          cert,
          depsPreparo()
        ),
      CTeSchemaError
    );
  });

  it('entrada invalida vira CTeValidationError antes de assinar', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    assert.throws(
      () =>
        prepararCTe(
          { ...base, identificacao: { ...base.identificacao, cfop: '9999' } },
          cert,
          depsPreparo()
        ),
      CTeValidationError
    );
  });
});

describe('prepararCTe em servidor UTC', () => {
  it('mes da chave (AAMM) segue o dhEmi em -03:00, nao o fuso da maquina', async () => {
    const tzOriginal = process.env.TZ;
    process.env.TZ = 'UTC';
    try {
      const cert = await certificadoDeTeste();
      const base = cteValido();
      const r = prepararCTe(
        {
          ...base,
          identificacao: { ...base.identificacao, dataEmissao: new Date('2026-10-01T01:30:00Z') }
        },
        cert,
        depsPreparo()
      );
      assert.ok(r.xml.includes('<dhEmi>2026-09-30T22:30:00-03:00</dhEmi>'), 'dhEmi em -03:00');
      assert.equal(r.chave.slice(2, 6), '2609');
    } finally {
      if (tzOriginal === undefined) delete process.env.TZ;
      else process.env.TZ = tzOriginal;
    }
  });
});

describe('CNPJ alfanumerico fora do emitente', () => {
  it('remetente com CNPJ alfanumerico e NF-e de emitente alfanumerico passam no XSD', async () => {
    const base = cteValido();
    const r = prepararCTe(
      {
        ...base,
        remetente: { ...base.remetente, cnpj: '12ABC34501DE35' },
        autorizadosXml: [{ cnpj: '12ABC34501DE35' }],
        documentos: {
          tipo: 'nfe',
          itens: [{ chave: '512609' + '12ABC34501DE35' + '550010000012341123456780' }]
        }
      },
      await certificadoDeTeste(),
      depsPreparo()
    );
    assert.ok(r.xml.includes('<rem><CNPJ>12ABC34501DE35</CNPJ>'));
  });
});

describe('CNPJ alfanumerico no emitente', () => {
  it('entra na chave, o DV usa ASCII - 48 e o CT-e assinado passa no XSD', async () => {
    const base = cteValido();
    const r = prepararCTe(
      { ...base, emitente: { ...base.emitente, cnpj: '12ABC34501DE35' } },
      await certificadoDeTeste(),
      depsPreparo()
    );
    assert.equal(r.chave.slice(6, 20), '12ABC34501DE35');
    assert.equal(r.chave.slice(-1), String(calcMod11(r.chave.slice(0, 43))));
    assert.ok(r.xml.includes(`Id="CTe${r.chave}"`));
    assert.ok(r.xml.includes('<emit><CNPJ>12ABC34501DE35</CNPJ>'));
  });
});
