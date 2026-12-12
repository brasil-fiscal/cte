import { formatCnpj } from '@brasil-fiscal/core';
import { CTeError } from '@cte/shared/errors/CTeError';
import { extrairElemento, extrairTodos, valorTag } from '@cte/shared/helpers/xml-extract';

export type DacteParticipante = {
  readonly nome: string;
  readonly documento: string;
  readonly ie?: string;
  readonly endereco: string;
  readonly municipio: string;
  readonly uf: string;
  readonly cep?: string;
  readonly telefone?: string;
};

export type DacteData = {
  readonly chave: string;
  readonly numero: string;
  readonly serie: string;
  readonly dataEmissao: string;
  readonly tpAmb: '1' | '2';
  readonly protocolo?: string;
  readonly dataAutorizacao?: string;
  readonly qrCode?: string;
  readonly cfop: string;
  readonly naturezaOperacao: string;
  readonly inicio: string;
  readonly fim: string;
  readonly emitente: DacteParticipante;
  readonly remetente?: DacteParticipante;
  readonly expedidor?: DacteParticipante;
  readonly recebedor?: DacteParticipante;
  readonly destinatario?: DacteParticipante;
  readonly tomador: { readonly papel: string; readonly participante?: DacteParticipante };
  readonly produtoPredominante: string;
  readonly outrasCaracteristicas?: string;
  readonly valorCarga?: string;
  readonly quantidades: { readonly unidade: string; readonly tipo: string; readonly quantidade: string }[];
  readonly componentes: { readonly nome: string; readonly valor: string }[];
  readonly valorTotal: string;
  readonly valorReceber: string;
  readonly icms: {
    readonly situacao: string;
    readonly baseCalculo?: string;
    readonly aliquota?: string;
    readonly valor?: string;
    readonly reducao?: string;
  };
  readonly documentos: string[];
  readonly rntrc: string;
  readonly observacoes?: string;
};

const PAPEL_TOMADOR: Record<string, string> = {
  '0': 'REMETENTE',
  '1': 'EXPEDIDOR',
  '2': 'RECEBEDOR',
  '3': 'DESTINATARIO',
  '4': 'OUTROS'
};

const UNIDADES: Record<string, string> = {
  '00': 'M3',
  '01': 'KG',
  '02': 'TON',
  '03': 'UNIDADE',
  '04': 'LITROS',
  '05': 'MMBTU'
};

const SITUACAO_ICMS: Record<string, string> = {
  ICMS00: 'TRIBUTACAO NORMAL',
  ICMS20: 'COM REDUCAO DE BC',
  ICMS45: 'ISENTO, NAO TRIBUTADO OU DIFERIDO',
  ICMS60: 'COBRADO ANTERIORMENTE POR ST',
  ICMS90: 'OUTROS',
  ICMSOutraUF: 'DEVIDO A OUTRA UF',
  ICMSSN: 'SIMPLES NACIONAL'
};

