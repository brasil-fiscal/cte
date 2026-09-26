import type {
  DesoneracaoProps,
  IbsCbsProps,
  ICMSProps,
  ImpostoProps,
  PartilhaUFFimProps
} from '@cte/domain/entities';
import { dec2, dec2Opcional, dec4, tag, tagGroup } from '@cte/infra/xml/xml';

function desoneracao(d: DesoneracaoProps | undefined): string {
  return d ? tag('vICMSDeson', dec2(d.valor)) + tag('cBenef', d.codigoBeneficio) : '';
}

/** Conteudo do grupo <ICMS> (um dos ICMS00, 20, 45, 60, 90, OutraUF, SN). */
export function buildICMS(icms: ICMSProps): string {
  switch (icms.cst) {
    case '00':
      return tagGroup(
        'ICMS00',
        tag('CST', '00') +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor))
      );
    case '20':
      return tagGroup(
        'ICMS20',
        tag('CST', '20') +
          tag('pRedBC', dec2(icms.percentualReducao)) +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor)) +
          desoneracao(icms.desoneracao)
      );
    case '40':
    case '41':
    case '51':
      return tagGroup('ICMS45', tag('CST', icms.cst) + desoneracao(icms.desoneracao));
    case '60':
      return tagGroup(
        'ICMS60',
        tag('CST', '60') +
          tag('vBCSTRet', dec2(icms.baseCalculoSTRetido)) +
          tag('vICMSSTRet', dec2(icms.valorSTRetido)) +
          tag('pICMSSTRet', dec2(icms.aliquotaSTRetido)) +
          tag('vCred', dec2Opcional(icms.valorCredito)) +
          desoneracao(icms.desoneracao)
      );
    case '90':
      return tagGroup(
        'ICMS90',
        tag('CST', '90') +
          tag('pRedBC', dec2Opcional(icms.percentualReducao)) +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor)) +
          tag('vCred', dec2Opcional(icms.valorCredito)) +
          desoneracao(icms.desoneracao)
      );
    case 'OutraUF':
      return tagGroup(
        'ICMSOutraUF',
        tag('CST', '90') +
          tag('pRedBCOutraUF', dec2Opcional(icms.percentualReducao)) +
          tag('vBCOutraUF', dec2(icms.baseCalculo)) +
          tag('pICMSOutraUF', dec2(icms.aliquota)) +
          tag('vICMSOutraUF', dec2(icms.valor)) +
          desoneracao(icms.desoneracao)
      );
    case 'SN':
      return tagGroup('ICMSSN', tag('CST', '90') + tag('indSN', '1'));
  }
}

function buildUFFim(p: PartilhaUFFimProps | undefined): string {
  if (!p) return '';
  return tagGroup(
    'ICMSUFFim',
    tag('vBCUFFim', dec2(p.baseCalculo)) +
      tag('pFCPUFFim', dec2(p.percentualFCP)) +
      tag('pICMSUFFim', dec2(p.aliquotaInterna)) +
      tag('pICMSInter', dec2(p.aliquotaInterestadual)) +
      tag('vFCPUFFim', dec2(p.valorFCP)) +
      tag('vICMSUFFim', dec2(p.valorUFFim)) +
      tag('vICMSUFIni', dec2(p.valorUFInicio))
  );
}

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Grupo IBSCBS (TTribCTe) com tributacao integral. As aliquotas saem com 4 casas
 * (TDec_0302_04RTC) e os valores com 2.
 */
export function buildIbsCbs(
  ibs: IbsCbsProps | undefined,
  valorPrestacao: number
): { xml: string; vIBS: number; vCBS: number } {
  if (!ibs) return { xml: '', vIBS: 0, vCBS: 0 };

  const base = ibs.baseCalculo ?? valorPrestacao;
  const vIBSUF = arredondar((base * ibs.pIBSUF) / 100);
  const vIBSMun = arredondar((base * ibs.pIBSMun) / 100);
  const vIBS = arredondar(vIBSUF + vIBSMun);
  const vCBS = arredondar((base * ibs.pCBS) / 100);

  const xml = tagGroup(
    'IBSCBS',
    tag('CST', ibs.cst) +
      tag('cClassTrib', ibs.cClassTrib) +
      tagGroup(
        'gIBSCBS',
        tag('vBC', dec2(base)) +
          tagGroup('gIBSUF', tag('pIBSUF', dec4(ibs.pIBSUF)) + tag('vIBSUF', dec2(vIBSUF))) +
          tagGroup('gIBSMun', tag('pIBSMun', dec4(ibs.pIBSMun)) + tag('vIBSMun', dec2(vIBSMun))) +
          tag('vIBS', dec2(vIBS)) +
          tagGroup('gCBS', tag('pCBS', dec4(ibs.pCBS)) + tag('vCBS', dec2(vCBS)))
      )
  );
  return { xml, vIBS, vCBS };
}

/** imp: ICMS, vTotTrib, infAdFisco, ICMSUFFim, IBSCBS, vTotDFe (= vTPrest + IBS + CBS). */
export function buildImp(imp: ImpostoProps, valorPrestacao: number): string {
  const ibs = buildIbsCbs(imp.ibsCbs, valorPrestacao);
  const vTotDFe = ibs.xml ? tag('vTotDFe', dec2(valorPrestacao + ibs.vIBS + ibs.vCBS)) : '';
  return tagGroup(
    'imp',
    tagGroup('ICMS', buildICMS(imp.icms)) +
      tag('vTotTrib', dec2Opcional(imp.valorTotalTributos)) +
      tag('infAdFisco', imp.informacoesFisco) +
      buildUFFim(imp.partilhaUFFim) +
      ibs.xml +
      vTotDFe
  );
}
