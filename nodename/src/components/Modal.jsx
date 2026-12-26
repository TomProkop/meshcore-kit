import { useEffect, useRef } from 'react';
import { useTexts } from '../texts.js';
import { Icon } from './Icon.jsx';

// The only window of the page, on a phone it comes from the bottom. The browser
// keeps the focus inside and closes it by Escape.
export function Modal({ title, isWide, onClose, children }) {
  const t = useTexts();
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.focus(); // not the first field, it would look as if it was being changed
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={isWide ? 'modal wide' : 'modal'}
      tabIndex={-1}
      aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => event.target === dialog.current && onClose()}
    >
      <div className="window">
        <header>
          <h2>{title}</h2>
          <button type="button" className="close" onClick={onClose} aria-label={t('close')}><Icon name="close" /></button>
        </header>
        <div className="content">{children}</div>
      </div>
    </dialog>
  );
}
