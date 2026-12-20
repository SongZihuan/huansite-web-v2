import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import generated from '#codehuan' with { type: 'json' };
import { codehuan } from './codehuan.ts';

describe('品牌资料', () => {
  test('name 与同步后的 codehuan.json 一致', () => {
    assert.equal(codehuan.name, generated.name);
  });

  test('receptionist.name 与同步后的 codehuan.json 一致', () => {
    assert.equal(codehuan.receptionist.name, generated.receptionist.name);
  });
});
