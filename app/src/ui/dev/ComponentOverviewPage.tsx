import { useState } from 'react';
import { Button } from '../components/Button';
import { ButtonLink } from '../components/ButtonLink';
import { Dialog } from '../components/Dialog';
import { FuriganaText } from '../components/FuriganaText';
import { List, ListItem } from '../components/List';
import { RadioGroup } from '../components/RadioGroup';
import { Select } from '../components/Select';
import { TextField } from '../components/TextField';
import { JapaneseText } from '../JapaneseText';
import { ThemeSetting } from '../settings/ThemeSetting';
import styles from './ComponentOverviewPage.module.css';

const SIZES = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
] as const;

/**
 * Development only (see routes.tsx): every base component on one page, for checking focus,
 * keyboard use, both themes and the phone layout by hand. Demo texts are not translated.
 */
export function ComponentOverviewPage() {
  const [size, setSize] = useState<(typeof SIZES)[number]['value']>('m');
  const [selectSize, setSelectSize] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);

  return (
    <>
      <h1>Component overview</h1>
      <ThemeSetting />

      <section className={styles.section}>
        <h2>Typography</h2>
        <p>UI font: The quick brown fox jumps over the lazy dog.</p>
        <p className={styles.large}>
          <JapaneseText>日本語を勉強しています。ひらがな、カタカナ、漢字。</JapaneseText>
        </p>
        <p className={[styles.large, styles.display].join(' ')} lang="ja">
          学ぶ
        </p>
        <p className={styles.muted}>Muted text for hints.</p>
      </section>

      <section className={styles.section}>
        <h2>Button</h2>
        <div className={styles.row}>
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      <section className={styles.section}>
        <h2>ButtonLink</h2>
        <div className={styles.row}>
          <ButtonLink to="/dev/components" variant="primary" size="large">
            Primary, large
          </ButtonLink>
          <ButtonLink to="/dev/components">Secondary</ButtonLink>
        </div>
      </section>

      <section className={styles.section}>
        <h2>TextField</h2>
        <TextField label="Plain" />
        <TextField label="With hint" hint="A short hint below the label." />
        <TextField label="With error" error="Please enter a meaning." defaultValue="" />
      </section>

      <section className={styles.section}>
        <h2>Select</h2>
        <Select
          label="Size"
          placeholder="Choose a size"
          options={SIZES}
          value={selectSize}
          onChange={setSelectSize}
        />
      </section>

      <section className={styles.section}>
        <h2>RadioGroup</h2>
        <RadioGroup name="size" legend="Size" options={SIZES} value={size} onChange={setSize} />
      </section>

      <section className={styles.section}>
        <h2>List</h2>
        <List>
          <ListItem>
            <JapaneseText>水</JapaneseText> water
          </ListItem>
          <ListItem>
            <JapaneseText>火</JapaneseText> fire
          </ListItem>
          <ListItem>
            <JapaneseText>木</JapaneseText> tree
          </ListItem>
        </List>
      </section>

      <section className={styles.section}>
        <h2>FuriganaText</h2>
        <p className={styles.large}>
          <FuriganaText
            text="毎日[まいにち]日本語[にほんご]を勉強[べんきょう]して、新[あたら]しい言葉[ことば]を覚[おぼ]えます。"
            showFurigana={showFurigana}
          />
        </p>
        <p>
          <FuriganaText
            text={'Invalid: 漢字[kanji], escaped: \\[注\\]'}
            showFurigana={showFurigana}
          />
        </p>
        <Button
          onClick={() => {
            setShowFurigana((shown) => !shown);
          }}
        >
          {showFurigana ? 'Hide furigana' : 'Show furigana'}
        </Button>
      </section>

      <section className={styles.section}>
        <h2>Dialog</h2>
        <Button
          onClick={() => {
            setDialogOpen(true);
          }}
        >
          Open dialog
        </Button>
        <Dialog
          open={dialogOpen}
          title="Example dialog"
          onClose={() => {
            setDialogOpen(false);
          }}
        >
          <p>Focus stays inside until the dialog closes. Esc closes it.</p>
          <TextField label="Field inside the dialog" />
        </Dialog>
      </section>
    </>
  );
}
