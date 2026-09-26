import { z } from 'zod/v4';
import type { CTeProps } from '@cte/domain/entities';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';

const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'
] as const;

const texto = (max: number): z.ZodString => z.string().trim().min(1).max(max);
const uf = z.enum(UFS);
const valor = z.number().finite().nonnegative();
const percentual = z.number().finite().min(0).max(100);
const cnpj = z
  .string()
  .regex(/^\d{14}$/, 'CNPJ deve ter 14 digitos numericos (CNPJ alfanumerico ainda nao suportado)');
/** CNPJ alfanumerico (desde jul/2026): aceito onde nao entra na chave de acesso deste CT-e. */
const cnpjAlfanumerico = z
  .string()
  .regex(/^[A-Z0-9]{12}\d{2}$/, 'CNPJ com 12 letras/digitos e 2 digitos verificadores');
const cpf = z.string().regex(/^\d{11}$/, 'CPF deve ter 11 digitos numericos');
const codigoMunicipio = z.string().regex(/^\d{7}$/, 'codigo IBGE do municipio tem 7 digitos');
const telefone = z.string().regex(/^\d{6,14}$/, 'telefone com 6 a 14 digitos, so numeros');
const ieParticipante = z.string().regex(/^(\d{2,14}|ISENTO)$/, 'IE numerica ou ISENTO');
const ieEmitente = z.string().regex(/^\d{2,14}$/, 'IE do emitente numerica');
/** Chave de NF-e transportada: o CNPJ do emitente dela pode ser alfanumerico. */
const chaveNFe = z
  .string()
  .regex(/^\d{6}[A-Z0-9]{12}\d{26}$/, 'chave de acesso tem 44 posicoes');

const MSG_DOCUMENTO = 'informe exatamente um entre cnpj e cpf';
const umDocumento = (d: { cnpj?: string; cpf?: string }): boolean =>
  Boolean(d.cnpj) !== Boolean(d.cpf);

const municipio = z.object({ codigo: codigoMunicipio, nome: texto(60), uf });

const endereco = z.object({
  logradouro: texto(255),
  numero: texto(60),
  complemento: texto(60).optional(),
  bairro: texto(60),
  codigoMunicipio,
  municipio: texto(60),
  cep: z.string().regex(/^\d{8}$/, 'CEP com 8 digitos').optional(),
  uf,
  codigoPais: z.string().regex(/^\d{1,4}$/).optional(),
  pais: texto(60).optional()
});

const participanteBase = z.object({
  cnpj: cnpjAlfanumerico.optional(),
  cpf: cpf.optional(),
  inscricaoEstadual: ieParticipante.optional(),
  nome: texto(60),
  nomeFantasia: texto(60).optional(),
  telefone: telefone.optional(),
  email: z.email().max(60).optional(),
  endereco
});

const participante = participanteBase.refine(umDocumento, {
  message: MSG_DOCUMENTO,
  path: ['cnpj']
});

const emitente = z
  .object({
    cnpj: cnpj.optional(),
    cpf: cpf.optional(),
    inscricaoEstadual: ieEmitente.optional(),
    inscricaoEstadualST: ieEmitente.optional(),
    razaoSocial: texto(60),
    nomeFantasia: texto(60).optional(),
    telefone: telefone.optional(),
    endereco: endereco.omit({ codigoPais: true, pais: true }),
    crt: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
  })
  .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] });

const indicadorIE = z.union([z.literal(1), z.literal(2), z.literal(9)]);

// discriminatedUnion (e nao union) para o zod apontar o campo exato que falhou.
const tomador = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('remetente'), indicadorIE }),
  z.object({ tipo: z.literal('expedidor'), indicadorIE }),
  z.object({ tipo: z.literal('recebedor'), indicadorIE }),
  z.object({ tipo: z.literal('destinatario'), indicadorIE }),
  participanteBase
    .extend({ tipo: z.literal('outros'), indicadorIE })
    .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] })
]);

const desoneracao = z.object({ valor, codigoBeneficio: texto(10) }).optional();

const icms = z.discriminatedUnion('cst', [
  z.object({ cst: z.literal('00'), baseCalculo: valor, aliquota: percentual, valor }),
  z.object({
    cst: z.literal('20'),
    percentualReducao: percentual,
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    desoneracao
  }),
  z.object({ cst: z.literal('40'), desoneracao }),
  z.object({ cst: z.literal('41'), desoneracao }),
  z.object({ cst: z.literal('51'), desoneracao }),
  z.object({
    cst: z.literal('60'),
    baseCalculoSTRetido: valor,
    valorSTRetido: valor,
    aliquotaSTRetido: percentual,
    valorCredito: valor.optional(),
    desoneracao
  }),
  z.object({
    cst: z.literal('90'),
    percentualReducao: percentual.optional(),
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    valorCredito: valor.optional(),
    desoneracao
  }),
  z.object({
    cst: z.literal('OutraUF'),
    percentualReducao: percentual.optional(),
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    desoneracao
  }),
  z.object({ cst: z.literal('SN') })
]);

const imposto = z.object({
  icms,
  valorTotalTributos: valor.optional(),
  informacoesFisco: texto(2000).optional(),
  partilhaUFFim: z
    .object({
      baseCalculo: valor,
      percentualFCP: percentual,
      aliquotaInterna: percentual,
      aliquotaInterestadual: percentual,
      valorFCP: valor,
      valorUFFim: valor,
      valorUFInicio: valor
    })
    .optional(),
  ibsCbs: z
    .object({
      cst: z.string().regex(/^\d{3}$/, 'CST do IBS/CBS tem 3 digitos'),
      cClassTrib: z.string().regex(/^\d{6}$/, 'cClassTrib tem 6 digitos'),
      baseCalculo: valor.optional(),
      pIBSUF: percentual,
      pIBSMun: percentual,
      pCBS: percentual
    })
    .optional()
});

