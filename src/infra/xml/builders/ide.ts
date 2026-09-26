import type { CTeProps, MunicipioProps } from '@cte/domain/entities';
import type { CTeBuildContext } from '@cte/infra/xml/context';
import { tag, tagGroup } from '@cte/infra/xml/xml';
import { VERSAO_PROCESSO } from '@cte/shared/namespace';
import { buildToma } from './participantes';

function municipio(sufixo: 'Env' | 'Ini' | 'Fim', m: MunicipioProps): string {
  return tag(`cMun${sufixo}`, m.codigo) + tag(`xMun${sufixo}`, m.nome) + tag(`UF${sufixo}`, m.uf);
}

/**
 * ide do CT-e normal (tpCTe 0), servico normal (tpServ 0), modal rodoviario (01),
 * emissao normal (tpEmis 1) pelo aplicativo do contribuinte (procEmi 0).
 */
export function buildIde(cte: CTeProps, ctx: CTeBuildContext): string {
  const id = cte.identificacao;
  return tagGroup(
    'ide',
    tag('cUF', ctx.cUF) +
      tag('cCT', ctx.cCT) +
      tag('CFOP', id.cfop) +
      tag('natOp', id.naturezaOperacao) +
      tag('mod', '57') +
      tag('serie', String(id.serie)) +
      tag('nCT', String(id.numero)) +
      tag('dhEmi', ctx.dhEmi) +
      tag('tpImp', String(id.formatoImpressao ?? 1)) +
      tag('tpEmis', '1') +
      tag('cDV', ctx.cDV) +
      tag('tpAmb', ctx.tpAmb) +
      tag('tpCTe', '0') +
      tag('procEmi', '0') +
      tag('verProc', VERSAO_PROCESSO) +
      municipio('Env', id.municipioEnvio) +
      tag('modal', '01') +
      tag('tpServ', '0') +
      municipio('Ini', id.municipioInicio) +
      municipio('Fim', id.municipioFim) +
      // retira: 0 = sim, 1 = nao
      tag('retira', id.retira ? '0' : '1') +
      tag('xDetRetira', id.detalheRetira) +
      tag('indIEToma', String(cte.tomador.indicadorIE)) +
      buildToma(cte.tomador)
  );
}
