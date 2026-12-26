import { useEffect, useState } from 'react';
import { Icon } from './Icon.jsx';

// "isNeeded" opens it, but it never closes under somebody's hands.
export function Disclosure({ title, isNeeded = false, children }) {
  const [isOpen, setOpen] = useState(isNeeded);
  useEffect(() => { if (isNeeded) setOpen(true); }, [isNeeded]);
  return (
    <details className="disclosure" open={isOpen} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{title}<Icon name="chevron" /></summary>
      <div className="content">{children}</div>
    </details>
  );
}
