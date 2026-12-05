/* Copyright (c) 2014-2021 Richard Rodger, MIT License */
'use strict'

var Async = require('async')
const NodeAssert = require('node:assert/strict')
const Nid = require('nid')

var ExtendedTests = require('./lib/store-test-extended')

// The test groups register with the script in settings.script: a @hapi/lab
// script, or the node:test module. @hapi/lab is only required when no
// script is given, so that it is not needed with other runners.
const make_script = require('./lib/make-script')

var bartemplate = {
  name$: 'bar',
  base$: 'moon',
  zone$: 'zen',

  str: 'aaa',
  int: 11,
  dec: 33.33,
  bol: false,
  wen: new Date(2020, 1, 1),
  arr: [2, 3],
  obj: {
    a: 1,
    b: [2],
    c: { d: 3 },
  },
}

var barverify = function (bar) {
  NodeAssert.equal(bar.str, 'aaa')
  NodeAssert.equal(bar.int, 11)
  NodeAssert.equal(bar.dec, 33.33)
  NodeAssert.equal(bar.bol, false)

  const base_date = new Date(2020, 1, 1)
  const areDatesEqual = (d1, d2) => d1.getTime() === d2.getTime()

  NodeAssert.ok(
    areDatesEqual(new Date(bar.wen), base_date),
    'Expected bar.wen to be either a Unix timestamp, date ISO string or a Date.',
  )

  const isJsonMaybe = (x) => typeof x === 'string'

  // NOTE: Please consider making this test (entire `barverify`) specific to
  // the store plugin you are testing. The problem here is that SQL databases
  // normally auto-cast to JSON upon insert and return such arrays and objects
  // as, well, JSON,
  //
  // On the other hand, NoSQL databases do not need to cast objects and arrays
  // to JSON, and will both accept and return such objects and arrays as they
  // are - no JSON involved.

  const expected_arr = [2, 3]

  if (isJsonMaybe(bar.arr)) {
    NodeAssert.deepEqual(JSON.parse(bar.arr), expected_arr)
  } else {
    NodeAssert.deepEqual(bar.arr, expected_arr)
  }

  const expected_obj = {
    a: 1,
    b: [2],
    c: { d: 3 },
  }

  if (isJsonMaybe(bar.obj)) {
    NodeAssert.deepEqual(JSON.parse(bar.obj), expected_obj)
  } else {
    NodeAssert.deepEqual(bar.obj, expected_obj)
  }
}

function verify(cb, tests) {
  return function (error, out) {
    if (error) {
      return cb(error)
    }

    try {
      tests(out)
    } catch (ex) {
      return cb(ex)
    }

    cb()
  }
}

function clearDb(si) {
  return () => {
    return new Promise((done) => {
      si.ready(function () {
        Async.series(
          [
            function clearFoo(next) {
              si.make('foo').remove$({ all$: true }, next)
            },

            function clearBar(next) {
              si.make('zen', 'moon', 'bar').remove$({ all$: true }, next)
            },

            function clearPlayers(next) {
              si.make('players').remove$({ all$: true }, next)
            },

            function clearRacers(next) {
              si.make('racers').remove$({ all$: true }, next)
            },

            function clearUsers(next) {
              si.make('users').remove$({ all$: true }, next)
            },

            function clearCustomers(next) {
              si.make('customers').remove$({ all$: true }, next)
            },

            function clearProducts(next) {
              si.make('products').remove$({ all$: true }, next)
            },
          ],
          done,
        )
      })
    })
  }
}

function createEntities(si, name, data) {
  return () => {
    return new Promise((done) => {
      Async.each(
        data,
        function (el, next) {
          si.make$(name, el).save$(next)
        },
        done,
      )
    })
  }
}

function mergetest(settings) {
  const si = settings.senecaMergeFalse

  const script = make_script(settings)
  const it = make_it(script)
  const { describe, beforeEach } = script

  describe('Testing the merge option', function () {
    describe('merge:false as plugin option', function () {
      beforeEach(clearDb(si))
      beforeEach(
        createEntities(si, 'foo', [
          {
            id$: 'to-be-updated',
            p1: 'v1',
            p2: 'v2',
            p3: 'v3',
          },
        ]),
      )

      it('should update an entity if id provided', function (done) {
        const foo = si.make('foo')
        foo.id = 'to-be-updated'
        foo.p1 = 'z1'
        foo.p2 = 'z2'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)

          NodeAssert.partialDeepStrictEqual(foo1, {
            id: 'to-be-updated',
            p1: 'z1',
            p2: 'z2',
          })

          NodeAssert.equal('p3' in foo1, false)

          foo1.load$(
            'to-be-updated',
            verify(done, function (foo2) {
              NodeAssert.partialDeepStrictEqual(foo2, {
                id: 'to-be-updated',
                p1: 'z1',
                p2: 'z2',
              })

              NodeAssert.equal('p3' in foo2, false)
            }),
          )
        })
      })

      it('should allow to merge during update with merge$: true', function (done) {
        const foo = si.make('foo')
        foo.id = 'to-be-updated'
        foo.p1 = 'z1'
        foo.p2 = 'z2'
        foo.p3 = 'v3'

        foo.save$({ merge$: true }, function (err, foo1) {
          NodeAssert.equal(err, null)

          NodeAssert.partialDeepStrictEqual(foo1, {
            id: 'to-be-updated',
            p1: 'z1',
            p2: 'z2',
            p3: 'v3',
          })

          NodeAssert.equal('merge$' in foo1, false)

          foo1.load$(
            'to-be-updated',
            verify(done, function (foo2) {
              NodeAssert.partialDeepStrictEqual(foo1, {
                id: 'to-be-updated',
                p1: 'z1',
                p2: 'z2',
                p3: 'v3',
              })

              NodeAssert.equal('merge$' in foo1, false)
            }),
          )
        })
      })
    })

    it('should allow to not merge during update with merge$: false', function (done) {
      const foo = si.make('foo')
      foo.id = 'to-be-updated'
      foo.p1 = 'z1'
      foo.p2 = 'z2'

      foo.save$({ merge$: false }, function (err, foo1) {
        NodeAssert.equal(err, null)

        NodeAssert.partialDeepStrictEqual(foo1, {
          id: 'to-be-updated',
          p1: 'z1',
          p2: 'z2',
        })

        NodeAssert.ok(null == foo1.p3)

        foo1.load$(
          'to-be-updated',
          verify(done, function (foo2) {
            NodeAssert.partialDeepStrictEqual(foo1, {
              id: 'to-be-updated',
              p1: 'z1',
              p2: 'z2',
            })

            NodeAssert.ok(null == foo1.p3)
          }),
        )
      })
    })
  })

  return script
}

