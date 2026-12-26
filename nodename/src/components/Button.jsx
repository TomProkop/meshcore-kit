import { useEffect, useState } from 'react';
import { useTexts } from '../texts.js';
import { Icon } from './Icon.jsx';

export function Button({ icon, isMain, className = '', children, ...rest }) {
  return (
    <button type="button" className={`button ${isMain ? 'main' : ''} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children && <span>{children}</span>}
    </button>
  );
}

// Says for a while that the text is in the clipboard. Without children only an icon.
export function CopyButton({ text, children, ...rest }) {
  const t = useTexts();
  const [state, setState] = useState(null);
  useEffect(() => setState(null), [text]);
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(setState, 2500, null);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('notCopied');
    }
  }

  const label = t(state ?? 'copy');
  return (
    <Button icon={state === 'copied' ? 'done' : 'copy'} onClick={copy} aria-label={children ? undefined : `${label}: ${text}`} title={children ? undefined : label} {...rest}>
      {children && (state ? label : children)}
    </Button>
  );
}
