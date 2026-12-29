// Where this app/ folder sits, for the policy tests (T-048, T-049). In the whole-folder repository
// (F-34) the folder above app/ is the top of the repository: it holds ops/AGENT-HANDBOOK.md and the
// root .gitignore (in the pre-commit snapshot it is the top of the index export). In a clone of
// app/ on its own it doesn't, and the tests about files outside app/ are skipped.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../lib/repo.ts';

/** The folder above app/. */
export const aboveApp: string = join(repoRoot, '..');

/** True when app/ is inside the whole-folder repository (or its pre-commit snapshot). */
export const wholeFolder: boolean = existsSync(join(aboveApp, 'ops', 'AGENT-HANDBOOK.md')) && existsSync(join(aboveApp, '.gitignore'));

/** The skip reason for a test about files outside app/, or false in the whole-folder repository. */
export const skipOutsideApp: string | false = wholeFolder ? false : 'app/ is not inside the whole-folder repository here (an app/-only clone)';
