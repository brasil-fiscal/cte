import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildVPrest } from '@cte/infra/xml/builders/prestacao';
import { buildICMS, buildImp, buildIbsCbs } from '@cte/infra/xml/builders/imposto';
import { buildInfCTeNorm } from '@cte/infra/xml/builders/normal';
import { buildAutXML, buildInfRespTec } from '@cte/infra/xml/builders/extras';
import { cteValido, CHAVE_NFE_EXEMPLO } from '../../fixtures/cte-props';

describe('buildVPrest', () => {
  it('valor total, a receber e componentes com 2 casas', () => {
    assert.equal(
      buildVPrest(cteValido().prestacao),
      '<vPrest><vTPrest>1500.00</vTPrest><vRec>1500.00</vRec>' +
        '<Comp><xNome>FRETE PESO</xNome><vComp>1400.00</vComp></Comp>' +
        '<Comp><xNome>PEDAGIO</xNome><vComp>100.00</vComp></Comp></vPrest>'
    );
  });
});

describe('buildICMS', () => {
  it('00', () => {
    assert.equal(
      buildICMS({ cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 }),
      '<ICMS00><CST>00</CST><vBC>1500.00</vBC><pICMS>12.00</pICMS><vICMS>180.00</vICMS></ICMS00>'
    );
  });

  it('20 com desoneracao', () => {
    assert.equal(
      buildICMS({
        cst: '20',
        percentualReducao: 20,
        baseCalculo: 1200,
        aliquota: 12,
        valor: 144,
        desoneracao: { valor: 36, codigoBeneficio: 'MT000001' }
      }),
      '<ICMS20><CST>20</CST><pRedBC>20.00</pRedBC><vBC>1200.00</vBC><pICMS>12.00</pICMS>' +
        '<vICMS>144.00</vICMS><vICMSDeson>36.00</vICMSDeson><cBenef>MT000001</cBenef></ICMS20>'
    );
  });

  it('40, 41 e 51 vao no grupo ICMS45', () => {
    for (const cst of ['40', '41', '51'] as const) {
      assert.equal(buildICMS({ cst }), `<ICMS45><CST>${cst}</CST></ICMS45>`);
    }
  });

  it('60 com credito', () => {
    assert.equal(
      buildICMS({
        cst: '60',
        baseCalculoSTRetido: 1000,
        valorSTRetido: 120,
        aliquotaSTRetido: 12,
        valorCredito: 10
      }),
      '<ICMS60><CST>60</CST><vBCSTRet>1000.00</vBCSTRet><vICMSSTRet>120.00</vICMSSTRet>' +
        '<pICMSSTRet>12.00</pICMSSTRet><vCred>10.00</vCred></ICMS60>'
    );
  });

  it('90 sem reducao', () => {
    assert.equal(
      buildICMS({ cst: '90', baseCalculo: 100, aliquota: 7, valor: 7 }),
      '<ICMS90><CST>90</CST><vBC>100.00</vBC><pICMS>7.00</pICMS><vICMS>7.00</vICMS></ICMS90>'
    );
  });

  it('OutraUF usa CST 90 e as tags com sufixo OutraUF', () => {
    assert.equal(
      buildICMS({ cst: 'OutraUF', baseCalculo: 100, aliquota: 12, valor: 12 }),
      '<ICMSOutraUF><CST>90</CST><vBCOutraUF>100.00</vBCOutraUF>' +
        '<pICMSOutraUF>12.00</pICMSOutraUF><vICMSOutraUF>12.00</vICMSOutraUF></ICMSOutraUF>'
    );
  });

  it('Simples Nacional', () => {
    assert.equal(buildICMS({ cst: 'SN' }), '<ICMSSN><CST>90</CST><indSN>1</indSN></ICMSSN>');
  });
});

