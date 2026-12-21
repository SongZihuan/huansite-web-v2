import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { codehuan } from './codehuan.ts';
import { profile } from './profile.ts';
import { siteIdentity } from './site-identity.ts';

describe('站点身份字段', () => {
  test('name 与 codehuan.name 一致', () => {
    assert.equal(siteIdentity.name, codehuan.name);
  });

  test('legalName 与 profile.person.legalName 一致', () => {
    assert.equal(siteIdentity.legalName, profile.person.legalName);
  });

  test('person 与 profile.person.nickname 一致', () => {
    assert.equal(siteIdentity.person, profile.person.nickname);
  });

  test('role 与 profile.person.role 一致', () => {
    assert.equal(siteIdentity.role, profile.person.role);
  });

  test('location 与 profile.person.location 一致', () => {
    assert.equal(siteIdentity.location, profile.person.location);
  });

  test('receptionist 与 codehuan.receptionist.name 一致', () => {
    assert.equal(siteIdentity.receptionist, codehuan.receptionist.name);
  });

  test('github 与 profile.accounts.github.link 一致', () => {
    assert.equal(siteIdentity.github, profile.accounts.github.link);
  });

  test('x 与 profile.accounts.x.link 一致', () => {
    assert.equal(siteIdentity.x, profile.accounts.x.link);
  });

  test('emailLink 与 profile.accounts.email.link 一致', () => {
    assert.equal(siteIdentity.emailLink, profile.accounts.email.link);
  });
});
