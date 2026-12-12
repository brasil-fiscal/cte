import type { DacteData, DacteParticipante } from './dacte-parser';
import { formatarChave } from './dacte-parser';
import { encodeChaveAcesso, getBarcodeWidth } from './barcode128';
import { CTeError } from '@cte/shared/errors/CTeError';

interface PdfDoc {
  on(event: string, handler: (...args: unknown[]) => void): PdfDoc;
  end(): void;
  fontSize(size: number): PdfDoc;
  font(name: string): PdfDoc;
  fillColor(color: string): PdfDoc;
  lineWidth(width: number): PdfDoc;
  text(text: string, x: number, y: number, options?: Record<string, unknown>): PdfDoc;
  rect(x: number, y: number, w: number, h: number): PdfDoc;
  stroke(color?: string): PdfDoc;
  fill(color?: string): PdfDoc;
  image(src: Buffer, x: number, y: number, options?: Record<string, unknown>): PdfDoc;
}

type PdfCtor = new (options: Record<string, unknown>) => PdfDoc;

const M = 20;
const W = 595.28 - M * 2;
const F = 7;
const FS = 5.5;
const P = 3;
const LC = '#555555';
const MAX_DOCUMENTOS = 20;

async function loadPdfKit(): Promise<PdfCtor> {
  try {
    const mod = await import('pdfkit');
    return (mod.default ?? mod) as unknown as PdfCtor;
  } catch {
    throw new CTeError('pdfkit nao esta instalado. Instale com: npm install pdfkit');
  }
}

async function gerarQrPng(url: string): Promise<Buffer> {
  let mod: typeof import('qrcode');
  try {
    mod = await import('qrcode');
  } catch {
    throw new CTeError('qrcode nao esta instalado. Instale com: npm install qrcode');
  }
  return mod.toBuffer(url, { type: 'png', width: 200, margin: 0, errorCorrectionLevel: 'M' });
}

function fmtCep(cep: string): string {
  return /^\d{8}$/.test(cep) ? cep.replace(/^(\d{5})(\d{3})$/, '$1-$2') : cep;
}

