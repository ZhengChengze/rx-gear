import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signLocalSessionToken,
  verifyLocalSessionToken,
} from './local-auth';

test('hashPassword and verifyPassword validate matching passwords and reject wrong ones', () => {
  const hash = hashPassword('admin1234');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('admin1234', hash), true);
  assert.equal(verifyPassword('wrong-pass', hash), false);
  assert.equal(verifyPassword('admin1234', 'malformed-hash'), false);
  assert.equal(verifyPassword('', hash), false);
});

test('signLocalSessionToken and verifyLocalSessionToken accept valid tokens and reject tampered or expired ones', () => {
  const token = signLocalSessionToken({ uid: 'local-super-admin', email: 'admin@rxgear.local' });
  assert.ok(token.startsWith('local.'));

  const verified = verifyLocalSessionToken(token);
  assert.ok(verified);
  assert.equal(verified?.uid, 'local-super-admin');
  assert.equal(verified?.email, 'admin@rxgear.local');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifyLocalSessionToken(tampered), null);

  const expired = signLocalSessionToken(
    { uid: 'local-super-admin', email: 'admin@rxgear.local' },
    -10
  );
  assert.equal(verifyLocalSessionToken(expired), null);
});
