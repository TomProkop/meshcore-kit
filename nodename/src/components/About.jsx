import { Fragment, useEffect, useRef } from 'react';
import { useTexts } from '../texts.js';
import { Modal } from './Modal.jsx';
import { Text } from './Text.jsx';

// A real path of a message with the names from the generator.
const PATH = ['CZ-MSK-Krasna-Kycera', 'CZ-ZLK-Radegast', 'CZ-ZLK-NovyHroz-Portas', 'CZ-OLK-Mohelnice-Loucka', 'CZ-OLK-Sumperk-Nadrazi'];

export function About({ isAdding, onClose }) {
  const t = useTexts();
  const add = useRef(null);
  useEffect(() => { if (isAdding) add.current.scrollIntoView(); }, [isAdding]);
  return (
    <Modal title={t('about.title')} isWide onClose={onClose}>
      <Section name="why"><Path /></Section>
      <Section name="how" />
      <Section name="add" ref={add}>
        <dl>
          {t('about.add.files').map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd><Text>{t.fill(text)}</Text></dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section name="data"><p><Text>{t('privacy')}</Text></p></Section>
    </Modal>
  );
}

function Section({ name, ref, children }) {
  const t = useTexts();
  return (
    <section ref={ref}>
      <h3>{t(`about.${name}.title`)}</h3>
      {t(`about.${name}.text`).map(text => <p key={text}><Text>{t.fill(text)}</Text></p>)}
      {children}
    </section>
  );
}

function Path() {
  const t = useTexts();
  return (
    <table className="path">
      <thead>
        <tr><th>{t('about.why.time')}</th><th>{t('about.why.type')}</th><th>{t('about.why.path')}</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>14:41</td>
          <td><b>REQUEST</b></td>
          <td>{PATH.map((name, i) => <Fragment key={name}><span><code>{name}</code>{i < PATH.length - 1 && ' →'}</span> </Fragment>)}</td>
        </tr>
      </tbody>
    </table>
  );
}
