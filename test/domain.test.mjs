import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHostname, domainKey } from '../src/domain.mjs';

test('accepts a plain public hostname and lower-cases it', () => {
  assert.deepEqual(parseHostname('My-Shop.co.th'), { ok: true, domain: 'my-shop.co.th' });
  assert.deepEqual(parseHostname('  www.nexis-ai.tech '), { ok: true, domain: 'www.nexis-ai.tech' });
  assert.equal(parseHostname('xn--80ak6aa92e.com').ok, true);
});

test('rejects everything that is not one public hostname', () => {
  const bad = [
    '', '   ', 42, null, undefined,
    'https://my-shop.com', 'http://my-shop.com', 'ftp://x.com', 'my-shop.com/path', 'my-shop.com/', 'my-shop.com?x=1', 'my-shop.com#top',
    'user@my-shop.com', 'user:pw@my-shop.com', 'my-shop.com:8080', 'my shop.com', 'my-shop.com\nx.com', '[::1]', '127.0.0.1', '10.0.0.5', '192.168.1.50', '8.8.8.8',
    'localhost', 'intranet', 'printer.local', 'db.internal', 'host.lan', 'nas.home.arpa', 'site.corp', 'foo.localhost', 'a.onion', 'x.test', 'x.invalid',
    'example.com', 'shop.example.org', 'my-shop.com.', '.my-shop.com', 'my..shop.com', '-bad.com', 'bad-.com', 'a.b', 'ünï.com', 'my%2Eshop.com', '*.my-shop.com', 'x'.repeat(64) + '.com', ('a.'.repeat(130)) + 'com',
  ];
  for (const input of bad) assert.equal(parseHostname(input).ok, false, JSON.stringify(input));
});

test('domainKey drops www and case', () => {
  assert.equal(domainKey('WWW.My-Shop.co.th'), 'my-shop.co.th');
  assert.equal(domainKey(7), '');
});
