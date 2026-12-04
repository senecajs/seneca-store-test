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
