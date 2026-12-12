import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { SchemaValidator, ValidationError, ValidationResult } from '@brasil-fiscal/core';

/** src/infra/schema e dist/infra/schema ficam 3 niveis abaixo da raiz do pacote. */
const DEFAULT_SCHEMAS_DIR = resolve(__dirname, '..', '..', '..', 'schemas');

export type CTeSchemaDocument =
  | 'cte'
  | 'cteProc'
  | 'rodo'
  | 'eventoCTe'
  | 'evCancCTe'
  | 'evCCeCTe'
  | 'evPrestDesacordo'
  | 'evCancPrestDesacordo'
  | 'procEventoCTe'
  | 'consSitCTe'
  | 'consStatServCTe';

const SCHEMA_FILES: Record<CTeSchemaDocument, string> = {
  cte: 'cte_v4.00.xsd',
  cteProc: 'procCTe_v4.00.xsd',
  rodo: 'cteModalRodoviario_v4.00.xsd',
  eventoCTe: 'eventoCTe_v4.00.xsd',
  evCancCTe: 'evCancCTe_v4.00.xsd',
  evCCeCTe: 'evCCeCTe_v4.00.xsd',
  evPrestDesacordo: 'evPrestDesacordo_v4.00.xsd',
  evCancPrestDesacordo: 'evCancPrestDesacordo_v4.00.xsd',
  procEventoCTe: 'procEventoCTe_v4.00.xsd',
  consSitCTe: 'consSitCTe_v4.00.xsd',
  consStatServCTe: 'consStatServCTe_v4.00.xsd'
};

/** Valida XML contra o XSD oficial usando o xmllint (libxml2) do sistema. */
export class XsdSchemaValidator implements SchemaValidator {
  private readonly schemasDir: string;

  constructor(schemasDir?: string) {
    this.schemasDir = schemasDir ?? DEFAULT_SCHEMAS_DIR;
  }

  schemaPathFor(documento: CTeSchemaDocument): string {
    return resolve(this.schemasDir, SCHEMA_FILES[documento]);
  }

  validate(xml: string, documento: CTeSchemaDocument = 'cte'): ValidationResult {
    try {
      execFileSync('xmllint', ['--noout', '--schema', this.schemaPathFor(documento), '-'], {
        input: xml,
        stdio: ['pipe', 'pipe', 'pipe'],
        encoding: 'utf-8'
      });
      return { valid: true, errors: [] };
    } catch (error: unknown) {
      const stderr = this.extractStderr(error);
      if (!stderr) throw error;

      const errors = this.parseErrors(stderr);
      if (errors.length === 0 && !stderr.includes('validates')) throw error;

      return { valid: false, errors };
    }
  }

  private extractStderr(error: unknown): string | null {
    if (
      error !== null &&
      typeof error === 'object' &&
      'stderr' in error &&
      typeof (error as Record<string, unknown>).stderr === 'string'
    ) {
      return (error as Record<string, unknown>).stderr as string;
    }
    return null;
  }

  private parseErrors(stderr: string): ValidationError[] {
    const errors: ValidationError[] = [];
    for (const line of stderr.split('\n')) {
      const match = line.match(/^-:(\d+):\s*element\s+(\S+):\s*Schemas validity error\s*:\s*(.+)$/);
      if (match) {
        errors.push({ field: match[2], message: match[3].trim() });
      }
    }
    return errors;
  }
}
