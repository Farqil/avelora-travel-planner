import { useId } from 'react';
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
  hint?: string;
  // rupiah: shows "Rp 1.500.000" while the value stays plain digits
  money?: boolean;
}

const thousands = new Intl.NumberFormat('id-ID');

// a labelled input with an optional hint and error message, wired for screen readers.
export function Field({ label, error, hint, money, ...input }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="field" data-invalid={Boolean(error)}>
      <label htmlFor={id}>{label}</label>
      {money ? (
        <div className="money">
          <span aria-hidden="true">Rp</span>
          <input
            id={id}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            {...input}
            type="text"
            inputMode="numeric"
            value={input.value === '' || input.value == null ? '' : thousands.format(Number(input.value))}
            onChange={(e) => {
              // keep only digits, so the parent gets "1500000"
              e.target.value = e.target.value.replace(/\D/g, '');
              input.onChange?.(e);
            }}
          />
        </div>
      ) : (
        <input id={id} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...input} />
      )}
      {error ? (
        <span id={`${id}-error`} className="field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string | null;
  hint?: string;
}

// a labelled textarea with an optional hint and error
export function TextAreaField({ label, error, hint, ...textarea }: TextAreaFieldProps) {
  const id = useId();
  return (
    <div className="field" data-invalid={Boolean(error)}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} aria-invalid={Boolean(error)} {...textarea} />
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: { value: string; label: string }[];
}

// a labelled select from a list of options
export function SelectField({ label, options, ...select }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} {...select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
