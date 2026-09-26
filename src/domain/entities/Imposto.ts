export type DesoneracaoProps = {
  /** vICMSDeson */
  readonly valor: number;
  /** cBenef */
  readonly codigoBeneficio: string;
};

export type ICMSProps =
  | {
      readonly cst: '00';
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
    }
  | {
      readonly cst: '20';
      readonly percentualReducao: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | { readonly cst: '40' | '41' | '51'; readonly desoneracao?: DesoneracaoProps }
  | {
      readonly cst: '60';
      readonly baseCalculoSTRetido: number;
      readonly valorSTRetido: number;
      readonly aliquotaSTRetido: number;
      readonly valorCredito?: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | {
      readonly cst: '90';
      readonly percentualReducao?: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly valorCredito?: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | {
      /** ICMS devido a UF de origem da prestacao, quando diferente da UF do emitente. */
      readonly cst: 'OutraUF';
      readonly percentualReducao?: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | { readonly cst: 'SN' };

/** ICMSUFFim: partilha com a UF de termino quando o tomador nao e contribuinte. */
export type PartilhaUFFimProps = {
  readonly baseCalculo: number;
  readonly percentualFCP: number;
  readonly aliquotaInterna: number;
  readonly aliquotaInterestadual: number;
  readonly valorFCP: number;
  readonly valorUFFim: number;
  readonly valorUFInicio: number;
};

/**
 * IBS/CBS com tributacao integral (NT 2025.001). Mesmos nomes do `nfe`.
 * A base padrao e o valor total da prestacao.
 */
export type IbsCbsProps = {
  /** CST do IBS/CBS, 3 digitos. */
  readonly cst: string;
  /** cClassTrib, 6 digitos. */
  readonly cClassTrib: string;
  readonly baseCalculo?: number;
  readonly pIBSUF: number;
  readonly pIBSMun: number;
  readonly pCBS: number;
};

export type ImpostoProps = {
  readonly icms: ICMSProps;
  /** vTotTrib (Lei da Transparencia). */
  readonly valorTotalTributos?: number;
  /** infAdFisco */
  readonly informacoesFisco?: string;
  readonly partilhaUFFim?: PartilhaUFFimProps;
  readonly ibsCbs?: IbsCbsProps;
};