function desescapar(valor: string): string {
  return valor
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** Texto de uma tag, ja sem o escape de XML. */
function texto(xml: string, nome: string): string | undefined {
  const valor = valorTag(xml, nome);
  return valor === undefined ? undefined : desescapar(valor);
}

function numeroBR(valor: string | undefined, casas = 2): string | undefined {
  if (valor === undefined) return undefined;
  const n = Number(valor);
  if (Number.isNaN(n)) return valor;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** 2026-09-26T11:00:05-03:00 → 26/09/2026 11:00:05 (hora local do documento). */
function dataHora(valor: string | undefined): string | undefined {
  if (!valor) return undefined;
  return `${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)} ${valor.slice(11, 19)}`;
}

export function formatarDocumento(doc: string): string {
  if (/^[0-9A-Z]{12}\d{2}$/.test(doc)) return formatCnpj(doc);
  if (/^\d{11}$/.test(doc)) return doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return doc;
}

export function formatarChave(chave: string): string {
  return chave.replace(/([0-9A-Z]{4})(?=[0-9A-Z])/g, '$1 ');
}

function participante(grupo: string | undefined, tagEndereco: string): DacteParticipante | undefined {
  if (!grupo) return undefined;
  const end = extrairElemento(grupo, tagEndereco) ?? '';
  const logradouro = [texto(end, 'xLgr'), texto(end, 'nro')].filter(Boolean).join(', ');
  return {
    nome: texto(grupo, 'xNome') ?? '',
    documento: formatarDocumento(texto(grupo, 'CNPJ') ?? texto(grupo, 'CPF') ?? ''),
    ie: texto(grupo, 'IE'),
    endereco: [logradouro, texto(end, 'xCpl'), texto(end, 'xBairro')].filter(Boolean).join(' - '),
    municipio: texto(end, 'xMun') ?? '',
    uf: texto(end, 'UF') ?? '',
    cep: texto(end, 'CEP'),
    telefone: texto(grupo, 'fone')
  };
}

function documentos(infCte: string): string[] {
  const nfes = extrairTodos(infCte, 'infNFe').map(
    (n) => `NF-e ${formatarChave(texto(n, 'chave') ?? '')}`
  );
  const nfs = extrairTodos(infCte, 'infNF').map(
    (n) => `NF mod. ${texto(n, 'mod')} serie ${texto(n, 'serie')} numero ${texto(n, 'nDoc')}`
  );
  const outros = extrairTodos(infCte, 'infOutros').map((o) =>
    [`DOC ${texto(o, 'tpDoc')}`, texto(o, 'descOutros'), texto(o, 'nDoc')].filter(Boolean).join(' ')
  );
  return [...nfes, ...nfs, ...outros];
}

/** Le um cteProc (ou um CTe sem protocolo) e devolve os dados ja formatados para o DACTE. */
export function parseDacte(xml: string): DacteData {
  const infCte = extrairElemento(xml, 'infCte');
  if (!infCte) {
    throw new CTeError('XML invalido: esperado CT-e com <infCte>');
  }
  const ide = extrairElemento(infCte, 'ide') ?? '';
  const prot = extrairElemento(xml, 'protCTe');
  const emit = extrairElemento(infCte, 'emit');
  const rem = participante(extrairElemento(infCte, 'rem'), 'enderReme');
  const exped = participante(extrairElemento(infCte, 'exped'), 'enderExped');
  const receb = participante(extrairElemento(infCte, 'receb'), 'enderReceb');
  const dest = participante(extrairElemento(infCte, 'dest'), 'enderDest');

  const codigoToma = texto(ide, 'toma') ?? '';
  const tomadorPorPapel: Record<string, DacteParticipante | undefined> = {
    '0': rem,
    '1': exped,
    '2': receb,
    '3': dest,
    '4': participante(extrairElemento(ide, 'toma4'), 'enderToma')
  };

  const vPrest = extrairElemento(infCte, 'vPrest') ?? '';
  const infCarga = extrairElemento(infCte, 'infCarga') ?? '';
  const icmsXml = extrairElemento(infCte, 'ICMS') ?? '';
  const grupoIcms = icmsXml.match(/<(ICMS\w+)>/)?.[1] ?? '';
  const qrCode = texto(xml, 'qrCodCTe');

  return {
    chave: infCte.match(/Id="CTe([0-9A-Z]{44})"/)?.[1] ?? '',
    numero: texto(ide, 'nCT') ?? '',
    serie: texto(ide, 'serie') ?? '',
    dataEmissao: dataHora(texto(ide, 'dhEmi')) ?? '',
    tpAmb: texto(ide, 'tpAmb') === '1' ? '1' : '2',
    protocolo: prot ? texto(prot, 'nProt') : undefined,
    dataAutorizacao: prot ? dataHora(texto(prot, 'dhRecbto')) : undefined,
    qrCode,
    cfop: texto(ide, 'CFOP') ?? '',
    naturezaOperacao: texto(ide, 'natOp') ?? '',
    inicio: `${texto(ide, 'xMunIni') ?? ''} - ${texto(ide, 'UFIni') ?? ''}`,
    fim: `${texto(ide, 'xMunFim') ?? ''} - ${texto(ide, 'UFFim') ?? ''}`,
    emitente: participante(emit, 'enderEmit') ?? {
      nome: '',
      documento: '',
      endereco: '',
      municipio: '',
      uf: ''
    },
    remetente: rem,
    expedidor: exped,
    recebedor: receb,
    destinatario: dest,
    tomador: {
      papel: PAPEL_TOMADOR[codigoToma] ?? '',
      participante: tomadorPorPapel[codigoToma]
    },
    produtoPredominante: texto(infCarga, 'proPred') ?? '',
    outrasCaracteristicas: texto(infCarga, 'xOutCat'),
    valorCarga: numeroBR(texto(infCarga, 'vCarga')),
    quantidades: extrairTodos(infCarga, 'infQ').map((q) => ({
      unidade: UNIDADES[texto(q, 'cUnid') ?? ''] ?? '',
      tipo: texto(q, 'tpMed') ?? '',
      quantidade: numeroBR(texto(q, 'qCarga'), 4) ?? ''
    })),
    componentes: extrairTodos(vPrest, 'Comp').map((c) => ({
      nome: texto(c, 'xNome') ?? '',
      valor: numeroBR(texto(c, 'vComp')) ?? ''
    })),
    valorTotal: numeroBR(texto(vPrest, 'vTPrest')) ?? '',
    valorReceber: numeroBR(texto(vPrest, 'vRec')) ?? '',
    icms: {
      situacao: `${texto(icmsXml, 'CST') ?? ''} - ${SITUACAO_ICMS[grupoIcms] ?? ''}`,
      baseCalculo: numeroBR(
        texto(icmsXml, 'vBC') ?? texto(icmsXml, 'vBCOutraUF') ?? texto(icmsXml, 'vBCSTRet')
      ),
      aliquota: numeroBR(
        texto(icmsXml, 'pICMS') ?? texto(icmsXml, 'pICMSOutraUF') ?? texto(icmsXml, 'pICMSSTRet')
      ),
      valor: numeroBR(
        texto(icmsXml, 'vICMS') ?? texto(icmsXml, 'vICMSOutraUF') ?? texto(icmsXml, 'vICMSSTRet')
      ),
      reducao: numeroBR(texto(icmsXml, 'pRedBC') ?? texto(icmsXml, 'pRedBCOutraUF'))
    },
    documentos: documentos(infCte),
    rntrc: texto(infCte, 'RNTRC') ?? '',
    observacoes: texto(infCte, 'xObs')
  };
}
