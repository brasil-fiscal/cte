import { DacteData, DactePessoa } from './xml-parser';
import { encodeCode128C, getBarcodeWidth } from './barcode128';
import { CTeError } from '@cte/shared/errors/CTeError';

interface PdfDoc {
  on(event: string, handler: (...args: unknown[]) => void): PdfDoc;
  end(): void;
  addPage(): PdfDoc;
  fontSize(size: number): PdfDoc;
  font(name: string): PdfDoc;
  fillColor(color: string): PdfDoc;
  lineWidth(width: number): PdfDoc;
  text(text: string, x: number, y: number, options?: Record<string, unknown>): PdfDoc;
  rect(x: number, y: number, w: number, h: number): PdfDoc;
  stroke(color: string): PdfDoc;
  fill(color: string): PdfDoc;
  moveTo(x: number, y: number): PdfDoc;
  lineTo(x: number, y: number): PdfDoc;
  dash(length: number, options?: Record<string, unknown>): PdfDoc;
  undash(): PdfDoc;
}

const M = 28;
const W = 595.28 - M * 2;
const F = 7;
const FS = 6;
const FL = 13;
const P = 3;
const RH = 20;
const LC = '#666666';

async function loadPdfKit(): Promise<new (options: Record<string, unknown>) => PdfDoc> {
  try {
    const mod = await import('pdfkit');
    return mod.default ?? mod;
  } catch {
    throw new CTeError('pdfkit nao esta instalado. Instale com: npm install pdfkit');
  }
}

