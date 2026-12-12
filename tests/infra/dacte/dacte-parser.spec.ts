import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseDacte, formatarChave } from '@cte/infra/dacte/dacte-parser';
import { prepararCTe } from '@cte/application/prepararCTe';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { CTeError } from '@cte/shared/errors';
import type { CTeProps } from '@cte/domain/entities';
import { cteValido } from '../../fixtures/cte-props';
import { protCTe } from '../../fixtures/retornos';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';

async function cteProc(props: CTeProps = cteValido()): Promise<string> {
  const cert = await certificadoDeTeste();
  const { chave, xml } = prepararCTe(props, cert, depsPreparo());
  return montarCteProc(xml, protCTe(chave));
}

describe('parseDacte', () => {
  it('le identificacao, protocolo e QR Code', async () => {
    const d = parseDacte(await cteProc());
    assert.match(d.chave, /^51\d{42}$/);
    assert.equal(d.numero, '123');
    assert.equal(d.serie, '1');
    assert.equal(d.dataEmissao, '26/09/2026 11:00:00');
    assert.equal(d.tpAmb, '2');
    assert.equal(d.protocolo, '151260000000001');
    assert.equal(d.dataAutorizacao, '26/09/2026 11:00:05');
    assert.equal(d.cfop, '5353');
    assert.equal(d.inicio, 'CUIABA - MT');
    assert.equal(d.fim, 'VARZEA GRANDE - MT');
    assert.equal(
      d.qrCode,
      `https://homologacao.sefaz.mt.gov.br/cte/qrcode?chCTe=${d.chave}&tpAmb=2`
    );
  });

  it('le participantes com documento formatado', async () => {
    const d = parseDacte(await cteProc());
    assert.equal(d.emitente.nome, 'TRANSPORTADORA TESTE LTDA');
    assert.equal(d.emitente.documento, '11.222.333/0001-81');
    assert.equal(d.emitente.telefone, '6533334444');
    assert.equal(d.remetente?.nome, 'DISTRIBUIDORA REMETENTE LTDA');
    assert.equal(d.destinatario?.documento, '123.456.789-09');
    assert.equal(d.destinatario?.endereco, 'RUA SETE, 7 - CRISTO REI');
    assert.equal(d.expedidor, undefined);
    assert.equal(d.tomador.papel, 'REMETENTE');
    assert.equal(d.tomador.participante?.nome, 'DISTRIBUIDORA REMETENTE LTDA');
  });

  it('le carga, valores, ICMS, documentos e RNTRC', async () => {
    const d = parseDacte(await cteProc());
    assert.equal(d.produtoPredominante, 'ELETRONICOS');
    assert.equal(d.valorCarga, '25.000,00');
    assert.deepEqual(d.quantidades, [{ unidade: 'KG', tipo: 'PESO BRUTO', quantidade: '1.250,5000' }]);
    assert.deepEqual(d.componentes, [
      { nome: 'FRETE PESO', valor: '1.400,00' },
      { nome: 'PEDAGIO', valor: '100,00' }
    ]);
    assert.equal(d.valorTotal, '1.500,00');
    assert.equal(d.valorReceber, '1.500,00');
    assert.equal(d.icms.situacao, '00 - TRIBUTACAO NORMAL');
    assert.equal(d.icms.baseCalculo, '1.500,00');
    assert.equal(d.icms.aliquota, '12,00');
    assert.equal(d.icms.valor, '180,00');
    assert.equal(d.documentos.length, 1);
    assert.ok(d.documentos[0].startsWith('NF-e 5126 0911 2223 3300'), d.documentos[0]);
    assert.equal(d.rntrc, '12345678');
  });

  it('tomador outros traz o proprio participante', async () => {
    const base = cteValido();
    const d = parseDacte(
      await cteProc({
        ...base,
        tomador: {
          tipo: 'outros',
          indicadorIE: 9,
          cpf: '12345678909',
          nome: 'PAGADOR TERCEIRO',
          endereco: base.destinatario.endereco
        }
      })
    );
    assert.equal(d.tomador.papel, 'OUTROS');
    assert.equal(d.tomador.participante?.nome, 'PAGADOR TERCEIRO');
  });

  it('CT-e sem protocolo (so assinado) tambem e lido', async () => {
    const cert = await certificadoDeTeste();
    const { xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const d = parseDacte(xml);
    assert.equal(d.protocolo, undefined);
    assert.equal(d.numero, '123');
  });

  it('XML sem infCte lanca CTeError', () => {
    assert.throws(() => parseDacte('<nfeProc/>'), CTeError);
  });

  it('CT-e de emitente com CNPJ alfanumerico: chave e documento formatados', async () => {
    const base = cteValido();
    const d = parseDacte(
      await cteProc({ ...base, emitente: { ...base.emitente, cnpj: '12ABC34501DE35' } })
    );
    assert.match(d.chave, /^51\d{4}12ABC34501DE35\d{24}$/);
    assert.equal(d.emitente.documento, '12.ABC.345/01DE-35');
  });

  it('formatarChave agrupa de 4 em 4, com letras', () => {
    assert.equal(formatarChave('5126091 2ABC'.replace(' ', '')), '5126 0912 ABC');
  });

  it('formatarChave agrupa de 4 em 4', () => {
    assert.equal(formatarChave('12345678'), '1234 5678');
  });
});
