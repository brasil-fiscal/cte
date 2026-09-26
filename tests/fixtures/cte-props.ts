import type { CTeProps } from '@cte/domain/entities';

const CUIABA = { codigo: '5103403', nome: 'CUIABA', uf: 'MT' };
const VARZEA = { codigo: '5108402', nome: 'VARZEA GRANDE', uf: 'MT' };

export const CHAVE_NFE_EXEMPLO = '51260911222333000181550010000012341123456780';

/** CT-e normal rodoviario valido, emitido em MT, tomador = remetente. */
export function cteValido(overrides: Partial<CTeProps> = {}): CTeProps {
  return {
    identificacao: {
      cfop: '5353',
      naturezaOperacao: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 1,
      numero: 123,
      dataEmissao: new Date('2026-09-26T10:00:00-04:00'),
      codigoNumerico: '12345678',
      municipioEnvio: CUIABA,
      municipioInicio: CUIABA,
      municipioFim: VARZEA
    },
    emitente: {
      cnpj: '11222333000181',
      inscricaoEstadual: '131234567',
      razaoSocial: 'TRANSPORTADORA TESTE LTDA',
      telefone: '6533334444',
      endereco: {
        logradouro: 'RUA DAS FLORES',
        numero: '100',
        bairro: 'CENTRO',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        cep: '78005000',
        uf: 'MT'
      },
      crt: 3
    },
    tomador: { tipo: 'remetente', indicadorIE: 1 },
    remetente: {
      cnpj: '44555666000109',
      inscricaoEstadual: '132000000',
      nome: 'DISTRIBUIDORA REMETENTE LTDA',
      endereco: {
        logradouro: 'AVENIDA INDUSTRIAL',
        numero: '2000',
        bairro: 'DISTRITO INDUSTRIAL',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        cep: '78098000',
        uf: 'MT'
      }
    },
    destinatario: {
      cpf: '12345678909',
      nome: 'JOAO DA SILVA',
      endereco: {
        logradouro: 'RUA SETE',
        numero: '7',
        bairro: 'CRISTO REI',
        codigoMunicipio: '5108402',
        municipio: 'VARZEA GRANDE',
        cep: '78118000',
        uf: 'MT'
      }
    },
    prestacao: {
      valorTotal: 1500,
      valorReceber: 1500,
      componentes: [
        { nome: 'FRETE PESO', valor: 1400 },
        { nome: 'PEDAGIO', valor: 100 }
      ]
    },
    imposto: { icms: { cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 } },
    carga: {
      valor: 25000,
      produtoPredominante: 'ELETRONICOS',
      quantidades: [{ unidade: '01', tipoMedida: 'PESO BRUTO', quantidade: 1250.5 }]
    },
    documentos: { tipo: 'nfe', itens: [{ chave: CHAVE_NFE_EXEMPLO }] },
    rodoviario: { rntrc: '12345678' },
    ...overrides
  };
}
