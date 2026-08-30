import { CTeError } from '@cte/shared/errors/CTeError';

export type DacteEmitente = {
  readonly nome: string;
  readonly fantasia?: string;
  readonly cnpj: string;
  readonly ie: string;
  readonly endereco: string;
  readonly bairro: string;
  readonly cidade: string;
  readonly uf: string;
  readonly cep: string;
  readonly fone?: string;
};

export type DactePessoa = {
  readonly nome: string;
  readonly cnpjCpf: string;
  readonly ie?: string;
  readonly endereco?: string;
  readonly bairro?: string;
  readonly cidade?: string;
  readonly uf?: string;
  readonly cep?: string;
  readonly pais?: string;
  readonly fone?: string;
};

export type DacteComponente = {
  readonly nome: string;
  readonly valor: string;
};

export type DactePrestacao = {
  readonly valorTotal: string;
  readonly valorReceber: string;
  readonly componentes: readonly DacteComponente[];
};

export type DacteImposto = {
  readonly situacaoTributaria: string;
  readonly baseCalculo: string;
  readonly aliquota: string;
  readonly valor: string;
  readonly reducaoBc?: string;
  readonly icmsSubstituicao?: string;
};

export type DacteDocumentoOriginario = {
  readonly tipo: string;
  readonly cnpjCpfEmitente: string;
  readonly serieNumero: string;
};

export type DacteRodoviario = {
  readonly rntrc?: string;
  readonly ciot?: string;
  readonly lotacao?: boolean;
  readonly dataPrevistaEntrega?: string;
  readonly veiculoPlaca?: string;
  readonly veiculoUf?: string;
  readonly motoristaNome?: string;
  readonly motoristaCpf?: string;
};

export type DacteSeguro = {
  readonly nomeSeguradora: string;
  readonly responsavel?: string;
  readonly numeroApolice?: string;
  readonly numeroAverbacao?: string;
};

export type DacteData = {
  readonly chaveAcesso: string;
  readonly modal: string;
  readonly modalTexto: string;
  readonly modelo: string;
  readonly serie: string;
  readonly numero: string;
  readonly dataEmissao: string;
  readonly tipoCTe: string;
  readonly tipoServico: string;
  readonly cfop: string;
  readonly naturezaOperacao: string;
  readonly origemUf: string;
  readonly origemMunicipio: string;
  readonly destinoUf: string;
  readonly destinoMunicipio: string;
  readonly emitente: DacteEmitente;
  readonly remetente?: DactePessoa;
  readonly destinatario?: DactePessoa;
  readonly expedidor?: DactePessoa;
  readonly recebedor?: DactePessoa;
  readonly tomador?: DactePessoa;
  readonly produtoPredominante: string;
  readonly outrasCaracteristicasCarga?: string;
  readonly valorCarga: string;
  readonly pesoBruto?: string;
  readonly quantidadeVolumes?: string;
  readonly seguro?: DacteSeguro;
  readonly prestacao: DactePrestacao;
  readonly impostos: readonly DacteImposto[];
  readonly documentosOriginarios: readonly DacteDocumentoOriginario[];
  readonly rodoviario?: DacteRodoviario;
  readonly observacoes?: string;
  readonly protocolo: string;
  readonly dataAutorizacao: string;
};

const TIPO_SERVICO_TEXTO: Record<string, string> = {
  '0': 'Normal',
  '1': 'Subcontratação',
  '2': 'Redespacho',
  '3': 'Redespacho Intermediário',
  '4': 'Serviço Vinculado a Multimodal',
  '5': 'Transporte de Pessoas',
  '6': 'Transporte de Valores'
};

const MODAL_TEXTO: Record<string, string> = {
  '01': 'Rodoviário',
  '02': 'Aéreo',
  '03': 'Aquaviário',
  '04': 'Ferroviário',
  '05': 'Dutoviário',
  '06': 'Multimodal'
};

const CST_ICMS_TEXTO: Record<string, string> = {
  ICMS00: '00 - Tributação Normal do ICMS',
  ICMS20: '20 - Tributação com BC Reduzida do ICMS',
  ICMS45: '45 - ICMS Isento, Não Tributado ou Diferido',
  ICMS60: '60 - ICMS Cobrado por Substituição Tributária',
  ICMS90: '90 - ICMS Outros',
  ICMSOutraUF: 'ICMS Devido à UF de Origem, Distinta da do Emitente',
  ICMSSN: 'Simples Nacional'
};

/**
 * Parseia o XML autorizado de um CT-e (cteProc/protCTe + CTe) para os dados
 * necessarios ao DACTE. Cobre o modal rodoviario com mais detalhe (mais
 * comum no Brasil); demais modais tem os campos gerais (emitente, remetente,
 * destinatario, carga, prestacao, impostos) mas nao os campos especificos de
 * modal (aereo, aquaviario, ferroviario, dutoviario, multimodal) — ver
 * PLANO.md para o roadmap de cobertura dos demais modais.
 */
