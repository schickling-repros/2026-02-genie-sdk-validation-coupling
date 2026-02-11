/**
 * Reproduction: genie SDK generate() fails due to validation coupling.
 *
 * Prerequisites:
 *   Must be run in a repo that uses genie and has genie files with
 *   validate() hooks that report errors (e.g. missing tsconfig references).
 *
 * Run: direnv exec . bun reproduce.ts
 *
 * Expected: generate() succeeds — files are generated correctly.
 * Actual:   generate() throws GenieGenerationFailedError because generateAll()
 *           unconditionally runs runValidationOrFail() after file generation,
 *           with no option to skip.
 */
import { NodeContext } from '@effect/platform-node'
import { Effect } from 'effect'
import { generate } from '@overeng/genie/sdk'

const cwd = process.env.WORKSPACE_ROOT ?? process.cwd()

const withValidation = Effect.gen(function* () {
  yield* Effect.log('[1] generate() without dryRun — runs validation...')
  const result = yield* generate({ cwd })
  yield* Effect.log(`[1] Success: ${JSON.stringify(result.summary)}`)
}).pipe(
  Effect.catchAll((e) =>
    Effect.log(`[1] FAILED as expected: ${String(e).slice(0, 200)}...`),
  ),
)

const withDryRun = Effect.gen(function* () {
  yield* Effect.log('[2] generate() with dryRun: true — skips validation...')
  const result = yield* generate({ cwd, dryRun: true })
  yield* Effect.log(`[2] Success: ${JSON.stringify(result.summary)}`)
})

const main = Effect.gen(function* () {
  yield* withValidation
  yield* withDryRun
  yield* Effect.log('')
  yield* Effect.log('Conclusion: dryRun skips validation and succeeds,')
  yield* Effect.log('but normal generate() fails — no skipValidation option exists.')
}).pipe(Effect.provide(NodeContext.layer))

Effect.runPromise(main).catch(console.error)
