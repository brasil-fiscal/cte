import { CTeError } from '@cte/shared/errors/CTeError';
import { parseCTeXml } from '@cte/infra/dacte/xml-parser';
import { DacteGenerator } from '@cte/infra/dacte/DacteGenerator';

export type { DacteData } from '@cte/infra/dacte/xml-parser';

export class GerarDacteUseCase {
  private readonly generator: DacteGenerator;

  constructor() {
    this.generator = new DacteGenerator();
  }

  /**
   * Gera PDF do DACTE a partir do XML autorizado do CT-e.
   * Requer pdfkit instalado como dependencia.
   */
  async execute(xml: string): Promise<Buffer> {
    if (!xml || !xml.includes('<infCte')) {
      throw new CTeError('XML invalido: deve conter elemento <infCte>');
    }

    const data = parseCTeXml(xml);
    return this.generator.generate(data);
  }
}
