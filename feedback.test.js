// Feedback widget: payload build and validation, fetch mocked. Run: node --test
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./feedback.js', import.meta.url), 'utf8');
const F = (() => { const m = { exports: {} }; new Function('module', src)(m); return m.exports; })();

test('feedback build: valid payload', () => {
  const r = F.build('dsa-mahayudh', '  hello  ', ' a@b.c ', '/x#y');
  assert.deepStrictEqual(r.body, { app: 'dsa-mahayudh', message: 'hello', page: '/x#y', contact: 'a@b.c' });
  assert.strictEqual('contact' in F.build('ab', 'hey', '', '/').body, false);
});
test('feedback build: rejects what the server rejects', () => {
  assert.ok(F.build('A', 'hello', '', '/').error);
  assert.ok(F.build('x'.repeat(41), 'hello', '', '/').error);
  assert.ok(F.build('ab', 'hi', '', '/').error);
  assert.ok(F.build('ab', 'x'.repeat(2001), '', '/').error);
  assert.ok(F.build('ab', 'hello', 'c'.repeat(201), '/').error);
  assert.ok(!F.build('ab', 'x'.repeat(2000), 'c'.repeat(200), '/').error);
  assert.strictEqual(F.build('ab', 'hello', '', 'p'.repeat(500)).body.page.length, 300);
});
test('feedback send: headers, body, 201 ok, other status throws', async () => {
  let seen;
  await F.send({ app: 'ab', message: 'hello', page: '/' }, async (u, o) => { seen = [u, o]; return { status: 201 }; });
  assert.match(seen[0], /\/rest\/v1\/feedback$/);
  assert.strictEqual(seen[1].method, 'POST');
  assert.strictEqual(seen[1].headers.Prefer, 'return=minimal');
  assert.strictEqual(seen[1].headers.apikey, seen[1].headers.Authorization.slice(7));
  assert.strictEqual(JSON.parse(seen[1].body).message, 'hello');
  await assert.rejects(F.send({}, async () => ({ status: 400 })));
});
