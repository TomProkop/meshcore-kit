import { useId } from 'react';
import { Icon } from './Icon.jsx';

// "Problem" is a text about what is wrong with the value.
export function Field({ label, problem, onChange, ...rest }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} autoComplete="off" aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${id}-problem` : undefined} onChange={event => onChange(event.target.value)} {...rest} />
      {problem && <p id={`${id}-problem`} className="problem">{problem}</p>}
    </div>
  );
}

export function Select({ label, options, onChange, ...rest }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="select">
        <select id={id} onChange={event => onChange(event.target.value)} {...rest}>
          {options.map(({ value, name }) => <option key={value} value={value}>{name}</option>)}
        </select>
        <Icon name="chevron" />
      </div>
    </div>
  );
}

export function Checkbox({ label, onChange, ...rest }) {
  return (
    <label className="option">
      <input type="checkbox" onChange={event => onChange(event.target.checked)} {...rest} />
      {label}
    </label>
  );
}

// A few options side by side.
export function Switch({ label, options, value, onChange }) {
  const id = useId();
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="switch">
        {options.map(option => (
          <label key={option.value}>
            <input type="radio" name={id} checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
