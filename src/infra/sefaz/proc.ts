import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

const DECLARACAO = '<?xml version="1.0" encoding="UTF-8"?>';

function semDeclaracao(xml: string): string {
  return xml.replace(/<\?xml[^?]*\?>\s*/g, '');
}

/** cteProc = CTe assinado + protCTe da SEFAZ. E o XML que o emitente guarda. */
export function montarCteProc(cteAssinado: string, protCTe: string): string {
  return (
    DECLARACAO +
    `<cteProc xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    semDeclaracao(cteAssinado) +
    protCTe +
    '</cteProc>'
  );
}

/** procEventoCTe = eventoCTe assinado + retEventoCTe da SEFAZ. */
export function montarProcEventoCTe(eventoAssinado: string, retEventoCTe: string): string {
  return (
    DECLARACAO +
    `<procEventoCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    semDeclaracao(eventoAssinado) +
    retEventoCTe +
    '</procEventoCTe>'
  );
}
