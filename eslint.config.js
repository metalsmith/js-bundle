import js from '@eslint/js'
import globals from 'globals'
import prettier from 'eslint-config-prettier'
import { importX } from 'eslint-plugin-import-x'
import pluginNode from 'eslint-plugin-n'

const config = [
  {
    ignores: ['lib/index.*', 'test/fixtures/**', 'eslint.config.js'],
    languageOptions: {
      globals: {
        ...globals.node
      },

      ecmaVersion: 2020,
      sourceType: 'module'
    },

    rules: {
      ...js.configs.recommended.rules,
      ...importX.flatConfigs.recommended.rules,
      'no-console': 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      'no-use-before-define': 'error',
      'no-await-in-loop': 'error',
      'n/exports-style': [0, 'error'],
      'import-x/first': 'error',
      'import-x/no-anonymous-default-export': 'error',
      'import-x/no-unassigned-import': 'error',
      'import-x/named': 0,
      'import-x/no-internal-modules': [
        'error',
        {
          allow: ['src/**']
        }
      ]
    },
    plugins: {
      'import-x': importX,
      n: pluginNode,
      prettier: prettier
    }
  },
  {
    files: ['test/{**/,}*.js'],
    languageOptions: {
      globals: { ...globals.mocha }
    }
  }
]

export default config
