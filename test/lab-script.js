/* Copyright (c) 2026 Richard Rodger and other contributors, MIT License */
'use strict'

// A stand-in for a @hapi/lab script, for the stores that still pass one.
// It registers on node:test and calls the functions as lab does: a
// describe body must be synchronous, and each test and hook is called
// with one flags argument and is waited for through the promise it
// returns. Hooks take (options, fn) or (fn), as in lab.

const Test = require('node:test')

function lab_script() {
  const call = (fn) => () => fn.call(null, { context: {}, note() {} })

  const hook = (name) => (options, fn) =>
    'function' === typeof options
      ? Test[name](call(options))
      : Test[name](call(fn), options)

  return {
    describe(title, fn) {
      Test.describe(title, () => {
        const out = fn.call(null)
        if (out && 'function' === typeof out.then) {
          throw new Error(
            `Function for experiment '${title}' must be a synchronous function.`,
          )
        }
      })
    },
    it(title, options, fn) {
      if ('function' === typeof options) return Test.it(title, call(options))
      return Test.it(title, options, call(fn))
    },
    before: hook('before'),
    after: hook('after'),
    beforeEach: hook('beforeEach'),
    afterEach: hook('afterEach'),
  }
}

module.exports = lab_script
