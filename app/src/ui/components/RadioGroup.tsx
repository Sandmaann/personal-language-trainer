import styles from './RadioGroup.module.css';

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  /** Language of the label, e.g. for endonyms such as "Deutsch". */
  lang?: string | undefined;
}

export interface RadioGroupProps<T extends string> {
  name: string;
  legend: string;
  options: readonly RadioOption<T>[];
  /** `undefined` while the current value is still loading: nothing is checked. */
  value: T | undefined;
  onChange: (value: T) => void;
}

/** Native radios in a fieldset, so the browser provides arrow-key navigation. */
export function RadioGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
}: RadioGroupProps<T>) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => {
              onChange(option.value);
            }}
          />
          <span lang={option.lang}>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
