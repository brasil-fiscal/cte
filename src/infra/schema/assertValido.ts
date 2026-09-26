import type { CTeSchemaDocument, XsdSchemaValidator } from './XsdSchemaValidator';
import { CTeSchemaError } from '@cte/shared/errors/CTeSchemaError';
import { CTE_NAMESPACE } from '@cte/shared/namespace';

export function assertValido(
  validador: XsdSchemaValidator,
  xml: string,
  documento: CTeSchemaDocument
): void {
  const resultado = validador.validate(xml, documento);
  if (!resultado.valid) {
    throw new CTeSchemaError(documento, resultado.errors);
  }
}

/**
 * Fragmentos que o XSD principal aceita como xs:any (rodo, evCancCTe, evCCeCTe)
 * sao validados a parte, com o namespace do CT-e declarado na raiz.
 */
export function comNamespace(fragmento: string): string {
  return fragmento.replace(/^<([\w]+)/, `<$1 xmlns="${CTE_NAMESPACE}"`);
}