/** DACTE retrato A4 (Anexo II do MOC 4.00), uma pagina. */
export class DacteGenerator {
  async generate(d: DacteData): Promise<Buffer> {
    const PDFDocument = await loadPdfKit();
    const qr = d.qrCode ? await gerarQrPng(d.qrCode) : undefined;

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: M });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: unknown) => chunks.push(chunk as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      try {
        this.render(doc, d, qr);
        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  private render(doc: PdfDoc, d: DacteData, qr: Buffer | undefined): void {
    this.marcaDagua(doc, d);
    let y = M;
    y = this.cabecalho(doc, d, qr, y);
    y = this.identificacao(doc, d, y);
    y = this.participantes(doc, d, y);
    y = this.carga(doc, d, y);
    y = this.valores(doc, d, y);
    y = this.icms(doc, d, y);
    y = this.documentos(doc, d, y);
    y = this.rodoviario(doc, d, y);
    this.observacoes(doc, d, y);
  }

  private marcaDagua(doc: PdfDoc, d: DacteData): void {
    const texto = !d.protocolo ? 'CT-e NAO AUTORIZADO' : d.tpAmb === '2' ? 'SEM VALOR FISCAL' : '';
    if (!texto) return;
    doc.fontSize(40).font('Helvetica-Bold').fillColor('#E6E6E6');
    doc.text(texto, M, 420, { width: W, align: 'center' });
    doc.fillColor('#000000');
  }

  private cabecalho(doc: PdfDoc, d: DacteData, qr: Buffer | undefined, y: number): number {
    const h = 84;
    const w1 = W * 0.42;
    const w2 = W * 0.2;
    const w3 = W - w1 - w2;
    const e = d.emitente;

    this.box(doc, M, y, w1, h);
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000');
    doc.text(e.nome, M + P, y + P + 2, { width: w1 - 2 * P, height: 24 });
    doc.fontSize(F).font('Helvetica');
    doc.text(e.endereco, M + P, y + 30, { width: w1 - 2 * P, lineBreak: false });
    doc.text(`${e.municipio} - ${e.uf}${e.cep ? '  CEP ' + fmtCep(e.cep) : ''}`, M + P, y + 42, {
      width: w1 - 2 * P,
      lineBreak: false
    });
    doc.text(`CNPJ/CPF ${e.documento}   IE ${e.ie ?? ''}`, M + P, y + 54, {
      width: w1 - 2 * P,
      lineBreak: false
    });
    if (e.telefone) {
      doc.text(`FONE ${e.telefone}`, M + P, y + 66, { width: w1 - 2 * P, lineBreak: false });
    }

    const x2 = M + w1;
    this.box(doc, x2, y, w2, h);
    doc.fontSize(14).font('Helvetica-Bold');
    doc.text('DACTE', x2, y + 10, { width: w2, align: 'center' });
    doc.fontSize(FS).font('Helvetica');
    doc.text('Documento Auxiliar do Conhecimento de Transporte Eletronico', x2 + P, y + 30, {
      width: w2 - 2 * P,
      align: 'center'
    });
    doc.fontSize(F).font('Helvetica-Bold');
    doc.text('MODAL RODOVIARIO', x2, y + 62, { width: w2, align: 'center' });

    const x3 = x2 + w2;
    this.box(doc, x3, y, w3, h);
    const lado = h - 2 * P;
    if (qr) {
      doc.image(qr, x3 + w3 - lado - P, y + P, { width: lado, height: lado });
    }
    const wt = w3 - (qr ? lado + P : 0) - 2 * P;
    this.label(doc, 'MODELO / SERIE / NUMERO', x3 + P, y + P);
    this.val(doc, `57 / ${d.serie} / ${d.numero}`, x3 + P, y + P + 8, wt, true);
    this.label(doc, 'DATA E HORA DE EMISSAO', x3 + P, y + 30);
    this.val(doc, d.dataEmissao, x3 + P, y + 38, wt);
    this.label(doc, 'FOLHA', x3 + P, y + 58);
    this.val(doc, '1/1', x3 + P, y + 66, wt);
    return y + h;
  }

  private identificacao(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 44;
    const xInfo = M + W * 0.58;
    const wInfo = W * 0.42 - P;
    this.box(doc, M, y, W, h);
    this.renderBarcode(doc, d.chave, M + P, y + P, W * 0.55, h - 2 * P);
    this.label(doc, 'CHAVE DE ACESSO', xInfo, y + P);
    this.val(doc, formatarChave(d.chave), xInfo, y + 11, wInfo, true);
    this.label(doc, 'PROTOCOLO DE AUTORIZACAO DE USO', xInfo, y + 23);
    this.val(
      doc,
      d.protocolo ? `${d.protocolo}  ${d.dataAutorizacao ?? ''}` : 'NAO AUTORIZADO',
      xInfo,
      y + 31,
      wInfo
    );
    return this.campos(
      doc,
      [
        ['CFOP - NATUREZA DA PRESTACAO', `${d.cfop} - ${d.naturezaOperacao}`],
        ['INICIO DA PRESTACAO', d.inicio],
        ['TERMINO DA PRESTACAO', d.fim]
      ],
      y + h
    );
  }

  private participantes(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 50;
    const w = W / 2;
    const blocos: [string, DacteParticipante | undefined][] = [
      ['REMETENTE', d.remetente],
      ['DESTINATARIO', d.destinatario],
      ['EXPEDIDOR', d.expedidor],
      ['RECEBEDOR', d.recebedor]
    ];
    blocos.forEach(([titulo, p], i) => {
      this.participante(doc, titulo, p, M + w * (i % 2), y + h * Math.floor(i / 2), w, h);
    });
    const yTomador = y + h * 2;
    this.participante(
      doc,
      `TOMADOR DO SERVICO (${d.tomador.papel})`,
      d.tomador.participante,
      M,
      yTomador,
      W,
      h
    );
    return yTomador + h;
  }

  private participante(
    doc: PdfDoc,
    titulo: string,
    p: DacteParticipante | undefined,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    this.box(doc, x, y, w, h);
    this.label(doc, titulo, x + P, y + P);
    if (!p) return;
    const opcoes = { width: w - 2 * P, lineBreak: false };
    doc.fontSize(F).font('Helvetica-Bold').fillColor('#000000');
    doc.text(p.nome, x + P, y + 11, opcoes);
    doc.font('Helvetica');
    doc.text(p.endereco, x + P, y + 20, opcoes);
    doc.text(`${p.municipio} - ${p.uf}${p.cep ? '  CEP ' + fmtCep(p.cep) : ''}`, x + P, y + 29, opcoes);
    doc.text(
      `CNPJ/CPF ${p.documento}${p.ie ? '   IE ' + p.ie : ''}${p.telefone ? '   FONE ' + p.telefone : ''}`,
      x + P,
      y + 38,
      opcoes
    );
  }

  private carga(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES DA CARGA', y);
    y = this.campos(
      doc,
      [
        ['PRODUTO PREDOMINANTE', d.produtoPredominante],
        ['OUTRAS CARACTERISTICAS', d.outrasCaracteristicas ?? ''],
        ['VALOR TOTAL DA CARGA', d.valorCarga ?? '']
      ],
      y
    );
    const quantidades = d.quantidades.map(
      (q): [string, string] => [`${q.tipo} (${q.unidade})`, q.quantidade]
    );
    for (let i = 0; i < quantidades.length; i += 4) {
      y = this.campos(doc, quantidades.slice(i, i + 4), y);
    }
    return y;
  }

  private valores(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'COMPONENTES DO VALOR DA PRESTACAO DO SERVICO', y);
    const itens: [string, string][] = [
      ...d.componentes.map((c): [string, string] => [c.nome, c.valor]),
      ['VALOR TOTAL DO SERVICO', d.valorTotal],
      ['VALOR A RECEBER', d.valorReceber]
    ];
    for (let i = 0; i < itens.length; i += 4) {
      y = this.campos(doc, itens.slice(i, i + 4), y);
    }
    return y;
  }

  private icms(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES RELATIVAS AO IMPOSTO', y);
    return this.campos(
      doc,
      [
        ['SITUACAO TRIBUTARIA', d.icms.situacao],
        ['BASE DE CALCULO', d.icms.baseCalculo ?? ''],
        ['ALIQ. ICMS', d.icms.aliquota ?? ''],
        ['VALOR ICMS', d.icms.valor ?? ''],
        ['% RED. BC', d.icms.reducao ?? '']
      ],
      y
    );
  }

  private documentos(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'DOCUMENTOS ORIGINARIOS', y);
    const linhas = d.documentos.slice(0, MAX_DOCUMENTOS);
    if (d.documentos.length > MAX_DOCUMENTOS) {
      linhas.push(`+ ${d.documentos.length - MAX_DOCUMENTOS} documento(s) no XML`);
    }
    const h = 10 * Math.max(1, Math.ceil(linhas.length / 2)) + 2 * P;
    this.box(doc, M, y, W, h);
    doc.fontSize(F).font('Helvetica').fillColor('#000000');
    linhas.forEach((linha, i) => {
      doc.text(linha, M + P + (i % 2) * (W / 2), y + P + 10 * Math.floor(i / 2), {
        width: W / 2 - 2 * P,
        lineBreak: false
      });
    });
    return y + h;
  }

  private rodoviario(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES ESPECIFICAS DO MODAL RODOVIARIO', y);
    return this.campos(doc, [['RNTRC DA EMPRESA', d.rntrc]], y);
  }

  private observacoes(doc: PdfDoc, d: DacteData, y: number): void {
    y = this.secao(doc, 'OBSERVACOES', y);
    const h = 60;
    this.box(doc, M, y, W, h);
    doc.fontSize(F).font('Helvetica').fillColor('#000000');
    doc.text(d.observacoes ?? '', M + P, y + P, { width: W - 2 * P, height: h - 2 * P });
  }

  // === primitivas ===

  private campos(doc: PdfDoc, campos: [string, string][], y: number, h = 20): number {
    const w = W / campos.length;
    campos.forEach(([rotulo, valor], i) => {
      const x = M + w * i;
      this.box(doc, x, y, w, h);
      this.label(doc, rotulo, x + P, y + P);
      this.val(doc, valor, x + P, y + P + 8, w - 2 * P);
    });
    return y + h;
  }

  private secao(doc: PdfDoc, titulo: string, y: number): number {
    doc.rect(M, y, W, 10).fill('#E0E0E0');
    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text(titulo, M + P, y + 2, { width: W, lineBreak: false });
    return y + 10;
  }

  private box(doc: PdfDoc, x: number, y: number, w: number, h: number): void {
    doc.lineWidth(0.5).rect(x, y, w, h).stroke('#000000');
  }

  private label(doc: PdfDoc, texto: string, x: number, y: number): void {
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    doc.text(texto, x, y, { lineBreak: false });
    doc.fillColor('#000000');
  }

  private val(doc: PdfDoc, texto: string, x: number, y: number, w: number, bold = false): void {
    doc.fontSize(F).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000000');
    doc.text(texto, x, y, { width: w, lineBreak: false });
  }

  private renderBarcode(doc: PdfDoc, chave: string, x: number, y: number, maxW: number, h: number): void {
    try {
      const barras = encodeChaveAcesso(chave);
      const escala = maxW / getBarcodeWidth(barras);
      for (const barra of barras) {
        if (barra.isBar) doc.rect(x + barra.x * escala, y, barra.width * escala, h).fill('black');
      }
    } catch {
      doc.fontSize(FS).font('Helvetica');
      doc.text('CODIGO DE BARRAS INDISPONIVEL', x, y + h / 2, { width: maxW, align: 'center' });
    }
  }
}