function basictest(settings) {
  var si = settings.seneca

  var script = make_script(settings)

  var describe = script.describe
  var it = make_it(script)
  var before = script.before
  var beforeEach = script.beforeEach

  describe('Basic Tests', function () {
    describe('Load', function () {
      before(clearDb(si))
      before(
        createEntities(si, 'foo', [
          {
            id$: 'foo1',
            p1: 'v1',
          },
          {
            id$: 'foo2',
            p1: 'v2',
            p2: 'z2',
          },
        ]),
      )
      before(createEntities(si, 'bar', [bartemplate]))

      it('should load an entity qqq', function (done) {
        var foo = si.make('foo')
        foo.load$(
          'foo1',
          verify(done, function (foo1) {
            NodeAssert.notEqual(foo1, null)
            NodeAssert.equal(foo1.id, 'foo1')
            NodeAssert.equal(foo1.p1, 'v1')
          }),
        )
      })

      it('should return null for non existing entity', function (done) {
        var foo = si.make('foo')
        foo.load$(
          'does-not-exist-at-all-at-all',
          verify(done, function (out) {
            NodeAssert.equal(out, null)
          }),
        )
      })

      it('should support filtering', function (done) {
        var foo = si.make('foo')
        foo.load$(
          { p1: 'v2' },
          verify(done, function (foo1) {
            NodeAssert.notEqual(foo1, null)
            NodeAssert.equal(foo1.id, 'foo2')
            NodeAssert.equal(foo1.p1, 'v2')
            NodeAssert.equal(foo1.p2, 'z2')
          }),
        )
      })

      it('should filter with AND', function (done) {
        var foo = si.make('foo')
        foo.load$(
          { p1: 'v2', p2: 'z2' },
          verify(done, function (foo1) {
            NodeAssert.notEqual(foo1, null)
            NodeAssert.equal(foo1.id, 'foo2')
            NodeAssert.equal(foo1.p1, 'v2')
            NodeAssert.equal(foo1.p2, 'z2')
          }),
        )
      })

      it('should filter with AND 2', function (done) {
        var foo = si.make('foo')
        foo.load$(
          { p1: 'v2', p2: 'a' },
          verify(done, function (foo1) {
            NodeAssert.equal(foo1, null)
          }),
        )
      })

      it('should support different attribute types', function (done) {
        var bar = si.make('zen', 'moon', 'bar')

        bar.load$(
          { str: 'aaa' },
          verify(done, function (bar1) {
            NodeAssert.notEqual(bar1, null)
            NodeAssert.notEqual(bar1.id, null)
            barverify(bar1)
          }),
        )
      })

      it('should not mix attributes from entity to query for filtering', function (done) {
        var foo = si.make('foo')
        foo.p1 = 'v1'
        foo.load$(
          { p2: 'z2' },
          verify(done, function (foo1) {
            NodeAssert.ok(foo1)
            NodeAssert.equal(foo1.id, 'foo2')
            NodeAssert.equal(foo1.p1, 'v2')
            NodeAssert.equal(foo1.p2, 'z2')
          }),
        )
      })

      it('should reload current entity if no query provided and id present', function (done) {
        var foo = si.make('foo')
        foo.id = 'foo2'
        foo.load$(
          verify(done, function (foo1) {
            NodeAssert.ok(foo1)
            NodeAssert.equal(foo1.id, 'foo2')
            NodeAssert.equal(foo1.p1, 'v2')
            NodeAssert.equal(foo1.p2, 'z2')
          }),
        )
      })

      it('should do nothing if no query provided and id not present', function (done) {
        var foo = si.make('foo')
        foo.p1 = 'v2'
        foo.load$(
          verify(done, function (foo1) {
            NodeAssert.ok(!foo1)
          }),
        )
      })
    })

    describe('Save', function () {
      beforeEach(clearDb(si))

      beforeEach(
        createEntities(si, 'foo', [
          {
            id$: 'to-be-updated',
            p1: 'v1',
            p2: 'v2',
            p3: 'v3',
          },
        ]),
      )

      beforeEach(
        createEntities(si, 'products', [
          {
            id$: 'product-to-be-updated',
            price: '1.95',
          },
        ]),
      )

      it('should save an entity to store (and generate an id)', function (done) {
        var foo = si.make('foo')
        foo.p1 = 'v1'
        foo.p2 = 'v2'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(foo1.id, null)

          foo1.load$(
            foo1.id,
            verify(done, function (foo2) {
              NodeAssert.notEqual(foo2, null)
              NodeAssert.equal(foo2.id, foo1.id)
              NodeAssert.equal(foo2.p1, 'v1')
              NodeAssert.equal(foo2.p2, 'v2')
            }),
          )
        })
      })

      it('should save an entity to store (with provided id)', function (done) {
        var foo = si.make('foo')
        foo.id$ = 'existing'
        foo.p1 = 'v1'
        foo.p2 = 'v2'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(foo1.id, null)
          NodeAssert.equal(foo1.id, 'existing')

          foo1.load$(
            'existing',
            verify(done, function (foo2) {
              NodeAssert.notEqual(foo2, null)
              NodeAssert.equal(foo2.id, 'existing')
              NodeAssert.equal(foo2.p1, 'v1')
              NodeAssert.equal(foo2.p2, 'v2')
            }),
          )
        })
      })

      describe('when the id$ arg passed to #save$ is undefined', function () {
        it('should generate a new id and save the entity', function (done) {
          si.make('foo')
            .data$({ p1: 'v1', p2: 'v2' })
            .save$({ id$: undefined }, function (err, foo1) {
              if (err) {
                return done(err)
              }

              NodeAssert.equal(typeof foo1.id, 'string')

              foo1.load$(
                foo1.id,
                verify(done, function (foo2) {
                  NodeAssert.notEqual(foo2, null)
                  NodeAssert.notEqual(foo2, undefined)

                  NodeAssert.equal(foo2.p1, 'v1')
                  NodeAssert.equal(foo2.p2, 'v2')
                }),
              )
            })
        })
      })

      describe('when the id$ arg passed to #save$ is null', function () {
        it('should generate a new id and save the entity', function (done) {
          si.make('foo')
            .data$({ p1: 'v1', p2: 'v2' })
            .save$({ id$: null }, function (err, foo1) {
              if (err) {
                return done(err)
              }

              NodeAssert.equal(typeof foo1.id, 'string')

              foo1.load$(
                foo1.id,
                verify(done, function (foo2) {
                  NodeAssert.notEqual(foo2, null)
                  NodeAssert.notEqual(foo2, undefined)

                  NodeAssert.equal(foo2.p1, 'v1')
                  NodeAssert.equal(foo2.p2, 'v2')
                }),
              )
            })
        })
      })

      it('should update an entity if id provided', function (done) {
        var foo = si.make('foo')
        foo.id = 'to-be-updated'
        foo.p1 = 'z1'
        foo.p2 = 'z2'
        foo.p3 = 'v3'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(foo1.id, null)
          NodeAssert.equal(foo1.id, 'to-be-updated')
          NodeAssert.equal(foo1.p1, 'z1')
          NodeAssert.equal(foo1.p2, 'z2')
          NodeAssert.equal(foo1.p3, 'v3')

          foo1.load$(
            'to-be-updated',
            verify(done, function (foo2) {
              NodeAssert.notEqual(foo2, null)
              NodeAssert.equal(foo2.id, 'to-be-updated')
              NodeAssert.equal(foo2.p1, 'z1')
              NodeAssert.equal(foo2.p2, 'z2')
              NodeAssert.equal(foo2.p3, 'v3')
            }),
          )
        })
      })

      it('should update an entity if id provided', function (done) {
        var product = si.make('products')
        product.id = 'product-to-be-updated'
        product.label = 'lorem ipsum'

        product.save$(function (err, out) {
          if (err) {
            return done(err)
          }

          NodeAssert.partialDeepStrictEqual(out, {
            id: 'product-to-be-updated',
            price: '1.95',
            label: 'lorem ipsum',
          })

          return out.load$(
            'product-to-be-updated',
            verify(done, function (out) {
              NodeAssert.partialDeepStrictEqual(out, {
                id: 'product-to-be-updated',
                price: '1.95',
                label: 'lorem ipsum',
              })
            }),
          )
        })
      })

      describe('when the provided id is null', function () {
        it('should generate a new id and save the entity', function (done) {
          si.make('foo')
            .data$({ id: null, p1: 'v1', p2: 'v2' })
            .save$(function (err, foo1) {
              if (err) {
                return done(err)
              }

              NodeAssert.equal(typeof foo1.id, 'string')

              foo1.load$(
                foo1.id,
                verify(done, function (foo2) {
                  NodeAssert.notEqual(foo2, null)
                  NodeAssert.notEqual(foo2, undefined)

                  NodeAssert.equal(foo2.p1, 'v1')
                  NodeAssert.equal(foo2.p2, 'v2')
                }),
              )
            })
        })
      })

      describe('when the provided id is undefined', function () {
        it('should generate a new id and save the entity', function (done) {
          si.make('foo')
            .data$({ id: undefined, p1: 'v1', p2: 'v2' })
            .save$(function (err, foo1) {
              if (err) {
                return done(err)
              }

              NodeAssert.equal(typeof foo1.id, 'string')

              foo1.load$(
                foo1.id,
                verify(done, function (foo2) {
                  NodeAssert.notEqual(foo2, null)
                  NodeAssert.notEqual(foo2, undefined)

                  NodeAssert.equal(foo2.p1, 'v1')
                  NodeAssert.equal(foo2.p2, 'v2')
                }),
              )
            })
        })
      })

      it("should save an entity if id provided but original doesn't exist", function (done) {
        var foo = si.make('foo')
        foo.id = 'will-be-inserted'
        foo.p1 = 'z1'
        foo.p2 = 'z2'
        foo.p3 = 'z3'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(foo1.id, null)
          NodeAssert.equal(foo1.id, 'will-be-inserted')
          NodeAssert.equal(foo1.p1, 'z1')
          NodeAssert.equal(foo1.p2, 'z2')
          NodeAssert.equal(foo1.p3, 'z3')

          foo1.load$(
            'will-be-inserted',
            verify(done, function (foo2) {
              NodeAssert.notEqual(foo2, null)
              NodeAssert.equal(foo2.id, 'will-be-inserted')
              NodeAssert.equal(foo2.p1, 'z1')
              NodeAssert.equal(foo2.p2, 'z2')
              NodeAssert.equal(foo2.p3, 'z3')
            }),
          )
        })
      })

      it('should support different attribute types', function (done) {
        var bar = si.make(bartemplate)
        var mark = (bar.mark = Math.random().toString())

        bar.save$(function (err, bar) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(bar, null)
          NodeAssert.notEqual(bar.id, null)
          barverify(bar)
          NodeAssert.equal(bar.mark, mark)

          bar.load$(
            bar.id,
            verify(done, function (bar1) {
              NodeAssert.notEqual(bar1, null)
              NodeAssert.equal(bar1.id, bar.id)
              barverify(bar1)
              NodeAssert.equal(bar1.mark, mark)
            }),
          )
        })
      })

      it('should allow dublicate attributes', function (done) {
        var foo = si.make('foo')
        foo.p2 = 'v2'

        foo.save$(function (err, foo1) {
          NodeAssert.equal(err, null)
          NodeAssert.notEqual(foo1.id, null)
          NodeAssert.equal(foo1.p2, 'v2')

          foo.load$(
            foo1.id,
            verify(done, function (foo2) {
              NodeAssert.notEqual(foo2, null)
              NodeAssert.equal(foo2.id, foo1.id)
              NodeAssert.equal(foo2.p2, 'v2')
              NodeAssert.ok(!foo2.p1)
              NodeAssert.ok(!foo2.p3)
            }),
          )
        })
      })

      it('should not save modifications to entity after save completes', function (done) {
        var foo = si.make('foo')
        foo.int_arr = [37]
        foo.save$(
          verify(done, function (foo1) {
            NodeAssert.deepEqual(foo1.int_arr, [37])
            // now that foo is in the database, modify the original data
            foo.int_arr.push(43)
            NodeAssert.deepEqual(foo1.int_arr, [37])
          }),
        )
      })

      it('should not backport modification to saved entity to the original one', function (done) {
        var foo = si.make('foo')
        foo.int_arr = [37]
        foo.save$(
          verify(done, function (foo1) {
            NodeAssert.deepEqual(foo1.int_arr, [37])
            // now that foo is in the database, modify the original data
            foo1.int_arr.push(43)
            NodeAssert.deepEqual(foo.int_arr, [37])
          }),
        )
      })

      it('should clear an attribute if = null', function (done) {
        var foo = si.make('foo')
        foo.p1 = 'v1'
        foo.p2 = 'v2'

        foo.save$(function (err, foo1) {
          if (err) {
            return done(err)
          }

          foo1.p1 = null

          // NOTE: undefined has no effect
          foo1.p2 = undefined

          foo1.save$(function (err, foo2) {
            if (err) {
              return done(err)
            }

            NodeAssert.equal(foo2.p1, null)
            NodeAssert.equal(foo2.p2, 'v2')

            foo.load$(
              foo1.id,
              verify(done, function (foo3) {
                NodeAssert.ok(foo3 instanceof Object)
                NodeAssert.equal(foo3.p1, null)
                NodeAssert.equal(foo3.p2, 'v2')
              }),
            )
          })
        })
      })
    })

    describe('List', function () {
      before(clearDb(si))
      before(
        createEntities(si, 'foo', [
          {
            id$: 'foo1',
            p1: 'v1',
          },
          {
            id$: 'foo2',
            p1: 'v2',
            p2: 'z2',
          },
        ]),
      )
      before(createEntities(si, 'bar', [bartemplate]))

      it('should load all elements if no params', function (done) {
        var bar = si.make('zen', 'moon', 'bar')
        bar.list$(
          {},
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            barverify(res[0])
          }),
        )
      })

      it('should load all elements if no params 2', function (done) {
        var foo = si.make('foo')
        foo.list$(
          {},
          verify(done, function (res) {
            NodeAssert.equal(res.length, 2)
          }),
        )
      })

      it('should load all elements if no query provided', function (done) {
        var foo = si.make('foo')
        foo.list$(
          verify(done, function (res) {
            NodeAssert.equal(res.length, 2)
          }),
        )
      })

      it('should list entities by id', function (done) {
        var foo = si.make('foo')
        foo.list$(
          { id: 'foo1' },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].p1, 'v1')
            NodeAssert.ok(!res[0].p2)
            NodeAssert.ok(!res[0].p3)
          }),
        )
      })

      it('should list entities by integer property', function (done) {
        var bar = si.make('zen', 'moon', 'bar')
        bar.list$(
          { int: bartemplate.int },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            barverify(res[0])
          }),
        )
      })

      it('should list entities by string property', function (done) {
        var foo = si.make('foo')
        foo.list$(
          { p2: 'z2' },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].p1, 'v2')
            NodeAssert.equal(res[0].p2, 'z2')
          }),
        )
      })

      it('should list entities by two properties', function (done) {
        var foo = si.make('foo')
        foo.list$(
          { p2: 'z2', p1: 'v2' },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].p1, 'v2')
            NodeAssert.equal(res[0].p2, 'z2')
          }),
        )
      })

      it('should support opaque ids (array)', function (done) {
        var foo = si.make('foo')
        foo.list$(
          ['foo1', 'foo2'],
          verify(done, function (res) {
            NodeAssert.equal(res.length, 2)

            // Order is not guaranteed.
            if ('v2' === res[0].p1) {
              let res0 = res[0]
              res[0] = res[1]
              res[1] = res0
            }

            NodeAssert.equal(res[0].p1, 'v1')
            NodeAssert.ok(!res[0].p2)
            NodeAssert.ok(!res[0].p3)
            NodeAssert.equal(res[1].p1, 'v2')
            NodeAssert.equal(res[1].p2, 'z2')
            // p3 was never set. A SQL store replies null for the empty
            // column, a document store has no field: both are correct.
            NodeAssert.ok(null == res[1].p3)
          }),
        )
      })

      it('should support opaque ids (single id)', function (done) {
        var foo = si.make('foo')
        foo.list$(
          ['foo2'],
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].p1, 'v2')
            NodeAssert.equal(res[0].p2, 'z2')
            // p3 was never set. A SQL store replies null for the empty
            // column, a document store has no field: both are correct.
            NodeAssert.ok(null == res[0].p3)
          }),
        )
      })

      it('should support opaque ids (string)', function (done) {
        var foo = si.make('foo')
        foo.list$(
          'foo2',
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].p1, 'v2')
            NodeAssert.equal(res[0].p2, 'z2')
            // p3 was never set. A SQL store replies null for the empty
            // column, a document store has no field: both are correct.
            NodeAssert.ok(null == res[0].p3)
          }),
        )
      })

      it('should filter with AND', function (done) {
        var foo = si.make('foo')
        foo.list$(
          { p2: 'z2', p1: 'v1' },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 0)
          }),
        )
      })

      it('should not mix attributes from entity to query for filtering', function (done) {
        var foo = si.make('foo')
        foo.p1 = 'v1'
        foo.list$(
          { p2: 'z2' },
          verify(done, function (res) {
            NodeAssert.equal(res.length, 1)
            NodeAssert.equal(res[0].id, 'foo2')
            NodeAssert.equal(res[0].p1, 'v2')
            NodeAssert.equal(res[0].p2, 'z2')
          }),
        )
      })
    })

    describe('Remove', function () {
      beforeEach(clearDb(si))
      beforeEach(
        createEntities(si, 'foo', [
          {
            id$: 'foo1',
            p1: 'v1',
          },
          {
            id$: 'foo2',
            p1: 'v2',
            p2: 'z2',
          },
        ]),
      )
      beforeEach(createEntities(si, 'bar', [bartemplate]))

      it('should delete only an entity', function (done) {
        var foo = si.make('foo')
        foo.remove$('foo1', function (err, res) {
          NodeAssert.equal(err, null)

          foo.list$(
            {},
            verify(done, function (res) {
              NodeAssert.equal(res.length, 1)
            }),
          )
        })
      })

      it('should delete all entities if all$ = true', function (done) {
        var foo = si.make('foo')
        foo.remove$({ all$: true }, function (err, res) {
          NodeAssert.equal(err, null)
          NodeAssert.ok(!res)

          foo.list$(
            {},
            verify(done, function (res) {
              NodeAssert.equal(res.length, 0)
            }),
          )
        })
      })

      it('should delete an entity by property', function (done) {
        var foo = si.make('foo')
        foo.remove$({ p1: 'v1' }, function (err, res) {
          NodeAssert.equal(err, null)

          foo.list$(
            {},
            verify(done, function (res) {
              NodeAssert.equal(res.length, 1)
              NodeAssert.equal(res[0].p1, 'v2')
            }),
          )
        })
      })

      it('should delete entities filtered by AND', function (done) {
        var foo = si.make('foo')
        foo.remove$({ p1: 'v1', p2: 'z2' }, function (err) {
          NodeAssert.equal(err, null)

          foo.list$(
            {},
            verify(done, function (res) {
              NodeAssert.equal(res.length, 2)
            }),
          )
        })
      })

      it('should return deleted entity if load$: true', function (done) {
        var foo = si.make('foo')
        foo.remove$(
          { p1: 'v2', load$: true },
          verify(done, function (res) {
            NodeAssert.ok(res)
            NodeAssert.equal(res.p1, 'v2')
            NodeAssert.equal(res.p2, 'z2')
          }),
        )
      })

      it('should never return deleted entities if all$: true', function (done) {
        var foo = si.make('foo')
        foo.remove$(
          { all$: true, load$: true },
          verify(done, function (res) {
            NodeAssert.ok(!res)
          }),
        )
      })

      it('should not delete current ent (only uses query)', function (done) {
        var foo = si.make('foo')
        foo.id = 'foo2'
        foo.remove$({ p1: 'v1' }, function (err) {
          if (err) {
            return done(err)
          }

          foo.list$(
            verify(done, function (res) {
              NodeAssert.equal(res.length, 1)
              NodeAssert.equal(res[0].id, 'foo2')
            }),
          )
        })
      })

      it('should delete current entity if no query present', function (done) {
        var foo = si.make$('foo')
        foo.load$('foo2', function (err, foo2) {
          if (err) {
            return done(err)
          }
          foo2.remove$(function (err) {
            if (err) {
              return done(err)
            }
            foo.list$(
              {},
              verify(done, function (res) {
                NodeAssert.equal(res.length, 1)
                NodeAssert.equal(res[0].id, 'foo1')
              }),
            )
          })
        })
      })
    })

    describe('Native', function () {
      it('should prived direct access to the driver', function (done) {
        var foo = si.make('foo')
        foo.native$(
          verify(done, function (driver) {
            NodeAssert.ok(driver)

            // A store may hand out a client checked out of its pool, as
            // @seneca/postgres-store does. Return it, or closing the store
            // waits for it forever.
            if ('function' === typeof driver.release) {
              driver.release()
            }
          }),
        )
      })
    })
  })

  return script
}

