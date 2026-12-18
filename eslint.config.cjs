'use strict';
const js=require('@eslint/js');
const globals=require('globals');
module.exports=[
  {ignores:['dist/**','node_modules/**','evidencias/**']},
  js.configs.recommended,
  {files:['**/*.cjs'],languageOptions:{ecmaVersion:2023,sourceType:'commonjs',globals:{...globals.node,...globals.browser}},rules:{'no-empty':['error',{allowEmptyCatch:true}],'no-unused-vars':['error',{caughtErrors:'none',argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]}},
  {files:['public/sw.js'],languageOptions:{globals:globals.serviceworker},rules:{'no-empty':['error',{allowEmptyCatch:true}]}},
];
