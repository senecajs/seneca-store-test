/* Copyright (c) 2014-2019 Richard Rodger, MIT License */
'use strict'

var assert = require('node:assert/strict')
var Async = require('async')
var make_script = require('./make-script')

function apiv2(settings) {
  var si = settings.seneca
  var script = make_script(settings)

  var describe = script.describe
  var before = script.before
  var it = make_it(script)

  describe('Sql extended support', function () {
    before(function () {
      return new Promise((done) => {
        var Product = si.make('product')

        Async.series(
          [
            function clear(next) {
              Product.remove$({ all$: true }, next)
            },
            function create(next) {
              var products = [
                Product.make$({ name: 'apple', price: 100 }),
                Product.make$({ name: 'pear', price: 200 }),
                Product.make$({ name: 'cherry', price: 300 }),
              ]

              function saveproduct(product, saved) {
                product.save$(saved)
              }

              Async.forEach(products, saveproduct, next)
            },
          ],
          function (err) {
            assert.ok(!err)
            done()
          },
        )
      })
    })

    it('use not equal ne$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { ne$: 200 }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'apple')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use not equal ne$ string', function (done) {
      var product = si.make('product')

      product.list$(
        { name: { ne$: 'pear' }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'apple')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use eq$', function (done) {
      var product = si.make('product')

      product.list$({ price: { eq$: 200 } }, function (err, lst) {
        assert.ok(!err)

        assert.equal(lst.length, 1)
        assert.equal(lst[0].name, 'pear')
        done()
      })
    })

    it('use eq$ string', function (done) {
      var product = si.make('product')

      product.list$({ name: { eq$: 'pear' } }, function (err, lst) {
        assert.ok(!err)

        assert.equal(lst.length, 1)
        assert.equal(lst[0].name, 'pear')
        done()
      })
    })

    it('use gte$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { gte$: 200 }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'pear')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use gt$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { gt$: 200 }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'cherry')
          done()
        },
      )
    })

    it('use lte$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { lte$: 200 }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'apple')
          assert.equal(lst[1].name, 'pear')
          done()
        },
      )
    })

    it('use lt$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { lt$: 200 }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'apple')
          done()
        },
      )
    })

    it('use in$', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { in$: [200, 300] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'pear')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use in$ string', function (done) {
      var product = si.make('product')

      product.list$(
        { name: { in$: ['cherry', 'pear'] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'pear')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use in$ one matching', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { in$: [200, 500, 700] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'pear')
          done()
        },
      )
    })

    it('use in$ no matching', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { in$: [250, 500, 700] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 0)
          done()
        },
      )
    })

    it('use nin$ three matching', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { nin$: [250, 500, 700] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 3)
          done()
        },
      )
    })

    it('use nin$ one matching', function (done) {
      var product = si.make('product')

      product.list$(
        { price: { nin$: [200, 500, 300] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'apple')
          done()
        },
      )
    })

    it('use complex in$ and nin$', function (done) {
      var product = si.make('product')

      product.list$(
        {
          price: { nin$: [250, 500, 300], in$: [200, 300] },
          sort$: { price: 1 },
        },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'pear')
          done()
        },
      )
    })

    it('use nin$ string', function (done) {
      var product = si.make('product')

      product.list$(
        { name: { nin$: ['cherry', 'pear'] }, sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'apple')
          done()
        },
      )
    })

    it('use or$', function (done) {
      var product = si.make('product')

      product.list$(
        { or$: [{ name: 'cherry' }, { price: 200 }], sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'pear')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use and$', function (done) {
      var product = si.make('product')

      product.list$(
        { and$: [{ name: 'cherry' }, { price: 300 }], sort$: { price: 1 } },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'cherry')
          done()
        },
      )
    })

    it('use and$ & or$', function (done) {
      var product = si.make('product')

      product.list$(
        {
          or$: [
            { price: { gte$: 200 } },
            { and$: [{ name: 'cherry' }, { price: 300 }] },
          ],
          sort$: { price: 1 },
        },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 2)
          assert.equal(lst[0].name, 'pear')
          assert.equal(lst[1].name, 'cherry')
          done()
        },
      )
    })

    it('use and$ & or$ and limit$', function (done) {
      var product = si.make('product')

      product.list$(
        {
          or$: [
            { price: { gte$: 200 } },
            { and$: [{ name: 'cherry' }, { price: 300 }] },
          ],
          sort$: { price: 1 },
          limit$: 1,
          fields$: ['name'],
        },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'pear')
          assert.ok(!lst[0].price)
          done()
        },
      )
    })

    it('use and$ & or$ and limit$, fields$ and skip$', function (done) {
      var product = si.make('product')

      product.list$(
        {
          price: { gte$: 200 },
          sort$: { price: 1 },
          limit$: 1,
          fields$: ['name', 'id'],
          skip$: 1,
        },
        function (err, lst) {
          assert.ok(!err)

          assert.equal(lst.length, 1)
          assert.equal(lst[0].name, 'cherry')
          assert.ok(!lst[0].price)
          done()
        },
      )
    })
  })

  return script
}

module.exports = apiv2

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
