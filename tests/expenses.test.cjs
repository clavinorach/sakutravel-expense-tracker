const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const ts = require('typescript');

function setup() {
    const sqlite = new DatabaseSync(':memory:');
    let fail = false;
    const bridge = {
        async execAsync(sql) { sqlite.exec(sql); },
        async getAllAsync(sql, params = []) { return sqlite.prepare(sql).all(...params); },
        async getFirstAsync(sql, params = []) { return sqlite.prepare(sql).get(...params) ?? null; },
        async runAsync(sql, params = []) {
            if (fail && sql.startsWith('UPDATE UserSettings')) {
                fail = false;
                throw new Error('Settings write failure');
            }
            const result = sqlite.prepare(sql).run(...params);
            return { lastInsertRowId: Number(result.lastInsertRowid), changes: result.changes };
        },
        async withTransactionAsync(work) {
            sqlite.exec('BEGIN');
            try {
                await work();
                sqlite.exec('COMMIT');
            } catch (error) {
                sqlite.exec('ROLLBACK');
                throw error;
            }
        },
    };
    function moduleLoader() {
        const cache = new Map();
        function load(file) {
            if (cache.has(file)) return cache.get(file).exports;
            const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
                compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
            });
            const module = { exports: {} };
            cache.set(file, module);
            new Function('require', 'module', 'exports', outputText)(name => {
                if (name === 'expo-sqlite') return { openDatabaseAsync: async () => bridge };
                if (name.startsWith('.')) {
                    return load(path.resolve(path.dirname(file), name + '.ts'));
                }
                return require(name);
            }, module, module.exports);
            return module.exports;
        }
        return name => load(path.resolve(__dirname, '..', name));
    }
    return { sqlite, moduleLoader, failSettings: () => { fail = true; } };
}

const meal = { description: 'Demo lunch', amount: 10, currency: 'USD', category: 'Food' };

test('database initialization preserves records and settings across reloads', async () => {
    const s = setup();
    try {
        let db = s.moduleLoader()('database/index.ts');
        await Promise.all([db.initDatabase(), db.initDatabase()]);
        await db.updateUserSettings({ home_currency: 'IDR', travel_budget: 500000 });
        const id = await db.addTransaction(meal);
        db = s.moduleLoader()('database/index.ts');
        await db.initDatabase();
        assert.equal((await db.getTransaction(id)).description, 'Demo lunch');
        assert.equal((await db.getUserSettings()).travel_budget, 500000);
    } finally { s.sqlite.close(); }
});

test('expense CRUD and daily summary use consistent converted amounts', async () => {
    const s = setup();
    try {
        const db = s.moduleLoader()('database/index.ts');
        await db.initDatabase();
        const id = await db.addTransaction(meal);
        const before = await db.getTransaction(id);
        assert.equal(before.amount_home_currency, 160000);
        await db.updateTransaction({ ...meal, id, amount: 15, description: 'Updated lunch' });
        const after = await db.getTransaction(id);
        assert.equal(after.timestamp, before.timestamp);
        assert.equal(after.amount_home_currency, 240000);
        assert.equal((await db.getFinancialSummary()).todaySpent, 240000);
        await db.deleteTransaction(id);
        assert.equal(await db.getTransaction(id), null);
        assert.equal((await db.getFinancialSummary()).totalSpent, 0);
    } finally { s.sqlite.close(); }
});

test('invalid amounts, unsupported currencies and invalid budgets are rejected', async () => {
    const s = setup();
    try {
        const db = s.moduleLoader()('database/index.ts');
        await db.initDatabase();
        await assert.rejects(db.addTransaction({ ...meal, amount: -1 }), /positive amount/);
        await assert.rejects(db.addTransaction({ ...meal, currency: 'XYZ' }), /supported currency/);
        await assert.rejects(db.updateUserSettings({ home_currency: 'IDR', travel_budget: Infinity }), /Invalid/);
        assert.equal((await db.getRecentTransactions()).length, 0);
    } finally { s.sqlite.close(); }
});

test('home currency changes atomically recalculate all stored amounts', async () => {
    const s = setup();
    try {
        const db = s.moduleLoader()('database/index.ts');
        await db.initDatabase();
        await db.addTransaction(meal);
        await db.addTransaction({ description: 'Demo bus', amount: 32000, currency: 'IDR', category: 'Transport' });
        await db.updateUserSettings({ home_currency: 'USD', travel_budget: 100 });
        const summary = await db.getFinancialSummary();
        assert.equal(summary.homeCurrency, 'USD');
        assert.equal(summary.totalSpent, 12);
        assert.equal(summary.budget, 100);
    } finally { s.sqlite.close(); }
});

test('failed settings operation rolls back converted expenses', async () => {
    const s = setup();
    try {
        const db = s.moduleLoader()('database/index.ts');
        await db.initDatabase();
        await db.addTransaction(meal);
        s.failSettings();
        await assert.rejects(db.updateUserSettings({ home_currency: 'USD', travel_budget: 100 }), /Settings write failure/);
        const summary = await db.getFinancialSummary();
        assert.equal(summary.homeCurrency, 'IDR');
        assert.equal(summary.totalSpent, 160000);
    } finally { s.sqlite.close(); }
});

test('demo conversions and local budget coach need no provider credentials', () => {
    const load = setup();
    try {
        const module = load.moduleLoader();
        const rate = module('services/exchangeRate.ts');
        const coach = module('services/budgetCoach.ts');
        assert.equal(rate.convertAmount(16000, 'IDR', 'USD'), 1);
        assert.equal(rate.convertAmount(10, 'USD', 'IDR'), 160000);
        assert.match(coach.getBudgetTip('budget', { totalSpent: 12, todaySpent: 3, budget: 10, homeCurrency: 'USD' }), /exceed/);
    } finally { load.sqlite.close(); }
});
