/* Copyright (c) 2026 Richard Rodger and other contributors, MIT License */
'use strict'

// Without settings.script a test group registers on a new @hapi/lab
// script. @hapi/lab is not a dependency, so these tests resolve it with
// a module hook to test/fixtures/lab.js, which records the
// registrations, or to nothing. Node.js caches a resolved module, so the
// test without lab runs first.

const Assert = require('node:assert/strict')
const Module = require('node:module')
const Path = require('node:path')
const { pathToFileURL } = require('node:url')
const { test, after } = require('node:test')

const Seneca = require('seneca')
const Shared = require('..')

function resolve_lab(target) {
  return Module.registerHooks({
    resolve(specifier, context, next) {
      if ('@hapi/lab' !== specifier) return next(specifier, context)

      if (null == target) {
        const err = new Error("Cannot find module '@hapi/lab'")
        err.code = 'MODULE_NOT_FOUND'
        throw err
      }

      return { url: pathToFileURL(target).href, shortCircuit: true }
    },
  })
}

// Only sqltest makes an entity when it registers its tests. The tests do
// not run here.
const seneca = Seneca().test().use('@seneca/entity')

const GROUPS = {
  basictest: { seneca },
  sorttest: { seneca },
  limitstest: { seneca },
  upserttest: { seneca },
  mergetest: { senecaMergeFalse: seneca },
  sqltest: { seneca },
  extended: { seneca },
}

test('without settings.script, needs @hapi/lab', () => {
  const hooks = resolve_lab(null)
  try {
    for (const [name, settings] of Object.entries(GROUPS)) {
      Assert.throws(
        () => Shared[name]({ ...settings }),
        (err) => {
          Assert.match(
            err.message,
            /^@seneca\/store-test: settings\.script is not set and @hapi\/lab is not installed/,
          )
          Assert.equal(err.cause.code, 'MODULE_NOT_FOUND')
          return true
        },
        name,
      )
    }
  } finally {
    hooks.deregister()
  }
})

test('without settings.script, registers on a new lab script', () => {
  const fixture = Path.join(__dirname, 'fixtures', 'lab.js')
  const hooks = resolve_lab(fixture)
  try {
    const Lab = require(fixture)
    const count = (script, prefix) =>
      script.calls.filter((call) => call.startsWith(prefix)).length

    // Each group creates its own script, registers on it and returns it.
    const scripts = {}
    for (const [name, settings] of Object.entries(GROUPS)) {
      scripts[name] = Shared[name]({ ...settings })
    }
    Assert.deepEqual(Lab.scripts, Object.values(scripts))

    // The group title, and the number of tests in docs/reference/api.md.
    const expected = {
      basictest: ['Basic Tests', 44],
      sorttest: ['Sorting', 6],
      limitstest: ['Limits', 21],
      upserttest: ['Upserts', 25],
      mergetest: ['Testing the merge option', 3],
      sqltest: ['Sql support', 2],
      extended: ['Sql extended support', 21],
    }
    for (const [name, [title, tests]] of Object.entries(expected)) {
      Assert.equal(scripts[name].calls[0], 'describe ' + title, name)
      Assert.equal(count(scripts[name], 'it '), tests, name)
    }
  } finally {
    hooks.deregister()
  }
})

after(() => seneca.close())
