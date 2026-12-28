// Projects > About: the kind of device, the size and the AI's part. node tests/test_about.js
const assert = require('assert');
const V = require('../js/data/about.js');
const t = (name, fn) => { fn(); console.log('ok', name); };

t('a device is named by its kind and browser', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  assert.strictEqual(V.about.kind(mac, 0), 'Mac, Safari');
  assert.strictEqual(V.about.kind(mac, 5), 'iPad, Safari');            // an iPad says it is a Mac
  assert.strictEqual(V.about.kind('Mozilla/5.0 (Windows NT 10.0) Chrome/1 Safari/1 Edg/1', 0), 'Windows computer, Edge');
});
t('size adds the files to the drawings', () => {
  const s = V.about.size({ media: [{ id: 'a', bytes: 2000 }, { id: 'b' }] });
  assert.strictEqual(s.files, 2000);
  assert.strictEqual(s.unknown, 1);
  assert.strictEqual(s.total, s.text + 2000);
  assert.strictEqual(V.about.bytes(3 * 1048576), '3.0 MB');
});
t('what an AI did is counted', () => {
  assert.deepStrictEqual(V.about.aiUse({ sheets: [{ id: 's1' }], ops: [{ author: 'user' }] }), []);
  const used = V.about.aiUse({ sheets: [{ id: 'trace-x' }, { id: 's2', by: 'ai', status: 'sent' }], ops: [{ author: 'ai', status: 'accepted' }, { author: 'ai', status: 'proposed' }] });
  assert.deepStrictEqual(used, ['2 sheets drawn by AI', '2 model parts proposed by AI, 1 accepted', '1 sheet sent to an AI session']);
});
