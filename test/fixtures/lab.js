/* Copyright (c) 2026 Richard Rodger and other contributors, MIT License */
'use strict'

// Stands in for @hapi/lab in test/default-script.test.js. script()
// returns a script that records what a test group registers on it.

exports.scripts = []

exports.script = function () {
  const calls = []
  const record = (name) => () => calls.push(name)
  const script = {
    calls,
    describe: (title, fn) => {
      calls.push('describe ' + title)
      fn()
    },
    it: (title) => calls.push('it ' + title),
    before: record('before'),
    after: record('after'),
    beforeEach: record('beforeEach'),
    afterEach: record('afterEach'),
  }
  exports.scripts.push(script)
  return script
}
