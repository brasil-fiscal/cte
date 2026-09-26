import { parseDacte } from '@cte/infra/dacte/dacte-parser';
import { DacteGenerator } from '@cte/infra/dacte/DacteGenerator';

/** PDF do DACTE a partir do cteProc (ou do CTe ainda sem protocolo, para conferencia). */
export class GerarDacteUseCase {
  private readonly generator = new DacteGenerator();

  async execute(xml: string): Promise<Buffer> {
    return this.generator.generate(parseDacte(xml));
  }
}