export function parseCTeXml(xml: string): DacteData {
  const chaveAcesso = extractAttr(xml, 'infCte', 'Id')?.replace('CTe', '') ?? '';
  if (!chaveAcesso || chaveAcesso.length !== 44) {
    throw new CTeError('XML invalido: chave de acesso nao encontrada em infCte[@Id]');
  }

  const ide = extractBlock(xml, 'ide');
  const emit = extractBlock(xml, 'emit');
  const rem = extractBlock(xml, 'rem');
  const dest = extractBlock(xml, 'dest');
  const exped = extractBlock(xml, 'exped');
  const receb = extractBlock(xml, 'receb');
  const toma4 = extractBlock(xml, 'toma4');
  const vPrest = extractBlock(xml, 'vPrest');
  const infCarga = extractBlock(xml, 'infCarga');
  const rodo = extractBlock(xml, 'rodo');
  const infProt = extractBlock(xml, 'infProt');

  const emitEnder = extractBlock(emit, 'enderEmit');
  const modal = xmlTag(ide, 'modal') ?? '01';

  return {
    chaveAcesso,
    modal,
    modalTexto: MODAL_TEXTO[modal] ?? modal,
    modelo: xmlTag(ide, 'mod') ?? '57',
    serie: xmlTag(ide, 'serie') ?? '',
    numero: xmlTag(ide, 'nCT') ?? '',
    dataEmissao: formatDate(xmlTag(ide, 'dhEmi') ?? ''),
    tipoCTe: xmlTag(ide, 'tpCTe') ?? '0',
    tipoServico: TIPO_SERVICO_TEXTO[xmlTag(ide, 'tpServ') ?? ''] ?? xmlTag(ide, 'tpServ') ?? '',
    cfop: xmlTag(ide, 'CFOP') ?? '',
    naturezaOperacao: xmlTag(ide, 'natOp') ?? '',
    origemUf: xmlTag(ide, 'UFIni') ?? '',
    origemMunicipio: xmlTag(ide, 'xMunIni') ?? '',
    destinoUf: xmlTag(ide, 'UFFim') ?? '',
    destinoMunicipio: xmlTag(ide, 'xMunFim') ?? '',
    emitente: {
      nome: xmlTag(emit, 'xNome') ?? '',
      fantasia: xmlTag(emit, 'xFant') ?? undefined,
      cnpj: xmlTag(emit, 'CNPJ') ?? '',
      ie: xmlTag(emit, 'IE') ?? '',
      endereco: `${xmlTag(emitEnder, 'xLgr') ?? ''}, ${xmlTag(emitEnder, 'nro') ?? ''}`,
      bairro: xmlTag(emitEnder, 'xBairro') ?? '',
      cidade: xmlTag(emitEnder, 'xMun') ?? '',
      uf: xmlTag(emitEnder, 'UF') ?? '',
      cep: xmlTag(emitEnder, 'CEP') ?? '',
      fone: xmlTag(emitEnder, 'fone') ?? undefined
    },
    remetente: parsePessoa(rem, 'enderReme'),
    destinatario: parsePessoa(dest, 'enderDest'),
    expedidor: parsePessoa(exped, 'enderExped'),
    recebedor: parsePessoa(receb, 'enderReceb'),
    tomador: parseTomador(ide, xml, toma4, { rem, dest, exped, receb }),
    produtoPredominante: xmlTag(infCarga, 'proPred') ?? '',
    outrasCaracteristicasCarga: xmlTag(infCarga, 'xOutCat') ?? undefined,
    valorCarga: xmlTag(infCarga, 'vCarga') ?? '0.00',
    pesoBruto: parsePesoBruto(infCarga),
    quantidadeVolumes: parseQuantidadeVolumes(infCarga),
    seguro: parseSeguro(xml),
    prestacao: parsePrestacao(vPrest),
    impostos: parseImpostos(xml),
    documentosOriginarios: parseDocumentosOriginarios(xml),
    rodoviario: modal === '01' ? parseRodoviario(rodo) : undefined,
    observacoes: xmlTag(xml, 'xObs') ?? undefined,
    protocolo: xmlTag(infProt, 'nProt') ?? '',
    dataAutorizacao: formatDate(xmlTag(infProt, 'dhRecbto') ?? '')
  };
}

