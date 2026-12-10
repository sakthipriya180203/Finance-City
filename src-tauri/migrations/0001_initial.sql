-- Finance City database schema, version 1.
-- Money is stored as integer paise (minor units). Dates are text in YYYY-MM-DD form.

CREATE TABLE business_profile (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    business_name TEXT NOT NULL,
    currency_code TEXT NOT NULL DEFAULT 'INR',
    created_at    TEXT NOT NULL
);

CREATE TABLE bank_account (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_name             TEXT NOT NULL,
    account_label         TEXT NOT NULL,
    account_type          TEXT NOT NULL
                          CHECK (account_type IN ('current', 'savings', 'overdraft', 'cash')),
    opening_balance_minor INTEGER NOT NULL,
    opening_date          TEXT NOT NULL,
    theme                 INTEGER NOT NULL DEFAULT 0 CHECK (theme BETWEEN 0 AND 3),
    is_archived           INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at            TEXT NOT NULL
);

CREATE TABLE category (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    kind       TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'both')),
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1))
);

CREATE TABLE transactions (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id         INTEGER NOT NULL REFERENCES bank_account(id),
    type               TEXT NOT NULL
                       CHECK (type IN ('payment', 'expense', 'transfer_in', 'transfer_out')),
    amount_minor       INTEGER NOT NULL CHECK (amount_minor > 0),
    transaction_date   TEXT NOT NULL,
    description        TEXT NOT NULL,
    category_id        INTEGER REFERENCES category(id),
    reference          TEXT NOT NULL DEFAULT '',
    linked_transfer_id INTEGER REFERENCES transactions(id),
    created_at         TEXT NOT NULL,
    updated_at         TEXT NOT NULL
);

CREATE INDEX idx_transactions_account_date ON transactions(account_id, transaction_date);
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
CREATE INDEX idx_transactions_category ON transactions(category_id);
CREATE INDEX idx_transactions_linked ON transactions(linked_transfer_id);

CREATE TABLE app_settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Seed data -----------------------------------------------------------------

INSERT INTO business_profile (id, business_name, currency_code, created_at)
VALUES (1, 'My Business', 'INR', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT INTO category (name, kind, is_default) VALUES
    ('Sales', 'income', 1),
    ('Rent', 'expense', 1),
    ('Salaries', 'expense', 1),
    ('Utilities', 'expense', 1),
    ('Travel', 'expense', 1),
    ('Purchases', 'expense', 1),
    ('Taxes', 'expense', 1),
    ('Maintenance', 'expense', 1),
    ('Others', 'both', 1);

INSERT INTO app_settings (key, value) VALUES
    ('theme', 'warm-wood'),
    ('preferred_view', 'town'),
    ('date_format', 'DD/MM/YYYY');