const carga = z.object({
  valor: valor.optional(),
  produtoPredominante: texto(60),
  outrasCaracteristicas: texto(30).optional(),
  quantidades: z
    .array(
      z.object({
        unidade: z.enum(['00', '01', '02', '03', '04', '05']),
        tipoMedida: texto(20),
        quantidade: z.number().finite().nonnegative()
      })
    )
    .min(1, 'informe ao menos uma quantidade da carga'),
  valorAverbacao: z.number().finite().positive().optional()
});

const documentos = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('nfe'),
    itens: z
      .array(
        z.object({
          chave: chaveNFe,
          pin: z.string().regex(/^\d{2,9}$/).optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  }),
  z.object({
    tipo: z.literal('nf'),
    itens: z
      .array(
        z.object({
          romaneio: texto(20).optional(),
          pedido: texto(20).optional(),
          modelo: z.enum(['01', '04']),
          serie: texto(3),
          numero: texto(20),
          dataEmissao: z.date(),
          baseCalculo: valor,
          valorICMS: valor,
          baseCalculoST: valor,
          valorST: valor,
          valorProdutos: valor,
          valorNota: valor,
          cfop: z.string().regex(/^[123567]\d{3}$/),
          peso: z.number().finite().positive().optional(),
          pin: z.string().regex(/^\d{2,9}$/).optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  }),
  z.object({
    tipo: z.literal('outros'),
    itens: z
      .array(
        z.object({
          tipo: z.enum(['00', '10', '59', '65', '99']),
          descricao: texto(100).optional(),
          numero: texto(20).optional(),
          dataEmissao: z.date().optional(),
          valor: z.number().finite().positive().optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  })
]);

const observacaoCampo = z.object({ campo: texto(20), texto: texto(160) });

const cteSchema = z
  .object({
    identificacao: z.object({
      cfop: z.string().regex(/^[123567]\d{3}$/, 'CFOP invalido'),
      naturezaOperacao: texto(60),
      serie: z.number().int().min(0).max(999),
      numero: z.number().int().min(1).max(999999999),
      dataEmissao: z.date().optional(),
      codigoNumerico: z.string().regex(/^\d{8}$/).optional(),
      formatoImpressao: z.union([z.literal(1), z.literal(2)]).optional(),
      municipioEnvio: municipio,
      municipioInicio: municipio,
      municipioFim: municipio,
      retira: z.boolean().optional(),
      detalheRetira: texto(160).optional()
    }),
    emitente,
    tomador,
    remetente: participante,
    expedidor: participante.optional(),
    recebedor: participante.optional(),
    destinatario: participante,
    prestacao: z.object({
      valorTotal: valor,
      valorReceber: valor,
      componentes: z.array(z.object({ nome: texto(15), valor })).optional()
    }),
    imposto,
    carga,
    documentos,
    rodoviario: z.object({
      rntrc: z.string().regex(/^(\d{8}|ISENTO)$/, 'RNTRC tem 8 digitos ou ISENTO')
    }),
    observacoes: z
      .object({
        observacao: texto(2000).optional(),
        contribuinte: z.array(observacaoCampo).max(10).optional(),
        fisco: z.array(observacaoCampo).max(10).optional()
      })
      .optional(),
    autorizadosXml: z
      .array(
        z
          .object({ cnpj: cnpjAlfanumerico.optional(), cpf: cpf.optional() })
          .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] })
      )
      .max(10)
      .optional(),
    responsavelTecnico: z
      .object({
        cnpj,
        contato: texto(60),
        email: z.email().max(60),
        telefone,
        idCSRT: z.string().regex(/^\d{3}$/, 'idCSRT tem 3 digitos').optional(),
        csrt: z.string().min(1).optional()
      })
      .optional()
  })
  .superRefine((cte, ctx) => {
    if (cte.tomador.tipo === 'expedidor' && !cte.expedidor) {
      ctx.addIssue({
        code: 'custom',
        path: ['tomador', 'tipo'],
        message: 'o tomador e o expedidor, mas o expedidor nao foi informado'
      });
    }
    if (cte.tomador.tipo === 'recebedor' && !cte.recebedor) {
      ctx.addIssue({
        code: 'custom',
        path: ['tomador', 'tipo'],
        message: 'o tomador e o recebedor, mas o recebedor nao foi informado'
      });
    }
    const rt = cte.responsavelTecnico;
    if (rt && Boolean(rt.idCSRT) !== Boolean(rt.csrt)) {
      ctx.addIssue({
        code: 'custom',
        path: ['responsavelTecnico', rt.idCSRT ? 'csrt' : 'idCSRT'],
        message: 'idCSRT e csrt vao juntos'
      });
    }
  });

/**
 * Valida a entrada do usuario e devolve o CT-e normalizado (textos sem espacos
 * nas pontas). Qualquer problema vira CTeValidationError, antes de montar XML.
 */
export function validarCTe(input: unknown): CTeProps {
  const resultado = cteSchema.safeParse(input);
  if (!resultado.success) {
    throw new CTeValidationError(
      resultado.error.issues.map((issue) => ({
        campo: issue.path.map(String).join('.'),
        mensagem: issue.message
      }))
    );
  }
  return resultado.data as unknown as CTeProps;
}
