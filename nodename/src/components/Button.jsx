import { useEffect, useState } from 'react';
import { useTexts } from '../texts.js';
import { Icon } from './Icon.jsx';

// The main one goes on, a plain one belongs to the header or a window, all others have
// a border. With "href" it is a link to another site that looks the same.
export function Button({ icon, isMain, isPlain, href, className = '', children, ...rest }) {
  const look = isMain ? 'main' : isPlain ? 'plain' : '';
  const all = { className: ['button', look, className].filter(Boolean).join(' '), ...rest };
  const content = <>{icon && <Icon name={icon} />}{children && <span>{children}</span>}</>;
  if (href) return <a href={href} target="_blank" rel="noopener" {...all}>{content}</a>;
  return <button type="button" {...all}>{content}</button>;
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
