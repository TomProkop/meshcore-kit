import { useEffect, useMemo, useRef, useState } from 'react';
import { About } from './components/About.jsx';
import { AddContact } from './components/AddContact.jsx';
import { Button, CopyButton } from './components/Button.jsx';
import { ChosenName } from './components/ChosenName.jsx';
import { Embed } from './components/Embed.jsx';
import { Header } from './components/Header.jsx';
import { Map } from './components/Map.jsx';
import { NameForm } from './components/NameForm.jsx';
import { Nearest } from './components/Nearest.jsx';
import { Profile } from './components/Profile.jsx';
import { Search, Status } from './components/Search.jsx';
import { Settings } from './components/Settings.jsx';
import { Setup } from './components/Setup.jsx';
import { BottomBar, Steps } from './components/Steps.jsx';
import { OpenWindow, Text } from './components/Text.jsx';
import { rulesOf } from './countries.js';
import { givenKind, isEmbedded, sendName } from './embed.js';
import { ownerInfo } from '../owner.js';
import { UNCHANGED, chooseName } from './names.js';
import { nearestRepeaters, useNodes } from './nodes.js';
import { PLACE_FIELDS } from './profile.js';
import { Texts, textsIn } from './texts.js';
import { useNavigation } from './useNavigation.js';
import { useSearch } from './useSearch.js';
import { useSettings } from './useSettings.js';

