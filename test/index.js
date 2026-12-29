/* eslint import-x/no-named-as-default-member:0, import-x/default:0 */
import assert from 'assert'
import { resolve, dirname } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import equals from 'assert-dir-equal'
import Metalsmith from 'metalsmith'
import plugin from '../src/index.js'
import all from 'esbuild-plugin-markdown'

const markdownPlugin = all.markdownPlugin
const __dirname = dirname(fileURLToPath(import.meta.url))
const { name } = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf-8'))

function fixture(p) {
  return resolve(__dirname, 'fixtures', p)
}

const updateSnapshots = process.argv.indexOf('--updateSnapshots') > 1

function initUnitTestSnapshots(destination) {
  return function unitTesting(files, metalsmith, done) {
    const cloned = Object.entries(files).reduce((all, [key, value]) => {
      all[key] = Object.assign({}, value)
      return all
    }, {})
    const cachedDest = metalsmith.destination()
    const cachedClean = metalsmith.clean()
    let err
    metalsmith
      .destination(destination)
      .clean(true)
      .run(
        cloned,
        metalsmith.plugins.filter((x) => x !== unitTesting)
      )
      .then((cloned) => {
        return metalsmith.write(cloned)
      })
      .catch((error) => {
        err = error
      })
      .finally(() => {
        metalsmith.destination(cachedDest).clean(cachedClean)
        done(err)
      })
  }
}
const testcases = [
  {
    name: 'should not crash the metalsmith build when using default options',
    dir: 'default'
  },
  {
    name: 'should do simple bundling',
    dir: 'basic',
    options: {
      entries: { index: 'index.js' }
    }
  },
  {
    name: 'should support built-in loaders',
    dir: 'built-in-loaders',
    options: {
      entries: { index: 'index.js' },
      loader: {
        '.png': 'dataurl',
        '.svg': 'text',
        '.jpg': 'file'
      }
    }
  },
  {
    name: 'should support compiling in-source files',
    dir: 'in-source',
    options: {
      entries: { index: './src/index.js' },
      loader: {
        '.png': 'file',
        '.svg': 'file',
        '.jpg': 'file',
        '.css': 'file'
      },
      assetNames: '[dir]/[name]'
    }
  },
  {
    name: 'should fall back to babel when target is es5',
    dir: 'babel-fallback',
    options: {
      entries: { index: './index.js' },
      target: 'es5'
    }
  },
  {
    name: 'should correctly output "define" (env var) option values',
    dir: 'option-define',
    options: {
      entries: { index: './src/index.js' },
      define: {
        STRVALUE: 'a string',
        BOOLVALUE: false,
        NUMVALUE: 66,
        ARRVALUE: ['hello', 1],
        OBJVALUE: { hello: 'world' }
      }
    }
  },
  // @TODO: add testcase for React/JSX
  // @TODO: add testcase for Typescript
  {
    name: 'should support custom plugins',
    dir: 'custom-plugins',
    options: {
      entries: { index: './index.js' },
      plugins: [markdownPlugin()],
      minify: true,
      minifySyntax: false
    }
  }
]

describe('@metalsmith/js-bundle', function () {
  it('should export a named plugin function matching package.json name', function () {
    const namechars = name.split('/')[1]
    const camelCased = namechars.split('').reduce((str, char, i) => {
      str += namechars[i - 1] === '-' ? char.toUpperCase() : char === '-' ? '' : char
      return str
    }, '')
    assert.strictEqual(plugin().name, camelCased.replace(/~/g, ''))
  })

  async function bundleEnv(options) {
    const files = await Metalsmith(fixture('option-define'))
      .env('NODE_ENV', undefined)
      .env('DEBUG', undefined)
      .use(plugin({ entries: { index: './env.js' }, ...options }))
      .run({})

    const window = {}
    runInNewContext(files['index.js'].contents.toString(), { window })
    return window
  }

  it('should quote an undefined NODE_ENV from metalsmith.env() without changing other variables', async function () {
    const env = await bundleEnv({ logOverride: { 'suspicious-define': 'error' } })
    assert.deepStrictEqual(env, { mode: 'undefined', debug: undefined })
  })

  it('should preserve an undefined NODE_ENV in an explicit define option', async function () {
    const env = await bundleEnv({ define: { NODE_ENV: undefined, DEBUG: false }, logLevel: 'silent' })
    assert.deepStrictEqual(env, { mode: undefined, debug: false })
  })

  testcases.forEach(({ name, dir, options }) => {
    it(name, function (done) {
      const ms = Metalsmith(fixture(dir)).env('DEBUG', process.env.DEBUG).use(plugin(options))

      if (updateSnapshots) {
        ms.use(initUnitTestSnapshots('expected'))
      }

      ms.build()
        .then(() => {
          equals(fixture(`${dir}/build`), fixture(`${dir}/expected`))
          done()
        })
        .catch(done)
    })
  })
})
