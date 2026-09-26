/** Prefixo de namespace opcional antes do nome do elemento (ns2:, env:, soap:...). */
const PREFIXO = '(?:[\\w-]+:)?';

/** Primeiro elemento <nome ...>...</nome>, aceitando qualquer prefixo. */
export function extrairElemento(xml: string, nome: string): string | undefined {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>[\\s\\S]*?</${PREFIXO}${nome}>`);
  return xml.match(re)?.[0];
}

export function extrairTodos(xml: string, nome: string): string[] {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>[\\s\\S]*?</${PREFIXO}${nome}>`, 'g');
  return xml.match(re) ?? [];
}

/** Texto do primeiro <nome>texto</nome>. */
export function valorTag(xml: string, nome: string): string | undefined {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>([^<]*)</${PREFIXO}${nome}>`);
  return xml.match(re)?.[1];
}

/**
 * Tira o prefixo de namespace do elemento raiz (e dos filhos com o mesmo prefixo).
 * A SEFAZ as vezes devolve <ns2:protCTe> com o xmlns:ns2 declarado num ancestral;
 * colado no cteProc, esse prefixo ficaria sem declaracao. Sem prefixo, o elemento
 * herda o namespace padrao do CT-e do proc. Outros prefixos (ds:) ficam intactos.
 */
export function semPrefixo(elemento: string): string {
  const prefixo = elemento.match(/^<([\w-]+):/)?.[1];
  if (!prefixo) return elemento;
  return elemento
    .replace(new RegExp(`<(/?)${prefixo}:`, 'g'), '<$1')
    .replace(new RegExp(`\\sxmlns:${prefixo}="[^"]*"`, 'g'), '');
}
