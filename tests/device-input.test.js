const test = require('node:test');
const assert = require('node:assert/strict');
const deviceInput = require('../device-input.js');

const desktopAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

function windowWith({ width = 1280, coarse = false } = {}) {
  return { innerWidth: width, matchMedia: (query) => ({ matches: query === '(pointer: coarse)' ? coarse : query === '(pointer: fine)' ? !coarse : false }) };
}

test('desktop browsers keep keyboard controls even in a narrow window', () => {
  assert.equal(deviceInput.detect({ userAgent: desktopAgent, maxTouchPoints: 0 }, windowWith({ width: 480 })), 'keyboard');
});

test('phones and Android devices automatically select touch controls', () => {
  assert.equal(deviceInput.detect({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', maxTouchPoints: 5 }, windowWith({ width: 390, coarse: true })), 'touch');
  assert.equal(deviceInput.detect({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', maxTouchPoints: 5 }, windowWith({ width: 412, coarse: true })), 'touch');
});

test('iPad and iPadOS desktop-style user agents select touch controls', () => {
  assert.equal(deviceInput.detect({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Mobile/15E148', maxTouchPoints: 5 }, windowWith({ width: 820, coarse: true })), 'touch');
  assert.equal(deviceInput.detect({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', maxTouchPoints: 5 }, windowWith({ width: 1024, coarse: true })), 'touch');
  assert.equal(deviceInput.detect({ userAgent: desktopAgent, platform: 'iPad', maxTouchPoints: 0 }, windowWith({ coarse: true })), 'touch');
});

test('touch fallback recognizes unknown mobile browsers without misclassifying fine-pointer laptops', () => {
  assert.equal(deviceInput.detect({ userAgent: 'ExampleMobileBrowser', maxTouchPoints: 2 }, windowWith({ width: 800, coarse: true })), 'touch');
  assert.equal(deviceInput.detect({ userAgent: desktopAgent, maxTouchPoints: 10 }, windowWith({ width: 1440, coarse: false })), 'keyboard');
  assert.equal(deviceInput.detect({ userAgent: desktopAgent, maxTouchPoints: 10 }, { innerWidth: 800, matchMedia: () => ({ matches: true }) }), 'keyboard');
});

test('userAgentData mobile flag is honored', () => {
  assert.equal(deviceInput.detect({ userAgent: desktopAgent, userAgentData: { mobile: true }, maxTouchPoints: 0 }, windowWith()), 'touch');
});

test('preventTextCallout blocks copy events and optional touchstart without blocking action clicks', () => {
  const listeners = {};
  const element = { draggable: true, addEventListener(type, handler) { listeners[type] = handler; } };
  deviceInput.preventTextCallout(element, true);
  assert.equal(element.draggable, false);
  ['contextmenu', 'selectstart', 'copy', 'cut', 'touchstart'].forEach((type) => {
    let prevented = false;
    listeners[type]({ cancelable: true, preventDefault() { prevented = true; } });
    assert.equal(prevented, true, type);
  });
  const actionListeners = {};
  deviceInput.preventTextCallout({ addEventListener(type, handler) { actionListeners[type] = handler; } }, false);
  assert.equal(actionListeners.touchstart, undefined);
});

test('apply switches body mode and touch-control visibility', () => {
  const classes = new Set();
  const controls = { hidden: true };
  const documentLike = {
    body: {
      dataset: {},
      classList: { toggle(name, force) { if (force) classes.add(name); else classes.delete(name); } }
    },
    querySelector: (selector) => selector === '.touch-controls' ? controls : null
  };
  deviceInput.apply(documentLike, 'touch');
  assert.equal(documentLike.body.dataset.inputMode, 'touch');
  assert.equal(controls.hidden, false);
  assert.ok(classes.has('touch-mode'));
  deviceInput.apply(documentLike, 'keyboard');
  assert.equal(documentLike.body.dataset.inputMode, 'keyboard');
  assert.equal(controls.hidden, true);
  assert.ok(classes.has('keyboard-mode'));
});
