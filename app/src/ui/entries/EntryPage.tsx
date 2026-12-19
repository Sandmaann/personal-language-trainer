import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { CategoryView } from '../../application/categories/list-categories';
import type { GetEntryOutput } from '../../application/entries/get-entry';
import type { EntryProgressView } from '../../application/entries/get-entry-progress';
import { Button } from '../components/Button';
import { FuriganaText } from '../components/FuriganaText';
import { JapaneseText } from '../JapaneseText';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';
import { useCategoryGroups } from './category-options';
import { EditEntryDialog } from './EditEntryDialog';
import { EntryProgress } from './EntryProgress';
import styles from './EntryPage.module.css';

/** Read view of one entry, the target of duplicate links; editing opens a dialog (#14). */
export function EntryPage() {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const { entryId = '' } = useParams();
  const services = useServices();
  const { languageModule } = services;
  const [result, setResult] = useState<GetEntryOutput | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [saved, setSaved] = useState(false);
  // Bumped after a change in the dialog, so the page reads the entry again.
  const [version, setVersion] = useState(0);
  const [categories, setCategories] = useState<CategoryView[]>([]);
  // Loaded on its own: the entry stays usable if only its progress cannot be computed.
  const [progress, setProgress] = useState<EntryProgressView | 'failed' | undefined>(undefined);
  const groups = useCategoryGroups(categories, languageModule);

  useEffect(() => {
    let active = true;
    Promise.all([services.getEntry({ entryId }), services.listCategories()]).then(
      ([entry, list]) => {
        if (!active) return;
        setResult(entry);
        setCategories(list.categories);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    services.getEntryProgress({ entryId }).then(
      (loaded) => {
        if (active) setProgress(loaded.ok ? loaded.progress : undefined);
      },
      () => {
        if (active) setProgress('failed');
      },
    );
    return () => {
      active = false;
    };
  }, [services, entryId, version]);

  if (failed) return <p role="alert">{t('entries.loadFailed')}</p>;
  if (deleted) {
    return (
      <>
        <h1>{t('entries.deleted')}</h1>
        <Link to="/entries/new">{t('entries.add')}</Link>
      </>
    );
  }
  if (!result) return null;
  if (!result.ok) {
    return (
      <>
        <h1>{t('entries.notFound')}</h1>
        <Link to="/entries/new">{t('entries.add')}</Link>
      </>
    );
  }

  const { entry } = result;
  const entryType = languageModule.entryTypes.find((type) => type.id === entry.entryType);
  const cardTypeLabel = (cardType: string) => {
    const found = languageModule.cardTypes.find((type) => type.id === cardType);
    return found ? label(found.label) : cardType;
  };
  const assigned = groups.flatMap((group) =>
    group.options.filter((option) => entry.categoryIds.includes(option.id)),
  );

  return (
    <>
      <h1>{entryType ? label(entryType.label) : t('entries.entry')}</h1>
      {saved && <p role="status">{t('entries.edit.saved')}</p>}
      {entry.suspended && <p>{t('entries.edit.suspendedNote')}</p>}
      <dl className={styles.fields}>
        {entryType?.fields.map((field) => {
          const text = entry.fields[field.id] ?? '';
          if (text.trim() === '') return null;
          return (
            <div key={field.id} className={styles.field}>
              <dt>{label(field.label)}</dt>
              <dd>
                {field.furigana ? (
                  <FuriganaText text={text} showFurigana />
                ) : field.language === 'target' ? (
                  <JapaneseText>{text}</JapaneseText>
                ) : (
                  text
                )}
              </dd>
            </div>
          );
        })}
        {assigned.length > 0 && (
          <div className={styles.field}>
            <dt>{t('entries.categories')}</dt>
            <dd>
              {assigned.map((option, index) => (
                <Fragment key={option.id}>
                  {index > 0 && ', '}
                  <span lang={option.lang}>{option.fullLabel}</span>
                </Fragment>
              ))}
            </dd>
          </div>
        )}
      </dl>
      {progress === 'failed' ? (
        <p role="alert">{t('entries.progress.loadFailed')}</p>
      ) : (
        progress && <EntryProgress progress={progress} cardTypeLabel={cardTypeLabel} />
      )}
      <div className={styles.actions}>
        <Button
          onClick={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          {t('entries.edit.open')}
        </Button>
        <Link to="/entries/new">{t('entries.add')}</Link>
      </div>
      <EditEntryDialog
        entryId={entry.id}
        open={editing}
        onClose={() => {
          setEditing(false);
        }}
        onSaved={() => {
          setEditing(false);
          setSaved(true);
          setVersion((current) => current + 1);
        }}
        onDeleted={() => {
          setEditing(false);
          setDeleted(true);
        }}
        onSuspendedChange={() => {
          setVersion((current) => current + 1);
        }}
      />
    </>
  );
}
