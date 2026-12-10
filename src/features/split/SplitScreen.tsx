import { type FormEvent, useId, useRef, useState } from "react";

import {
  splitExpenses,
  type ExpenseSplitDto,
  type ParticipantDto,
  type PaymentInput,
} from "../../shared/api";
import { toCommandError } from "../../shared/commands";
import { DeleteConfirmationModal } from "../../shared/DeleteConfirmationModal";
import { Icon } from "../../shared/Icon";
import { formatMoney } from "../../shared/moneyDisplay";
import { SplitResults } from "./SplitResults";

const CONCEPTS = [
  "Asado / Cena",
  "Bebidas",
  "Hospedaje",
  "Combustible",
  "Supermercado",
  "Varios",
];
const EMPTY_VALUES = { name: "", amount: "", concept: "" };

type FormError = { field?: string; message: string };

function toPayment({ name, amount, concept }: ParticipantDto): PaymentInput {
  return { name, amount, concept };
}

/** Calculadora de la sesión: no guarda datos (D-046). */
type SplitScreenProps = {
  /** Avisa cada cambio, para resumirlo en Inicio. */
  onSplitChange?: (split: ExpenseSplitDto | null) => void;
};

export function SplitScreen({ onSplitChange }: SplitScreenProps = {}) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [split, setSplitState] = useState<ExpenseSplitDto | null>(null);

  function setSplit(next: ExpenseSplitDto | null) {
    setSplitState(next);
    onSplitChange?.(next);
  }
  const [values, setValues] = useState(EMPTY_VALUES);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const participants = split?.participants ?? [];
  const editing = editingIndex !== null;
  const nameError = error?.field === "name" ? error.message : null;
  const amountError = error?.field === "amount" ? error.message : null;

  function updateValue(field: keyof typeof EMPTY_VALUES, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  function resetForm() {
    setValues(EMPTY_VALUES);
    setEditingIndex(null);
    setError(null);
  }

  async function recalculate(payments: PaymentInput[]): Promise<boolean> {
    if (busyRef.current) {
      return false;
    }

    busyRef.current = true;
    setError(null);

    try {
      setSplit(payments.length > 0 ? await splitExpenses(payments) : null);
      return true;
    } catch (reason: unknown) {
      const { field, message } = toCommandError(reason);
      setError({ field, message });
      return false;
    } finally {
      busyRef.current = false;
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payments = participants.map(toPayment);

    if (editingIndex === null) {
      payments.push(values);
    } else {
      payments[editingIndex] = values;
    }

    if (await recalculate(payments)) {
      resetForm();
      nameRef.current?.focus();
    }
  }

  function handleEdit(participant: ParticipantDto, index: number) {
    setValues({
      name: participant.name,
      amount: participant.amount,
      concept: participant.concept ?? "",
    });
    setEditingIndex(index);
    setError(null);
    nameRef.current?.focus();
  }

  async function handleRemove(index: number) {
    const remaining = participants.filter((_, position) => position !== index);

    if (await recalculate(remaining.map(toPayment))) {
      nameRef.current?.focus();
    }
  }

  function handleClear() {
    setSplit(null);
    resetForm();
    setConfirmingClear(false);
  }

  return (
    <section className="split-screen" aria-labelledby="split-title">
      <div className="services-screen__header">
        <div className="screen-title">
          <h1 id="split-title">Dividir gastos</h1>
          <p>Reparto equitativo con el mínimo de transferencias.</p>
        </div>
        <button
          type="button"
          className="button button--secondary"
          disabled={!split || editing}
          onClick={() => setConfirmingClear(true)}
        >
          Vaciar
        </button>
      </div>

      <div className="split-layout">
        <div className="split-column">
          <section className="split-card" aria-labelledby={`${id}-form`}>
            <h2 id={`${id}-form`}>
              {editing ? "Editar desembolso" : "Nuevo desembolso"}
            </h2>
            <form className="split-form" noValidate onSubmit={(event) => void handleSubmit(event)}>
              <div className="field">
                <label htmlFor={`${id}-name`}>Persona</label>
                <input
                  id={`${id}-name`}
                  ref={nameRef}
                  autoComplete="off"
                  placeholder="Nombre"
                  value={values.name}
                  onChange={(event) => updateValue("name", event.target.value)}
                  aria-invalid={nameError !== null}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
              </div>
              <div className="field">
                <label htmlFor={`${id}-amount`}>Monto ARS</label>
                <input
                  id={`${id}-amount`}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={values.amount}
                  onChange={(event) => updateValue("amount", event.target.value)}
                  aria-invalid={amountError !== null}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
              </div>
              <div className="field">
                <label htmlFor={`${id}-concept`}>Concepto</label>
                <input
                  id={`${id}-concept`}
                  list={`${id}-concepts`}
                  autoComplete="off"
                  placeholder="Opcional"
                  value={values.concept}
                  onChange={(event) => updateValue("concept", event.target.value)}
                />
                <datalist id={`${id}-concepts`}>
                  {CONCEPTS.map((concept) => (
                    <option key={concept} value={concept} />
                  ))}
                </datalist>
              </div>
              <div className="split-form__actions">
                {editing ? (
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={resetForm}
                  >
                    Cancelar
                  </button>
                ) : null}
                <button type="submit" className="button button--primary">
                  {editing ? "Guardar" : "+ Agregar"}
                </button>
              </div>
            </form>
            {error ? (
              <p className="field__error" id={`${id}-error`} role="alert">
                {error.message}
              </p>
            ) : (
              <p className="field__hint">
                Los pagos repetidos de la misma persona se suman. Quien no pagó
                nada va con monto 0.
              </p>
            )}
          </section>

          <section className="split-card" aria-labelledby={`${id}-people`}>
            <div className="split-card__header">
              <h2 id={`${id}-people`}>Participantes</h2>
              <span>
                {participants.length === 1
                  ? "1 registrado"
                  : `${participants.length} registrados`}
              </span>
            </div>
            {split ? (
              <ul className="split-list split-list--people">
                {participants.map((participant, index) => (
                  <li key={participant.name} aria-current={index === editingIndex ? "true" : undefined}>
                    <div className="split-list__name">
                      <strong>{participant.name}</strong>
                      {participant.concept ? <span>{participant.concept}</span> : null}
                    </div>
                    <strong className="split-list__amount">
                      {formatMoney(participant.paid)}
                    </strong>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Editar a ${participant.name}`}
                      title="Editar"
                      onClick={() => handleEdit(participant, index)}
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      type="button"
                      className="icon-button icon-button--danger"
                      aria-label={`Eliminar a ${participant.name}`}
                      title="Eliminar"
                      disabled={editing}
                      onClick={() => void handleRemove(index)}
                    >
                      <Icon name="trash" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="feedback">Todavía no agregaste a nadie.</p>
            )}
          </section>
        </div>

        <SplitResults split={split} />
      </div>

      {confirmingClear ? (
        <DeleteConfirmationModal
          title="Vaciar división"
          message="¿Quitar a todos los participantes? Esta acción no se puede deshacer."
          error={null}
          busy={false}
          onCancel={() => setConfirmingClear(false)}
          onConfirm={handleClear}
        />
      ) : null}
    </section>
  );
}
