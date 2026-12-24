// User edits for the eval harness (WP-09; contracts README §7.1, §7.2 since v1.4, §7.4 since v1.5; evals README §3,
// §8; EvalScenario v1.2, G-19; v1.3 REMOVE_ITEM and ADD_ITEM; v1.5.1 L-2).
//
// The editor itself now lives in src/server/planner/user-edit.ts (T-042b), so the API's P9 and this harness run one
// implementation and can't drift (API v1.2 §4 P9: "WP-16 must match it"). The scenarios' hand-computed expectations
// (E172–E175, E189–E192 and the rest) stay the independent oracle. This module keeps the harness's import path.

export * from '../../src/server/planner/user-edit.ts';
