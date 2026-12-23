// Illustrative USD-relative values, not live exchange rates.
export const availableCurrencies = ['IDR', 'USD', 'EUR', 'JPY', 'GBP', 'AUD', 'SGD', 'MYR'] as const;
const unitsPerUSD: Record<string, number> = {
    USD: 1, IDR: 16000, EUR: 0.92, JPY: 150, GBP: 0.79, AUD: 1.52, SGD: 1.34, MYR: 4.50,
};
export function isSupportedCurrency(currency: string): boolean {
    return Object.prototype.hasOwnProperty.call(unitsPerUSD, currency);
}
export function convertAmount(amount: number, from: string, to: string): number {
    if (!Number.isFinite(amount) || amount < 0 || !isSupportedCurrency(from) || !isSupportedCurrency(to)) {
        throw new Error('Invalid amount or currency');
    }
    return amount / unitsPerUSD[from] * unitsPerUSD[to];
}
export function formatCurrencyAmount(amount: number, currency: string): string {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
}
