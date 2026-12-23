// Rules engine D1-D20 (WP-03; contracts v1.3 rules/dependency-rules.md, rules-1.2.0).
//   d1 … d20        one pure function per rule: facts -> { outcome, codes }
//   runRules        every rule on one option (low and high date scenarios) for V5, V12, the generator and the editor
//   buildOptionRuleFacts   the fact sets of one OptionSets option (+ slot picks)

export * from './facts-check.ts';
export * from './facts.ts';
export * from './rules.ts';
export * from './run.ts';
export * from './types.ts';
