const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('touch layout retains primary and secondary controls in an overlaid game view', () => {
  const html = fs.readFileSync(`${__dirname}/../index.html`, 'utf8');
  const css = fs.readFileSync(`${__dirname}/../styles.css`, 'utf8');
  assert.match(html, /<div class="game-view">/);
  assert.equal((html.match(/data-control="throttle"/g) || []).length, 1);
  assert.match(html, /id="touch-secondary"[^>]*hidden/);
  ['left', 'right', 'brake', 'throttle', 'handbrake', 'jumpQueued', 'gun', 'missileQueued', 'strafeLeft', 'strafeRight', 'boost', 'airBrake'].forEach((control) => {
    assert.ok(html.includes(`data-control="${control}"`), `missing ${control}`);
  });
  ['interact', 'vehicle', 'map', 'inventory', 'camera', 'fullscreen', 'toggle-secondary'].forEach((action) => {
    assert.ok(html.includes(`data-action="${action}"`), `missing ${action}`);
  });
  assert.match(css, /body\[data-input-mode="touch"\] \.touch-controls/);
  assert.match(css, /\.touch-controls \.touch-throttle/);
  assert.match(css, /body\[data-input-mode="touch"\] \.touch-secondary\[hidden\]/);
});
