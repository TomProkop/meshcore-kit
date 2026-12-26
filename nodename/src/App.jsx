import { useMemo, useState } from 'react';
import { About } from './components/About.jsx';
import { Button } from './components/Button.jsx';
import { Switch } from './components/Field.jsx';
import { Header } from './components/Header.jsx';
import { Map } from './components/Map.jsx';
import { Result } from './components/Result.jsx';
import { Loading, Search } from './components/Search.jsx';
import { Settings } from './components/Settings.jsx';
import { Setup } from './components/Setup.jsx';
import { Link, OpenWindow, Text } from './components/Text.jsx';
import { rulesOf } from './countries.js';
import { UNCHANGED, chooseName } from './names.js';
import { Texts, textsIn } from './texts.js';
import { useSearch } from './useSearch.js';
import { useSettings } from './useSettings.js';
import { useWindow } from './useWindow.js';

export function App() {
  const settings = useSettings();
  const { country } = settings;
  const t = textsIn(settings.lang);
  const search = useSearch({ country, onCountry: settings.setCountry });
  const { place } = search;
  const { center, guides } = rulesOf(country);

  const [kind, setKind] = useState('repeater');
  const [isExact, setExact] = useState(true);
  const [room, setRoom] = useState('');
  // Changes of the name belong to one place, the next one starts without them.
  const [changes, setChanges] = useState(UNCHANGED);
  const current = changes.place === place ? changes : UNCHANGED;
  const change = more => setChanges({ ...current, ...more, place });

  const { edit, areaCode, shown } = current;
  const chosen = useMemo(
    () => place && chooseName(place, { kind, isExact, room, edit, areaCode, shown }, t),
    [place, kind, isExact, room, edit, areaCode, shown, t],
  );
  const choose = ({ place, suffix }) => {
    setRoom('');
    change({ edit: { place, suffix } });
  };

  const opened = useWindow(settings.query);
  const shownWindow = opened.name ?? (settings.isNew ? 'settings' : null);
  function closeWindow() {
    if (shownWindow === 'settings') settings.confirm();
    if (opened.name) opened.close();
  }
  function changeCountry(code) {
    search.clear();
    settings.setCountry(code);
  }

  return (
    <Texts value={t}>
      <OpenWindow value={opened.open}>
        <Header country={country} onOpen={opened.open} />
        <main>
          <p><Text>{t('summary')}</Text></p>
          <Switch
            label={t('node.label')}
            value={kind}
            onChange={kind => { setKind(kind); change({ edit: null }); }}
            options={[{ value: 'repeater', name: 'Repeater' }, { value: 'room', name: 'Room server' }]}
          />
          <p className="note">{t(`node.${kind}`)} {guides?.glossary && <Link href={guides.glossary}>{t('node.glossary')}</Link>}</p>
          <Search onFind={search.find} />
          {search.error && <p role="alert">{t(`error.${search.error}`)}</p>}
          <Map center={center} view={search.view} point={search.point} places={chosen?.choices ?? NONE} onPick={search.pick} onChoose={choose}>
            <Button icon="target" onClick={search.locate}>{t('search.here')}</Button>
          </Map>
          {search.step && <Loading step={search.step} />}
          {place && (
            <Result
              place={place} chosen={chosen} kind={kind}
              room={room} onRoom={room => { setRoom(room); change({ edit: null }); }}
              areaCode={areaCode} onAreaCode={areaCode => change({ areaCode })}
              onChange={choose} onMore={() => change({ shown: shown + 20 })}
            >
              <Setup place={place} name={chosen.name} regions={chosen.regions} isExact={isExact} onExact={setExact} />
            </Result>
          )}
          <footer><Text>{t('privacy')}</Text></footer>
        </main>
        {shownWindow === 'settings' && <Settings settings={{ ...settings, setCountry: changeCountry }} onClose={closeWindow} />}
        {(shownWindow === 'about' || shownWindow === 'add') && <About isAdding={shownWindow === 'add'} onClose={closeWindow} />}
      </OpenWindow>
    </Texts>
  );
}

const NONE = [];
