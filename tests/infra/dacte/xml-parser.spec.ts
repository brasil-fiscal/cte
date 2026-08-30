import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCTeXml } from '@cte/infra/dacte/xml-parser';
import { SAMPLE_CTE_XML } from './sample-cte';

describe('dacte xml-parser', () => {
  it('deve extrair chave de acesso', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.chaveAcesso, '26240412345678000195570010000000011234567890');
  });

  it('deve extrair dados da identificacao', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.modal, '01');
    assert.equal(data.modalTexto, 'Rodoviário');
    assert.equal(data.serie, '1');
    assert.equal(data.numero, '1');
    assert.equal(data.cfop, '6353');
    assert.equal(data.naturezaOperacao, 'prest. serv trans.p a estab. comercial');
    assert.equal(data.origemUf, 'PE');
    assert.equal(data.origemMunicipio, 'RECIFE');
    assert.equal(data.destinoUf, 'PB');
    assert.equal(data.destinoMunicipio, 'JOAO PESSOA');
    assert.ok(data.dataEmissao.includes('29/04/2024'));
  });

  it('deve extrair dados do emitente', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.emitente.nome, 'EMPRESA TESTE TRANSPORTES LTDA');
    assert.equal(data.emitente.cnpj, '12345678000195');
    assert.equal(data.emitente.ie, '111111111');
    assert.equal(data.emitente.uf, 'PE');
    assert.equal(data.emitente.cidade, 'RECIFE');
  });

  it('deve extrair remetente e destinatario', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.remetente?.nome, 'EMPRESA TESTE REMETENTE ME');
    assert.equal(data.remetente?.cnpjCpf, '98765432000198');
    assert.equal(data.destinatario?.nome, 'EMPRESA TESTE DESTINATARIO SA');
    assert.equal(data.destinatario?.cnpjCpf, '11222333000181');
  });

  it('deve deixar expedidor/recebedor indefinidos quando ausentes no XML', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.expedidor, undefined);
    assert.equal(data.recebedor, undefined);
  });

  it('deve resolver o tomador do servico via toma03 referenciando o remetente', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.tomador?.cnpjCpf, '98765432000198');
    assert.equal(data.tomador?.nome, 'EMPRESA TESTE REMETENTE ME');
  });

  it('deve extrair dados da carga', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.produtoPredominante, 'PRODUTO TESTE PREDOMINANTE');
    assert.equal(data.valorCarga, '2909.30');
    assert.equal(data.pesoBruto, '1.00');
    assert.equal(data.quantidadeVolumes, '1.000');
  });

  it('valorCarga (mercadoria) deve ser diferente do valor da prestacao (frete)', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.notEqual(data.valorCarga, data.prestacao.valorTotal);
  });

  it('deve retornar seguro undefined quando nao ha grupo seg no XML', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.seguro, undefined);
  });

  it('deve extrair dados da seguradora quando o grupo seg existe', () => {
    const comSeguro = SAMPLE_CTE_XML.replace(
      '</infCarga>',
      '<seg><xSeg>SEGURADORA TESTE</xSeg><respSeg>0</respSeg><nApol>12345</nApol><nAver>67890</nAver></seg></infCarga>'
    );
    const data = parseCTeXml(comSeguro);
    assert.equal(data.seguro?.nomeSeguradora, 'SEGURADORA TESTE');
    assert.equal(data.seguro?.responsavel, 'Remetente');
    assert.equal(data.seguro?.numeroApolice, '12345');
    assert.equal(data.seguro?.numeroAverbacao, '67890');
  });

  it('deve extrair componentes e totais da prestacao', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.prestacao.valorTotal, '64.00');
    assert.equal(data.prestacao.valorReceber, '64.00');
    assert.equal(data.prestacao.componentes.length, 2);
    assert.equal(data.prestacao.componentes[0].nome, 'VALOR FRETE');
    assert.equal(data.prestacao.componentes[0].valor, '64.00');
  });

  it('deve extrair situacao tributaria do ICMS (Simples Nacional)', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.impostos.length, 1);
    assert.equal(data.impostos[0].situacaoTributaria, 'Simples Nacional');
  });

  it('deve extrair documentos originarios (NF-e referenciada)', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.documentosOriginarios.length, 1);
    assert.equal(data.documentosOriginarios[0].tipo, 'NF-e');
  });

  it('deve extrair dados especificos do modal rodoviario', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.rodoviario?.rntrc, '00000000');
  });

  it('deve extrair protocolo de autorizacao', () => {
    const data = parseCTeXml(SAMPLE_CTE_XML);
    assert.equal(data.protocolo, '151240000012345');
    assert.ok(data.dataAutorizacao.includes('29/04/2024'));
  });

  it('deve lancar erro para XML sem infCte', () => {
    assert.throws(
      () => parseCTeXml('<xml>sem cte</xml>'),
      { message: /chave de acesso/ }
    );
  });
});
