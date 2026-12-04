/* Copyright (c) 2026 Richard Rodger and other contributors, MIT License */
'use strict'

// The script that a test group registers with: settings.script, a
// @hapi/lab script or the node:test module, or else a new @hapi/lab
// script. @hapi/lab is required only in that last case, and is not a
// dependency of this package, so a store that passes a script does not
// need it installed.
function make_script(settings) {
  if (settings.script) {
    return settings.script
  }

  let Lab

  try {
    Lab = require('@hapi/lab')
  } catch (err) {
    if ('MODULE_NOT_FOUND' !== err.code || !/'@hapi\/lab'/.test(err.message)) {
      throw err
    }

    throw new Error(
      '@seneca/store-test: settings.script is not set and @hapi/lab is ' +
        "not installed: pass require('node:test') or a @hapi/lab script " +
        'as settings.script',
      { cause: err },
    )
  }

  return Lab.script()
}

module.exports = make_script
