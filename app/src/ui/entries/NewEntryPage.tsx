import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { CategoryView } from '../../application/categories/list-categories';
import { chosenCardTypes } from '../../domain/card-type-rules';
import { duplicateKeyFields } from '../../domain/duplicate-entries';
import { requestedEntryType, type EntryType } from '../../domain/language-module';
import { preselectsRecentCategories } from '../../domain/settings';
import { FuriganaText } from '../components/FuriganaText';
import { useWatch } from '../hooks/use-watch';
import { JapaneseText } from '../JapaneseText';
import { useServices } from '../services-context';
import { useCategoryGroups } from './category-options';
import { useCreateCategory, withId } from './use-create-category';
import { EntryForm, type DuplicateHint, type EntryFormValue } from './EntryForm';
import { fieldErrors } from './field-errors';
import styles from './NewEntryPage.module.css';

/** What the save notice shows, so the learner sees which entry was stored. */
interface SavedEntry {
  entryId: string;
  main?: { text: string; furigana: boolean } | undefined;
  answer?: string | undefined;
}

export function NewEntryPage() {
  const { t } = useTranslation();
  const services = useServices();
  const { languageModule } = services;
  const settings = useWatch(services.watchSettings);
  const [searchParams] = useSearchParams();
  // `?type=` preselects a type (e.g. "Add own sentence"); unknown values fall back to the first.
  const initialType =
    requestedEntryType(languageModule, searchParams.get('type'))?.id ??
    languageModule.entryTypes[0]?.id ??
    '';

  const [value, setValue] = useState<EntryFormValue>({
    entryType: initialType,
    fields: {},
    categoryIds: [],
    cardTypes: [],
  });
  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateHint[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<SavedEntry | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formAreaRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  // The preselection arrives asynchronously; it must not overwrite the learner's own choice.
  const categoriesTouched = useRef(false);
  // The directions follow type and categories until the learner chooses them; a new type resets.
  const cardTypesTouched = useRef(false);
  const categoryGroups = useCategoryGroups(categories, languageModule);
  const preselect = settings.status === 'ready' && preselectsRecentCategories(settings.value);
  const categoryCreation = useCreateCategory(async (categoryId) => {
    categoriesTouched.current = true;
    setCategories((await services.listCategories()).categories);
    setValue((current) => ({ ...current, categoryIds: withId(current.categoryIds, categoryId) }));
  });

  useEffect(() => {
    let active = true;
    services.listCategories().then(
      (result) => {
        if (active) setCategories(result.categories);
      },
      () => {
        if (active) setLoadFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [services]);

  useEffect(() => {
    if (!preselect) return;
    let active = true;
    services.getRecentCategoryIds().then(
      (result) => {
        if (active && !categoriesTouched.current) {
          setValue((current) => ({ ...current, categoryIds: result.categoryIds }));
        }
      },
      () => {
        if (active) setLoadFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [services, preselect]);

  const { entryType, categoryIds } = value;
  useEffect(() => {
    if (cardTypesTouched.current) return;
    let active = true;
    services.getCardTypeDefaults({ entryType, categoryIds }).then(
      (result) => {
        if (active && !cardTypesTouched.current) {
          setValue((current) => ({ ...current, cardTypes: result.cardTypes }));
        }
      },
      () => {
        if (active) setLoadFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [services, entryType, categoryIds]);

  // Local data, so the check runs on every change without a delay.
  useEffect(() => {
    let active = true;
    services.findDuplicates({ entryType: value.entryType, fields: value.fields }).then(
      (result) => {
        if (active) setDuplicates(result.matches);
      },
      () => {
        if (active) setLoadFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [services, value]);

  // After saving: back to the top, where the notice shows, ready for the next entry.
  useLayoutEffect(() => {
    if (!saved) return;
    headingRef.current?.scrollIntoView({ block: 'start' });
    formAreaRef.current
      ?.querySelector<HTMLElement>('input:not([type="radio"]):not([type="checkbox"]), textarea')
      ?.focus({ preventScroll: true });
  }, [saved]);

  const submit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      // Until the defaults arrive, or right after a type change, the use case picks them itself.
      const cardTypes = chosenCardTypes(languageModule, value.entryType, value.cardTypes);
      const { entryType, fields, categoryIds } = value;
      const result = await services.createEntry(
        cardTypes.length > 0
          ? { entryType, fields, categoryIds, cardTypes }
          : { entryType, fields, categoryIds },
      );
      if (!result.ok) {
        setErrors(fieldErrors(result.errors, t('entries.missing')));
        return;
      }
      setErrors({});
      setSaved(savedEntry(result.entryId, value, languageModule.entryTypes));
      // Keep type and categories for the next entry; only the content starts empty.
      setValue((current) => ({ ...current, fields: {} }));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        {t('entries.newHeading')}
      </h1>
      {saved && (
        <div className={styles.saved} role="status">
          <strong>{t('entries.saved')}</strong>
          {(saved.main ?? saved.answer) && (
            <span className={styles.snippet}>
              {saved.main &&
                (saved.main.furigana ? (
                  <FuriganaText text={saved.main.text} showFurigana />
                ) : (
                  <JapaneseText>{saved.main.text}</JapaneseText>
                ))}
              {saved.main && saved.answer && ' – '}
              {saved.answer}
            </span>
          )}
          <Link to={`/entries/${saved.entryId}`}>{t('entries.showSaved')}</Link>
        </div>
      )}
      {failed && <p role="alert">{t('entries.saveFailed')}</p>}
      {loadFailed && <p role="alert">{t('entries.loadFailed')}</p>}
      <div ref={formAreaRef}>
        <EntryForm
          entryTypes={languageModule.entryTypes}
          cardTypes={languageModule.cardTypes}
          value={value}
          onChange={(next) => {
            if (next.categoryIds !== value.categoryIds) categoriesTouched.current = true;
            if (next.cardTypes !== value.cardTypes) cardTypesTouched.current = true;
            if (next.entryType !== value.entryType) cardTypesTouched.current = false;
            setValue(next);
          }}
          onSubmit={() => {
            void submit();
          }}
          categoryGroups={categoryGroups}
          onCreateCategory={categoryCreation.create}
          categoryError={categoryCreation.error}
          duplicates={duplicates}
          errors={errors}
          submitLabel={t('entries.save')}
          allowTypeChange
          targetLanguage={languageModule.language}
          busy={busy}
        />
      </div>
    </>
  );
}

function savedEntry(
  entryId: string,
  value: EntryFormValue,
  entryTypes: readonly EntryType[],
): SavedEntry {
  const entryType = entryTypes.find((type) => type.id === value.entryType);
  if (!entryType) return { entryId };
  const { main, answer } = duplicateKeyFields(entryType);
  const text = (id: string | undefined) =>
    id === undefined ? '' : (value.fields[id] ?? '').trim();
  const mainText = text(main);
  const answerText = text(answer);
  return {
    entryId,
    main: mainText
      ? {
          text: mainText,
          furigana: entryType.fields.some((field) => field.id === main && field.furigana),
        }
      : undefined,
    answer: answerText || undefined,
  };
}
