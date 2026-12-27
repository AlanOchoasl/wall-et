import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { IolBadge } from "../iol/IolBadge";
import { IS_WEB } from "../../shared/platform";
import { MarketRates } from "../iol/MarketRates";

import {
  createInvestment,
  type CreateInvestmentInputDto,
  type CurrencyCode,
  type InvestmentDraftDto,
  type InvestmentPreviewDto,
  type InvestmentRecordDto,
  previewInvestment,
  updateInvestment,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { playSound } from "../../shared/sound";
import { trapFocus } from "../../shared/trapFocus";
import { FeeRatesModal } from "./FeeRatesModal";
import { InvestmentPreview } from "./InvestmentPreview";

const FIELD_NAMES = [
  "month",
  "currencyCode",
  "capital",
  "tna",
  "termDays",
  "taxes",
] as const;

type FieldName = (typeof FIELD_NAMES)[number];
type FieldErrors = Partial<Record<FieldName, string>>;

type InvestmentFormModalProps = {
  initialInvestment?: InvestmentRecordDto;
  /** Valores traídos de InvertirOnline para revisar antes de guardar (D-057). */
  draft?: InvestmentDraftDto;
  fixedMonth?: string;
  onClose: () => void;
  onSaved: () => void;
};

type FormValues = {
  month: string;
  currencyCode: CurrencyCode;
  capital: string;
  tna: string;
  termDays: string;
  adjusted: boolean;
  taxes: string;
};

const MONTH_PATTERN = /^\d{4}-\d{2}$/;
const DECIMAL_PATTERN = /^-?\d+(?:[.,]\d{1,2})?$/;
const TERM_PATTERN = /^\d+$/;

function isFieldName(value: string): value is FieldName {
  return (FIELD_NAMES as readonly string[]).includes(value);
}

function majorDecimalFromMinorUnits(minorUnits: string): string {
  const negative = minorUnits.startsWith("-");
  const digits = minorUnits.replace(/^-/, "").replace(/^0+(?=\d)/, "");

  if (!/^\d+$/.test(digits)) {
    return minorUnits;
  }

  const padded = digits.padStart(3, "0");

  return `${negative ? "-" : ""}${padded.slice(0, -2)},${padded.slice(-2)}`;
}

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  const month = values.month.trim();
  const capital = values.capital.trim();
  const tna = values.tna.trim();
  const termDays = values.termDays.trim();
  const taxes = values.taxes.trim();

  if (!month) {
    errors.month = "El mes es obligatorio.";
  } else if (!MONTH_PATTERN.test(month)) {
    errors.month = "El mes debe tener el formato YYYY-MM.";
  }

  if (values.currencyCode !== "ARS" && values.currencyCode !== "USD") {
    errors.currencyCode = "La moneda debe ser ARS o USD.";
  }

  if (!capital) {
    errors.capital = "El capital es obligatorio.";
  } else if (!DECIMAL_PATTERN.test(capital)) {
    errors.capital = "Ingresá un capital válido con hasta dos decimales.";
  } else if (capital.startsWith("-")) {
    errors.capital = "El capital no puede ser negativo.";
  }

  if (!tna) {
    errors.tna = "La TNA es obligatoria.";
  } else if (!DECIMAL_PATTERN.test(tna)) {
    errors.tna = "Ingresá una TNA válida con hasta dos decimales.";
  } else if (tna.startsWith("-")) {
    errors.tna = "La TNA no puede ser negativa.";
  }

  if (!termDays) {
    errors.termDays = "El plazo es obligatorio.";
  } else if (!TERM_PATTERN.test(termDays)) {
    errors.termDays = "El plazo debe ser un entero no negativo.";
  }

  if (!values.adjusted) {
    return errors;
  }

  if (!taxes) {
    errors.taxes = "El costo real es obligatorio.";
  } else if (!DECIMAL_PATTERN.test(taxes)) {
    errors.taxes = "Ingresá un costo válido con hasta dos decimales.";
  } else if (taxes.startsWith("-")) {
    errors.taxes = "El costo real no puede ser negativo.";
  }

  return errors;
}

function toInput(values: FormValues): CreateInvestmentInputDto {
  return {
    month: values.month.trim(),
    currencyCode: values.currencyCode,
    capital: values.capital.trim(),
    tna: values.tna.trim(),
    termDays: values.termDays.trim(),
    taxes: values.adjusted ? values.taxes.trim() : null,
  };
}

