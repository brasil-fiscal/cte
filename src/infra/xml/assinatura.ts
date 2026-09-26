import type { SignableElementConfig } from '@brasil-fiscal/core';

/** Elementos que o DefaultXmlSigner do core assina no CT-e e nos eventos. */
export const CTE_SIGNABLE_ELEMENTS: SignableElementConfig[] = [
  { elementName: 'infCte', parentElement: 'CTe' },
  { elementName: 'infEvento', parentElement: 'eventoCTe' }
];
