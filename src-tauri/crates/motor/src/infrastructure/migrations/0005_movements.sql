-- Ingresos y gastos extra (D-052). Si se elimina la tarjeta, el movimiento queda sin tarjeta.
CREATE TABLE movement (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency_code TEXT NOT NULL CHECK (currency_code IN ('ARS', 'USD')),
    date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
    category TEXT,
    description TEXT,
    card_id TEXT REFERENCES debit_card(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX movement_date ON movement (date);
