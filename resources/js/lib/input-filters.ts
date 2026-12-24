export type InputValueFilter = (value: string) => string;

export const filterDigits: InputValueFilter = (value) => value.replace(/[^0-9]/g, '');
export const normalizeInteger: InputValueFilter = (value) => value.replace(/^(-?)0+(?=\d)/, '$1');
export const filterDecimal: InputValueFilter = (value) => value.replace(/[^0-9.,]/g, '');
export const filterPositiveDecimal: InputValueFilter = (value) => value.replace(/[^0-9.]/g, '');
export const filterSignedDecimal: InputValueFilter = (value) => value.replace(/[^0-9.-]/g, '');
export const filterPhone: InputValueFilter = (value) => value.replace(/[^0-9+\s()-]/g, '');
export const filterDate: InputValueFilter = (value) => value.replace(/[^0-9-]/g, '');
export const filterPercentage: InputValueFilter = (value) => value.replace(/[^0-9.%]/g, '');
export const filterCurrency: InputValueFilter = (value) => value.replace(/^(-?)Rp\s*/i, '$1').replace(/[^0-9.,-]/g, '');
