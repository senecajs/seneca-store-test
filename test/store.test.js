/* Copyright (c) 2014 Richard Rodger, MIT License */
'use strict'

// The standard groups against @seneca/mem-store, run by node:test. The
// groups register on a stand-in with the shape of a @hapi/lab script
// (test/lab-script.js), as the stores that still pass a lab script do.
// docs/examples/mem-store-node-test.js runs the same groups with the
// node:test module as the script (npm run test-examples).

const Seneca = require('seneca')
const MemStore = require('@seneca/mem-store')
const Shared = require('..')

const lab = require('./lab-script')()

const si = makeSenecaForTest()

Shared.basictest({
  seneca: si,
  script: lab,
})

Shared.sorttest({
  seneca: si,
  script: lab,
})

Shared.limitstest({
  seneca: si,
  script: lab,
})

Shared.upserttest({
  seneca: si,
  script: lab,
})

const si_replace = makeSenecaForTest({
  mem_store_opts: { merge: false },
})

Shared.mergetest({
  senecaMergeFalse: si_replace,
  script: lab,
})

function makeSenecaForTest(opts = {}) {
  const si = Seneca()

  // mem_store: false stops @seneca/entity loading its own mem-store.
  si.use('@seneca/entity', { mem_store: false })

  const { mem_store_opts = {} } = opts
  si.use(MemStore, mem_store_opts)

  si.test()

  return si
}
