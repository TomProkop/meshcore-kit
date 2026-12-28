import { useEffect, useState } from 'react';
import { Icon } from './Icon.jsx';

// "isOpen" opens it, but it never closes under somebody's hands.
export function Disclosure({ title, isOpen = false, children }) {
  const [isShown, setShown] = useState(isOpen);
  useEffect(() => { if (isOpen) setShown(true); }, [isOpen]);
  return (
    <details className="disclosure" open={isShown} onToggle={event => setShown(event.currentTarget.open)}>
      <summary>{title}<Icon name="chevron" /></summary>
      <div className="content">{children}</div>
    </details>
  );
}
