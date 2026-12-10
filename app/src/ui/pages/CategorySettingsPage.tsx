import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CategoryView } from '../../application/categories/list-categories';
import { CATEGORY_TEXT_MAX_LENGTH } from '../../domain/category';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { List, ListItem } from '../components/List';
import { RadioGroup } from '../components/RadioGroup';
import { TextField } from '../components/TextField';
import { useCategoryGroups, type CategoryOption } from '../entries/category-options';
import { useServices } from '../services-context';
import styles from './CategorySettingsPage.module.css';

/** A category as the page shows it: label and language from the picker, count and kind. */
type Row = CategoryOption & Pick<CategoryView, 'kind' | 'entryCount'>;

type Action = { kind: 'rename' | 'merge' | 'delete'; row: Row } | undefined;

/** Own categories can be renamed, merged and deleted; system categories hidden (SPEC §6). */
export function CategorySettingsPage() {
  const { t } = useTranslation();
  const services = useServices();
  const [categories, setCategories] = useState<CategoryView[] | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [action, setAction] = useState<Action>(undefined);
  const [done, setDone] = useState<string | undefined>(undefined);
  const groups = useCategoryGroups(categories ?? [], services.languageModule);
  const heading = useRef<HTMLHeadingElement>(null);
  // Where focus goes once a dialog has closed: the button that opened it, or the heading
  // when that button's row is about to disappear (merge, delete).
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (action) return;
    returnFocus.current?.focus();
    returnFocus.current = null;
  }, [action]);

  const reload = useCallback(() => {
    services.listCategories().then(
      (result) => {
        setCategories(result.categories);
        setLoadFailed(false);
      },
      () => {
        setLoadFailed(true);
      },
    );
  }, [services]);

  useEffect(reload, [reload]);

  const views = new Map((categories ?? []).map((category) => [category.id, category]));
  const rowsOf = (kind: CategoryView['kind']) =>
    groups.flatMap((group) =>
      group.options.flatMap((option): Row[] => {
        const view = views.get(option.id);
        return view?.kind === kind ? [{ ...option, kind, entryCount: view.entryCount }] : [];
      }),
    );
  const own = rowsOf('own');
  const system = rowsOf('system');

  const finish = (message: string, rowRemains: boolean) => {
    if (!rowRemains) returnFocus.current = heading.current;
    setAction(undefined);
    setDone(message);
    reload();
  };

  const toggleHidden = (row: Row) => {
    setDone(undefined);
    services.setCategoryHidden({ categoryId: row.id, hidden: !row.hidden }).then(reload, () => {
      setLoadFailed(true);
    });
  };

  return (
    <>
      <p>
        <Link to="/settings">{t('settings.back')}</Link>
      </p>
      <h1 ref={heading} tabIndex={-1}>
        {t('categories.heading')}
      </h1>
      {loadFailed && <p role="alert">{t('categories.failed')}</p>}
      <p role="status">{done}</p>

      <section aria-labelledby="categories-own">
        <h2 id="categories-own">{t('categories.own.heading')}</h2>
        {categories && own.length === 0 && <p>{t('categories.own.none')}</p>}
        <List>
          {own.map((row) => (
            <ListItem key={row.id}>
              <div className={styles.row}>
                <span className={styles.label}>
                  <span lang={row.lang}>{row.fullLabel}</span>
                  <span className={styles.count}>
                    {t('categories.entryCount', { count: row.entryCount })}
                  </span>
                </span>
                {(['rename', 'merge', 'delete'] as const).map((kind) => (
                  <Button
                    key={kind}
                    aria-label={t(`categories.${kind}.open`, { name: row.fullLabel })}
                    onClick={(event) => {
                      returnFocus.current = event.currentTarget;
                      setDone(undefined);
                      setAction({ kind, row });
                    }}
                  >
                    {t(`categories.${kind}.button`)}
                  </Button>
                ))}
              </div>
            </ListItem>
          ))}
        </List>
      </section>

      <section aria-labelledby="categories-system">
        <h2 id="categories-system">{t('categories.system.heading')}</h2>
        <p>{t('categories.system.intro')}</p>
        <List>
          {system.map((row) => (
            <ListItem key={row.id}>
              <div className={styles.row}>
                <span className={styles.label}>
                  {row.fullLabel}
                  <span className={styles.count}>
                    {t('categories.entryCount', { count: row.entryCount })}
                    {row.hidden && ` · ${t('categories.system.hidden')}`}
                  </span>
                </span>
                <Button
                  aria-label={t(
                    row.hidden ? 'categories.system.showLabel' : 'categories.system.hideLabel',
                    { name: row.fullLabel },
                  )}
                  onClick={() => {
                    toggleHidden(row);
                  }}
                >
                  {t(row.hidden ? 'categories.system.show' : 'categories.system.hide')}
                </Button>
              </div>
            </ListItem>
          ))}
        </List>
      </section>

      {action?.kind === 'rename' && (
        <RenameDialog
          row={action.row}
          onClose={() => {
            setAction(undefined);
          }}
          onDone={() => {
            finish(t('categories.rename.done'), true);
          }}
        />
      )}
      {action?.kind === 'merge' && (
        <MergeDialog
          row={action.row}
          targets={[...own, ...system].filter((row) => row.id !== action.row.id)}
          onClose={() => {
            setAction(undefined);
          }}
          onDone={() => {
            finish(t('categories.merge.done'), false);
          }}
        />
      )}
      {action?.kind === 'delete' && (
        <DeleteDialog
          row={action.row}
          onClose={() => {
            setAction(undefined);
          }}
          onDone={() => {
            finish(t('categories.delete.done'), false);
          }}
        />
      )}
    </>
  );
}