function sorttest(settings) {
  var si = settings.seneca
  var script = make_script(settings)

  var describe = script.describe
  var it = make_it(script)
  var beforeEach = script.beforeEach

  describe('Sorting', function () {
    beforeEach(clearDb(si))
    beforeEach(
      createEntities(si, 'foo', [
        { p1: 'v1', p2: 'v1' },
        // make sure this is not in alphabetical order,
        // otherwise insertion order will be similar to the order we use for tests
        // possibly leading to false positives
        { p1: 'v2', p2: 'v3' },
        { p1: 'v3', p2: 'v2' },
      ]),
    )

    describe('Load', function () {
      it('should support ascending order', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v1')
          }),
        )
      })

      it('should support descending order', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { sort$: { p1: -1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v3')
          }),
        )
      })
    })

    describe('List', function () {
      it('should support ascending order', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 3)
            NodeAssert.equal(lst[0].p1, 'v1')
            NodeAssert.equal(lst[1].p1, 'v2')
            NodeAssert.equal(lst[2].p1, 'v3')
          }),
        )
      })

      it('should support descending order', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { sort$: { p1: -1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 3)
            NodeAssert.equal(lst[0].p1, 'v3')
            NodeAssert.equal(lst[1].p1, 'v2')
            NodeAssert.equal(lst[2].p1, 'v1')
          }),
        )
      })
    })

    describe('Remove', function () {
      it('should support ascending order', function (done) {
        var cl = si.make('foo')
        cl.remove$({ sort$: { p1: 1 } }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 2)
              NodeAssert.equal(lst[0].p1, 'v2')
              NodeAssert.equal(lst[1].p1, 'v3')
            }),
          )
        })
      })

      it('should support descending order', function (done) {
        var cl = si.make('foo')
        cl.remove$({ sort$: { p1: -1 } }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 2)
              NodeAssert.equal(lst[0].p1, 'v1')
              NodeAssert.equal(lst[1].p1, 'v2')
            }),
          )
        })
      })
    })
  })

  return script
}

