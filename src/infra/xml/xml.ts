import { formatNumber, formatDateOnly, sanitizeXmlChars } from '@brasil-fiscal/core';
import type { DocumentoProps } from '@cte/domain/entities';

export { tagGroup, formatDate, formatNumber } from '@brasil-fiscal/core';

/**
 * Escape de texto ja na forma canonica (C14N): so &, < e >. Apostrofo e aspas
 * ficam literais - com &apos;/&quot; o digest calculado aqui diverge do que a
 * SEFAZ calcula e a assinatura e rejeitada (ex.: SANTA BARBARA D'OESTE).
 */
export function escapeTexto(valor: string): string {
  return sanitizeXmlChars(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '&#xD;');
}

/** Escape de valor de atributo na forma canonica (C14N): &, <, " e quebras. */
export function escapeAtributo(valor: string): string {
  return sanitizeXmlChars(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#x9;')
    .replace(/\n/g, '&#xA;')
    .replace(/\r/g, '&#xD;');
}

/** Igual ao `tag` do core, mas com o escape canonico acima. Vazio/undefined nao gera tag. */
export function tag(nome: string, valor: string | number | undefined, attrs?: string): string {
  if (valor === undefined || valor === null || valor === '') return '';
  const texto = typeof valor === 'string' ? escapeTexto(valor) : String(valor);
  return `<${nome}${attrs ? ` ${attrs}` : ''}>${texto}</${nome}>`;
}

export function dec2(valor: number): string {
  return formatNumber(valor, 2);
}

export function dec4(valor: number): string {
  return formatNumber(valor, 4);
}

export function dec2Opcional(valor: number | undefined): string | undefined {
  return valor === undefined ? undefined : dec2(valor);
}

/** Data sem hora (TData: AAAA-MM-DD). */
export function dataXml(data: Date | undefined): string | undefined {
  return data ? formatDateOnly(data) : undefined;
}

/** <CNPJ> ou <CPF>, o que estiver preenchido. */
export function documento(d: DocumentoProps): string {
  return d.cnpj ? tag('CNPJ', d.cnpj) : tag('CPF', d.cpf);
}