export function App() {
  const settings = useSettings();
  const { country } = settings;
  const t = textsIn(settings.lang);
  const search = useSearch({ country, onCountry: settings.enterCountry });
  const { place } = search;
  useEffect(() => { if (settings.position) search.pick(settings.position, true); }, []);
  const { center, guides } = rulesOf(country);

  const [kind, setKind] = useState(givenKind ?? 'repeater');
  const [sent, setSent] = useState(''); // the name another tool has got
  const [isExact, setExact] = useState(true);
  const [contact, setContact] = useState({}); // of the operator, stays only in this page
  const [filled, setFilled] = useState({}); // fields of the page about the repeater
  useEffect(() => {
    setFilled(filled => Object.fromEntries(Object.entries(filled).filter(([field]) => !PLACE_FIELDS.includes(field))));
  }, [place]);
  // Changes of the name belong to one place, the next one starts without them.
  const [changes, setChanges] = useState(UNCHANGED);
  const current = changes.place === place ? changes : UNCHANGED;
  const change = more => setChanges({ ...current, ...more, place });

  const analyzer = place?.rules.analyzer;
  const nodes = useNodes(analyzer);
  const nearest = useMemo(() => nodes && place ? nearestRepeaters(nodes, place.point) : NONE, [nodes, place]);
  const { edit, room, roomTown, keepsName, areaCode, shown } = current;
  const chosen = useMemo(
    () => place && !place.rules.example ? chooseName(place, { kind, room, roomTown, edit, keepsName, areaCode, shown }, nodes, t) : null,
    [place, kind, room, roomTown, edit, keepsName, areaCode, shown, nodes, t],
  );
  // Two nodes with one name cannot be told apart. Where nobody can check it, it is up to people.
  const usableName = chosen && ['free', 'unknown'].includes(chosen.use) ? chosen.name : '';
  const choose = ({ place, suffix }) => change({ edit: { place, suffix }, keepsName: false });

  // The field with the last part of the name
  const endField = useRef(null);
  function editName() {
    const field = endField.current;
    const details = field.closest('details');
    if (details) details.open = true;
    field.scrollIntoView({ block: 'center' });
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  }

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

  // Nobody can ask a room for the contact.
  const owner = kind === 'repeater' && place ? ownerInfo(place.rules.owner, contact) : null;

  // The steps after the map belong to the place that was found when they were opened.
  const [steppedPlace, setSteppedPlace] = useState(null);
  const steps = isEmbedded ? ['place', 'name'] : ['place', 'name', 'profile', 'commands']; // a host sets the node itself
  const last = !chosen ? 0 : usableName || chosen.keepsName ? steps.length - 1 : 1;
  const step = steppedPlace === place ? Math.min(navigation.step, last) : 0;
  const goTo = next => {
    setSteppedPlace(place);
    navigation.goTo(next, step);
  };
  // A tool that knows the place gets the names at once, the map is one step back.
  const keepsFocus = useRef(false); // it is in the tool
  const skipsMap = useRef(isEmbedded && Boolean(settings.position));
  useEffect(() => {
    if (!skipsMap.current || !place) return;
    skipsMap.current = false;
    if (last === 0) return;
    keepsFocus.current = true;
    goTo(1);
  }, [place]);
  const goOn = { disabled: last <= step, onClick: () => goTo(step + 1) };
  const showNearest = () => {
    search.show(place.point, 1.1 * nearest.at(-1).distance);
    goTo(0);
  };
  // The forward button does not get further than the steps that are ready.
  useEffect(() => {
    if (steppedPlace === place && navigation.step > last) navigation.goTo(last, navigation.step);
  }, [navigation.step, last]);

  return (
    <Texts value={t}>
      <OpenWindow value={navigation.open}>
        {!isEmbedded && <Header country={country} onOpen={navigation.open} />}
        <main>
          <Steps names={steps} step={step} last={last} keepsFocus={keepsFocus} onGo={goTo} />
          {step < 2 && <h2 className="unseen">{t(step ? 'step.name' : 'step.place')}</h2>}
          <div className="place" hidden={step !== 0}>
            {givenKind !== 'room' && <p><Text>{t('summary')}</Text></p>}
            <Search onFind={search.find} />
          </div>
          <Map
            center={center} view={search.view} point={search.point}
            places={chosen?.choices ?? NONE} label={step === 1 ? chosen.label : ''} repeaters={step === 0 ? nearest : NONE}
            isHidden={step > 1} onPick={search.pick}
            onEnlarge={step === 1 ? () => goTo(0) : null}
          >
            <Button icon="target" onClick={search.locate}>{t('search.here')}</Button>
          </Map>
          {step === 1 && (
            <NameForm
              place={place} chosen={chosen} endField={endField} guides={guides}
              kind={kind} onKind={givenKind ? null : setKind}
              room={room} onRoom={room => change({ room })} onRoomTown={roomTown => change({ roomTown })}
              areaCode={areaCode} onAreaCode={areaCode => change({ areaCode })}
              onChange={choose} onKeep={isEmbedded ? null : () => change({ keepsName: true })} onMore={() => change({ shown: shown + 20 })}
            />
          )}
          {step === 1 && kind === 'repeater' && !isEmbedded && nearest.length > 0 && <Nearest repeaters={nearest} onShow={showNearest} />}
          {step === 2 && (
            <Profile
              place={place} chosen={chosen} isRepeater={kind === 'repeater'} isExact={isExact} onExact={setExact}
              contact={contact} onContact={setContact} onAddContact={() => navigation.open('contact')} filled={filled} onFill={setFilled}
            />
          )}
          {step === 3 && <Setup place={place} chosen={chosen} isRepeater={kind === 'repeater'} isExact={isExact} owner={owner?.text} />}
          {step === 0 && (
            <BottomBar info={<Status search={search} />}>
              <Button isMain {...goOn}>{t('continue')}</Button>
            </BottomBar>
          )}
          {step === 1 && (
            <BottomBar info={<ChosenName chosen={chosen} analyzer={analyzer} onEdit={editName} />}>
              {isEmbedded ? <Button isMain disabled={!usableName} onClick={() => { sendName(usableName, kind, place.point); setSent(usableName); }}>{t(usableName && sent === usableName ? 'used' : 'use')}</Button> : (
                <>
                  <CopyButton text={usableName} disabled={!usableName}>{t('copy')}</CopyButton>
                  <Button isMain {...goOn}>{t('continue')}</Button>
                </>
              )}
            </BottomBar>
          )}
          {step === 2 && (
            <BottomBar info={<p>{t(owner?.isLong ? 'owner.left' : 'profile.optional')}</p>}>
              <Button isMain {...goOn}>{t('continue')}</Button>
            </BottomBar>
          )}
        </main>
        {shownWindow === 'settings' && <Settings settings={{ ...settings, setCountry: changeCountry }} onClose={closeWindow} />}
        {(shownWindow === 'about' || shownWindow === 'add') && <About isAdding={shownWindow === 'add'} onClose={closeWindow} />}
        {shownWindow === 'contact' && step === 2 && <AddContact parts={place.rules.owner} filled={contact} onFill={setContact} onClose={closeWindow} />}
        {shownWindow === 'embed' && <Embed country={country} onClose={closeWindow} />}
      </OpenWindow>
    </Texts>
  );
}

const NONE = [];
