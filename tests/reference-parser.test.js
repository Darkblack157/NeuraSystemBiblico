const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../data/verses.json');

test('base textual contém referências essenciais', () => {
  assert.ok(data['Genesis 1:1']);
  assert.ok(data['Psalms 23:1']);
  assert.ok(data['Matthew 5:3']);
});
