import type { FinancialSummary } from '../database';
import { formatCurrencyAmount } from './exchangeRate';

export interface ChatMessage {
    role: 'user' | 'model';
    parts: [{ text: string }];
}

// A local rule-based demo, not an AI model or professional advice.
export function getBudgetTip(prompt: string, summary: FinancialSummary): string {
    const remaining = summary.budget - summary.totalSpent;
    const f = (amount: number) => formatCurrencyAmount(amount, summary.homeCurrency);
    const status = 'Spent: ' + f(summary.totalSpent) + '. Today: ' + f(summary.todaySpent) + '. Remaining: ' + f(remaining) + '.';
    const text = prompt.toLowerCase();
    if (summary.budget <= 0) return 'Set a trip budget in Settings first. ' + status;
    if (remaining < 0) return 'Your recorded expenses exceed the trip budget. Review optional expenses before adding new ones. ' + status;
    if (/food|meal|makan|transport|hotel|hemat|save|saving/.test(text)) {
        return 'Separate essential travel costs from optional purchases. Put a daily cap on optional spending and log each expense. ' + status;
    }
    return 'Review the remaining amount before planning the next purchase. Divide it by the number of travel days left to estimate a daily cap. ' + status;
}
