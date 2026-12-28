import { useTexts } from '../texts.js';
import { CopyButton } from './Button.jsx';
import { Modal } from './Modal.jsx';
import { Text } from './Text.jsx';

const ORIGIN = 'https://mesh.prokopus.com';
const PARAMS = [['country', 'country'], ['lang', 'lang'], ['lat, lon', 'position'], ['embed=1', 'embed'], ['kind', 'kind']];
const MESSAGE = `{ type: 'nodename', name: 'CZ-JMK-Unanov-Vodojem',
  kind: 'repeater', lat: 48.896, lon: 16.064 }`;

const snippet = query => `<iframe allow="geolocation"
  src="${ORIGIN}/nodename/?${query}"
  style="width: 100%; max-width: 26rem;
         height: 40rem; border: 1px solid #ccc"></iframe>
<script>
addEventListener('message', ({ origin, data }) => {
  if (origin !== '${ORIGIN}') return;
  if (data?.type !== 'nodename') return;
  // fill in the fields of the tool here
  console.log(data.name, data.lat, data.lon);
});
</script>`;

// How another tool gets a name from this page.
export function Embed({ country, onClose }) {
  const t = useTexts();
  const code = snippet(new URLSearchParams({ embed: 1, ...country && { country }, lang: t.lang }));
  return (
    <Modal title={t('embed.title')} isWide onClose={onClose}>
      <p><Text>{t('embed.intro')}</Text></p>
      <pre className="code"><code>{code}</code></pre>
      <CopyButton text={code}>{t('copy')}</CopyButton>
      <h3>{t('embed.params')}</h3>
      <p className="note">{t('embed.optional')}</p>
      <dl>
        {PARAMS.map(([name, key]) => (
          <div key={key}>
            <dt><code>{name}</code></dt>
            <dd><Text>{t(`embed.param.${key}`)}</Text></dd>
          </div>
        ))}
      </dl>
      <h3>{t('embed.message')}</h3>
      <pre className="code"><code>{MESSAGE}</code></pre>
      <p><Text>{t('embed.sent')}</Text></p>
      <p><Text>{t('embed.window')}</Text></p>
      <p><Text>{t('embed.modules')}</Text></p>
    </Modal>
  );
}
