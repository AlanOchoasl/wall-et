-- Datos opcionales de cada servicio (D-045). Los servicios existentes quedan sin completar.
-- Del medio de pago se guardan solo los últimos cuatro dígitos, como texto para conservar ceros.
ALTER TABLE service ADD COLUMN category TEXT;
ALTER TABLE service ADD COLUMN billing_day INTEGER CHECK (billing_day BETWEEN 1 AND 31);
ALTER TABLE service ADD COLUMN card_last_four TEXT
    CHECK (card_last_four GLOB '[0-9][0-9][0-9][0-9]');
