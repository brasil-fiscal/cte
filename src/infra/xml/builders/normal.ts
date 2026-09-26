import type { CargaProps, CTeProps, DocumentosTransportadosProps } from '@cte/domain/entities';
import { dataXml, dec2, dec2Opcional, dec4, tag, tagGroup, formatNumber } from '@cte/infra/xml/xml';
import { VERSAO_CTE } from '@cte/shared/namespace';

function buildInfCarga(c: CargaProps): string {
  const quantidades = c.quantidades
    .map((q) =>
      tagGroup(
        'infQ',
        tag('cUnid', q.unidade) + tag('tpMed', q.tipoMedida) + tag('qCarga', dec4(q.quantidade))
      )
    )
    .join('');
  return tagGroup(
    'infCarga',
    tag('vCarga', dec2Opcional(c.valor)) +
      tag('proPred', c.produtoPredominante) +
      tag('xOutCat', c.outrasCaracteristicas) +
      quantidades +
      tag('vCargaAverb', dec2Opcional(c.valorAverbacao))
  );
}

function buildInfDoc(d: DocumentosTransportadosProps): string {
  switch (d.tipo) {
    case 'nfe':
      return tagGroup(
        'infDoc',
        d.itens
          .map((n) =>
            tagGroup(
              'infNFe',
              tag('chave', n.chave) + tag('PIN', n.pin) + tag('dPrev', dataXml(n.dataPrevistaEntrega))
            )
          )
          .join('')
      );
    case 'nf':
      return tagGroup(
        'infDoc',
        d.itens
          .map((n) =>
            tagGroup(
              'infNF',
              tag('nRoma', n.romaneio) +
                tag('nPed', n.pedido) +
                tag('mod', n.modelo) +
                tag('serie', n.serie) +
                tag('nDoc', n.numero) +
                tag('dEmi', dataXml(n.dataEmissao)) +
                tag('vBC', dec2(n.baseCalculo)) +
                tag('vICMS', dec2(n.valorICMS)) +
                tag('vBCST', dec2(n.baseCalculoST)) +
                tag('vST', dec2(n.valorST)) +
                tag('vProd', dec2(n.valorProdutos)) +
                tag('vNF', dec2(n.valorNota)) +
                tag('nCFOP', n.cfop) +
                tag('nPeso', n.peso === undefined ? undefined : formatNumber(n.peso, 3)) +
                tag('PIN', n.pin) +
                tag('dPrev', dataXml(n.dataPrevistaEntrega))
            )
          )
          .join('')
      );
    case 'outros':
      return tagGroup(
        'infDoc',
        d.itens
          .map((o) =>
            tagGroup(
              'infOutros',
              tag('tpDoc', o.tipo) +
                tag('descOutros', o.descricao) +
                tag('nDoc', o.numero) +
                tag('dEmi', dataXml(o.dataEmissao)) +
                tag('vDocFisc', dec2Opcional(o.valor)) +
                tag('dPrev', dataXml(o.dataPrevistaEntrega))
            )
          )
          .join('')
      );
  }
}

/** infCTeNorm: infCarga, infDoc e infModal (rodo). */
export function buildInfCTeNorm(cte: CTeProps): string {
  const infModal = tagGroup(
    'infModal',
    tagGroup('rodo', tag('RNTRC', cte.rodoviario.rntrc)),
    `versaoModal="${VERSAO_CTE}"`
  );
  return tagGroup(
    'infCTeNorm',
    buildInfCarga(cte.carga) + buildInfDoc(cte.documentos) + infModal
  );
}
