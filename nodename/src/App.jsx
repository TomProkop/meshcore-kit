import { useMemo, useState } from 'react';
import { About } from './components/About.jsx';
import { Button } from './components/Button.jsx';
import { Header } from './components/Header.jsx';
import { Map } from './components/Map.jsx';
import { NameForm } from './components/NameForm.jsx';
import { Search, Status } from './components/Search.jsx';
import { Settings } from './components/Settings.jsx';
import { Setup } from './components/Setup.jsx';
import { BottomBar, Steps } from './components/Steps.jsx';
import { OpenWindow, Text } from './components/Text.jsx';
import { rulesOf } from './countries.js';
import { UNCHANGED, chooseName } from './names.js';
import { Texts, textsIn } from './texts.js';
import { useNavigation } from './useNavigation.js';
import { useSearch } from './useSearch.js';
import { useSettings } from './useSettings.js';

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
    () => place && !place.rules.example ? chooseName(place, { kind, isExact, room, edit, areaCode, shown }, t) : null,
    [place, kind, isExact, room, edit, areaCode, shown, t],
  );
  const choose = ({ place, suffix }) => {
    setRoom('');
    change({ edit: { place, suffix } });
  };

  const navigation = useNavigation(settings.query);
  const shownWindow = navigation.opened ?? (settings.isNew ? 'settings' : null);
  function closeWindow() {
    if (shownWindow === 'settings') settings.confirm();
    if (navigation.opened) navigation.close();
  }
  function changeCountry(code) {
    search.clear();
    settings.setCountry(code);
  }

  // The steps after the map belong to the place that was found when they were opened.
  const [steppedPlace, setSteppedPlace] = useState(null);
  const last = !chosen ? 0 : chosen.name ? 2 : 1;
  const step = steppedPlace === place ? Math.min(navigation.step, last) : 0;
  const goTo = next => {
    setSteppedPlace(place);
    navigation.goTo(next, step);
  };

  return (
    <Texts value={t}>
      <OpenWindow value={navigation.open}>
        <Header country={country} onOpen={navigation.open} />
        <main>
          <Steps step={step} last={last} onGo={goTo} />
          <div className="place" hidden={step !== 0}>
            <p><Text>{t('summary')}</Text></p>
            <Search onFind={search.find} />
          </div>
          <Map
            center={center} view={search.view} point={search.point} places={chosen?.choices ?? NONE}
            isHidden={step === 2} onPick={search.pick} onChoose={choose}
            onEnlarge={step === 1 ? () => goTo(0) : null}
          >
            <Button icon="target" onClick={search.locate}>{t('search.here')}</Button>
          </Map>
          {step === 1 && (
            <NameForm
              place={place} chosen={chosen} guides={guides}
              kind={kind} onKind={kind => { setKind(kind); change({ edit: null }); }}
              room={room} onRoom={room => { setRoom(room); change({ edit: null }); }}
              areaCode={areaCode} onAreaCode={areaCode => change({ areaCode })}
              onChange={choose} onMore={() => change({ shown: shown + 20 })}
            />
          )}
          {step === 2 && <Setup place={place} name={chosen.name} page={chosen.page} regions={chosen.regions} isExact={isExact} onExact={setExact} />}
          {step < 2 && (
            <BottomBar chosen={chosen} canCopy={step === 1} onContinue={last > step ? () => goTo(step + 1) : null}>
              {step === 0 && <Status search={search} chosen={chosen} />}
            </BottomBar>
          )}
        </main>
        {shownWindow === 'settings' && <Settings settings={{ ...settings, setCountry: changeCountry }} onClose={closeWindow} />}
        {(shownWindow === 'about' || shownWindow === 'add') && <About isAdding={shownWindow === 'add'} onClose={closeWindow} />}
      </OpenWindow>
    </Texts>
  );
}

const NONE = [];