export function InvestmentFormModal({
  initialInvestment,
  draft,
  fixedMonth,
  onClose,
  onSaved,
}: InvestmentFormModalProps) {
  const generatedId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const capitalRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  const [values, setValues] = useState<FormValues>(() => draft ? {
    month: initialInvestment?.month ?? draft.month,
    currencyCode: initialInvestment?.currencyCode ?? draft.currencyCode,
    capital: draft.capital,
    tna: draft.tna,
    termDays: draft.termDays,
    adjusted: true,
    taxes: draft.taxes,
  } : ({
    month: initialInvestment?.month ?? fixedMonth ?? "",
    currencyCode: initialInvestment?.currencyCode ?? "ARS",
    capital: initialInvestment
      ? majorDecimalFromMinorUnits(initialInvestment.capital.minorUnits)
      : "0",
    tna: initialInvestment?.tna ?? "0",
    termDays: initialInvestment ? String(initialInvestment.termDays) : "0",
    adjusted: Boolean(initialInvestment?.taxes),
    taxes: initialInvestment?.taxes
      ? majorDecimalFromMinorUnits(initialInvestment.taxes.minorUnits)
      : "",
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ratesOpen, setRatesOpen] = useState(false);
  const [ratesToken, setRatesToken] = useState(0);
  const [preview, setPreview] = useState<InvestmentPreviewDto | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const investmentId = initialInvestment?.id ?? null;
  const canPreview = Object.keys(validate(values)).length === 0;

  const titleId = `${generatedId}-title`;
  const monthId = `${generatedId}-month`;
  const monthErrorId = `${generatedId}-month-error`;
  const currencyId = `${generatedId}-currency`;
  const currencyErrorId = `${generatedId}-currency-error`;
  const capitalId = `${generatedId}-capital`;
  const capitalErrorId = `${generatedId}-capital-error`;
  const tnaId = `${generatedId}-tna`;
  const tnaErrorId = `${generatedId}-tna-error`;
  const termDaysId = `${generatedId}-term-days`;
  const termDaysErrorId = `${generatedId}-term-days-error`;
  const taxesId = `${generatedId}-taxes`;
  const taxesErrorId = `${generatedId}-taxes-error`;

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // En edición no existe el campo Mes (D-037) y la moneda está deshabilitada.
    (monthRef.current ?? capitalRef.current)?.focus();

    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    if (Object.keys(validate(values)).length > 0) {
      return;
    }

    let current = true;
    previewInvestment(investmentId, toInput(values))
      .then((value) => {
        if (current) {
          setPreview(value);
          setPreviewError(null);
        }
      })
      .catch((reason: unknown) => {
        if (current) {
          setPreview(null);
          setPreviewError(toCommandError(reason).message);
        }
      });

    return () => {
      current = false;
    };
  }, [values, investmentId, ratesToken]);

  function toggleAdjusted(adjusted: boolean) {
    updateValue("adjusted", adjusted);
    updateValue(
      "taxes",
      adjusted && canPreview && preview
        ? majorDecimalFromMinorUnits(preview.costs.roundedMinor)
        : "",
    );
  }

  function updateValue<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setGeneralError(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      if (!submitting) {
        event.preventDefault();
        onClose();
      }

      return;
    }

    trapFocus(event, dialogRef.current);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    const validationErrors = validate(values);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setGeneralError(null);
      return;
    }

    const input = toInput(values);

    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    setGeneralError(null);

    try {
      if (initialInvestment) {
        const { capital, tna, termDays, taxes } = input;
        await updateInvestment(initialInvestment.id, {
          capital,
          tna,
          termDays,
          taxes,
        });
      } else {
        await createInvestment(input);
      }

      setSubmitting(false);
      submittingRef.current = false;
      void playSound("save");
      onSaved();
    } catch (reason: unknown) {
      const error = toCommandError(reason);

      const fieldIsVisible = !(initialInvestment && error.field === "month");

      if (error.field && isFieldName(error.field) && fieldIsVisible) {
        setErrors({ [error.field]: error.message });
      } else {
        setGeneralError(error.message);
      }

      setSubmitting(false);
      submittingRef.current = false;
    }
  }

  return (
    <>
    <div className="modal-backdrop">
      <div
        className="service-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={dialogRef}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId}>
          {initialInvestment ? "Editar inversión" : "Nueva inversión"}
        </h2>

        {draft ? (
          <p className="iol-modal__note">
            Datos de tu caución en InvertirOnline <IolBadge />: TNA deducida del interés real y costos reales cargados a
            mano. Revisalos antes de guardar.
          </p>
        ) : null}

        <form className="service-form" noValidate onSubmit={handleSubmit} aria-busy={submitting}>
          {generalError ? (
            <p className="form__error" role="alert">
              {generalError}
            </p>
          ) : null}

          {!initialInvestment ? (
            <div className="field">
              <label htmlFor={monthId}>Mes</label>
              <input
                id={monthId}
                ref={monthRef}
                type="text"
                inputMode="numeric"
                value={values.month}
                onChange={(event) => updateValue("month", event.target.value)}
                aria-invalid={Boolean(errors.month)}
                aria-describedby={errors.month ? monthErrorId : undefined}
                readOnly={Boolean(fixedMonth)}
                disabled={submitting}
              />
              {errors.month ? (
                <p className="field__error" id={monthErrorId} role="alert">
                  {errors.month}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor={currencyId}>Moneda</label>
            <select
              id={currencyId}
              value={values.currencyCode}
              onChange={(event) =>
                updateValue("currencyCode", event.target.value as CurrencyCode)
              }
              aria-invalid={Boolean(errors.currencyCode)}
              aria-describedby={errors.currencyCode ? currencyErrorId : undefined}
              disabled={Boolean(initialInvestment) || submitting}
            >
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
            {errors.currencyCode ? (
              <p className="field__error" id={currencyErrorId} role="alert">
                {errors.currencyCode}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor={capitalId}>Capital</label>
            <input
              id={capitalId}
              ref={capitalRef}
              type="text"
              inputMode="decimal"
              value={values.capital}
              onChange={(event) => updateValue("capital", event.target.value)}
              aria-invalid={Boolean(errors.capital)}
              aria-describedby={errors.capital ? capitalErrorId : undefined}
              disabled={submitting}
            />
            {errors.capital ? (
              <p className="field__error" id={capitalErrorId} role="alert">
                {errors.capital}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor={tnaId}>TNA</label>
            <input
              id={tnaId}
              type="text"
              inputMode="decimal"
              value={values.tna}
              onChange={(event) => updateValue("tna", event.target.value)}
              aria-invalid={Boolean(errors.tna)}
              aria-describedby={errors.tna ? tnaErrorId : undefined}
              disabled={submitting}
            />
            {errors.tna ? (
              <p className="field__error" id={tnaErrorId} role="alert">
                {errors.tna}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor={termDaysId}>Plazo (días)</label>
            <input
              id={termDaysId}
              type="text"
              inputMode="numeric"
              value={values.termDays}
              onChange={(event) => updateValue("termDays", event.target.value)}
              aria-invalid={Boolean(errors.termDays)}
              aria-describedby={errors.termDays ? termDaysErrorId : undefined}
              disabled={submitting}
            />
            {errors.termDays ? (
              <p className="field__error" id={termDaysErrorId} role="alert">
                {errors.termDays}
              </p>
            ) : null}
          </div>

          {IS_WEB ? null : (
          <MarketRates
            currency={values.currencyCode}
            disabled={submitting}
            onPick={(tna, termDays) => {
              updateValue("tna", tna);
              updateValue("termDays", termDays);
            }}
          />
          )}

          <label className="field-check">
            <input
              type="checkbox"
              checked={values.adjusted}
              onChange={(event) => toggleAdjusted(event.target.checked)}
              disabled={submitting}
            />
            Cargar el costo real a mano
          </label>

          {values.adjusted ? (
            <div className="field">
              <label htmlFor={taxesId}>Costo real</label>
              <input
                id={taxesId}
                type="text"
                inputMode="decimal"
                value={values.taxes}
                onChange={(event) => updateValue("taxes", event.target.value)}
                aria-invalid={Boolean(errors.taxes)}
                aria-describedby={errors.taxes ? taxesErrorId : undefined}
                disabled={submitting}
              />
              {errors.taxes ? (
                <p className="field__error" id={taxesErrorId} role="alert">
                  {errors.taxes}
                </p>
              ) : null}
            </div>
          ) : null}

          {canPreview && preview ? <InvestmentPreview preview={preview} /> : null}
          {canPreview && previewError ? (
            <p className="field__hint">No se pudo calcular el desglose: {previewError}</p>
          ) : null}

          <div className="service-form__actions">
            {!initialInvestment ? (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setRatesOpen(true)}
                disabled={submitting}
              >
                Tarifas
              </button>
            ) : null}
            <button
              type="button"
              className="button button--secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={submitting}
            >
              {submitting ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
    {ratesOpen ? (
      <FeeRatesModal
        initialCurrency={values.currencyCode}
        onClose={() => setRatesOpen(false)}
        onSaved={() => {
          setRatesOpen(false);
          setRatesToken((token) => token + 1);
        }}
      />
    ) : null}
    </>
  );
}
