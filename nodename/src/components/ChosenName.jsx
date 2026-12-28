import { Fragment } from 'react';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';
import { Icon } from './Icon.jsx';

// The name in the bottom bar, with what its parts stand for and whether it is free.
export function ChosenName({ chosen: { name, parts, use, keepsName }, analyzer, onEdit }) {
  const t = useTexts();
  if (!name) return <p className="title">{t(keepsName ? 'result.kept' : 'result.unchosen')}</p>;
  return (
    <div className="name">
      <output>{parts.map(({ type, text }, i) => <Fragment key={i}>{i > 0 && '-'}<span data-part={type}>{text}</span></Fragment>)}</output>
      <div className="about">
        {use !== 'taken' && (
          <ul className="parts">
            {parts.map(({ type, text, meaning }, i) => <li key={i} data-part={type}>{meaning || text}</li>)}
          </ul>
        )}
        {analyzer && <Use of={name} use={use} analyzer={analyzer} />}
        {use === 'taken' && <Button onClick={onEdit}>{t('result.edit')}</Button>}
      </div>
    </div>
  );
}

// Whether somebody has the name. The analyzer shows who, or that nobody has.
function Use({ of: name, use, analyzer }) {
  const t = useTexts();
  return (
    <span className="use" data-use={use} role="status">
      {use === 'checking' ? t('usage.checking') : (
        <a href={`${analyzer}/#/nodes?search=${encodeURIComponent(name)}`} target="_blank" rel="noopener" title={t('usage.help')}>
          {t(`usage.${use}`)}<Icon name="external" />
        </a>
      )}
    </span>
  );
}
