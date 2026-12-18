import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GetTodayOverviewOutput } from '../../application/session/get-today-overview';
import { findEntryType, SENTENCE_ENTRY_TYPE } from '../../domain/language-module';
import { ButtonLink } from '../components/ButtonLink';
import { TodayOverview } from '../home/TodayOverview';
import { useServices } from '../services-context';

type View =
  | { status: 'loading' }
  | { status: 'ready'; overview: GetTodayOverviewOutput }
  | { status: 'error' };

export function HomePage() {
  const { t } = useTranslation();
  const { languageModule } = useServices();
  const view = useTodayOverview();
  const hasSentences = findEntryType(languageModule, SENTENCE_ENTRY_TYPE) !== undefined;

  return (
    <>
      <h1>{t('home.heading')}</h1>
      {view.status === 'ready' && <TodayOverview overview={view.overview} />}
      {view.status === 'error' && <p role="alert">{t('home.loadFailed')}</p>}
      <p>
        <ButtonLink to={hasSentences ? `/entries/new?type=${SENTENCE_ENTRY_TYPE}` : '/entries/new'}>
          {t('home.addSentence')}
        </ButtonLink>
      </p>
    </>
  );
}

/**
 * Loads the overview on open and again when the tab becomes visible, so the numbers follow
 * sessions in other tabs and the start of a new study day.
 */
function useTodayOverview(): View {
  const { getTodayOverview } = useServices();
  const [view, setView] = useState<View>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const load = () => {
      getTodayOverview().then(
        (overview) => {
          if (active) setView({ status: 'ready', overview });
        },
        () => {
          if (active) setView({ status: 'error' });
        },
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [getTodayOverview]);

  return view;
}
