![Seneca](http://senecajs.org/files/assets/seneca-logo.png)
> A [Seneca.js][] plugin

# @seneca/store-test

The standard test suite for Seneca entity store plugins. Every official
store (@seneca/mem-store, the SQL and document stores) runs these tests
to prove that it implements the entity store protocol the same way:
ids, merging, sorting, skipping and limiting, removing and upserts. It
works with Seneca 4 and @seneca/entity, and with the Node.js test
runner (`node:test`) or @hapi/lab. Seneca 3 stores keep
`seneca-store-test` 6.0.0.

| ![Voxgig](https://www.voxgig.com/res/img/vgt01r.png) | This open source module is sponsored and supported by [Voxgig](https://www.voxgig.com). |
|---|---|

[![npm version][npm-badge]][npm-url]
[![Build](https://github.com/senecajs/seneca-store-test/actions/workflows/build.yml/badge.svg)](https://github.com/senecajs/seneca-store-test/actions/workflows/build.yml)
[![Maintainability](https://api.codeclimate.com/v1/badges/27eadf997922c38f4618/maintainability)](https://codeclimate.com/github/senecajs/seneca-store-test/maintainability)
[![DeepScan grade](https://deepscan.io/api/teams/5016/projects/17224/branches/388397/badge/grade.svg)](https://deepscan.io/dashboard#view=project&tid=5016&pid=17224&bid=388397)

## Install

```sh
npm install --save-dev @seneca/store-test seneca@^4 @seneca/entity
```

Versions up to 6.0.0 were published as `seneca-store-test`; from 7.0.0
the package is `@seneca/store-test`. It has the peer dependencies
`seneca` `^4.0.0` and `@seneca/entity` `^29.0.0`, and needs Node.js 24
or later. Your tests also need a test runner: Node.js `node:test`, with
no extra package, or `@hapi/lab`, which you install yourself
(`npm install --save-dev @hapi/lab`); @seneca/store-test does not
depend on it.

## Quick Example

In your store plugin's test file:

```js
const test = require('node:test')
const Seneca = require('seneca')
const Shared = require('@seneca/store-test')
const MyStore = require('..')

function makeSeneca(store_opts = {}) {
  return Seneca()
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(MyStore, store_opts)
}

const seneca = makeSeneca()

Shared.basictest({ seneca, script: test })
Shared.sorttest({ seneca, script: test })
Shared.limitstest({ seneca, script: test })
Shared.upserttest({ seneca, script: test })

// Replace instead of merge on update: a separately configured instance.
const seneca_replace = makeSeneca({ merge: false })
Shared.mergetest({ senecaMergeFalse: seneca_replace, script: test })

// Close the instances when the tests are done, passed or failed.
test.after(async () => {
  for (const instance of [seneca, seneca_replace]) {
    await new Promise((resolve) => instance.close(resolve))
  }
})
```

Run with `node --test`. With @hapi/lab, pass a lab script instead
(`const lab = (exports.lab = require('@hapi/lab').script())`, then
`script: lab` and `lab.after`) and run `npx lab -v -P test`.

## More Examples

* [Add the standard store tests to your store plugin](docs/tutorials/add-the-standard-tests.md):
  a complete small store plugin and its test, with the real output.
* [Run a subset of the groups](docs/how-to/run-a-subset-of-the-groups.md)
* [Test merge versus replace semantics](docs/how-to/test-merge-versus-replace.md)
* [Debug a failing standard test](docs/how-to/debug-a-failing-standard-test.md)
* [Move a store's tests to Seneca 4](docs/how-to/move-to-seneca-4.md)
* [Run the standard tests with node:test](docs/how-to/run-with-node-test.md)

The example programs are in [docs/examples](docs/examples/), and
[test/store.test.js](test/store.test.js) runs the suite against
@seneca/mem-store.

## Motivation

Applications use one entity API and choose the store by configuration,
so every store must behave the same way in the details applications
depend on. A shared, executable suite pins those details down once.
See [Why a shared conformance suite](docs/explanation/why-a-shared-conformance-suite.md).

## Support

* Post a [GitHub issue][github issue] for problems with the suite.
* The Seneca documentation: [senecajs.org](https://senecajs.org) and the
  [seneca repository docs](https://github.com/senecajs/seneca/blob/master/docs/README.md).
* Commercial support and sponsorship: [Voxgig](https://www.voxgig.com).

## API

Full documentation: [docs/README.md](docs/README.md), with a
[feature index](docs/README.md#feature-index).

| Function | Group | Needs |
| -------- | ----- | ----- |
| [`basictest(settings)`](docs/reference/api.md#basictestsettings) | Basic Tests: load, save, list, remove, native | `settings.seneca` |
| [`sorttest(settings)`](docs/reference/api.md#sorttestsettings) | Sorting: `sort$` | `settings.seneca` |
| [`limitstest(settings)`](docs/reference/api.md#limitstestsettings) | Limits: `skip$`, `limit$` | `settings.seneca` |
| [`upserttest(settings)`](docs/reference/api.md#upserttestsettings) | Upserts: `upsert$` | `settings.seneca` |
| [`mergetest(settings)`](docs/reference/api.md#mergetestsettings) | Testing the merge option: replace versus merge | `settings.senecaMergeFalse` |
| [`sqltest(settings)`](docs/reference/api.md#sqltestsettings) | Sql support: SQL in `native$` | `settings.seneca` |
| [`extended(settings)`](docs/reference/api.md#extendedsettings) | Sql extended support: `ne$`, `gte$`, `in$`, `or$` and more | `settings.seneca` |
| [`test.init(script, opts)`](docs/reference/api.md#testinitscript-opts) | store-init: plugin loading, clearing data | `opts.seneca`, `opts.name` |
| [`test.keyvalue(script, opts)`](docs/reference/api.md#testkeyvaluescript-opts) | store-keyvalue: save, load, remove with promises | `opts.seneca`, `opts.ent0` |
| [`verify(callback, tests)`](docs/reference/api.md#verifycallback-tests) | Helper for callback style assertions | |

| Setting | Meaning |
| ------- | ------- |
| [`seneca`](docs/reference/api.md#the-settings-object) | Instance with @seneca/entity and the store loaded. |
| [`senecaMergeFalse`](docs/reference/api.md#the-settings-object) | Instance whose store replaces on update (`merge: false`). |
| [`script`](docs/reference/api.md#the-settings-object) | The `node:test` module or a `@hapi/lab` script; default: a new lab script, which needs `@hapi/lab` installed. |

What every test asserts: [Test groups](docs/reference/test-groups.md).
The data they use: [Fixtures](docs/reference/fixtures.md). The checks
use `node:assert/strict`, so a store must return each value with the
type it was saved with: `'11'` does not pass for `11`, nor `0` for
`false`.

## Contributing

The [Senecajs org][] encourages open participation. If you feel you can
help in any way, be it with documentation, examples, extra testing, or
new features please get in touch.

### Running tests

```sh
npm install
npm test
```

The tests run on the Node.js test runner (`node:test`) with
`node:assert/strict`. `npm test` runs:

* `test/store.test.js`: the groups against @seneca/mem-store, registered
  on a stand-in with the shape of a @hapi/lab script
  (`test/lab-script.js`), as the stores that still pass a lab script do;
* `test/default-script.test.js`: the default lab script, with
  `@hapi/lab` replaced by a fixture, since it is not a dependency;
* the tutorial's test, `docs/examples/tiny-store/test/tiny-store.test.js`,
  with the `node:test` module as the script;

with an 80% line coverage threshold over `store-test.js` and `lib/`,
and then the documentation examples (`npm run test-examples`), among
them `docs/examples/mem-store-node-test.js`, the groups against
@seneca/mem-store with the `node:test` module. It needs Node.js 24 or
later (`.nvmrc` selects 24) and the development dependencies `seneca`
`^4.0.0`, `@seneca/entity` `^29.0.0` and `@seneca/mem-store`
`^10.0.0`. The npm scripts use bash syntax; on Windows run them with Git
Bash (`npm config set script-shell` to the path of `bash.exe`).

`TEST_PATTERN='Sorting' npm run test-some` runs the tests whose names
match, and `npm run coverage` also writes `test/lcov.info`.

## Background

The suite started in 2014 as the test file of the first Seneca stores
and became its own package so that every store could share it. Version
1.1.0 added the `sqltest` and `extended` groups, 4.0.0 the upsert
tests, 4.1.0 the separate `mergetest` group, and 7.0.0 Seneca 4 support,
the new name `@seneca/store-test` and the ability to run with
`node:test`. Changes are listed in [CHANGES.md](CHANGES.md). Versions
up to 6.0.0 were published as `seneca-store-test`.

| Package and version | Seneca | Entity plugin | Node.js | Runner |
| ------------------- | ------ | ------------- | ------- | ------ |
| @seneca/store-test 7.x | 4 | @seneca/entity 29 | 24 or later | @hapi/lab 25, node:test |
| seneca-store-test 6.0.x | 3 (not 3.28 with seneca-entity 27) | seneca-entity 27 | 18 or later | @hapi/lab 25 |
| seneca-store-test 5.x | 3 | seneca-entity 18 | | @hapi/lab 25 |

Licensed under [MIT][].

[npm-badge]: https://img.shields.io/npm/v/@seneca/store-test.svg
[npm-url]: https://npmjs.com/package/@seneca/store-test
[MIT]: ./LICENSE
[Senecajs org]: https://github.com/senecajs/
[Seneca.js]: https://www.npmjs.com/package/seneca
[github issue]: https://github.com/senecajs/seneca-store-test/issues
