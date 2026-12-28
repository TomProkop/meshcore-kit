import { useEffect, useState } from 'react';
import { useTexts } from '../texts.js';
import { Icon } from './Icon.jsx';

// The main one goes on, a plain one belongs to the header or a window, all others have a border.
export function Button({ icon, isMain, isPlain, className = '', children, ...rest }) {
  const look = isMain ? 'main' : isPlain ? 'plain' : '';
  return (
    <button type="button" className={`button ${look} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children && <span>{children}</span>}
    </button>
  );
}

// Says for a while if the text is in the clipboard. Without children it is only an icon until then.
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

  return (
    <Button icon={state === 'copied' ? 'done' : 'copy'} onClick={copy} aria-label={children ? undefined : `${t(state ?? 'copy')}: ${text}`} {...rest}>
      {state ? t(state) : children}
    </Button>
  );
}
