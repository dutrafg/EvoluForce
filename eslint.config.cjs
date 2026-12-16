// Regras simples de correção e consistência para os módulos locais.
module.exports = [
  { ignores: ["node_modules/**", "dist/**", "coverage/**"] },
  {
    files: ["**/*.cjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs",
      globals: Object.fromEntries(["crypto", "document", "window", "location", "navigator", "HTMLElement", "HTMLButtonElement", "HTMLInputElement", "HTMLFormElement", "Element", "Node", "URL", "Blob", "TextEncoder", "TextDecoder", "Uint8Array", "atob", "btoa", "console", "setTimeout", "clearTimeout", "localStorage", "indexedDB", "globalThis", "process", "Buffer", "__dirname", "__filename", "Event", "FormData"].map(n => [n, "readonly"])) },
    rules: { "no-unreachable": "error", "no-dupe-args": "error", "no-dupe-keys": "error",
      "no-constant-condition": ["error", { "checkLoops": false }], "valid-typeof": "error",
      "no-unsafe-finally": "error", "no-fallthrough": "error" }
  }
];
