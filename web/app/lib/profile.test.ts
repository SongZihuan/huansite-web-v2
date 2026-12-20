import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { profile } from './profile.ts';

describe('个人档案', () => {
  test('person.location 是 广州', () => {
    assert.equal(profile.person.location, '广州');
  });

  test('accounts.github.value 是 SongZihuan', () => {
    assert.equal(profile.accounts.github.value, 'SongZihuan');
  });
});
