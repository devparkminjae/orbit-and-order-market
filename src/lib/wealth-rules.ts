export function totalWealth(values: { cash: number; reserved_cash: number; stock_value: number }) {
  return Number(values.cash) + Number(values.reserved_cash) + Number(values.stock_value);
}