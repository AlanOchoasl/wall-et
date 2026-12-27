-- Tarjetas de débito (D-051). Del número se guardan solo los últimos cuatro dígitos.
CREATE TABLE debit_card (
    id TEXT PRIMARY KEY,
    issuer TEXT NOT NULL,
    last_four TEXT NOT NULL CHECK (last_four GLOB '[0-9][0-9][0-9][0-9]'),
    network TEXT NOT NULL CHECK (network IN ('visa', 'mastercard')),
    expiry TEXT NOT NULL CHECK (expiry GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
    alias TEXT,
    cbu TEXT CHECK (cbu IS NULL OR (length(cbu) = 22 AND cbu NOT GLOB '*[^0-9]*')),
    color TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
