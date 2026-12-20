import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#profile' with { type: 'json' };
import { profile } from './profile.ts';

describe('个人档案', () => {
  test('person.location 与同步后的 profile.json 一致', () => {
    assert.equal(profile.person.location, generated.person.location);
  });

  test('accounts.github.value 与同步后的 profile.json 一致', () => {
    assert.equal(
      profile.accounts.github.value,
      generated.accounts.github.value,
    );
  });
});
