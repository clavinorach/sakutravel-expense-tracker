import * as SQLite from 'expo-sqlite';
import dayjs from 'dayjs';
import { convertAmount, isSupportedCurrency } from '../services/exchangeRate';

export interface Transaction {
    id: number;
    description: string;
    amount: number;
    currency: string;
    amount_home_currency: number;
    category: string;
    timestamp: string;
}
export interface UserSettings {
    home_currency: string;
    travel_budget: number;
}
export interface FinancialSummary {
    totalSpent: number;
    todaySpent: number;
    budget: number;
    homeCurrency: string;
}
type ExpenseInput = Omit<Transaction, 'id' | 'timestamp' | 'amount_home_currency'>;
let connection: Promise<SQLite.SQLiteDatabase> | null = null;
let initialization: Promise<void> | null = null;
function getDatabase() {
    if (!connection) {
        connection = SQLite.openDatabaseAsync('tourist_money.db').catch(error => {
            connection = null;
            throw error;
        });
    }
    return connection;
}
export function initDatabase(): Promise<void> {
    if (!initialization) {
        initialization = initialize().catch(error => {
            initialization = null;
            throw error;
        });
    }
    return initialization;
}
async function initialize(): Promise<void> {
    const db = await getDatabase();
    // Never drop your expense records when the app starts.
    await db.execAsync('CREATE TABLE IF NOT EXISTS UserSettings (id INTEGER PRIMARY KEY NOT NULL, home_currency TEXT NOT NULL, travel_budget REAL NOT NULL); CREATE TABLE IF NOT EXISTS Transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL, amount_home_currency REAL NOT NULL, category TEXT NOT NULL, timestamp TEXT NOT NULL); CREATE INDEX IF NOT EXISTS transactions_timestamp ON Transactions(timestamp);');
    await db.runAsync(
        'INSERT OR IGNORE INTO UserSettings (id, home_currency, travel_budget) VALUES (1, ?, ?)',
        ['IDR', 0]
    );
}
async function validateExpense(input: ExpenseInput) {
    if (!input.description.trim() || !input.category.trim() || !Number.isFinite(input.amount) || input.amount <= 0 || !isSupportedCurrency(input.currency)) {
        throw new Error('Enter a description, a positive amount and a supported currency.');
    }
    const settings = await getUserSettings();
    return convertAmount(input.amount, input.currency, settings.home_currency);
}
export async function addTransaction(input: ExpenseInput) {
    const db = await getDatabase();
    const converted = await validateExpense(input);
    const result = await db.runAsync(
        'INSERT INTO Transactions (description, amount, currency, amount_home_currency, category, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
        [input.description.trim(), input.amount, input.currency, converted, input.category, dayjs().toISOString()]
    );
    return result.lastInsertRowId;
}
export async function updateTransaction(input: ExpenseInput & { id: number }) {
    const db = await getDatabase();
    const converted = await validateExpense(input);
    const result = await db.runAsync(
        'UPDATE Transactions SET description = ?, amount = ?, currency = ?, amount_home_currency = ?, category = ? WHERE id = ?',
        [input.description.trim(), input.amount, input.currency, converted, input.category, input.id]
    );
    if (!result.changes) throw new Error('Transaction not found');
}
export async function deleteTransaction(id: number) {
    const db = await getDatabase();
    const result = await db.runAsync('DELETE FROM Transactions WHERE id = ?', [id]);
    if (!result.changes) throw new Error('Transaction not found');
}
export async function getTransaction(id: number) {
    const db = await getDatabase();
    return db.getFirstAsync<Transaction>('SELECT * FROM Transactions WHERE id = ?', [id]);
}
export async function getRecentTransactions(limit: number = 50): Promise<Transaction[]> {
    const db = await getDatabase();
    return db.getAllAsync<Transaction>('SELECT * FROM Transactions ORDER BY timestamp DESC, id DESC LIMIT ?', [Math.max(1, Math.min(500, Math.trunc(limit)))]);
}
export async function getFinancialSummary(): Promise<FinancialSummary> {
    const db = await getDatabase();
    const settings = await getUserSettings();
    const total = await db.getFirstAsync<{ totalSpent: number }>('SELECT COALESCE(SUM(amount_home_currency), 0) AS totalSpent FROM Transactions');
    const today = await db.getFirstAsync<{ todaySpent: number }>(
        'SELECT COALESCE(SUM(amount_home_currency), 0) AS todaySpent FROM Transactions WHERE timestamp >= ?',
        [dayjs().startOf('day').toISOString()]
    );
    return { budget: settings.travel_budget, homeCurrency: settings.home_currency, totalSpent: total?.totalSpent ?? 0, todaySpent: today?.todaySpent ?? 0 };
}
export async function getUserSettings(): Promise<UserSettings> {
    const db = await getDatabase();
    const settings = await db.getFirstAsync<UserSettings>('SELECT home_currency, travel_budget FROM UserSettings WHERE id = 1');
    if (!settings) throw new Error('Settings not initialized');
    return settings;
}
export async function updateUserSettings(settings: UserSettings) {
    if (!isSupportedCurrency(settings.home_currency) || !Number.isFinite(settings.travel_budget) || settings.travel_budget < 0) {
        throw new Error('Invalid currency or budget');
    }
    const db = await getDatabase();
    const old = await getUserSettings();
    await db.withTransactionAsync(async () => {
        if (old.home_currency !== settings.home_currency) {
            const transactions = await db.getAllAsync<Transaction>('SELECT * FROM Transactions');
            for (const transaction of transactions) {
                await db.runAsync('UPDATE Transactions SET amount_home_currency = ? WHERE id = ?', [
                    convertAmount(transaction.amount, transaction.currency, settings.home_currency), transaction.id,
                ]);
            }
        }
        await db.runAsync('UPDATE UserSettings SET home_currency = ?, travel_budget = ? WHERE id = 1', [
            settings.home_currency, settings.travel_budget,
        ]);
    });
}
