/** Where anyone can get the source code of this app (AGPL-3.0 §13). */
export const SOURCE_CODE_URL = 'https://github.com/Sandmaann/personal-language-trainer';

export type FontUsage = 'ui' | 'japanese' | 'mark';

export interface FontCredit {
  name: string;
  usage: FontUsage;
  /** Copyright line as in the licence file, without links. */
  copyright: string;
  license: string;
  /** Licence text shipped with the app, relative to the base URL. */
  licenseFile: string;
}

/** Bundled fonts (see ui/styles/fonts.css); names and copyright lines are not translated. */
export const FONT_CREDITS: FontCredit[] = [
  {
    name: 'PT Sans',
    usage: 'ui',
    copyright: 'Copyright © 2009 ParaType Ltd.',
    license: 'SIL Open Font License 1.1',
    licenseFile: 'licenses/pt-sans-OFL.txt',
  },
  {
    name: 'Klee One',
    usage: 'japanese',
    copyright: 'Copyright 2020 The Klee Project Authors',
    license: 'SIL Open Font License 1.1',
    licenseFile: 'licenses/klee-one-OFL.txt',
  },
  {
    name: 'Yuji Syuku',
    usage: 'mark',
    copyright: 'Copyright 2021 The Yuji Project Authors',
    license: 'SIL Open Font License 1.1',
    licenseFile: 'licenses/yuji-syuku-OFL.txt',
  },
];

export type CodeUsage = 'furigana';

export interface CodeCredit {
  name: string;
  usage: CodeUsage;
  /** Copyright line as in the licence file. */
  copyright: string;
  license: string;
  /** Licence text shipped with the app, relative to the base URL. */
  licenseFile: string;
}

/** Code ported from other projects into this repository (ADR 0008). */
export const CODE_CREDITS: CodeCredit[] = [
  {
    name: 'jlpt-prep',
    usage: 'furigana',
    copyright: 'Copyright (c) 2026 Daniel J. Lauk',
    license: 'MIT License',
    licenseFile: 'licenses/jlpt-prep-MIT.txt',
  },
];

/** Generated at build time by tooling/vite/third-party-licenses.ts. */
export const APP_LICENSE_FILE = 'licenses/AGPL-3.0.txt';
export const THIRD_PARTY_LICENSES_FILE = 'licenses/third-party.txt';
