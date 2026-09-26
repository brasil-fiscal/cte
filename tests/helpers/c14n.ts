import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

/**
 * Digest SHA-1 (base64) do elemento assinado, calculado com a canonicalizacao
 * C14N do libxml2 (xmllint --c14n) - a mesma regra que a SEFAZ usa para conferir
 * a assinatura. Independente do canonicalize do @brasil-fiscal/core.
 */
export function digestC14N(xmlAssinado: string, elemento: 'infCte' | 'infEvento'): string {
  const trecho = xmlAssinado.match(new RegExp(`<${elemento}[ >][\\s\\S]*?</${elemento}>`))?.[0];
  if (!trecho) throw new Error(`sem <${elemento}>`);
  const comNs = trecho.includes('xmlns=')
    ? trecho
    : trecho.replace(`<${elemento}`, `<${elemento} xmlns="http://www.portalfiscal.inf.br/cte"`);
  const canonico = execFileSync('xmllint', ['--c14n', '-'], { input: comNs });
  return createHash('sha1').update(canonico).digest('base64');
}

export function digestAssinado(xmlAssinado: string): string {
  const valor = xmlAssinado.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];
  if (!valor) throw new Error('sem DigestValue');
  return valor;
}
