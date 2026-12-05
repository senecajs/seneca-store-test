# Changes

## 7.0.0 2026-11-20

First release under the name `@seneca/store-test`. Version 6.1.0 was
prepared in the repository but never published; its changes are part
of this release.

* Seneca 4: the peer dependencies are `seneca` `^4.0.0` and
  `@seneca/entity` `^29.0.0`. Seneca 3 users stay on
  `seneca-store-test@6`.
* Renamed from `seneca-store-test` to `@seneca/store-test`.
* Node.js 24 or later (`engines.node` `>=24`).
* Removed the dependency on `seneca-promisify`: promises are built into
  Seneca 4, and `upserttest` no longer loads the plugin (D4).
* `test.init` and `upserttest` wait with `await seneca.ready()`.
* The test file and the examples load `@seneca/entity` and
  `@seneca/mem-store` by their full names (B14). The development
  dependencies are `seneca` `^4.0.0`, `@seneca/entity` `^29.0.0` and
  `@seneca/mem-store` `^10.0.0`, in place of `seneca-entity` 28 and
  `seneca-mem-store` 9 (B11).
* Any test runner. `settings.script` can be the `node:test` module: the
  tests are registered with a one argument function that returns a
  promise instead of a promisified two argument function, which
  node:test treats as callback style. @hapi/lab is required only when
  no script is given.
* A test function that returns a rejected promise before calling
  `done` fails the test instead of timing out.
* Fixed a `beforeEach` hook in `upserttest` that registered the
  `clearDb` factory instead of a clearing hook.
* `npm test` runs the suite again. It had been `echo fix-test` since
  6.0.0. It now runs the groups against @seneca/mem-store, then runs
  the documentation examples. Removed coveralls and `.travis.yml`.
* Documentation reorganized under `docs/` (Diátaxis): a tutorial with a
  complete example store plugin, how-to guides, a reference for every
  function, setting, test group and fixture, and an explanation of the
  suite. The README is a landing page. The guide "Move a store's tests
  to Seneca 4" lists the changes a store's own tests need.
* The groups assert with `node:assert/strict` in place of @hapi/code,
  which is no longer a dependency (6.0.0 required it at load time but
  listed it as a development dependency). `contain` is
  `partialDeepStrictEqual`, `equal` on a string, number, boolean or
  `typeof` is `equal`, and any other `equal` is `deepEqual`. The one
  difference: `deepEqual` also compares prototypes, which @hapi/code
  did not. That applies where both sides can be objects: `arr` and
  `obj` in `should support different attribute types`,
  `points_history` in `Upserts`, and ids compared with each other
  (nothing changes for string ids). The chai assertions are replaced
  as well: see the next bullet.
* Breaking: the checks that used chai's `assert` use
  `node:assert/strict` too, and `chai` is no longer a dependency.
  chai's `equal` compared with `==`; the strict `equal` also compares
  types. A store must return each value with the type it was saved
  with. In `should support different attribute types` and the list
  tests that check the bar entity, `int` must be the number `11`,
  `dec` the number `33.33` and `bol` exactly `false`. Before, `'11'`
  passed for `11`, and `0` or `''` for `false`. `mark` and fixed ids
  such as `'foo1'` must come back as strings. `deepEqual` of `int_arr`
  also compares prototypes. `isNull` and `isNotNull` compare with
  `null` as before, `lengthOf` is a strict check of `length`, and `ok`
  and `notOk` are unchanged. Two expectations are set to what correct
  stores return. A field that was never set (`p3` in the three
  `should support opaque ids` tests) may be `null`, as a SQL column
  replies, or absent, and nothing else. The `sqltest` prices are the
  strings `'100'` and `'200'`: a SQL store keeps
  `products.price` in a text or decimal column, which `basictest`
  already needs, and returns it as a string. `extended` passes the
  actual value first, so a failure shows the actual and expected
  values the right way round. @seneca/mem-store,
  @seneca/jsonfile-store, @seneca/redis-store, @seneca/postgres-store
  and @seneca/knex-store pass unchanged. The documentation describes
  the strict checks.
* @hapi/lab is still required only when no `settings.script` is given,
  and is not declared as a dependency or a peer dependency. Without it
  a group now throws `@seneca/store-test: settings.script is not set
  and @hapi/lab is not installed: pass require('node:test') or a
  @hapi/lab script as settings.script`, with the load error as `cause`.
* The repository's own tests run on the Node.js test runner
  (`node:test`). `test/store.test.js` runs the same 99 tests against
  @seneca/mem-store, registered on a stand-in with the shape of a lab
  script, so the stores that still pass a lab script stay covered.
  `docs/examples/mem-store-node-test.js` runs them with the `node:test`
  module. The tutorial's tiny-store test uses `node:test` instead of
  lab, with the same 104 tests. Two new tests check the default lab
  script, with `@hapi/lab` resolved to a fixture or to nothing.
  `npm test` keeps the 80% coverage threshold as
  `--test-coverage-lines=80` over `store-test.js` and `lib/`, counted
  over the own tests and the tutorial's test. lab's lint (`-L`) and
  leak detection are not replaced. @hapi/lab is removed from the
  development dependencies. The repository has an `.nvmrc` that
  selects Node.js 24.
* Documentation: the README, the tutorial and the debugging guide use
  `node:test` and show its output; the lab form is described next to
  it. `node --test test/` is replaced by `node --test "test/*.test.js"`,
  since Node.js 24 does not accept a directory there.
* The Native test returns the driver it gets to the store's pool when
  the driver has a `release` method, as a client from
  `@seneca/postgres-store` does. Before, the client was never returned,
  so closing such a store waited for it and the test process did not
  exit.

## 4.0.0

* Provide standard upsert test.
* Updated dependencies.


## 1.1.1 2016-05-09

* Fixed the native$ tests
* Removed peerDependencies from package.json


## 1.1.0: 2016-04-01

* Better behavior definition through tests
* Test enhancements and fixes
* Added the `sqltest` testing layer - direct queries made using the native$
* Added the `extended` testing layer - tests that define extended query support (ne$, eq$, lte$, lt$, gte$, gt$, in$, nin$, or$, and$)
