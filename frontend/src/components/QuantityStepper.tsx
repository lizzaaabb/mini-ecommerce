interface Props {
  value: number;
  max: number;
  onChange: (q: number) => void;
  label: string;
}

export default function QuantityStepper({ value, max, onChange, label }: Props) {
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label={`One less ${label}`}>−</button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        aria-label={`Quantity of ${label}`}
        onChange={(e) => { const n = parseInt(e.target.value, 10); if (!Number.isNaN(n)) onChange(n); }}
      />
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`One more ${label}`}>+</button>
    </div>
  );
}
