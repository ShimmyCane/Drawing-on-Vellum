// The small way parts tell each other. Run: node tests/test_events.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/events.js');
test('a listener that throws does not stop the others, and the first error is passed on after', () => {
  const e = V.events(), heard = [];
  e.on('x', () => heard.push(1)); e.on('x', () => { throw new Error('first'); }); e.on('x', () => { throw new Error('second'); }); e.on('x', () => heard.push(4));
  const warn = console.warn; console.warn = () => {};
  try { assert.throws(() => e.tell('x'), /first/); } finally { console.warn = warn; }
  assert.deepStrictEqual(heard, [1, 4]);
});
test('a listener taken away by another while it is told is not called', () => {
  const e = V.events(), heard = [];
  let off = null;
  e.on('x', () => { heard.push('a'); off(); });
  off = e.on('x', () => heard.push('b'));
  e.tell('x'); e.tell('x');
  assert.deepStrictEqual(heard, ['a', 'a']);
});
test('a listener added while it is told hears the next one, not this one', () => {
  const e = V.events(), heard = [];
  e.on('x', (n) => { heard.push(`a${n}`); if (n === 1) e.on('x', (m) => heard.push(`b${m}`)); });
  e.tell('x', 1); e.tell('x', 2);
  assert.deepStrictEqual(heard, ['a1', 'a2', 'b2']);
});
test('stopping twice, or telling what no one hears, is harmless', () => {
  const e = V.events(), off = e.on('x', () => {});
  off(); off(); e.tell('x'); e.tell('nothing');
});