describe('buildIbsCbs e buildImp', () => {
  it('calcula IBS/CBS sobre o valor da prestacao e soma o vTotDFe', () => {
    const ibs = buildIbsCbs(
      { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 },
      1500
    );
    assert.equal(ibs.vIBS, 1.5);
    assert.equal(ibs.vCBS, 13.5);
    assert.equal(
      ibs.xml,
      '<IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>1500.00</vBC>' +
        '<gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>1.50</vIBSUF></gIBSUF>' +
        '<gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>' +
        '<vIBS>1.50</vIBS><gCBS><pCBS>0.9000</pCBS><vCBS>13.50</vCBS></gCBS></gIBSCBS></IBSCBS>'
    );

    const imp = buildImp(
      {
        icms: { cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 },
        ibsCbs: { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 }
      },
      1500
    );
    assert.ok(imp.endsWith('</IBSCBS><vTotDFe>1515.00</vTotDFe></imp>'), imp);
  });

  it('sem IBS/CBS nao sai vTotDFe', () => {
    const imp = buildImp(cteValido().imposto, 1500);
    assert.ok(!imp.includes('vTotDFe'), imp);
  });

  it('vTotTrib, infAdFisco e ICMSUFFim na ordem do leiaute', () => {
    const imp = buildImp(
      {
        icms: { cst: '00', baseCalculo: 100, aliquota: 12, valor: 12 },
        valorTotalTributos: 30,
        informacoesFisco: 'OBS FISCO',
        partilhaUFFim: {
          baseCalculo: 100,
          percentualFCP: 2,
          aliquotaInterna: 17,
          aliquotaInterestadual: 12,
          valorFCP: 2,
          valorUFFim: 5,
          valorUFInicio: 0
        }
      },
      100
    );
    assert.ok(
      imp.includes(
        '</ICMS><vTotTrib>30.00</vTotTrib><infAdFisco>OBS FISCO</infAdFisco><ICMSUFFim>' +
          '<vBCUFFim>100.00</vBCUFFim><pFCPUFFim>2.00</pFCPUFFim><pICMSUFFim>17.00</pICMSUFFim>' +
          '<pICMSInter>12.00</pICMSInter><vFCPUFFim>2.00</vFCPUFFim><vICMSUFFim>5.00</vICMSUFFim>' +
          '<vICMSUFIni>0.00</vICMSUFIni></ICMSUFFim></imp>'
      ),
      imp
    );
  });
});

describe('buildInfCTeNorm', () => {
  it('carga, NF-e transportada e modal rodoviario', () => {
    assert.equal(
      buildInfCTeNorm(cteValido()),
      '<infCTeNorm><infCarga><vCarga>25000.00</vCarga><proPred>ELETRONICOS</proPred>' +
        '<infQ><cUnid>01</cUnid><tpMed>PESO BRUTO</tpMed><qCarga>1250.5000</qCarga></infQ>' +
        `</infCarga><infDoc><infNFe><chave>${CHAVE_NFE_EXEMPLO}</chave></infNFe></infDoc>` +
        '<infModal versaoModal="4.00"><rodo><RNTRC>12345678</RNTRC></rodo></infModal>' +
        '</infCTeNorm>'
    );
  });

  it('nota fiscal modelo 01', () => {
    const xml = buildInfCTeNorm(
      cteValido({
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
    );
    assert.ok(
      xml.includes(
        '<infDoc><infNF><mod>01</mod><serie>1</serie><nDoc>555</nDoc><dEmi>2026-09-20</dEmi>' +
          '<vBC>100.00</vBC><vICMS>12.00</vICMS><vBCST>0.00</vBCST><vST>0.00</vST>' +
          '<vProd>100.00</vProd><vNF>100.00</vNF><nCFOP>5102</nCFOP><nPeso>10.500</nPeso>' +
          '</infNF></infDoc>'
      ),
      xml
    );
  });

  it('outros documentos', () => {
    const xml = buildInfCTeNorm(
      cteValido({
        documentos: {
          tipo: 'outros',
          itens: [{ tipo: '99', descricao: 'DECLARACAO DE CONTEUDO', numero: '42', valor: 300 }]
        }
      })
    );
    assert.ok(
      xml.includes(
        '<infDoc><infOutros><tpDoc>99</tpDoc><descOutros>DECLARACAO DE CONTEUDO</descOutros>' +
          '<nDoc>42</nDoc><vDocFisc>300.00</vDocFisc></infOutros></infDoc>'
      ),
      xml
    );
  });
});

describe('autXML e infRespTec', () => {
  it('autXML por CNPJ ou CPF', () => {
    assert.equal(
      buildAutXML([{ cnpj: '11222333000181' }, { cpf: '12345678909' }]),
      '<autXML><CNPJ>11222333000181</CNPJ></autXML><autXML><CPF>12345678909</CPF></autXML>'
    );
    assert.equal(buildAutXML(undefined), '');
  });

  it('infRespTec calcula hashCSRT = base64(sha1(CSRT + chave))', () => {
    const chave = '51260911222333000181570010000001231123456780';
    const esperado = createHash('sha1').update('SEGREDO' + chave, 'utf8').digest('base64');
    assert.equal(
      buildInfRespTec(
        {
          cnpj: '11222333000181',
          contato: 'FULANO',
          email: 'dev@example.com',
          telefone: '6533334444',
          idCSRT: '001',
          csrt: 'SEGREDO'
        },
        chave
      ),
      '<infRespTec><CNPJ>11222333000181</CNPJ><xContato>FULANO</xContato>' +
        '<email>dev@example.com</email><fone>6533334444</fone><idCSRT>001</idCSRT>' +
        `<hashCSRT>${esperado}</hashCSRT></infRespTec>`
    );
  });
});
