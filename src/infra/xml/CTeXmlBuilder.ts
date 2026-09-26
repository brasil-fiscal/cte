import type { CTeProps } from '@cte/domain/entities';
import type { CTeBuildContext } from './context';
import { buildIde } from './builders/ide';
import { buildCompl } from './builders/compl';
import { buildEmit, buildParticipante } from './builders/participantes';
import { buildVPrest } from './builders/prestacao';
import { buildImp } from './builders/imposto';
import { buildInfCTeNorm } from './builders/normal';
import { buildAutXML, buildInfRespTec } from './builders/extras';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

/** Monta o <CTe> sem assinatura e sem infCTeSupl (entram depois, nessa ordem). */
export class CTeXmlBuilder {
  build(cte: CTeProps, ctx: CTeBuildContext): string {
    const infCte =
      buildIde(cte, ctx) +
      buildCompl(cte.observacoes) +
      buildEmit(cte.emitente) +
      buildParticipante('rem', cte.remetente) +
      (cte.expedidor ? buildParticipante('exped', cte.expedidor) : '') +
      (cte.recebedor ? buildParticipante('receb', cte.recebedor) : '') +
      buildParticipante('dest', cte.destinatario) +
      buildVPrest(cte.prestacao) +
      buildImp(cte.imposto, cte.prestacao.valorTotal) +
      buildInfCTeNorm(cte) +
      buildAutXML(cte.autorizadosXml) +
      buildInfRespTec(cte.responsavelTecnico, ctx.chave);

    return (
      `<CTe xmlns="${CTE_NAMESPACE}">` +
      `<infCte versao="${VERSAO_CTE}" Id="CTe${ctx.chave}">${infCte}</infCte>` +
      '</CTe>'
    );
  }
}
