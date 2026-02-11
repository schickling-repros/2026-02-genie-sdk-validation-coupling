# genie SDK `generate()` validation coupling bug

## Problem

The genie SDK's `generate()` function couples file generation with validation, providing no way to opt out of validation. This makes `generate()` fail in repos with pre-existing validation issues, even when file generation itself succeeds.

## Root cause

In `core.ts`, `generateAll()` unconditionally runs validation after writing files:

```ts
// core.ts generateAll() — line ~293
if (!dryRun) {
  yield* runValidationOrFail(cwd)   // ← no way to opt out
}
```

The SDK's `generate()` function wraps `generateAll()` but provides no `skipValidation` option:

```ts
// sdk/mod.ts
export type GenieGenerateOptions = {
  cwd: string
  writeable?: boolean
  dryRun?: boolean       // ← skips validation BUT also skips writing files
  env?: Record<string, string>
  oxfmtConfigPath?: string
  // ← no skipValidation option
}
```

## Reproduction

This repro is designed to be run within a repo that uses genie and has pre-existing validation issues
(e.g., missing tsconfig references for workspace deps).

```ts
import { NodeContext } from '@effect/platform-node'
import { Effect } from 'effect'
import { generate } from '@overeng/genie/sdk'

const main = Effect.gen(function* () {
  // This fails with GenieGenerationFailedError even though
  // all files are generated correctly
  const result = yield* generate({ cwd: process.cwd() })

  // Never reached
  yield* Effect.log(`Success: ${JSON.stringify(result.summary)}`)
}).pipe(Effect.provide(NodeContext.layer))

Effect.runPromise(main)
```

Output:
```
GenieGenerationFailedError: Genie validation failed:
@local/docs:
  ✗ Missing tsconfig reference "../packages/@livestore/adapter-cloudflare" ...
  ✗ Missing tsconfig reference "../packages/@livestore/adapter-expo" ...
  ...
```

With `dryRun: true`, validation is skipped and the operation succeeds (but files are not written):
```ts
const result = yield* generate({ cwd: process.cwd(), dryRun: true })
// Success: {"created":0,"updated":0,"unchanged":120,"skipped":0,"failed":0}
```

## Expected behavior

`generate()` should either:
1. Provide a `skipValidation?: boolean` option (preferred)
2. Not run validation during generation (validation is already available via `check()`)
3. Make validation non-fatal during generation (report warnings, not errors)

## Impact

This blocks usage of the genie SDK in the livestore release script, which needs
`generate({ writeable: true, env })` to propagate release versions. The release
script must fall back to CLI invocations until this is resolved.

## Environment

- genie SDK commit: `3a285bea9b4417a5a7da749113097dd939772c3b`
- Discovered in: livestore monorepo release flow
