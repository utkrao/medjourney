// Commit hooks in the whole-folder repository (F-34; T-048): real commits and merges through
// app/scripts/hooks in a throwaway repository. The cases are in test-support/hook-suite.ts.

import { hookSuite } from './test-support/hook-suite.ts';

hookSuite('whole-folder');
