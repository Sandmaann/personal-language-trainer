import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CategoryView } from '../../application/categories/list-categories';
import {
  chosenCardTypes,
  defaultCardTypes,
  withCardTypeChoice,
} from '../../domain/card-type-rules';
import { cardTypesForEntryType, type EntryType } from '../../domain/language-module';
import type { SettingsValues } from '../../domain/settings';
import { Button } from '../components/Button';
import { Select } from '../components/Select';
import { useCategoryGroups, type CategoryOption } from '../entries/category-options';
import { CardTypeChoice } from '../entries/CardTypeChoice';
import { useWatch } from '../hooks/use-watch';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';
import styles from './CardTypeSettingsPage.module.css';

/** A category as the page offers it, with its rules per entry type. */
type CategoryRow = CategoryOption & Pick<CategoryView, 'cardTypes'>;

/**
 * Which practice directions new entries get (SPEC §6, #54): a default per entry type and rules
 * per category. Only entry types with more than one card type have something to choose.
 */
export function CardTypeSettingsPage() {
  const { t } = useTranslation();
  const services = useServices();
  const { languageModule } = services;
  const settings = useWatch(services.watchSettings);
  const [categories, setCategories] = useState<CategoryView[] | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const groups = useCategoryGroups(categories ?? [], languageModule);

  const reload = useCallback(() => {
    services.listCategories().then(
      (result) => {
        setCategories(result.categories);
      },
      () => {
        setFailed(true);
      },
    );
  }, [services]);
  useEffect(reload, [reload]);

  const views = new Map((categories ?? []).map((category) => [category.id, category]));
  const rows = groups.flatMap((group) =>
    group.options.flatMap((option): CategoryRow[] => {
      const view = views.get(option.id);
      return view ? [{ ...option, cardTypes: view.cardTypes }] : [];
    }),
  );
  const entryTypes = languageModule.entryTypes.filter(
    (type) => cardTypesForEntryType(languageModule, type.id).length > 1,
  );

  const report = (change: Promise<unknown>, after?: () => void) => {
    setFailed(false);
    change.then(after, () => {
      setFailed(true);
    });
  };

  return (
    <>
      <p>
        <Link to="/settings">{t('settings.back')}</Link>
      </p>
      <h1>{t('cardTypeSettings.heading')}</h1>
      <p>{t('cardTypeSettings.intro')}</p>
      {failed && <p role="alert">{t('settings.saveFailed')}</p>}
      {entryTypes.length === 0 && <p>{t('cardTypeSettings.nothing')}</p>}
      {settings.status === 'ready' &&
        categories &&
        entryTypes.map((entryType) => (
          <EntryTypeRules
            key={entryType.id}
            entryType={entryType}
            settings={settings.value}
            rows={rows}
            onDefaultChange={(cardTypes) => {
              report(services.updateSettings({ cardTypeDefaults: cardTypes }));
            }}
            onRuleChange={(categoryId, cardTypes) => {
              report(
                services.setCategoryCardTypes({
                  categoryId,
                  entryType: entryType.id,
                  cardTypes,
                }),
                reload,
              );
            }}
          />
        ))}
    </>
  );
}

interface EntryTypeRulesProps {
  entryType: EntryType;
  settings: SettingsValues;
  rows: readonly CategoryRow[];
  /** The learner's defaults for all entry types after the change. */
  onDefaultChange: (cardTypeDefaults: SettingsValues['cardTypeDefaults']) => void;
  /** `null` removes the rule. */
  onRuleChange: (categoryId: string, cardTypes: string[] | null) => void;
}

function EntryTypeRules({
  entryType,
  settings,
  rows,
  onDefaultChange,
  onRuleChange,
}: EntryTypeRulesProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const { languageModule } = useServices();
  const [newCategoryId, setNewCategoryId] = useState('');
  const cardTypes = cardTypesForEntryType(languageModule, entryType.id);
  const moduleDefault = defaultCardTypes(languageModule, entryType.id, {
    settings: {},
    categories: [],
  });
  const current = defaultCardTypes(languageModule, entryType.id, { settings, categories: [] });
  const ruled = rows.filter((row) => row.cardTypes[entryType.id] !== undefined);
  // Hidden system categories are left out of the picker, so they get no new rules either.
  const offered = rows.filter((row) => row.cardTypes[entryType.id] === undefined && !row.hidden);
  const headingId = `card-types-${entryType.id}`;

  return (
    <section aria-labelledby={headingId} className={styles.section}>
      <h2 id={headingId}>{label(entryType.label)}</h2>
      <CardTypeChoice
        legend={t('cardTypeSettings.default')}
        cardTypes={cardTypes}
        selectedIds={current}
        onChange={(selected) => {
          // Only differences from the module are stored, so module updates still apply.
          const same = selected.join() === moduleDefault.join();
          onDefaultChange(
            withCardTypeChoice(
              settings.cardTypeDefaults,
              entryType.id,
              same ? undefined : selected,
            ),
          );
        }}
      />

      <h3>{t('cardTypeSettings.rules')}</h3>
      <p className={styles.hint}>{t('cardTypeSettings.rulesHint')}</p>
      {ruled.map((row) => (
        <div key={row.id} className={styles.rule}>
          <CardTypeChoice
            legend={row.fullLabel}
            legendLang={row.lang}
            cardTypes={cardTypes}
            selectedIds={chosenCardTypes(
              languageModule,
              entryType.id,
              row.cardTypes[entryType.id] ?? [],
            )}
            onChange={(selected) => {
              onRuleChange(row.id, selected);
            }}
          />
          <Button
            aria-label={t('cardTypeSettings.removeLabel', { category: row.fullLabel })}
            onClick={() => {
              onRuleChange(row.id, null);
            }}
          >
            {t('cardTypeSettings.remove')}
          </Button>
        </div>
      ))}
      <div className={styles.add}>
        <Select
          label={t('cardTypeSettings.addLabel', { type: label(entryType.label) })}
          placeholder={t('cardTypeSettings.choose')}
          options={offered.map((row) => ({ value: row.id, label: row.fullLabel, lang: row.lang }))}
          value={newCategoryId}
          onChange={setNewCategoryId}
        />
        <Button
          disabled={newCategoryId === ''}
          onClick={() => {
            onRuleChange(newCategoryId, current);
            setNewCategoryId('');
          }}
        >
          {t('cardTypeSettings.add')}
        </Button>
      </div>
    </section>
  );
}