function limitstest(settings) {
  var si = settings.seneca
  var script = make_script(settings)

  var describe = script.describe
  var it = make_it(script)
  var beforeEach = script.beforeEach

  describe('Limits', function () {
    beforeEach(clearDb(si))
    beforeEach(
      createEntities(si, 'foo', [
        { p1: 'v1' },
        // make sure this is not in alphabetical order,
        // otherwise insertion order will be similar to the order we use for tests
        // possibly leading to false positives
        { p1: 'v3' },
        { p1: 'v2' },
      ]),
    )

    it('check setup correctly', function (done) {
      var cl = si.make('foo')
      cl.list$(
        {},
        verify(done, function (lst) {
          NodeAssert.equal(lst.length, 3)
        }),
      )
    })

    describe('Load', function () {
      it('should support skip and sort', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { skip$: 1, sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v2')
          }),
        )
      })

      it('should return empty array when skipping all the records', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { skip$: 3 },
          verify(done, function (foo) {
            NodeAssert.ok(!foo)
          }),
        )
      })

      it('should not be influenced by limit', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { limit$: 2, sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v1')
          }),
        )
      })

      it('should ignore skip < 0', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { skip$: -1, sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v1')
          }),
        )
      })

      it('should ignore limit < 0', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { limit$: -1, sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v1')
          }),
        )
      })

      it('should ignore invalid qualifier values', function (done) {
        var cl = si.make('foo')
        cl.load$(
          { limit$: 'A', skip$: 'B', sort$: { p1: 1 } },
          verify(done, function (foo) {
            NodeAssert.ok(foo)
            NodeAssert.equal(foo.p1, 'v1')
          }),
        )
      })
    })

    describe('List', function () {
      it('should support limit, skip and sort', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { limit$: 1, skip$: 1, sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 1)
            NodeAssert.equal(lst[0].p1, 'v2')
          }),
        )
      })

      it('should return empty array when skipping all the records', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { limit$: 2, skip$: 3 },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 0)
          }),
        )
      })

      it('should return correct number of records if limit is too high', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { limit$: 5, skip$: 2, sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 1)
            NodeAssert.equal(lst[0].p1, 'v3')
          }),
        )
      })

      it('should ignore skip < 0', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { skip$: -1, sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 3)
            NodeAssert.equal(lst[0].p1, 'v1')
            NodeAssert.equal(lst[1].p1, 'v2')
            NodeAssert.equal(lst[2].p1, 'v3')
          }),
        )
      })

      it('should ignore limit < 0', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { limit$: -1, sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 3)
            NodeAssert.equal(lst[0].p1, 'v1')
            NodeAssert.equal(lst[1].p1, 'v2')
            NodeAssert.equal(lst[2].p1, 'v3')
          }),
        )
      })

      it('should ignore invalid qualifier values', function (done) {
        var cl = si.make('foo')
        cl.list$(
          { limit$: 'A', skip$: 'B', sort$: { p1: 1 } },
          verify(done, function (lst) {
            NodeAssert.equal(lst.length, 3)
            NodeAssert.equal(lst[0].p1, 'v1')
            NodeAssert.equal(lst[1].p1, 'v2')
            NodeAssert.equal(lst[2].p1, 'v3')
          }),
        )
      })
    })

    describe('Remove', function () {
      it('should support limit, skip and sort', function (done) {
        var cl = si.make('foo')
        cl.remove$({ limit$: 1, skip$: 1, sort$: { p1: 1 } }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 2)
              NodeAssert.equal(lst[0].p1, 'v1')
              NodeAssert.equal(lst[1].p1, 'v3')
            }),
          )
        })
      })

      it('should not be impacted by limit > 1', function (done) {
        var cl = si.make('foo')
        cl.remove$({ limit$: 2, sort$: { p1: 1 } }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 2)
              NodeAssert.equal(lst[0].p1, 'v2')
              NodeAssert.equal(lst[1].p1, 'v3')
            }),
          )
        })
      })

      it('should work with all$: true', function (done) {
        var cl = si.make('foo')
        cl.remove$(
          { all$: true, limit$: 2, skip$: 1, sort$: { p1: 1 } },
          function (err) {
            if (err) {
              return done(err)
            }

            cl.list$(
              { sort$: { p1: 1 } },
              verify(done, function (lst) {
                NodeAssert.equal(lst.length, 1)
                NodeAssert.equal(lst[0].p1, 'v1')
              }),
            )
          },
        )
      })

      it('should not delete anyithing when skipping all the records', function (done) {
        var cl = si.make('foo')
        cl.remove$({ all$: true, limit$: 2, skip$: 3 }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 3)
            }),
          )
        })
      })

      it('should delete correct number of records if limit is too high', function (done) {
        var cl = si.make('foo')
        cl.remove$(
          { all$: true, limit$: 5, skip$: 2, sort$: { p1: 1 } },
          function (err) {
            if (err) {
              return done(err)
            }

            cl.list$(
              { sort$: { p1: 1 } },
              verify(done, function (lst) {
                NodeAssert.equal(lst.length, 2)
                NodeAssert.equal(lst[0].p1, 'v1')
                NodeAssert.equal(lst[1].p1, 'v2')
              }),
            )
          },
        )
      })

      it('should ignore skip < 0', function (done) {
        var cl = si.make('foo')
        cl.remove$({ skip$: -1, sort$: { p1: 1 } }, function (err) {
          if (err) {
            return done(err)
          }

          cl.list$(
            { sort$: { p1: 1 } },
            verify(done, function (lst) {
              NodeAssert.equal(lst.length, 2)
              NodeAssert.equal(lst[0].p1, 'v2')
              NodeAssert.equal(lst[1].p1, 'v3')
            }),
          )
        })
      })

      it('should ignore limit < 0', function (done) {
        var cl = si.make('foo')
        cl.remove$(
          { all$: true, limit$: -1, sort$: { p1: 1 } },
          function (err) {
            if (err) {
              return done(err)
            }

            cl.list$(
              { sort$: { p1: 1 } },
              verify(done, function (lst) {
                NodeAssert.equal(lst.length, 0)
              }),
            )
          },
        )
      })

      it('should ignore invalid qualifier values', function (done) {
        var cl = si.make('foo')
        cl.remove$(
          { limit$: 'A', skip$: 'B', sort$: { p1: 1 } },
          function (err) {
            if (err) {
              return done(err)
            }

            cl.list$(
              { sort$: { p1: 1 } },
              verify(done, function (lst) {
                NodeAssert.equal(lst.length, 2)
                NodeAssert.equal(lst[0].p1, 'v2')
                NodeAssert.equal(lst[1].p1, 'v3')
              }),
            )
          },
        )
      })
    })
  })

  return script
}

