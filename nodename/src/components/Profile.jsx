import { useId } from 'react';
import { pageName } from '../../name.js';
import { ownerInfo } from '../../owner.js';
import { knownValues } from '../profile.js';
import { useTexts } from '../texts.js';
import { OwnerForm } from './OwnerForm.jsx';
import { PageForm } from './PageForm.jsx';

// Everything that is filled in before the commands: the position for all nodes, for a repeater
// also the contact of the operator and the page about it, if the community has them.
export function Profile({ place, chosen, isRepeater, isExact, onExact, contact, onContact, onAddContact, filled, onFill }) {
  const { point, shifted, rules } = place;
  const owner = ownerInfo(rules.owner, contact);
  const current = filled.name?.trim() ?? ''; // of a repeater that keeps its name
  return (
    <div className="setup">
      <Position isExact={isExact} onExact={onExact} />
      {isRepeater && <OwnerForm owner={owner} filled={contact} onFill={onContact} onAdd={onAddContact} />}
      {isRepeater && rules.profile && (
        <PageForm
          profile={rules.profile} asksName={chosen.keepsName}
          known={knownValues(chosen.keepsName ? { ...chosen, name: current, page: pageName(current, place.address.country_code, chosen.area?.code) } : chosen, isExact ? point : shifted, owner)}
          filled={filled} onFill={onFill}
        />
      )}
    </div>
  );
}

function Position({ isExact, onExact }) {
  const t = useTexts();
  const id = useId();
  return (
    <section>
      <h2 id={id}>{t('position.title')}</h2>
      <fieldset aria-labelledby={id}>
        {['exact', 'shifted'].map(option => (
          <label key={option} className="option">
            <input type="radio" name="exact" checked={isExact === (option === 'exact')} onChange={() => onExact(option === 'exact')} />
            {t(`position.${option}`)}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