function parsePessoa(bloco: string, enderTag: string): DactePessoa | undefined {
  if (!bloco) return undefined;
  const ender = extractBlock(bloco, enderTag);
  const nome = xmlTag(bloco, 'xNome');
  if (!nome) return undefined;

  return {
    nome,
    cnpjCpf: xmlTag(bloco, 'CNPJ') ?? xmlTag(bloco, 'CPF') ?? '',
    ie: xmlTag(bloco, 'IE') ?? undefined,
    endereco: ender ? `${xmlTag(ender, 'xLgr') ?? ''}, ${xmlTag(ender, 'nro') ?? ''}` : undefined,
    bairro: xmlTag(ender, 'xBairro') ?? undefined,
    cidade: xmlTag(ender, 'xMun') ?? undefined,
    uf: xmlTag(ender, 'UF') ?? undefined,
    cep: xmlTag(ender, 'CEP') ?? undefined,
    pais: xmlTag(ender, 'xPais') ?? undefined,
    fone: xmlTag(bloco, 'fone') ?? undefined
  };
}

/**
 * O tomador do servico pode ser um dos 4 papeis padrao (grupo `toma3` no XML
 * — o Manual do DACTE v1.01 secao 1.25 documenta como "toma03", mas o XSD
 * real do CT-e 4.00 usa `toma3`/`toma4`, confirmado contra um CT-e autorizado
 * real) referenciando remetente/expedidor/recebedor/destinatario, ou "outros"
 * (`toma4`, com dados proprios).
 */
function parseTomador(
  ide: string,
  xmlCompleto: string,
  toma4: string,
  referenciados: { rem: string; dest: string; exped: string; receb: string }
): DactePessoa | undefined {
  if (toma4) {
    const enderToma = extractBlock(toma4, 'enderToma');
    return {
      nome: xmlTag(toma4, 'xNome') ?? xmlTag(toma4, 'xFant') ?? '',
      cnpjCpf: xmlTag(toma4, 'CNPJ') ?? xmlTag(toma4, 'CPF') ?? '',
      ie: xmlTag(toma4, 'IE') ?? undefined,
      endereco: enderToma ? `${xmlTag(enderToma, 'xLgr') ?? ''}, ${xmlTag(enderToma, 'nro') ?? ''}` : undefined,
      cidade: xmlTag(enderToma, 'xMun') ?? undefined,
      uf: xmlTag(enderToma, 'UF') ?? undefined,
      cep: xmlTag(enderToma, 'CEP') ?? undefined,
      pais: xmlTag(enderToma, 'xPais') ?? undefined,
      fone: xmlTag(toma4, 'fone') ?? undefined
    };
  }

  const toma3 = extractBlock(ide, 'toma3');
  const tomaCodigo = xmlTag(toma3, 'toma');
  if (tomaCodigo === undefined || tomaCodigo === null) return undefined;

  const blocoReferenciado = { '0': referenciados.rem, '1': referenciados.exped, '2': referenciados.receb, '3': referenciados.dest }[
    tomaCodigo
  ];
  if (!blocoReferenciado) return undefined;

  const enderTag = { '0': 'enderReme', '1': 'enderExped', '2': 'enderReceb', '3': 'enderDest' }[tomaCodigo] ?? '';
  return parsePessoa(blocoReferenciado, enderTag);
}

function parsePesoBruto(infCarga: string): string | undefined {
  const infQRegex = /<infQ>([\s\S]*?)<\/infQ>/g;
  let match: RegExpExecArray | null;
  while ((match = infQRegex.exec(infCarga)) !== null) {
    const infQ = match[1];
    if ((xmlTag(infQ, 'tpMed') ?? '').toUpperCase().includes('PESO BRUTO')) {
      const cUnid = xmlTag(infQ, 'cUnid') ?? '01';
      const qCarga = parseFloat(xmlTag(infQ, 'qCarga') ?? '0');
      const fator = cUnid === '02' ? 1000 : 1;
      return (qCarga * fator).toFixed(2);
    }
  }
  return undefined;
}

function parseQuantidadeVolumes(infCarga: string): string | undefined {
  const infQRegex = /<infQ>([\s\S]*?)<\/infQ>/g;
  let match: RegExpExecArray | null;
  while ((match = infQRegex.exec(infCarga)) !== null) {
    const infQ = match[1];
    if (xmlTag(infQ, 'cUnid') === '00') {
      return xmlTag(infQ, 'qCarga') ?? undefined;
    }
  }
  return undefined;
}

const RESP_SEGURO_TEXTO: Record<string, string> = {
  '0': 'Remetente',
  '1': 'Expedidor',
  '2': 'Recebedor',
  '3': 'Destinatário',
  '4': 'Emitente do CT-e',
  '5': 'Tomador de Serviço'
};