function upserttest(settings) {
  NodeAssert.ok('seneca' in settings, 'settings.seneca')
  const si = settings.seneca

  const script = make_script(settings)
  const { describe, beforeEach, afterEach } = script
  const it = make_it(script)

  describe('Upserts', () => {
    beforeEach(() => si.ready())

    beforeEach(clearDb(si))

    afterEach(clearDb(si))

    describe('matches on 1 upsert$ field', () => {
      let id_of_richard

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('players')
              .data$({ username: 'richard', points: 0 })
              .save$((err, user) => {
                if (err) {
                  return fin(err)
                }

                id_of_richard = user.id

                return fin()
              })
          }),
      )

      let id_of_bob

      beforeEach(
        (fin) =>
          new Promise((fin) => {
            si.make('players')
              .data$({ username: 'bob', points: 0 })
              .save$((err, user) => {
                if (err) {
                  return fin(err)
                }

                id_of_bob = user.id

                return fin()
              })
          }),
      )

      it('updates the entity', (fin) => {
        si.test(fin)

        si.make('players')
          .data$({ username: 'richard', points: 9999 })
          .save$({ upsert$: ['username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('players').list$({}, (err, players) => {
              if (err) {
                return fin(err)
              }

              players = sortBy(players, (x) => x.points)

              NodeAssert.equal(players.length, 2)

              NodeAssert.partialDeepStrictEqual(players[0], {
                id: id_of_bob,
                username: 'bob',
                points: 0,
              })

              NodeAssert.partialDeepStrictEqual(players[1], {
                id: id_of_richard,
                username: 'richard',
                points: 9999,
              })

              return fin()
            })
          })
      })

      it("shouldn't mutate the original entity after save completes", (fin) => {
        si.test(fin)

        const player = si
          .make('players')
          .data$({ username: 'richard', points_history: [37] })

        player.save$(
          { upsert$: ['username'] },
          verify(fin, function (out) {
            NodeAssert.deepEqual(out.id, id_of_richard)
            NodeAssert.deepEqual(out.points_history, [37])

            // Now that the player is in the database, we modify
            // the original data.
            //
            out.points_history.push(43)

            NodeAssert.deepEqual(player.points_history, [37])
          }),
        )
      })
    })

    describe('matches on 1 upsert$ field, some data$ fields missing', () => {
      let id_of_richard

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('racers')
              .data$({
                username: 'richard',
                points: 37,
                favorite_car: 'land rover',
              })
              .save$((err, racer) => {
                if (err) {
                  return fin(err)
                }

                try {
                  id_of_richard = racer.id

                  return fin()
                } catch (err) {
                  return fin(err)
                }
              })
          }),
      )

      let id_of_bob

      beforeEach(
        (fin) =>
          new Promise((fin) => {
            si.make('racers')
              .data$({
                username: 'bob',
                points: 20,
                favorite_car: 'peugeot 307',
              })
              .save$((err, racer) => {
                if (err) {
                  return fin(err)
                }

                try {
                  id_of_bob = racer.id

                  return fin()
                } catch (err) {
                  return fin(err)
                }
              })
          }),
      )

      it('retains the entity fields missing from data$', (fin) => {
        si.test(fin)

        si.make('racers')
          .data$({ username: 'richard', favorite_car: 'bmw m3 e46' })
          .save$({ upsert$: ['username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('racers').list$({}, (err, racers) => {
              if (err) {
                return fin(err)
              }

              racers = sortBy(racers, (x) => x.points)

              NodeAssert.equal(racers.length, 2)

              NodeAssert.partialDeepStrictEqual(racers[0], {
                id: id_of_bob,
                username: 'bob',
                points: 20,
                favorite_car: 'peugeot 307',
              })

              NodeAssert.partialDeepStrictEqual(racers[1], {
                id: id_of_richard,
                username: 'richard',
                points: 37,
                favorite_car: 'bmw m3 e46',
              })

              return fin()
            })
          })
      })
    })

    describe('matches on 1 upsert$ field, save$ includes id$ the field', () => {
      beforeEach(clearDb(si))

      let target_user_id

      beforeEach(
        () =>
          new Promise((resolve, reject) => {
            si.make('users')
              .data$({ email: 'elvis@no1.com', username: 'elvispresley' })
              .save$((err, user) => {
                if (err) {
                  return reject(err)
                }

                NodeAssert.ok(user, 'user')
                target_user_id = user.id

                return resolve()
              })
          }),
      )

      beforeEach(
        () =>
          new Promise((resolve, reject) => {
            // Do a fresh fetch from the db.
            //
            si.make('users').load$(target_user_id, (err, user) => {
              if (err) {
                return reject(err)
              }

              NodeAssert.ok(user, 'user')

              return resolve()
            })
          }),
      )

      it('updates the fields and ignores the id$ qualifier', (fin) => {
        si.test(fin)

        const new_id = 'bbbba6f73a861890cc1f4e23'

        si.make('users')
          .data$({ email: 'elvis@no1.com', username: 'theking' })
          .save$({ id$: new_id, upsert$: ['email'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').list$({}, (err, users) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.equal(users.length, 1)

              NodeAssert.partialDeepStrictEqual(users[0], {
                email: 'elvis@no1.com',
                username: 'theking',
              })

              NodeAssert.notDeepEqual(users[0].id, new_id)

              return fin()
            })
          })
      })
    })

    describe('matches on 2 upsert$ fields', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('customers')
              .data$({
                first_name: 'richard',
                last_name: 'gear',
                credits: 0,
              })
              .save$(fin)
          }),
      )

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('customers')
              .data$({
                first_name: 'richard',
                last_name: 'sinatra',
                credits: 0,
              })
              .save$(fin)
          }),
      )

      it('updates the entity', (fin) => {
        si.test(fin)

        si.make('customers')
          .data$({
            first_name: 'richard',
            last_name: 'gear',
            credits: 1234,
          })
          .save$({ upsert$: ['first_name', 'last_name'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('customers').list$({}, (err, customers) => {
              if (err) {
                return fin(err)
              }

              customers = sortBy(customers, (x) => x.credits)

              NodeAssert.equal(customers.length, 2)

              NodeAssert.partialDeepStrictEqual(customers[0], {
                first_name: 'richard',
                last_name: 'sinatra',
                credits: 0,
              })

              NodeAssert.partialDeepStrictEqual(customers[1], {
                first_name: 'richard',
                last_name: 'gear',
                credits: 1234,
              })

              return fin()
            })
          })
      })
    })

    describe('no match, 1 upsert$ field', () => {
      let id_of_macchiato

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({
                label: 'a macchiato espressionado',
                price: '3.40',
              })
              .save$((err, product) => {
                if (err) {
                  return fin(err)
                }

                try {
                  id_of_macchiato = product.id

                  return fin()
                } catch (err) {
                  return fin(err)
                }
              })
          }),
      )

      it('creates a new entity', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({ label: 'b toothbrush', price: '3.40' })
          .save$({ upsert$: ['label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.label)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                id: id_of_macchiato,
                label: 'a macchiato espressionado',
                price: '3.40',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'b toothbrush',
                price: '3.40',
              })

              NodeAssert.notDeepEqual(products[1].id, id_of_macchiato)

              return fin()
            })
          })
      })
    })

    describe('no match, 1 upsert$ field, save$ includes the id$ field', () => {
      it('creates a new entity with the given id', (fin) => {
        si.test(fin)

        const new_id = '6095a6f73a861890cc1f4e23'

        si.make('users')
          .data$({
            email: 'frank.sinatra@gmail.com',
            username: 'ididitmyway',
          })
          .save$({ id$: new_id, upsert$: ['email'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').list$({}, (err, users) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.equal(users.length, 1)

              const user = users[0]

              NodeAssert.deepEqual(user.id, new_id)

              return fin()
            })
          })
      })
    })

    describe('no match, 2 upsert$ fields', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('customers')
              .data$({
                first_name: 'frank',
                last_name: 'sinatra',
                credits: 5,
              })
              .save$(fin)
          }),
      )

      it('creates a new entity', (fin) => {
        si.test(fin)

        si.make('customers')
          .data$({ first_name: 'frank', last_name: 'nixon', credits: 7 })
          .save$({ upsert$: ['first_name', 'last_name'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('customers').list$({}, (err, customers) => {
              if (err) {
                return fin(err)
              }

              customers = sortBy(customers, (x) => x.credits)

              NodeAssert.equal(customers.length, 2)

              NodeAssert.partialDeepStrictEqual(customers[0], {
                first_name: 'frank',
                last_name: 'sinatra',
                credits: 5,
              })

              NodeAssert.partialDeepStrictEqual(customers[1], {
                first_name: 'frank',
                last_name: 'nixon',
                credits: 7,
              })

              return fin()
            })
          })
      })
    })

    describe('bombarding the store with near-parallel upserts', () => {
      //
      // NOTE: WARNING: Chances are, in order to pass this test, you
      // need to create a unique index on the users.email column/field,
      // - whether you are testing a plugin meant for a SQL or a NoSQL
      // database/store.
      //
      // That's due to the way how upserts are normally implemented in
      // databases.
      //
      // For example, in case of MongoDb, in order for the database to
      // be able to avert race conditions, a field you upsert on must
      // have a unique index created on it. Without the index, your
      // upserts will not be atomic, and as a result your plugin will
      // fail the race condition tests.
      //
      // It is a case of a leaky abstraction that test suites of client
      // store plugins must "know" what collection and what field is
      // being used in a race condition test in seneca-store-test. We
      // may want to come up with a better alternative in the future.
      //
      it('has no race condition - creates a single new entity', (fin) => {
        si.test(fin)

        const user_entity = si.entity('users')

        const upsertUser = (cb) =>
          user_entity
            .data$({
              username: 'jimihendrix',
              email: 'jimi@experience.com',
            })
            .save$({ upsert$: ['email'] }, cb)

        Async.parallel([upsertUser, upsertUser, upsertUser], (err) => {
          if (err) {
            return fin(err)
          }

          user_entity.list$((err, users) => {
            if (err) {
              return fin(err)
            }

            NodeAssert.equal(users.length, 1)

            NodeAssert.partialDeepStrictEqual(users[0], {
              username: 'jimihendrix',
              email: 'jimi@experience.com',
            })

            return fin()
          })
        })

        return
      })
    })

    describe('entity matches on a private field', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({
                label: 'toothbrush',
                price: '3.95',
                psst$: 'private',
              })
              .save$(fin)
          }),
      )

      it('creates a new entity', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({
            label: 'a new toothbrush',
            price: '5.95',
            psst$: 'private',
          })
          .save$({ upsert$: ['psst$'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.label)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: 'a new toothbrush',
                price: '5.95',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'toothbrush',
                price: '3.95',
              })

              return fin()
            })
          })
      })
    })

    describe('entity matches on a private and a public field', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({
                label: 'toothbrush',
                price: '3.95',
                psst$: 'private',
              })
              .save$(fin)
          }),
      )

      it('matches by the public field and updates the entity', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({
            label: 'toothbrush',
            price: '5.95',
            psst$: 'private',
          })
          .save$({ upsert$: ['psst$', 'label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.equal(products.length, 1)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: 'toothbrush',
                price: '5.95',
              })

              return fin()
            })
          })
      })
    })

    describe('empty upsert$ array', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({ label: 'toothbrush', price: '3.95' })
              .save$(fin)
          }),
      )

      it('creates a new document', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({ label: 'banana', price: '3.95' })
          .save$({ upsert$: [] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.label)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: 'banana',
                price: '3.95',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'toothbrush',
                price: '3.95',
              })

              return fin()
            })
          })
      })
    })

    describe('entity matches on a field with the `undefined` value', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({ label: undefined, price: '3.95' })
              .save$(fin)
          }),
      )

      it('creates a new document', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({ label: undefined, price: '5.95' })
          .save$({ upsert$: ['label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.price)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                // NOTE: Seneca is stripping out fields
                // with a value of `undefined` in a document.
                //
                // label: undefined,

                price: '3.95',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                // NOTE: Seneca is stripping out fields
                // with a value of `undefined` in a document.
                //
                // label: undefined,

                price: '5.95',
              })

              return fin()
            })
          })
      })
    })

    describe('some upsert$ fields are blank in existing entities', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products').data$({ price: '3.40', label: null }).save$(fin)
          }),
      )

      it('creates a new entity', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({ price: '3.40', label: 'a toothbrush' })
          .save$({ upsert$: ['price', 'label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.label || '')

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: null,
                price: '3.40',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'a toothbrush',
                price: '3.40',
              })

              return fin()
            })
          })
      })
    })

    describe('fields in upsert$ are not present in the data$ object', () => {
      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({ label: 'a toothbrush', price: '3.40' })
              .save$(fin)
          }),
      )

      it('creates a new entity because it can never match', (fin) => {
        si.test(fin)

        si.make('products')
          .data$({ price: '2.95', label: null })
          .save$({ upsert$: ['label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.price)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: null,
                price: '2.95',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'a toothbrush',
                price: '3.40',
              })

              return fin()
            })
          })
      })
    })

    describe('upserting on the id field, match exists', () => {
      const id_of_richard = 'some_id'

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('players')
              .data$({
                id: id_of_richard,
                username: 'richard',
                points: 8000,
              })
              .save$(fin)
          }),
      )

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('players')
              .data$({ username: 'bob', points: 1000 })
              .save$(fin)
          }),
      )

      it('updates the matching entity', (fin) => {
        si.test(fin)

        si.make('players')
          .data$({ id: id_of_richard, username: 'richard', points: 9999 })
          .save$({ upsert$: ['id'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('players').list$({}, (err, players) => {
              if (err) {
                return fin(err)
              }

              players = sortBy(players, (x) => x.points)

              NodeAssert.equal(players.length, 2)

              NodeAssert.partialDeepStrictEqual(players[0], {
                username: 'bob',
                points: 1000,
              })

              NodeAssert.partialDeepStrictEqual(players[1], {
                id: id_of_richard,
                username: 'richard',
                points: 9999,
              })

              return fin()
            })
          })
      })

      it('works with load$ after the update', (fin) => {
        si.test(fin)

        si.make('players')
          .data$({ id: id_of_richard, username: 'richard', points: 9999 })
          .save$({ upsert$: ['id'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('players').load$(id_of_richard, (err, player) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.partialDeepStrictEqual(player, {
                id: id_of_richard,
                username: 'richard',
                points: 9999,
              })

              return fin()
            })
          })
      })
    })

    describe('upserting on the id field, no match', () => {
      const some_id = 'some_id'

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('users')
              .data$({ username: 'richard', email: 'rr@example.com' })
              .save$(fin)
          }),
      )

      it('creates a new document with that id', (fin) => {
        si.test(fin)

        si.make('users')
          .data$({
            id: some_id,
            username: 'jim',
            email: 'jhendrix@example.com',
          })
          .save$({ upsert$: ['id'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').list$({}, (err, users) => {
              if (err) {
                return fin(err)
              }

              users = sortBy(users, (x) => x.username)

              NodeAssert.equal(users.length, 2)

              NodeAssert.partialDeepStrictEqual(users[0], {
                id: some_id,
                username: 'jim',
                email: 'jhendrix@example.com',
              })

              NodeAssert.notDeepEqual(users[1].id, some_id)

              NodeAssert.partialDeepStrictEqual(users[1], {
                username: 'richard',
                email: 'rr@example.com',
              })

              return fin()
            })
          })
      })

      it('works with load$ after the creation', (fin) => {
        si.test(fin)

        si.make('users')
          .data$({
            id: some_id,
            username: 'jim',
            email: 'jhendrix@example.com',
          })
          .save$({ upsert$: ['id'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').load$(some_id, (err, user) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.partialDeepStrictEqual(user, {
                id: some_id,
                username: 'jim',
                email: 'jhendrix@example.com',
              })

              return fin()
            })
          })
      })
    })

    describe('upserting on the id and some field, match exists', () => {
      const id_of_richard = 'some_id'

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('players')
              .data$({
                id: id_of_richard,
                username: 'richard',
                points: 8000,
              })
              .save$(fin)
          }),
      )

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('players')
              .data$({ username: 'bob', points: 1000 })
              .save$(fin)
          }),
      )

      it('updates the matching entity', (fin) => {
        si.test(fin)

        si.make('players')
          .data$({ id: id_of_richard, username: 'richard', points: 9999 })
          .save$({ upsert$: ['id', 'username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('players').list$({}, (err, players) => {
              if (err) {
                return fin(err)
              }

              players = sortBy(players, (x) => x.points)

              NodeAssert.equal(players.length, 2)

              NodeAssert.partialDeepStrictEqual(players[0], {
                username: 'bob',
                points: 1000,
              })

              NodeAssert.partialDeepStrictEqual(players[1], {
                id: id_of_richard,
                username: 'richard',
                points: 9999,
              })

              return fin()
            })
          })
      })

      it('works with load$ after the update', (fin) => {
        si.test(fin)

        si.make('players')
          .data$({ id: id_of_richard, username: 'richard', points: 9999 })
          .save$({ upsert$: ['id', 'username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('players').load$(id_of_richard, (err, player) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.partialDeepStrictEqual(player, {
                id: id_of_richard,
                username: 'richard',
                points: 9999,
              })

              return fin()
            })
          })
      })
    })

    describe('upserting on the id and some field, match does not exist', () => {
      const some_id = 'some_id'

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('users')
              .data$({ username: 'richard', email: 'rr@example.com' })
              .save$(fin)
          }),
      )

      it('creates a new document with that id', (fin) => {
        si.test(fin)

        si.make('users')
          .data$({
            id: some_id,
            username: 'richard',
            email: 'rr@voxgig.com',
          })
          .save$({ upsert$: ['id', 'username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').list$({}, (err, users) => {
              if (err) {
                return fin(err)
              }

              users = sortBy(users, (x) => x.email)

              NodeAssert.equal(users.length, 2)

              NodeAssert.notDeepEqual(users[0].id, some_id)

              NodeAssert.partialDeepStrictEqual(users[0], {
                username: 'richard',
                email: 'rr@example.com',
              })

              NodeAssert.partialDeepStrictEqual(users[1], {
                id: some_id,
                username: 'richard',
                email: 'rr@voxgig.com',
              })

              return fin()
            })
          })
      })

      it('works with load$ after the creation', (fin) => {
        si.test(fin)

        si.make('users')
          .data$({
            id: some_id,
            username: 'richard',
            email: 'rr@voxgig.com',
          })
          .save$({ upsert$: ['id', 'username'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('users').load$(some_id, (err, user) => {
              if (err) {
                return fin(err)
              }

              NodeAssert.partialDeepStrictEqual(user, {
                id: some_id,
                username: 'richard',
                email: 'rr@voxgig.com',
              })

              return fin()
            })
          })
      })
    })

    describe('save$ invoked on a saved entity instance, match exists', () => {
      let existing_product

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({ label: 'a macchiato espressionado', price: '3.40' })
              .save$((err, new_product) => {
                if (err) {
                  return fin(err)
                }

                existing_product = new_product

                return fin()
              })
          }),
      )

      beforeEach(
        () =>
          new Promise((fin) => {
            si.make('products')
              .data$({ label: 'capuccino', price: '7.99' })
              .save$(fin)
          }),
      )

      it('completely ignores the upsert$ directive', (fin) => {
        si.test(fin)

        existing_product
          .data$({ label: 'a macchiato espressionado', price: '3.95' })
          .save$({ upsert$: ['label'] }, (err) => {
            if (err) {
              return fin(err)
            }

            si.make('products').list$({}, (err, products) => {
              if (err) {
                return fin(err)
              }

              products = sortBy(products, (x) => x.price)

              NodeAssert.equal(products.length, 2)

              NodeAssert.partialDeepStrictEqual(products[0], {
                label: 'a macchiato espressionado',
                price: '3.95',
              })

              NodeAssert.partialDeepStrictEqual(products[1], {
                label: 'capuccino',
                price: '7.99',
              })

              return fin()
            })
          })
      })
    })

    describe('happy path', () => {
      it('is happy', async (fin) => {
        const foo_ent = si.entity('foo')

        const f01c = await foo_ent.clone$()
        const f02c = await foo_ent.clone$()

        const f01 = await f01c.data$({ x: 1, y: 22 }).save$()
        const f02 = await f02c.data$({ x: 2, y: 33 }).save$()

        const f03 = await foo_ent
          .data$({ x: 1, y: 55 })
          .save$({ upsert$: ['x'] })

        const foos = sortBy(await foo_ent.list$(), (foo) => foo.x)

        NodeAssert.notDeepEqual(f01.id, f02.id)
        NodeAssert.deepEqual(f01.id, f03.id)

        NodeAssert.equal(foos.length, 2)

        NodeAssert.partialDeepStrictEqual(foos[0], { x: 1, y: 55 })
        NodeAssert.partialDeepStrictEqual(foos[1], { x: 2, y: 33 })

        return fin()
      })
    })
  })

  return script
}

