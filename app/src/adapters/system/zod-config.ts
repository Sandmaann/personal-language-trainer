import { z } from 'zod';

// The Content Security Policy forbids eval; without this, zod probes `new Function` when the
// first object schema is created and the browser reports a policy violation, even though zod
// falls back on its own. Imported first in main.tsx, before any module defines a schema.
z.config({ jitless: true });
