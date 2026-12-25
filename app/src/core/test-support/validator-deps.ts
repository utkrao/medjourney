// Test support (WP-07): validator dependencies built from the frozen contracts copy.

import { createChecker } from '../contracts/checker.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import { compileLexicon, type Lexicon } from '../safety/lexicon.ts';
import { validateComposition, type ValidationResult, type ValidatorDeps } from '../validator/validator.ts';
import { clone, loadSchemas, readContract } from './contracts.ts';

export const deps: ValidatorDeps = {
  checker: createChecker(loadSchemas()),
  lexicon: compileLexicon(readContract('safety/lexicons.v0.json') as Lexicon),
  composeSchema: readContract('schemas/PlanComposition.v1.json'),
  regenerateSchema: readContract('schemas/RegenerateItem.v1.json'),
};

export const optionSetsE01 = readContract('examples/OptionSets.E01.json') as OptionSets;

/** A fresh deep copy of the E01 composition, for mutation tests. */
export function compositionE01(): Record<string, any> {
  return clone(readContract('examples/PlanComposition.E01.json')) as Record<string, any>;
}

/** Stage-1 validation of a parsed output with stop_reason end_turn. */
export function validate(output: unknown, optionSets: OptionSets = optionSetsE01, language: 'en' | 'bn' = 'en'): ValidationResult {
  return validateComposition({ response: { stop_reason: 'end_turn', output }, option_sets: optionSets, language }, deps);
}