function sqltest(settings) {
  var si = settings.seneca
  var script = make_script(settings)

  var describe = script.describe
  var before = script.before
  var it = make_it(script)

  var Product = si.make('products')

  describe('Sql support', function () {
    before(clearDb(si))

    before(
      createEntities(si, 'products', [
        { label: 'apple', price: 200 },
        { label: 'pear', price: 100 },
      ]),
    )

    it('should accept a string query', function (done) {
      Product.list$(
        { native$: 'SELECT * FROM products ORDER BY price' },
        verify(done, function (list) {
          NodeAssert.equal(list.length, 2)

          NodeAssert.equal(list[0].entity$, '-/-/products')
          NodeAssert.equal(list[0].label, 'pear')
          // A SQL store keeps products.price in a text or decimal column,
          // since basictest and upserttest save prices as strings such as
          // '1.95' and expect them back as strings. The numbers saved
          // above come back as strings too.
          NodeAssert.equal(list[0].price, '100')

          NodeAssert.equal(list[1].entity$, '-/-/products')
          NodeAssert.equal(list[1].label, 'apple')
          NodeAssert.equal(list[1].price, '200')
        }),
      )
    })

    it('should accept and array with query and parameters', function (done) {
      Product.list$(
        {
          native$: [
            'SELECT * FROM products WHERE price >= ? AND price <= ?',
            0,
            150,
          ],
        },
        verify(done, function (list) {
          NodeAssert.equal(list.length, 1)

          NodeAssert.equal(list[0].entity$, '-/-/products')
          NodeAssert.equal(list[0].label, 'pear')
          // A string, as in the test above.
          NodeAssert.equal(list[0].price, '100')
        }),
      )
    })
  })

  return script
}

