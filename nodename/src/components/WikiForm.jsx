import { useTexts } from '../texts.js';
import { Field } from './Field.jsx';
import { Link, Text } from './Text.jsx';

// What the page on the wiki says about the repeater. "Filled" are the values of the fields.
export function WikiForm({ wiki, chosen: { page, where }, filled, onFill }) {
  const t = useTexts();
  return (
    <div className="setup">
      <h2>{t('wiki.title')}</h2>
      <p><Text>{t.pick(wiki.text).replaceAll('{page}', page)}</Text></p>
      <p><Text>{t('wiki.account', wiki)}</Text> <Link href={wiki.example}>{t('wiki.example')}</Link></p>
      <p className="note">{t('wiki.fields')}</p>
      {wiki.fields.map(field => (
        <Field
          key={field.id} label={t.pick(field)} placeholder={field.example} maxLength={300}
          value={filled[field.id] ?? (field.id === 'where' ? where : '')} onChange={value => onFill({ ...filled, [field.id]: value })}
        />
      ))}
    </div>
  );
}
