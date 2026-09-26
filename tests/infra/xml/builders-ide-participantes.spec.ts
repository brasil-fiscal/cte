import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildIde } from '@cte/infra/xml/builders/ide';
import { buildEmit, buildParticipante, buildToma } from '@cte/infra/xml/builders/participantes';
import { buildCompl } from '@cte/infra/xml/builders/compl';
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

describe('buildIde', () => {
  it('monta o ide na ordem do leiaute, com toma3', () => {
    const xml = buildIde(cteValido(), ctx);
    assert.ok(
      xml.startsWith(
        '<ide><cUF>51</cUF><cCT>12345678</cCT><CFOP>5353</CFOP>' +
          '<natOp>PRESTACAO DE SERVICO DE TRANSPORTE</natOp><mod>57</mod><serie>1</serie>' +
          '<nCT>123</nCT><dhEmi>2026-09-26T11:00:00-03:00</dhEmi><tpImp>1</tpImp>' +
          '<tpEmis>1</tpEmis><cDV>0</cDV><tpAmb>2</tpAmb><tpCTe>0</tpCTe><procEmi>0</procEmi>' +
          '<verProc>@brasil-fiscal/cte</verProc>' +
          '<cMunEnv>5103403</cMunEnv><xMunEnv>CUIABA</xMunEnv><UFEnv>MT</UFEnv>' +
          '<modal>01</modal><tpServ>0</tpServ>'
      ),
      xml
    );
    assert.ok(
      xml.endsWith(
        '<cMunFim>5108402</cMunFim><xMunFim>VARZEA GRANDE</xMunFim><UFFim>MT</UFFim>' +
          '<retira>1</retira><indIEToma>1</indIEToma><toma3><toma>0</toma></toma3></ide>'
      ),
      xml
    );
  });

  it('retira = sim vira 0 e leva o detalhe', () => {
    const base = cteValido();
    const xml = buildIde(
      { ...base, identificacao: { ...base.identificacao, retira: true, detalheRetira: 'FILIAL' } },
      ctx
    );
    assert.ok(xml.includes('<retira>0</retira><xDetRetira>FILIAL</xDetRetira>'), xml);
  });
});

describe('buildToma', () => {
  it('toma3 com o codigo de cada papel', () => {
    assert.equal(buildToma({ tipo: 'expedidor', indicadorIE: 1 }), '<toma3><toma>1</toma></toma3>');
    assert.equal(buildToma({ tipo: 'recebedor', indicadorIE: 1 }), '<toma3><toma>2</toma></toma3>');
    assert.equal(
      buildToma({ tipo: 'destinatario', indicadorIE: 9 }),
      '<toma3><toma>3</toma></toma3>'
    );
  });

  it('toma4 com os dados do terceiro', () => {
    const xml = buildToma({
      tipo: 'outros',
      indicadorIE: 1,
      cnpj: '99888777000166',
      inscricaoEstadual: '131000000',
      nome: 'PAGADOR TERCEIRO LTDA',
      endereco: {
        logradouro: 'RUA A',
        numero: '1',
        bairro: 'CENTRO',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        uf: 'MT'
      }
    });
    assert.equal(
      xml,
      '<toma4><toma>4</toma><CNPJ>99888777000166</CNPJ><IE>131000000</IE>' +
        '<xNome>PAGADOR TERCEIRO LTDA</xNome><enderToma><xLgr>RUA A</xLgr><nro>1</nro>' +
        '<xBairro>CENTRO</xBairro><cMun>5103403</cMun><xMun>CUIABA</xMun><UF>MT</UF>' +
        '</enderToma></toma4>'
    );
  });
});

describe('participantes', () => {
  it('emit com endereco, fone dentro do enderEmit e CRT', () => {
    assert.equal(
      buildEmit(cteValido().emitente),
      '<emit><CNPJ>11222333000181</CNPJ><IE>131234567</IE>' +
        '<xNome>TRANSPORTADORA TESTE LTDA</xNome><enderEmit><xLgr>RUA DAS FLORES</xLgr>' +
        '<nro>100</nro><xBairro>CENTRO</xBairro><cMun>5103403</cMun><xMun>CUIABA</xMun>' +
        '<CEP>78005000</CEP><UF>MT</UF><fone>6533334444</fone></enderEmit><CRT>3</CRT></emit>'
    );
  });

  it('dest com CPF e sem xFant mesmo quando informado', () => {
    const dest = { ...cteValido().destinatario, nomeFantasia: 'NAO VAI' };
    const xml = buildParticipante('dest', dest);
    assert.ok(xml.startsWith('<dest><CPF>12345678909</CPF><xNome>JOAO DA SILVA</xNome>'), xml);
    assert.ok(!xml.includes('xFant'), xml);
    assert.ok(xml.includes('<enderDest><xLgr>RUA SETE</xLgr>'), xml);
  });

  it('rem aceita xFant e escapa caracteres especiais', () => {
    const rem = { ...cteValido().remetente, nome: 'A & B', nomeFantasia: 'A<B' };
    const xml = buildParticipante('rem', rem);
    assert.ok(xml.includes('<xNome>A &amp; B</xNome><xFant>A&lt;B</xFant>'), xml);
    assert.ok(xml.includes('<enderReme>'), xml);
  });

  it('exped e receb usam enderExped e enderReceb', () => {
    const p = cteValido().remetente;
    assert.ok(buildParticipante('exped', p).includes('<enderExped>'));
    assert.ok(buildParticipante('receb', p).includes('<enderReceb>'));
  });
});

describe('buildCompl', () => {
  it('vazio quando nao ha observacoes', () => {
    assert.equal(buildCompl(undefined), '');
  });

  it('xObs, ObsCont e ObsFisco com o atributo xCampo', () => {
    assert.equal(
      buildCompl({
        observacao: 'ENTREGAR PELA MANHA',
        contribuinte: [{ campo: 'PEDIDO', texto: '123' }],
        fisco: [{ campo: 'LEI', texto: 'ART 1' }]
      }),
      '<compl><xObs>ENTREGAR PELA MANHA</xObs>' +
        '<ObsCont xCampo="PEDIDO"><xTexto>123</xTexto></ObsCont>' +
        '<ObsFisco xCampo="LEI"><xTexto>ART 1</xTexto></ObsFisco></compl>'
    );
  });
});