function parseSeguro(xml: string): DacteSeguro | undefined {
  const seg = extractBlock(xml, 'seg');
  const nomeSeguradora = xmlTag(seg, 'xSeg');
  if (!nomeSeguradora) return undefined;

  const respSeg = xmlTag(seg, 'respSeg');
  return {
    nomeSeguradora,
    responsavel: respSeg ? (RESP_SEGURO_TEXTO[respSeg] ?? respSeg) : undefined,
    numeroApolice: xmlTag(seg, 'nApol') ?? undefined,
    numeroAverbacao: xmlTag(seg, 'nAver') ?? undefined
  };
}

function parsePrestacao(vPrest: string): DactePrestacao {
  const componentes: DacteComponente[] = [];
  const compRegex = /<Comp>([\s\S]*?)<\/Comp>/g;
  let match: RegExpExecArray | null;
  while ((match = compRegex.exec(vPrest)) !== null) {
    const comp = match[1];
    componentes.push({
      nome: xmlTag(comp, 'xNome') ?? '',
      valor: xmlTag(comp, 'vComp') ?? '0.00'
    });
  }

  return {
    valorTotal: xmlTag(vPrest, 'vTPrest') ?? '0.00',
    valorReceber: xmlTag(vPrest, 'vRec') ?? '0.00',
    componentes
  };
}

const ICMS_GRUPOS = ['ICMS00', 'ICMS20', 'ICMS45', 'ICMS60', 'ICMS90', 'ICMSOutraUF', 'ICMSSN'] as const;

function parseImpostos(xml: string): DacteImposto[] {
  const impBlock = extractBlock(xml, 'imp');
  const icms = extractBlock(impBlock, 'ICMS');
  const impostos: DacteImposto[] = [];

  for (const grupo of ICMS_GRUPOS) {
    const inner = extractBlock(icms, grupo);
    if (!inner) continue;

    impostos.push({
      situacaoTributaria: CST_ICMS_TEXTO[grupo] ?? grupo,
      baseCalculo: xmlTag(inner, 'vBC') ?? '0.00',
      aliquota: xmlTag(inner, 'pICMS') ?? '0.00',
      valor: xmlTag(inner, 'vICMS') ?? '0.00',
      reducaoBc: xmlTag(inner, 'pRedBC') ?? undefined,
      icmsSubstituicao: xmlTag(inner, 'vICMSSTRet') ?? undefined
    });
  }

  return impostos;
}

function parseDocumentosOriginarios(xml: string): DacteDocumentoOriginario[] {
  const docs: DacteDocumentoOriginario[] = [];

  const infNFeRegex = /<infNFe>([\s\S]*?)<\/infNFe>/g;
  let match: RegExpExecArray | null;
  while ((match = infNFeRegex.exec(xml)) !== null) {
    const chave = xmlTag(match[1], 'chave');
    if (chave) {
      docs.push({ tipo: 'NF-e', cnpjCpfEmitente: chave.substring(6, 20), serieNumero: chave.substring(22, 34) });
    }
  }

  const infNFRegex = /<infNF>([\s\S]*?)<\/infNF>/g;
  while ((match = infNFRegex.exec(xml)) !== null) {
    const inner = match[1];
    docs.push({
      tipo: 'NF',
      cnpjCpfEmitente: xmlTag(inner, 'CNPJ') ?? xmlTag(inner, 'CPF') ?? '',
      serieNumero: `${xmlTag(inner, 'serie') ?? ''}/${xmlTag(inner, 'nDoc') ?? ''}`
    });
  }

  return docs;
}

function parseRodoviario(rodo: string): DacteRodoviario {
  const veic = extractBlock(rodo, 'veic');
  const moto = extractBlock(veic, 'moto');

  return {
    rntrc: xmlTag(rodo, 'RNTRC') ?? undefined,
    ciot: xmlTag(rodo, 'CIOT') ?? undefined,
    lotacao: xmlTag(rodo, 'lota') === '1',
    dataPrevistaEntrega: xmlTag(rodo, 'dPrev') ?? undefined,
    veiculoPlaca: xmlTag(veic, 'placa') ?? undefined,
    veiculoUf: xmlTag(veic, 'UF') ?? undefined,
    motoristaNome: xmlTag(moto, 'xNome') ?? undefined,
    motoristaCpf: xmlTag(moto, 'CPF') ?? undefined
  };
}

function xmlTag(xml: string, tagName: string): string | null {
  const match = xml.match(new RegExp(`<${tagName}>([^<]*)</${tagName}>`));
  return match ? unescapeXml(match[1]) : null;
}

function unescapeXml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractBlock(xml: string, tagName: string): string {
  const match = xml.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`));
  return match ? match[0] : '';
}

function extractAttr(xml: string, tagName: string, attr: string): string | null {
  const match = xml.match(new RegExp(`<${tagName}[^>]*${attr}="([^"]+)"`));
  return match ? match[1] : null;
}

function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
  } catch {
    return isoDate;
  }
}
