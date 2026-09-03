/** All sums of the site. Rates are percent a year, terms are months, amounts are rupees. */

/** Banks keep this part of the interest as tax (Inland Revenue circular SEC/2025/E/02). */
export const TAX_ON_INTEREST = 0.1;

/** Income up to this sum a year is free of tax. With a declaration the bank then pays everything out. */
export const TAX_FREE_INCOME = 1_800_000;

/** The Central Bank covers this sum for each person and bank if a bank fails. */
export const INSURED = 1_100_000;

/** Interest of the whole term. Banks do not compound a fixed deposit, whatever the payout. */
export function interest(amount: number, rate: number, months: number): number {
  return (amount * rate * months) / 1200;
}

/**
 * What a deposit really earns a year. A rate for more than a year that is only paid at the end
 * looks better than it is: 13 % for 5 years is 65 % in total, the same as 10.53 % a year with
 * the interest added every year.
 */
export function yearly(rate: number, months: number, paidAtEnd: boolean): number {
  if (!paidAtEnd || months <= 12) return rate;
  const years = months / 12;
  return ((1 + (rate / 100) * years) ** (1 / years) - 1) * 100;
}

/** The same sum every month until a loan is paid back. */
export function instalment(amount: number, rate: number, months: number): number {
  const monthly = rate / 1200;
  if (monthly === 0) return amount / months;
  return (amount * monthly) / (1 - (1 + monthly) ** -months);
}

/** Cuts an amount into parts that are fully insured: 2.5 million -> [1.1, 1.1, 0.3] million. */
export function insuredParts(amount: number): number[] {
  const parts: number[] = [];
  for (let left = amount; left > 0; left -= INSURED) parts.push(Math.min(left, INSURED));
  return parts;
}
