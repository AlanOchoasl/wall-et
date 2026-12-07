-- Tarifas de cauciones (D-042), en partes por millón: 18000 = 1,80 %.
CREATE TABLE fee_rate (
    currency_code TEXT PRIMARY KEY,
    commission_ppm INTEGER NOT NULL,
    market_fee_ppm INTEGER NOT NULL,
    vat_ppm INTEGER NOT NULL,
    verified INTEGER NOT NULL
);

INSERT INTO fee_rate (currency_code, commission_ppm, market_fee_ppm, vat_ppm, verified)
VALUES ('ARS', 18000, 450, 210000, 1),
       ('USD', 4000, 450, 210000, 0);

-- Las cauciones existentes conservan su importe manual en tax_minor y no tienen tarifas.
ALTER TABLE investment ADD COLUMN costs_mode TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE investment ADD COLUMN commission_ppm INTEGER;
ALTER TABLE investment ADD COLUMN market_fee_ppm INTEGER;
ALTER TABLE investment ADD COLUMN vat_ppm INTEGER;