module.exports = {
  basictest: basictest,
  mergetest: mergetest,
  sorttest: sorttest,
  limitstest: limitstest,
  upserttest: upserttest,
  sqltest: sqltest,
  extended: ExtendedTests,
  verify: verify,

  test: {
    init: (lab, opts) => {
      opts.ent0 = opts.ent0 || 'test0'

      // NOTE: pass require to Seneca instance
      lab.describe('store-init', () => {
        lab.it('load-store-plugin', async () => {
          NodeAssert.equal(typeof opts.name, 'string')

          let seneca = opts.seneca
          seneca.use('..', opts.options)
          await seneca.ready()

          NodeAssert.equal(seneca.has_plugin(opts.name), true, 'has_plugin')
        })

        lab.it('clear-data', async () => {
          let seneca = opts.seneca

          let ent0 = seneca.entity(opts.ent0)
          await ent0.remove$({ all$: true })

          let list = await ent0.list$()
          NodeAssert.equal(list.length, 0, 'empty-list')
        })
      })
    },

    keyvalue: (lab, opts) => {
      lab.describe('store-keyvalue', () => {
        lab.it('save-load-auto-id', async () => {
          let seneca = opts.seneca
          let ent0 = seneca.entity(opts.ent0)

          // load non-existent
          let n0 = await ent0.make$().load$('not-an-id')
          NodeAssert.ok(null == n0, 'not-exists')

          // basic save and load for single entity
          let a0 = await ent0.make$({ a: 0 }).save$()
          let a0o = await ent0.make$().load$(a0.id)
          NodeAssert.notEqual(a0, ent0, 'new object')
          NodeAssert.notEqual(a0o, ent0, 'new object')
          NodeAssert.notEqual(a0o, a0, 'new object')
          NodeAssert.deepEqual(a0.id, a0o.id, 'same id')
          NodeAssert.deepEqual(a0.a, a0o.a, 'same field')

          // basic save and load for another entity
          let a1 = await ent0.make$({ a: 1 }).save$()
          let a1o = await ent0.make$().load$(a1.id)
          NodeAssert.notEqual(a1, ent0, 'new object')
          NodeAssert.notEqual(a1o, ent0, 'new object')
          NodeAssert.notEqual(a1o, a1, 'new object')
          NodeAssert.notEqual(a1o, a0o, 'different object')
          NodeAssert.deepEqual(a1.id, a1o.id, 'same id')
          NodeAssert.deepEqual(a1.a, a1o.a, 'same field')
          NodeAssert.notDeepEqual(a1.id, a0.id, 'different ids')

          // basic update
          let a0u = await a0o.data$({ a: 10, b: 'b0' }).save$()
          NodeAssert.partialDeepStrictEqual(
            a0u.data$(),
            { a: 10, b: 'b0' },
            'update data',
          )
          NodeAssert.deepEqual(a0u.id, a0.id, 'same id')
          let a0uo = await ent0.make$().load$(a0.id)
          NodeAssert.partialDeepStrictEqual(
            a0uo.data$(),
            { a: 10, b: 'b0' },
            'update data',
          )
          NodeAssert.deepEqual(a0uo.id, a0.id, 'same id')

          // basic update on another entity
          let a1u = await a1o.data$({ a: 11, b: 'b1' }).save$()
          NodeAssert.partialDeepStrictEqual(
            a1u.data$(),
            { a: 11, b: 'b1' },
            'update data',
          )
          NodeAssert.deepEqual(a1u.id, a1.id, 'same id')
          let a1uo = await ent0.make$().load$(a1.id)
          NodeAssert.partialDeepStrictEqual(
            a1uo.data$(),
            { a: 11, b: 'b1' },
            'update data',
          )
          NodeAssert.deepEqual(a1uo.id, a1.id, 'same id')

          // sanity
          n0 = await ent0.make$().load$('not-an-id')
          NodeAssert.ok(null == n0, 'not-exists')
          let a0s = await ent0.make$().load$(a0.id)
          NodeAssert.partialDeepStrictEqual(
            a0s.data$(),
            { a: 10, b: 'b0' },
            'expected data',
          )
          let a1s = await ent0.make$().load$(a1.id)
          NodeAssert.partialDeepStrictEqual(
            a1s.data$(),
            { a: 11, b: 'b1' },
            'expected data',
          )
        })

        lab.it('save-load-given-id', async () => {
          let seneca = opts.seneca
          let ent0 = seneca.entity(opts.ent0)

          // load non-existent
          let n0 = await ent0.make$().load$('not-an-id')
          NodeAssert.ok(null == n0, 'not-exists')

          let id0 = Nid()
          let id1 = Nid()

          let b0 = await ent0.make$({ id$: id0, b: 0 }).save$()
          let b0o = await ent0.make$().load$(id0)
          NodeAssert.notEqual(b0, ent0, 'new object')
          NodeAssert.notEqual(b0o, ent0, 'new object')
          NodeAssert.notEqual(b0o, b0, 'new object')
          NodeAssert.deepEqual(b0.b, b0o.b, 'same field')

          let b1 = await ent0.make$({ id$: id1, b: 1 }).save$()
          let b1o = await ent0.make$().load$(id1)
          NodeAssert.notEqual(b1, ent0, 'new object')
          NodeAssert.notEqual(b1o, ent0, 'new object')
          NodeAssert.notEqual(b1o, b1, 'new object')
          NodeAssert.notEqual(b1o, b0o, 'different object')
          NodeAssert.deepEqual(b1.b, b1o.b, 'same field')

          // basic update
          let b0u = await b0o.data$({ b: 10, c: 'c0' }).save$()
          NodeAssert.partialDeepStrictEqual(
            b0u.data$(),
            { b: 10, c: 'c0' },
            'update data',
          )
          NodeAssert.deepEqual(b0u.id, b0.id, 'same id')
          let b0uo = await ent0.make$().load$(b0.id)
          NodeAssert.partialDeepStrictEqual(
            b0uo.data$(),
            { b: 10, c: 'c0' },
            'update data',
          )
          NodeAssert.deepEqual(b0uo.id, b0.id, 'same id')

          // basic update on another entity
          let b1u = await b1o.data$({ b: 11, c: 'c1' }).save$()
          NodeAssert.partialDeepStrictEqual(
            b1u.data$(),
            { b: 11, c: 'c1' },
            'update data',
          )
          NodeAssert.deepEqual(b1u.id, b1.id, 'same id')
          let b1uo = await ent0.make$().load$(b1.id)
          NodeAssert.partialDeepStrictEqual(
            b1uo.data$(),
            { b: 11, c: 'c1' },
            'update data',
          )
          NodeAssert.deepEqual(b1uo.id, b1.id, 'same id')

          // sanity
          n0 = await ent0.make$().load$('not-an-id')
          NodeAssert.ok(null == n0, 'not-exists')
          let b0s = await ent0.make$().load$(b0.id)
          NodeAssert.partialDeepStrictEqual(
            b0s.data$(),
            { b: 10, c: 'c0' },
            'expected data',
          )
          let b1s = await ent0.make$().load$(b1.id)
          NodeAssert.partialDeepStrictEqual(
            b1s.data$(),
            { b: 11, c: 'c1' },
            'expected data',
          )
        })

        lab.it('remove', async () => {
          let seneca = opts.seneca
          let ent0 = seneca.entity(opts.ent0)

          let c0 = await ent0.make$({ c: 0 }).save$()
          let c0o = await ent0.make$().load$(c0.id)
          NodeAssert.deepEqual(c0o.id, c0.id)

          let c1 = await ent0.make$({ c: 1 }).save$()
          let c1o = await ent0.make$().load$(c1.id)
          NodeAssert.deepEqual(c1o.id, c1.id)

          // should be idempotent
          await ent0.make$().remove$(c0o.id)
          await ent0.make$().remove$(c0o.id)

          let c0r = await ent0.make$().load$(c0.id)
          NodeAssert.ok(null == c0r)

          let c1r = await ent0.make$().load$(c1.id)
          NodeAssert.ok(null != c1r)
          NodeAssert.deepEqual(c1r.id, c1o.id)
          NodeAssert.deepEqual(c1r.c, c1o.c)
          NodeAssert.deepEqual(c1r.c, c1.c)
        })
      })
    },
  },
}

// Adapts callback style tests, `function (done) {...}`, to the runner's
// script. The registered test function takes one argument and returns a
// promise, which both @hapi/lab and node:test accept (node:test treats a
// two argument function as callback style, so a promisified wrapper does
// not work there). A test function that returns a rejected promise before
// calling done fails the test instead of timing out.
function make_it(lab) {
  return function it(name, opts, func) {
    if ('function' === typeof opts) {
      func = opts
      opts = {}
    }

    lab.it(name, opts, function (flags) {
      return new Promise(function (resolve, reject) {
        var fin = function (err) {
          return err ? reject(err) : resolve()
        }

        try {
          var res = func(fin)
          if (res && 'function' === typeof res.then) {
            res.then(null, fin)
          }
        } catch (err) {
          fin(err)
        }
      })
    })
  }
}

function sortBy(ary, f) {
  return [...ary].sort((a, b) => {
    const x = f(a)
    const y = f(b)

    if (x < y) {
      return -1
    }

    if (x > y) {
      return 1
    }

    return 0
  })
}