interface DialogProps {
  row: Row;
  onClose: () => void;
  onDone: () => void;
}

function RenameDialog({ row, onClose, onDone }: DialogProps) {
  const { t } = useTranslation();
  const { renameCategory } = useServices();
  const [text, setText] = useState(row.fullLabel);
  const [error, setError] = useState<string | undefined>(undefined);

  const save = () => {
    renameCategory({ categoryId: row.id, text }).then(
      (output) => {
        if (output.ok) onDone();
        else setError(t(`categories.rename.errors.${output.error}`));
      },
      () => {
        setError(t('categories.failed'));
      },
    );
  };

  return (
    <Dialog open title={t('categories.rename.heading')} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        noValidate
      >
        <TextField
          label={t('categories.rename.label')}
          hint={t('entries.categoryPicker.hint')}
          error={error}
          value={text}
          maxLength={CATEGORY_TEXT_MAX_LENGTH}
          lang={row.lang}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('categories.cancel')}</Button>
          <Button type="submit" variant="primary">
            {t('categories.rename.confirm')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function MergeDialog({ row, targets, onClose, onDone }: DialogProps & { targets: Row[] }) {
  const { t } = useTranslation();
  const { mergeCategories } = useServices();
  const [intoId, setIntoId] = useState<string | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const merge = () => {
    if (intoId === undefined) return;
    mergeCategories({ fromId: row.id, intoId }).then(
      (output) => {
        if (output.ok) onDone();
        else setFailed(true);
      },
      () => {
        setFailed(true);
      },
    );
  };

  return (
    <Dialog open title={t('categories.merge.heading', { name: row.fullLabel })} onClose={onClose}>
      <p>{t('categories.merge.text', { count: row.entryCount, name: row.fullLabel })}</p>
      <RadioGroup
        name="merge-into"
        legend={t('categories.merge.into')}
        options={targets.map((target) => ({
          value: target.id,
          label: target.fullLabel,
          lang: target.lang,
        }))}
        value={intoId}
        onChange={setIntoId}
      />
      {failed && <p role="alert">{t('categories.failed')}</p>}
      <div className={styles.actions}>
        <Button onClick={onClose}>{t('categories.cancel')}</Button>
        <Button variant="primary" disabled={intoId === undefined} onClick={merge}>
          {t('categories.merge.confirm')}
        </Button>
      </div>
    </Dialog>
  );
}

function DeleteDialog({ row, onClose, onDone }: DialogProps) {
  const { t } = useTranslation();
  const { deleteCategory } = useServices();
  const [failed, setFailed] = useState(false);

  const remove = () => {
    deleteCategory({ categoryId: row.id }).then(
      (output) => {
        if (output.ok) onDone();
        else setFailed(true);
      },
      () => {
        setFailed(true);
      },
    );
  };

  return (
    <Dialog open title={t('categories.delete.heading', { name: row.fullLabel })} onClose={onClose}>
      <p>{t('categories.delete.text', { count: row.entryCount })}</p>
      {failed && <p role="alert">{t('categories.failed')}</p>}
      <div className={styles.actions}>
        <Button onClick={onClose}>{t('categories.cancel')}</Button>
        <Button variant="primary" onClick={remove}>
          {t('categories.delete.confirm')}
        </Button>
      </div>
    </Dialog>
  );
}
