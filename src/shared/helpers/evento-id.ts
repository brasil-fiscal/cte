/**
 * Monta o atributo Id de um evento de CT-e: "ID" + tpEvento(6) + chCTe(44) +
 * nSeqEvento(2). Mesmo padrao usado pelos eventos de NFe/MDFe.
 */
export function buildEventoId(tpEvento: string, chCTe: string, nSeqEvento: number): string {
  return `ID${tpEvento}${chCTe}${String(nSeqEvento).padStart(2, '0')}`;
}