export class DacteGenerator {
  async generate(data: DacteData): Promise<Buffer> {
    const PDFDocument = await loadPdfKit();
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: M, bufferPages: true });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: unknown) => chunks.push(chunk as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      try {
        this.renderPage(doc, data);
        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  private renderPage(doc: PdfDoc, d: DacteData): void {
    let y = M;
    y = this.canhoto(doc, d, y);
    y = this.cabecalho(doc, d, y);
    y = this.naturezaProtocolo(doc, d, y);
    y = this.inicioTermino(doc, d, y);
    y = this.pessoa2col(doc, 'REMETENTE', d.remetente, 'DESTINATARIO', d.destinatario, y);
    y = this.pessoa2col(doc, 'EXPEDIDOR', d.expedidor, 'RECEBEDOR', d.recebedor, y);
    y = this.tomador(doc, d, y);
    y = this.carga(doc, d, y);
    y = this.componentes(doc, d, y);
    y = this.impostos(doc, d, y);
    y = this.documentosOriginarios(doc, d, y);
    y += 2;
    y = this.observacoes(doc, d, y);
    if (d.rodoviario) { y += 2; y = this.modalRodoviario(doc, d, y); }
    y += 2;
    this.usoEmissorFisco(doc, d, y);
  }

  // === CANHOTO ===
  private canhoto(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 40;
    const c1 = W * 0.62, c2 = W * 0.23, c3 = W * 0.15;

    this.box(doc, M, y, c1, h);
    doc.fontSize(FS).font('Helvetica');
    doc.text(
      'DECLARO QUE RECEBI OS VOLUMES DESTE CONHECIMENTO EM PERFEITO ESTADO PELO QUE DOU POR CUMPRIDO O PRESENTE CONTRATO DE TRANSPORTE',
      M + P, y + P, { width: c1 - P * 2 }
    );
    doc.text('NOME', M + P, y + 20, {});
    doc.text('RG', M + P, y + 32, {});
    doc.text('ASSINATURA / CARIMBO', M + c1 / 2, y + 32, {});

    const x2 = M + c1;
    this.box(doc, x2, y, c2, h);
    this.label(doc, 'TERMINO DA PRESTACAO - DATA/HORA', x2 + P, y + P);
    this.label(doc, 'INICIO DA PRESTACAO - DATA/HORA', x2 + P, y + h / 2 + P);

    const x3 = M + c1 + c2;
    this.box(doc, x3, y, c3, h);
    doc.fontSize(FS).font('Helvetica-Bold');
    doc.text('CT-E', x3, y + 4, { width: c3, align: 'center' });
    doc.fontSize(F).font('Helvetica-Bold');
    doc.text(`N. ${d.numero.padStart(9, '0').replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3')}`, x3, y + 18, {
      width: c3, align: 'center'
    });
    doc.text(`Serie ${d.serie.padStart(3, '0')}`, x3, y + 28, { width: c3, align: 'center' });

    y += h;
    doc.dash(4, { space: 2 }).lineWidth(0.5);
    doc.moveTo(M, y + 4).lineTo(M + W, y + 4).stroke('#000000');
    doc.undash();

    return y + 8;
  }

  // === CABECALHO ===
  private cabecalho(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 75;
    const c1 = W * 0.38, c2 = W * 0.47, c3 = W * 0.15;

    // Col 1: Emitente
    this.box(doc, M, y, c1, h);
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000');
    doc.text(d.emitente.nome, M + P, y + P, { width: c1 - P * 2 });
    doc.fontSize(FS).font('Helvetica');
    const emitInfo = [
      d.emitente.endereco,
      d.emitente.bairro,
      `${this.fmtCep(d.emitente.cep)} - ${d.emitente.cidade} - ${d.emitente.uf}`,
      d.emitente.fone ? `Fone/Fax: ${d.emitente.fone}` : ''
    ].filter(Boolean).join('\n');
    doc.text(emitInfo, M + P, y + 16, { width: c1 - P * 2 });
    doc.fontSize(F).font('Helvetica');
    doc.text(`CNPJ/CPF: ${this.fmtDoc(d.emitente.cnpj)}  Insc.Estadual: ${d.emitente.ie}`, M + P, y + h - 12, {
      width: c1 - P * 2
    });

    // Col 2: DACTE title + identificacao (sem barcode aqui — ganha linha propria abaixo)
    const x2 = M + c1;
    this.box(doc, x2, y, c2, h);
    doc.fontSize(FL).font('Helvetica-Bold');
    doc.text('DACTE', x2, y + 3, { width: c2, align: 'center' });
    doc.fontSize(FS).font('Helvetica');
    doc.text('Documento Auxiliar do Conhecimento de Transporte Eletronico', x2 + 4, y + 17, {
      width: c2 - 8, align: 'center'
    });

    const idRowY = y + 32;
    const idCols = [
      ['MODELO', d.modelo], ['SERIE', d.serie], ['NUMERO', d.numero], ['FL', '1/1']
    ];
    let ix = x2 + 4;
    const idColW = (c2 - 8) * 0.16;
    for (const [lbl, val] of idCols) {
      this.label(doc, lbl, ix, idRowY);
      this.val(doc, val, ix, idRowY + 8, idColW, true);
      ix += idColW;
    }
    this.label(doc, 'DATA E HORA DE EMISSAO', ix, idRowY);
    this.val(doc, d.dataEmissao, ix, idRowY + 8, (c2 - 8) * 0.36 - 4);

    // Col 3: Modal
    const x3 = M + c1 + c2;
    this.box(doc, x3, y, c3, h);
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    doc.text('MODAL', x3, y + P, { width: c3, align: 'center' });
    doc.fillColor('#000000').fontSize(F).font('Helvetica-Bold');
    doc.text(d.modalTexto, x3, y + 12, { width: c3, align: 'center' });

    y += h;

    // Linha propria pro codigo de barras — largo e legivel, nao espremido
    // numa coluna estreita do cabecalho.
    const barH = 44;
    this.box(doc, M, y, W, barH);
    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text('CHAVE DE ACESSO', M + P, y + 2, { width: W - P * 2, align: 'center' });
    this.renderBarcode(doc, d.chaveAcesso, M + W * 0.15, y + 10, W * 0.7, 18);
    doc.fontSize(F).font('Helvetica');
    doc.text(d.chaveAcesso.replace(/(\d{4})/g, '$1 ').trim(), M + P, y + 32, {
      width: W - P * 2, align: 'center'
    });
    y += barH;

    // Linha de consulta de autenticidade (campo de conteudo variavel do
    // Manual do DACTE, secao 1.23 — obrigatorio logo abaixo da chave/barcode)
    const consultaH = 10;
    this.box(doc, M, y, W, consultaH);
    doc.fontSize(FS).font('Helvetica').fillColor('#000000');
    doc.text(
      'Consulta de autenticidade no portal nacional do CT-e, no site da Sefaz Autorizadora, ou em http://www.cte.fazenda.gov.br',
      M + P, y + 3, { width: W - P * 2, align: 'center' }
    );
    y += consultaH;

    // Tipo CTe / Tipo Servico
    const tRowH = RH;
    this.box(doc, M, y, W * 0.5, tRowH);
    this.label(doc, 'TIPO DO CTE', M + P, y + P);
    this.val(doc, this.tipoCteTexto(d.tipoCTe), M + P, y + 11, undefined, true);
    this.box(doc, M + W * 0.5, y, W * 0.5, tRowH);
    this.label(doc, 'TIPO DO SERVICO', M + W * 0.5 + P, y + P);
    this.val(doc, d.tipoServico, M + W * 0.5 + P, y + 11, undefined, true);

    return y + tRowH;
  }

  private tipoCteTexto(tpCTe: string): string {
    const map: Record<string, string> = {
      '0': 'Normal', '1': 'Complemento de Valores', '2': 'Anulacao', '3': 'Substituto'
    };
    return map[tpCTe] ?? tpCTe;
  }

  // === CFOP/NATUREZA + PROTOCOLO ===
  private naturezaProtocolo(doc: PdfDoc, d: DacteData, y: number): number {
    const c1 = W * 0.5, c2 = W * 0.5;
    this.box(doc, M, y, c1, RH);
    this.label(doc, 'CFOP - NATUREZA DA PRESTACAO', M + P, y + P);
    this.val(doc, `${d.cfop} - ${d.naturezaOperacao}`, M + P, y + 11, c1 - P * 2, true);

    this.box(doc, M + c1, y, c2, RH);
    this.label(doc, 'PROTOCOLO DE AUTORIZACAO DE USO', M + c1 + P, y + P);
    this.val(doc, `${d.protocolo} - ${d.dataAutorizacao}`, M + c1 + P, y + 11, c2 - P * 2, true);

    return y + RH;
  }

  // === INICIO / TERMINO DA PRESTACAO ===
  private inicioTermino(doc: PdfDoc, d: DacteData, y: number): number {
    const c1 = W * 0.5, c2 = W * 0.5;
    this.box(doc, M, y, c1, RH);
    this.label(doc, 'INICIO DA PRESTACAO', M + P, y + P);
    this.val(doc, `${d.origemMunicipio} - ${d.origemUf}`, M + P, y + 11, c1 - P * 2, true);

    this.box(doc, M + c1, y, c2, RH);
    this.label(doc, 'TERMINO DA PRESTACAO', M + c1 + P, y + P);
    this.val(doc, `${d.destinoMunicipio} - ${d.destinoUf}`, M + c1 + P, y + 11, c2 - P * 2, true);

    return y + RH;
  }

  // === REMETENTE/DESTINATARIO, EXPEDIDOR/RECEBEDOR ===
  private pessoa2col(
    doc: PdfDoc,
    tituloEsq: string,
    esq: DactePessoa | undefined,
    tituloDir: string,
    dir: DactePessoa | undefined,
    y: number
  ): number {
    if (!esq && !dir) return y;
    const h = 5 * 10 + 6;
    const c = W / 2;

    this.pessoaBox(doc, tituloEsq, esq, M, y, c, h);
    this.pessoaBox(doc, tituloDir, dir, M + c, y, c, h);

    return y + h;
  }

  private pessoaBox(doc: PdfDoc, titulo: string, p: DactePessoa | undefined, x: number, y: number, w: number, h: number): void {
    this.box(doc, x, y, w, h);
    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text(titulo, x + P, y + P, {});
    doc.fontSize(F).font('Helvetica-Bold');
    // Nome em uma unica linha, truncado com reticencias se necessario — o
    // gerador de referencia (NFePHP/sped-da) tambem renderiza esse campo sem
    // quebra de linha; permitir wrap aqui invade a linha do ENDERECO abaixo.
    doc.text(p?.nome ?? '', x + 70, y + P, {
      width: w - 70 - P,
      height: 9,
      lineBreak: false,
      ellipsis: true
    });

    let ly = y + 12;
    this.label(doc, 'ENDERECO', x + P, ly);
    this.val(doc, p?.endereco ?? ',', x + 55, ly, w - 55 - P);
    ly += 10;

    this.label(doc, 'MUNICIPIO', x + P, ly);
    this.val(doc, p ? `${p.cidade ?? ''} - ${p.cep ? this.fmtCep(p.cep) : ''}` : '-', x + 55, ly, w - 55 - P);
    ly += 10;

    this.label(doc, 'CNPJ/CPF', x + P, ly);
    this.val(doc, p?.cnpjCpf ? this.fmtDoc(p.cnpjCpf) : '', x + 55, ly, w * 0.5 - 55 - P);
    this.label(doc, 'INSC. ESTADUAL', x + w * 0.5, ly);
    this.val(doc, p?.ie ?? '', x + w * 0.5 + 55, ly, w * 0.5 - 55 - P);
    ly += 10;

    this.label(doc, 'PAIS', x + P, ly);
    this.val(doc, p?.pais ?? '', x + 55, ly, (w - 55 - P) * 0.6);
    this.label(doc, 'FONE', x + w * 0.6, ly);
    this.val(doc, p?.fone ?? '', x + w * 0.6 + 25, ly);
  }

  // === TOMADOR ===
  private tomador(doc: PdfDoc, d: DacteData, y: number): number {
    if (!d.tomador) return y;
    const h = 42;
    this.box(doc, M, y, W, h);
    const t = d.tomador;

    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text('TOMADOR DO SERVICO', M + P, y + P, {});
    doc.fontSize(F);
    doc.text(t.nome, M + 90, y + P, { width: W - 90 - P, height: 9, lineBreak: false, ellipsis: true });

    this.label(doc, 'ENDERECO', M + P, y + 12);
    this.val(doc, t.endereco ?? '', M + 55, y + 12, W - 60);

    this.label(doc, 'MUNICIPIO', M + P, y + 22);
    this.val(doc, t.cidade ?? '', M + 55, y + 22, W * 0.4 - 55);
    this.label(doc, 'UF', M + W * 0.45, y + 22);
    this.val(doc, t.uf ?? '', M + W * 0.45 + 15, y + 22);
    this.label(doc, 'CEP', M + W * 0.55, y + 22);
    this.val(doc, t.cep ? this.fmtCep(t.cep) : '', M + W * 0.55 + 18, y + 22, W * 0.45 - 18 - P);

    this.label(doc, 'CNPJ/CPF', M + P, y + 32);
    this.val(doc, this.fmtDoc(t.cnpjCpf), M + 55, y + 32, W * 0.2);
    this.label(doc, 'INSCRICAO ESTADUAL', M + W * 0.35, y + 32);
    this.val(doc, t.ie ?? '', M + W * 0.35 + 75, y + 32);
    this.label(doc, 'PAIS', M + W * 0.65, y + 32);
    this.val(doc, t.pais ?? '', M + W * 0.65 + 20, y + 32);
    this.label(doc, 'FONE', M + W * 0.82, y + 32);
    this.val(doc, t.fone ?? '', M + W * 0.82 + 22, y + 32);

    return y + h;
  }

  // === PRODUTO PREDOMINANTE / CARGA ===
  private carga(doc: PdfDoc, d: DacteData, y: number): number {
    const c1 = W * 0.35, c2 = W * 0.45, c3 = W * 0.20;

    this.box(doc, M, y, c1, RH);
    this.label(doc, 'PRODUTO PREDOMINANTE', M + P, y + P);
    this.val(doc, d.produtoPredominante, M + P, y + 11, c1 - P * 2, true);

    this.box(doc, M + c1, y, c2, RH);
    this.label(doc, 'OUTRAS CARACTERISTICAS DA CARGA', M + c1 + P, y + P);
    this.val(doc, d.outrasCaracteristicasCarga ?? '', M + c1 + P, y + 11, c2 - P * 2);

    this.box(doc, M + c1 + c2, y, c3, RH);
    this.label(doc, 'VALOR TOTAL DA MERCADORIA', M + c1 + c2 + P, y + P);
    this.valRight(doc, this.fmtNum(d.valorCarga, 2), M + c1 + c2 + P, y + 11, c3 - P * 2);

    y += RH;

    // Linha um pouco mais alta que RH: a celula de peso bruto tem 2 linhas
    // (rotulo "TP MED/UN.MED" + "PESO BRUTO"/valor), que nao cabem no RH
    // padrao sem estourar o rodape da caixa.
    const medH = RH + 6;
    const q = [W * 0.25, W * 0.25, W * 0.25, W * 0.13, W * 0.12];
    let x = M;
    for (let i = 0; i < 3; i++) {
      this.box(doc, x, y, q[i], medH);
      this.label(doc, 'TP MED / UN. MED', x + P, y + P);
      if (i === 0 && d.pesoBruto) {
        this.val(doc, `PESO BRUTO\n${this.fmtNum(d.pesoBruto, 4)} KG`, x + P, y + 10, q[i] - P * 2, true);
      }
      x += q[i];
    }
    this.box(doc, x, y, q[3], medH);
    this.label(doc, 'CUBAGEM(M3)', x + P, y + P);
    x += q[3];
    this.box(doc, x, y, q[4], medH);
    this.label(doc, 'QTDE(VOL)', x + P, y + P);
    this.val(doc, d.quantidadeVolumes ? this.fmtNum(d.quantidadeVolumes, 3) : '', x + P, y + 11, q[4] - P * 2, true);
    y += medH;

    // Seguro fica numa linha propria, largura toda — evita espremer os 5
    // campos de carga acima numa fracao da largura so' pra abrir espaco.
    if (d.seguro) {
      this.seguro(doc, d, M, y, W, RH);
      y += RH;
    }

    return y;
  }

  // === SEGURADORA ===
  private seguro(doc: PdfDoc, d: DacteData, x: number, y: number, w: number, h: number): void {
    if (!d.seguro) return;
    const cw = w / 3;

    this.box(doc, x, y, w, h);
    this.label(doc, 'NOME DA SEGURADORA', x + P, y + P);
    this.val(doc, d.seguro.nomeSeguradora, x + 90, y + P, w - 90 - P, true);

    const ly = y + 12;
    this.label(doc, 'RESPONSAVEL', x + P, ly);
    this.val(doc, d.seguro.responsavel ?? '', x + 60, ly, cw - 60 - P);

    this.label(doc, 'NUMERO DA APOLICE', x + cw, ly);
    this.val(doc, d.seguro.numeroApolice ?? '', x + cw + 75, ly, cw - 75 - P);

    this.label(doc, 'NUMERO DA AVERBACAO', x + cw * 2, ly);
    this.val(doc, d.seguro.numeroAverbacao ?? '', x + cw * 2 + 85, ly, cw - 85 - P);
  }

  // === COMPONENTES DO VALOR DA PRESTACAO ===
  private componentes(doc: PdfDoc, d: DacteData, y: number): number {
    this.sectionTitle(doc, 'COMPONENTES DO VALOR DA PRESTACAO DO SERVICO', y);
    y += 9;

    const c1 = W * 0.27, c2 = W * 0.27, c3 = W * 0.27, c4 = W * 0.19;
    const lh = 9;
    const linhas = Math.max(1, Math.ceil(d.prestacao.componentes.length / 3));

    // Cabecalho das colunas NOME/VALOR, repetido 3x (uma por coluna de par)
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    for (const col of [0, 1, 2]) {
      const cx = M + [0, c1, c1 + c2][col];
      doc.text('NOME', cx + P, y, {});
      doc.text('VALOR', cx + [c1, c2, c3][col] - 45, y, { width: 42, align: 'right' });
    }
    doc.fillColor('#000000');
    y += lh;

    doc.fontSize(FS).font('Helvetica');
    for (let i = 0; i < linhas; i++) {
      const rowY = y + i * lh;
      for (let col = 0; col < 3; col++) {
        const comp = d.prestacao.componentes[i * 3 + col];
        if (!comp) continue;
        const cx = M + [c1, c2, c3][col] * 0 + [0, c1, c1 + c2][col];
        doc.text(comp.nome.toUpperCase(), cx + P, rowY, {});
        doc.font('Helvetica-Bold');
        doc.text(this.fmtNum(comp.valor, 2), cx + [c1, c2, c3][col] - 45, rowY, { width: 42, align: 'right' });
        doc.font('Helvetica');
      }
    }

    const boxH = Math.max(linhas * lh + 4, 40) + lh;
    this.box(doc, M, y - 2 - lh, c1 + c2 + c3, boxH);
    this.box(doc, M + c1 + c2 + c3, y - 2 - lh, c4, boxH);

    doc.fontSize(FS).font('Helvetica');
    doc.text('VALOR TOTAL DO SERVICO', M + c1 + c2 + c3 + P, y - 1, { width: c4 - P * 2, align: 'center' });
    doc.fontSize(9).font('Helvetica-Bold');
    doc.text(`${this.fmtNum(d.prestacao.valorTotal, 2)}`, M + c1 + c2 + c3, y + 7, { width: c4, align: 'center' });

    doc.fontSize(FS).font('Helvetica');
    doc.text('VALOR A RECEBER', M + c1 + c2 + c3 + P, y + 19, { width: c4 - P * 2, align: 'center' });
    doc.fontSize(9).font('Helvetica-Bold');
    doc.text(`${this.fmtNum(d.prestacao.valorReceber, 2)}`, M + c1 + c2 + c3, y + 27, {
      width: c4, align: 'center'
    });

    return y - 2 - lh + boxH;
  }

  // === INFORMACOES RELATIVAS AO IMPOSTO ===
  private impostos(doc: PdfDoc, d: DacteData, y: number): number {
    this.sectionTitle(doc, 'INFORMACOES RELATIVAS AO IMPOSTO', y);
    y += 9;

    const cols = [
      { label: 'SITUACAO TRIBUTARIA', width: W * 0.34 },
      { label: 'BASE DE CALCULO', width: W * 0.16 },
      { label: 'ALIQ ICMS', width: W * 0.12 },
      { label: 'VALOR ICMS', width: W * 0.16 },
      { label: '% RED. BC ICMS', width: W * 0.11 },
      { label: 'VALOR ICMS ST', width: W * 0.11 }
    ];
    const h = RH;
    this.box(doc, M, y, W, h);

    let x = M;
    for (const c of cols) {
      this.label(doc, c.label, x + P, y + P);
      x += c.width;
    }

    const imp = d.impostos[0];
    x = M;
    doc.fontSize(F).font(imp ? 'Helvetica-Bold' : 'Helvetica');
    doc.fillColor('#000000');
    doc.text(imp?.situacaoTributaria ?? '', x + P, y + 11, { width: cols[0].width - P * 2 });
    x += cols[0].width;
    doc.text(imp ? this.fmtNum(imp.baseCalculo, 2) : '', x + P, y + 11, { width: cols[1].width - P * 2 });
    x += cols[1].width;
    doc.text(imp ? this.fmtNum(imp.aliquota, 2) : '', x + P, y + 11, { width: cols[2].width - P * 2 });
    x += cols[2].width;
    doc.text(imp ? this.fmtNum(imp.valor, 2) : '', x + P, y + 11, { width: cols[3].width - P * 2 });
    x += cols[3].width;
    doc.text(imp?.reducaoBc ? this.fmtNum(imp.reducaoBc, 2) : '', x + P, y + 11, { width: cols[4].width - P * 2 });
    x += cols[4].width;
    doc.text(imp?.icmsSubstituicao ? this.fmtNum(imp.icmsSubstituicao, 2) : '', x + P, y + 11, {
      width: cols[5].width - P * 2
    });

    return y + h;
  }

  // === DOCUMENTOS ORIGINARIOS ===
  private documentosOriginarios(doc: PdfDoc, d: DacteData, y: number): number {
    this.sectionTitle(doc, 'DOCUMENTOS ORIGINARIOS', y);
    y += 9;

    // Uma linha por documento (nao duas colunas lado a lado): a chave da
    // NF-e referenciada tem 44 digitos e nao cabe numa coluna estreita.
    const cw = [W * 0.10, W * 0.62, W * 0.28];
    const headerLabels = ['TIPO DOC', 'CNPJ/CHAVE/OBS', 'SERIE/NRO. DOCUMENTO'];

    const linhas = Math.max(1, d.documentosOriginarios.length);
    const h = 9 + linhas * 9;
    this.box(doc, M, y, W, h);

    let x = M;
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    for (let i = 0; i < cw.length; i++) {
      doc.text(headerLabels[i], x + P, y + P, { width: cw[i] - P * 2 });
      x += cw[i];
    }

    doc.fillColor('#000000').font('Helvetica');
    for (let i = 0; i < d.documentosOriginarios.length; i++) {
      const rowY = y + 9 + i * 9;
      const item = d.documentosOriginarios[i];
      doc.text(item.tipo, M + P, rowY, { width: cw[0] - P * 2 });
      doc.text(item.cnpjCpfEmitente, M + cw[0] + P, rowY, { width: cw[1] - P * 2, lineBreak: false });
      doc.text(item.serieNumero, M + cw[0] + cw[1] + P, rowY, { width: cw[2] - P * 2 });
    }

    return y + h;
  }

  // === OBSERVACOES GERAIS ===
  private observacoes(doc: PdfDoc, d: DacteData, y: number): number {
    this.sectionTitle(doc, 'OBSERVACOES GERAIS', y);
    y += 9;
    const h = 36;
    this.box(doc, M, y, W, h);
    doc.fontSize(FS).font('Helvetica').fillColor('#000000');
    doc.text(d.observacoes ?? '', M + P, y + P, { width: W - P * 2, height: h - P * 2 });
    return y + h;
  }

  // === MODAL RODOVIARIO ===
  private modalRodoviario(doc: PdfDoc, d: DacteData, y: number): number {
    if (!d.rodoviario) return y;
    this.sectionTitle(doc, 'DADOS ESPECIFICOS DO MODAL RODOVIARIO', y);
    y += 9;
    const h = RH;
    const c1 = W * 0.2, c2 = W * 0.8;

    this.box(doc, M, y, c1, h);
    this.label(doc, 'RNTRC DA EMPRESA', M + P, y + P);
    this.val(doc, d.rodoviario.rntrc ?? '', M + P, y + 11, c1 - P * 2, true);

    this.box(doc, M + c1, y, c2, h);
    doc.fontSize(FS).font('Helvetica');
    doc.text(
      'ESTE CONHECIMENTO DE TRANSPORTE ATENDE A LEGISLACAO DE TRANSPORTE RODOVIARIO EM VIGOR',
      M + c1 + P, y + 6, { width: c2 - P * 2, align: 'center' }
    );

    return y + h;
  }

  // === USO EXCLUSIVO DO EMISSOR / RESERVADO AO FISCO ===
  private usoEmissorFisco(doc: PdfDoc, d: DacteData, y: number): void {
    const h = RH;
    const c1 = W * 0.6, c2 = W * 0.4;
    this.box(doc, M, y, c1, h);
    this.label(doc, 'USO EXCLUSIVO DO EMISSOR DO CT-E', M + P, y + P);

    this.box(doc, M + c1, y, c2, h);
    this.label(doc, 'RESERVADO AO FISCO', M + c1 + P, y + P);
  }

  // === BARCODE ===
  private renderBarcode(doc: PdfDoc, chave: string, x: number, y: number, maxW: number, h: number): void {
    try {
      const bars = encodeCode128C(chave);
      const totalW = getBarcodeWidth(bars);
      const s = maxW / totalW;
      for (const bar of bars) {
        if (bar.isBar) doc.rect(x + bar.x * s, y, bar.width * s, h).fill('black');
      }
    } catch {
      doc.fontSize(FS).font('Helvetica');
      doc.text('CODIGO DE BARRAS INDISPONIVEL', x, y + h / 2, { width: maxW, align: 'center' });
    }
  }

  // === HELPERS ===
  private box(doc: PdfDoc, x: number, y: number, w: number, h: number): void {
    doc.lineWidth(0.5).rect(x, y, w, h).stroke('#000000');
  }

  private sectionTitle(doc: PdfDoc, title: string, y: number): void {
    doc.rect(M, y, W, 9).fill('#E0E0E0');
    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text(title, M + P, y + 1.5, { width: W });
  }

  private label(doc: PdfDoc, text: string, x: number, y: number): void {
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    doc.text(text, x, y, { lineBreak: false });
    doc.fillColor('#000000');
  }

  private val(doc: PdfDoc, text: string, x: number, y: number, w?: number, bold?: boolean): void {
    doc.fontSize(F).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000000');
    doc.text(text, x, y, w ? { width: w, lineBreak: false } : { lineBreak: false });
  }

  private valRight(doc: PdfDoc, text: string, x: number, y: number, w: number): void {
    doc.fontSize(F).font('Helvetica-Bold').fillColor('#000000');
    doc.text(text, x, y, { width: w, align: 'right' });
  }

  private fmtDoc(value: string): string {
    if (value.length === 14) return value.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    if (value.length === 11) return value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
    return value;
  }

  private fmtCep(cep: string): string {
    if (cep.length === 8) return cep.replace(/^(\d{5})(\d{3})$/, '$1-$2');
    return cep;
  }

  private fmtNum(value: string, decimals: number): string {
    const num = parseFloat(value);
    if (isNaN(num)) return value;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
}
