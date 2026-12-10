const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise the source directly, without a separate webview test build.
const filename = path.join(__dirname, '../webview/switch.ts');
const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
assert.deepEqual(diagnostics, []);
const switchModule = { exports: {} };
vm.runInNewContext(outputText, { module: switchModule, exports: switchModule.exports }, { filename });
const { handleSwitchKey, switchDirection } = switchModule.exports;

function event(overrides = {}) {
  return {
    type: 'keydown', code: 'PageDown', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    defaultPrevented: false, propagationStopped: false, consumed: [],
    preventDefault() { this.defaultPrevented = true; this.consumed.push('preventDefault'); },
    stopPropagation() { this.propagationStopped = true; this.consumed.push('stopPropagation'); },
    ...overrides,
  };
}

function assertConsumed(e) {
  assert.equal(e.defaultPrevented, true);
  assert.equal(e.propagationStopped, true);
  assert.deepEqual(e.consumed, ['preventDefault', 'stopPropagation']);
}

function assertUntouched(e) {
  assert.equal(e.defaultPrevented, false);
  assert.equal(e.propagationStopped, false);
  assert.deepEqual(e.consumed, []);
}

test('Windows and Linux cycle on Ctrl+PageDown/PageUp and keep the key from the shell', () => {
  for (const platform of ['Win32', 'Linux x86_64']) {
    for (const [code, direction] of [['PageDown', 1], ['PageUp', -1]]) {
      const e = event({ code, ctrlKey: true });
      let cycled;
      assert.equal(handleSwitchKey(e, platform, d => { assertConsumed(e); cycled = d; }), false);
      assert.equal(cycled, direction);
    }
  }
});

test('macOS cycles on Command+Shift+] and Command+Shift+[ and keeps the key from the shell', () => {
  for (const [code, direction] of [['BracketRight', 1], ['BracketLeft', -1]]) {
    const e = event({ code, metaKey: true, shiftKey: true });
    let cycled;
    assert.equal(handleSwitchKey(e, 'MacIntel', d => { assertConsumed(e); cycled = d; }), false);
    assert.equal(cycled, direction);
  }
});

test('other keys, modifiers and keyup stay with xterm and the shell', () => {
  const cases = [
    ['Win32', event({ code: 'PageDown' })],
    ['Win32', event({ code: 'PageDown', ctrlKey: true, shiftKey: true })],
    ['Win32', event({ code: 'PageDown', ctrlKey: true, altKey: true })],
    ['Win32', event({ code: 'PageUp', ctrlKey: true, metaKey: true })],
    ['Win32', event({ code: 'KeyC', ctrlKey: true })],
    ['MacIntel', event({ code: 'BracketRight', metaKey: true })],
    ['MacIntel', event({ code: 'BracketRight', shiftKey: true })],
    ['MacIntel', event({ code: 'PageDown', metaKey: true })],
    ['MacIntel', event({ code: 'BracketRight', metaKey: true, shiftKey: true, ctrlKey: true })],
    ['Linux x86_64', event({ type: 'keyup', code: 'PageDown', ctrlKey: true })],
  ];
  for (const [platform, e] of cases) {
    let cycled = false;
    assert.equal(handleSwitchKey(e, platform, () => { cycled = true; }), true);
    assert.equal(cycled, false);
    assertUntouched(e);
    assert.equal(switchDirection(e, platform), 0);
  }
});
