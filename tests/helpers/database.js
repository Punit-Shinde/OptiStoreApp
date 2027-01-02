/** A real SQLite database with the app's own tables, behind the same functions as expo-sqlite. */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { SRC } = require('./loadModule');

const schema = [...fs.readFileSync(path.join(SRC, 'lib', 'db.ts'), 'utf8').matchAll(/execAsync\(`([\s\S]*?)`\)/g)]
  .map((match) => match[1])
  .filter((sql) => sql.includes('CREATE TABLE'))
  .join('\n');

const wrap = (raw) => ({
  raw,
  execAsync: async (sql) => raw.exec(sql),
  getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
  getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
  runAsync: async (sql, params = []) => raw.prepare(sql).run(...params),
  withTransactionAsync: async (task) => {
    raw.exec('BEGIN');
    try {
      await task();
      raw.exec('COMMIT');
    } catch (err) {
      raw.exec('ROLLBACK');
      throw err;
    }
  },
});

/** `isOldVersion` leaves out the columns that later versions of the app added. */
function createDatabase(file = ':memory:', { isOldVersion = false } = {}) {
  const raw = new DatabaseSync(file);
  raw.exec(`PRAGMA foreign_keys = ON; ${schema}`);
  if (!isOldVersion) {
    raw.exec(
      "ALTER TABLE ledger_entries ADD COLUMN payment_mode TEXT; ALTER TABLE ledger_entries ADD COLUMN staff_id TEXT; ALTER TABLE ledger_entries ADD COLUMN salary_month TEXT; ALTER TABLE transactions ADD COLUMN return_of TEXT; ALTER TABLE transaction_items ADD COLUMN return_of TEXT; ALTER TABLE assistant_chats ADD COLUMN assistant TEXT NOT NULL DEFAULT 'store';",
    );
  }
  return wrap(raw);
}

module.exports = { createDatabase, wrap };
