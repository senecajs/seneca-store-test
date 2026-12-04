# Add the standard store tests to your store plugin

In this tutorial you write a small entity store plugin and run the
standard store tests against it. The finished files are in
[docs/examples/tiny-store](../examples/tiny-store/). You need Node.js 24
or later, Seneca 4, and a basic knowledge of Seneca plugins (see the Seneca
tutorial [Writing a plugin](https://github.com/senecajs/seneca/blob/master/docs/tutorials/writing-a-plugin.md)).

## 1. What a store plugin is

Applications use entities through @seneca/entity:

```js
const foo = await seneca.entity('foo').data$({ p1: 'v1' }).save$()
const same = await seneca.entity('foo').load$(foo.id)
```

@seneca/entity turns each call into a message, `sys:entity,cmd:save`
with the entity in `msg.ent`, or `cmd:load`, `cmd:list`,
`cmd:remove` with the query in `msg.q` and a template entity of the
type in `msg.qent`. A store plugin provides the actions for these
messages. It does not add them itself: it describes itself as an object
with `save`, `load`, `list`, `remove`, `close` and `native`
functions and hands it to `seneca.export('entity/init')`, which adds
the actions and a close hook.

The standard tests drive the store through the entity API, exactly as
an application would, and check the behaviour every store must share:
ids, merging, sorting, skipping and limiting, removing, and upserts.

## 2. Create the plugin

Create a directory `tiny-store` with a `package.json`:

```json
{
  "name": "tiny-store",
  "version": "0.1.0",
  "private": true,
  "description": "Example entity store plugin for the @seneca/store-test tutorial",
  "main": "tiny-store.js",
  "license": "MIT"
}
```

and `tiny-store.js`. The data lives in one `Map` per entity type,
keyed by the type's canon string (`zone/base/name`, with `-` for a
missing part):

```js
/* A minimal entity store plugin, written for the tutorial in
 * docs/tutorials/add-the-standard-tests.md. Records are kept in memory,
 * one Map per entity type, so it is only good for tests and examples.
 *
 * It implements the complete store protocol that the standard tests
 * check: save (insert, update, merge or replace, upsert$), load, list and
 * remove with the sort$, skip$, limit$, fields$, all$ and load$
 * qualifiers, native$ access and close.
 */
'use strict'

function tiny_store(options) {
  const seneca = this

  // @seneca/entity exports the function that registers a store, and the
  // default id generator (a 6 character random string).
  const init = seneca.export('entity/init')
  const generate_id = seneca.export('entity/generate_id')

  // canon string 'zone/base/name' -> Map of id -> record
  const tables = new Map()

  function table(ent) {
    const key = ent.canon$({ string: true })
    if (!tables.has(key)) {
      tables.set(key, new Map())
    }
    return tables.get(key)
  }
```

The store object has the six functions. `save` is the one with the
rules: a new entity (no `id`) is inserted with a generated id, or with
`id$` when given, unless `upsert$` names fields that match an existing
record; an entity with an `id` is updated, merging into the existing
record by default, or replacing it when the `merge` option or the
`merge$` directive is `false`. Every reply is a fresh entity made from
a copy of the record, so that the caller's objects and the stored data
cannot alias each other.

```js
  const store = {
    // The plugin name; also used in the log entries written by init.
    name: 'tiny-store',

    // msg.ent is the entity to save, msg.q holds the save$ directives
    // (id$, merge$, upsert$); id$ and merge$ are also set on msg.ent.
    save(msg, reply) {
      const ent = msg.ent
      const q = msg.q || {}
      const rows = table(ent)

      // Public fields only (no $ fields), and a copy, so that later
      // changes to the caller's entity do not change the stored record.
      const data = structuredClone(ent.data$(false))

      // No id: a new entity, unless upsert$ finds an existing match.
      if (null == ent.id) {
        const match = upsert_match(rows, q.upsert$, data)
        if (match) {
          Object.assign(match, data)
          return reply(null, ent.make$(structuredClone(match)))
        }

        data.id = null == ent.id$ ? generate_id() : ent.id$
        rows.set(data.id, data)
        return reply(null, ent.make$(structuredClone(data)))
      }

      // An id: update the record, or insert when it does not exist yet.
      // Merge into the existing record unless the plugin option merge
      // or the merge$ directive is false, in which case replace it.
      const prev = rows.get(ent.id)
      const merge = !(false === options.merge || false === ent.merge$)
      const row = prev && merge ? Object.assign(prev, data) : data
      rows.set(ent.id, row)
      return reply(null, ent.make$(structuredClone(row)))
    },

    // msg.qent is an entity of the type being queried, msg.q the query.
    load(msg, reply) {
      const list = select(table(msg.qent), msg.q)
      const row = list[0]
      reply(null, row ? msg.qent.make$(structuredClone(row)) : null)
    },

    list(msg, reply) {
      const list = select(table(msg.qent), msg.q)
      reply(
        null,
        list.map((row) => msg.qent.make$(structuredClone(row))),
      )
    },

    // Removes the first match, or every match with all$: true. With
    // load$: true (and not all$) the removed entity is returned.
    remove(msg, reply) {
      const q = msg.q || {}
      const rows = table(msg.qent)
      let list = select(rows, q)
      if (true !== q.all$) {
        list = list.slice(0, 1)
      }
      for (const row of list) {
        rows.delete(row.id)
      }
      const removed = true !== q.all$ && true === q.load$ ? list[0] : null
      reply(null, removed ? msg.qent.make$(structuredClone(removed)) : null)
    },

    // Called once when the Seneca instance closes.
    close(msg, reply) {
      reply()
    },

    // Whatever "the driver" is; here, the Maps.
    native(msg, reply) {
      reply(null, tables)
    },
  }
```

`init` registers the actions and returns the plugin's tag; return the
plugin name and tag from the definition function:

```js
  // Register the store: adds the role:entity actions for save, load,
  // list, remove and native, and a close hook.
  const meta = init(seneca, options, store)

  return { name: store.name, tag: meta.tag }
}
```

The helpers implement the query rules: an id or list of ids, or an
object of field values (an array value matches any of its elements),
then `sort$`, `skip$`, `limit$` and `fields$`, in that order.
Invalid qualifier values are ignored. The last lines give the
definition function the plugin's name, which Seneca uses to register it,
and declare the options.

```js
// Find the record matching the data on the public upsert$ fields. Private
// fields (ending in $) are ignored, and every named field must be present
// in the data, otherwise there is no match and a new record is inserted.
function upsert_match(rows, upsert, data) {
  const fields = Array.isArray(upsert)
    ? upsert.filter((f) => !f.includes('$'))
    : []

  if (0 === fields.length || !fields.every((f) => f in data)) {
    return null
  }

  for (const row of rows.values()) {
    if (fields.every((f) => f in row && equal(row[f], data[f]))) {
      return row
    }
  }

  return null
}

// Apply a query: an id, an array of ids, or an object of field values
// (a value that is an array matches any of its elements) with the sort$,
// skip$, limit$ and fields$ qualifiers. Invalid qualifier values (not a
// positive integer) are ignored.
function select(rows, q) {
  if ('string' === typeof q || 'number' === typeof q) {
    return rows.has(q) ? [rows.get(q)] : []
  }

  if (Array.isArray(q)) {
    return q.filter((id) => rows.has(id)).map((id) => rows.get(id))
  }

  q = q || {}

  let list = [...rows.values()].filter((row) =>
    Object.keys(q).every((f) => f.includes('$') || matches(row[f], q[f])),
  )

  if (q.sort$) {
    const [field, dir] = Object.entries(q.sort$)[0]
    const sign = dir < 0 ? -1 : 1
    list.sort((a, b) => sign * compare(a[field], b[field]))
  }

  if (Number.isInteger(q.skip$) && 0 < q.skip$) {
    list = list.slice(q.skip$)
  }

  if (Number.isInteger(q.limit$) && 0 < q.limit$) {
    list = list.slice(0, q.limit$)
  }

  if (Array.isArray(q.fields$)) {
    list = list.map((row) =>
      Object.fromEntries(
        Object.entries(row).filter(
          ([f]) => 'id' === f || q.fields$.includes(f),
        ),
      ),
    )
  }

  return list
}

function matches(value, cond) {
  return Array.isArray(cond)
    ? cond.some((c) => equal(value, c))
    : equal(value, cond)
}

function equal(a, b) {
  return a instanceof Date && b instanceof Date
    ? a.getTime() === b.getTime()
    : a === b
}

function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

// Plugin options with their defaults (validated by Seneca 4 as a shape).
tiny_store.defaults = {
  // Merge saved fields into the existing record (true), or replace the
  // record (false). The merge$ directive on save$ overrides it per call.
  merge: true,
}

// Seneca registers a plugin under the name of its definition function.
// Give the function the plugin's name (a hyphen is not valid in an
// identifier), so that seneca.has_plugin('tiny-store') is true.
Object.defineProperty(tiny_store, 'name', { value: 'tiny-store' })

module.exports = tiny_store
```

## 3. Install the test dependencies

The tests need @seneca/store-test, Seneca 4, @seneca/entity and a test
runner. This tutorial uses the Node.js test runner (`node:test`), which
needs no extra package. @seneca/store-test also works with @hapi/lab
(see [Use @hapi/lab instead](#use-hapilab-instead) below).

```sh
npm install --save-dev @seneca/store-test seneca@^4 @seneca/entity
```

## 4. Write the test

Create `test/tiny-store.test.js`. Each group of the standard tests is a
function that takes a `settings` object with the Seneca instance to
test and the script to register the tests with, here the `node:test`
module:

```js
/* Runs the standard store tests against tiny-store with the Node.js test
 * runner. From the repository root:
 *   node --test "docs/examples/tiny-store/test/*.test.js"
 */
'use strict'

const test = require('node:test')
const Seneca = require('seneca')
const TinyStore = require('../tiny-store')

// In your own plugin: const Shared = require('@seneca/store-test')
const Shared = require('../../../..')

function makeSeneca(store_opts = {}) {
  return (
    Seneca()
      .test()
      // mem_store: false stops @seneca/entity loading @seneca/mem-store
      .use('@seneca/entity', { mem_store: false })
      .use(TinyStore, store_opts)
  )
}

// Plugin loading and a key-value smoke test. test.init loads the plugin
// with seneca.use('..'): the package in the directory above this test
// directory, resolved from the module that first required seneca (this
// file), as in a real plugin repository.
const test_opts = {
  seneca: Seneca().test().use('@seneca/entity', { mem_store: false }),
  name: 'tiny-store',
}
Shared.test.init(test, test_opts)
Shared.test.keyvalue(test, test_opts)

// The standard groups share one instance.
const seneca = makeSeneca()
Shared.basictest({ seneca, script: test })
Shared.sorttest({ seneca, script: test })
Shared.limitstest({ seneca, script: test })
Shared.upserttest({ seneca, script: test })

// mergetest needs an instance whose store replaces instead of merging.
const seneca_replace = makeSeneca({ merge: false })
Shared.mergetest({ senecaMergeFalse: seneca_replace, script: test })

// Close every instance when the tests are done, whether they passed or
// not, so that the process exits.
test.after(async () => {
  for (const instance of [test_opts.seneca, seneca, seneca_replace]) {
    await new Promise((resolve) => instance.close(resolve))
  }
})
```

In your own plugin repository, `require('@seneca/store-test')` replaces
the relative path.

Three instances are created. `test.init` loads the plugin into the
first with `seneca.use('..')`, the package in the directory above
`test/`, and checks that `seneca.has_plugin('tiny-store')` is true;
`test.keyvalue` then runs a short save, load and remove check on it.
The second instance is shared by `basictest`, `sorttest`,
`limitstest` and `upserttest`: every group clears the entity types it
uses before its tests. The third has `merge: false`, so that
`mergetest` can check that saves replace instead of merge.

### Use @hapi/lab instead

To run the groups with @hapi/lab, install it
(`npm install --save-dev @hapi/lab`), create a lab script with
`const lab = (exports.lab = require('@hapi/lab').script())`, and pass
`lab` where the test above passes `test`: as the first argument of
`test.init` and `test.keyvalue`, as `script` in the groups, and
`lab.after` for the hook. Run it with `npx lab -v -P test`.

## 5. Run the tests

In this repository, from its root:

```sh
node --test "docs/examples/tiny-store/test/*.test.js"
```

In your plugin, with the test in `test/`,
`node --test "test/*.test.js"`. The output on Node.js 24 with seneca
4.0.0 and @seneca/entity 29.0.0 starts:

```
▶ store-init
  ✔ load-store-plugin (115.347675ms)
  ✔ clear-data (6.316542ms)
✔ store-init (123.332382ms)
▶ store-keyvalue
  ✔ save-load-auto-id (24.379603ms)
  ✔ save-load-given-id (20.841391ms)
  ✔ remove (14.40381ms)
✔ store-keyvalue (60.216006ms)
▶ Basic Tests
  ▶ Load
    ✔ should load an entity qqq (3.364491ms)
    ✔ should return null for non existing entity (2.438888ms)
    ✔ should support filtering (2.287887ms)
    ✔ should filter with AND (2.339768ms)
    ✔ should filter with AND 2 (2.362448ms)
    ✔ should support different attribute types (2.490409ms)
    ✔ should not mix attributes from entity to query for filtering (2.259528ms)
    ✔ should reload current entity if no query provided and id present (2.93173ms)
```

and, after every group, ends:

```
✔ Upserts (9431.203363ms)
▶ Testing the merge option
  ▶ merge:false as plugin option
    ✔ should update an entity if id provided (133.02723ms)
    ✔ should allow to merge during update with merge$: true (132.326187ms)
  ✔ merge:false as plugin option (265.656139ms)
  ✔ should allow to not merge during update with merge$: false (4.696335ms)
✔ Testing the merge option (270.631755ms)
ℹ tests 104
ℹ suites 43
ℹ pass 104
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 17658.29932
```

The 104 tests take about 17 seconds: the groups wait for `seneca.ready`
before clearing data, and Seneca waits a short interval each time so
that pending messages can be queued.

## 6. What happened

* `test.init` resolved `'..'` from the module that first required
  `seneca`, the test file, and loaded `tiny-store/package.json`'s
  `main`. Seneca registered the plugin under the definition function's
  name, which is why the file sets that name to `tiny-store`.
* Every `save$`, `load$`, `list$` and `remove$` in the tests became a
  `sys:entity` message, routed to the actions `init` added, which
  called the store object's functions.
* The `Basic Tests`, `Sorting`, `Limits` and `Upserts` groups ran on
  one instance; each cleared the `foo`, `zen/moon/bar`, `players`,
  `racers`, `users`, `customers` and `products` types first.
* `Testing the merge option` ran on the `merge: false` instance and
  checked that a plain save replaces the record, and that `merge$: true`
  still merges.

## Next steps

* Run only some groups, or skip single tests:
  [Run a subset of the groups](../how-to/run-a-subset-of-the-groups.md).
* Understand what each test expects:
  [Test groups](../reference/test-groups.md) and
  [Fixtures](../reference/fixtures.md).
* When a test fails:
  [Debug a failing standard test](../how-to/debug-a-failing-standard-test.md).
* Move an existing store's tests from Seneca 3:
  [Move a store's tests to Seneca 4](../how-to/move-to-seneca-4.md).
* Why the suite exists and how it drives the store protocol:
  [Why a shared conformance suite](../explanation/why-a-shared-conformance-suite.md).
