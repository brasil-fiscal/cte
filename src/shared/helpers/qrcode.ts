import { escapeTexto } from '@cte/infra/xml/xml';
import { CTeError } from '@cte/shared/errors/CTeError';

/** URL do QR Code do CT-e em emissao normal: {url}?chCTe={chave}&tpAmb={1|2}. */
export function buildQrCodeUrl(urlBase: string, chave: string, tpAmb: '1' | '2'): string {
  return `${urlBase}?chCTe=${chave}&tpAmb=${tpAmb}`;
}

/**
 * O leiaute pede infCte, infCTeSupl, Signature, nessa ordem. O QR Code nao entra
 * no digest (a assinatura referencia so o infCte), entao ele e inserido depois de assinar.
 */
export function inserirInfCTeSupl(cteAssinado: string, qrCodeUrl: string): string {
  const marcador = '</infCte><Signature';
  if (!cteAssinado.includes(marcador)) {
    throw new CTeError('CT-e sem assinatura: o infCTeSupl entra entre </infCte> e <Signature>');
  }
  const infCTeSupl = `<infCTeSupl><qrCodCTe>${escapeTexto(qrCodeUrl)}</qrCodCTe></infCTeSupl>`;
  return cteAssinado.replace(marcador, `</infCte>${infCTeSupl}<Signature`);
}
