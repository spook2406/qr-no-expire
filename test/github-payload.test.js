'use strict';

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { root, loadIIFE } = require('./helpers');

function loadPayload() {
  return loadIIFE('js/github-payload.js').GitHubPayload;
}

const api = loadPayload();
const PROFILE = 'https://github.com/octocat';
const REPO = 'https://github.com/octocat/Hello-World';

const RESERVED = [
  'login', 'signup', 'settings', 'explore', 'marketplace', 'pricing',
  'features', 'topics', 'trending', 'notifications', 'pulls', 'issues',
  'sponsors', 'orgs', 'new', 'search', 'about', 'security', 'enterprise',
  'join', 'sessions', 'logout', 'dashboard', 'collections', 'events',
  'watching', 'stars', 'account', 'apps', 'organizations', 'codespaces'
];

function rejected(input, pattern) {
  assert.throws(function () { api.buildGitHubPayload(input); }, pattern || /not encoded|Nothing was encoded/i);
}

function messageFor(input) {
  try {
    api.buildGitHubPayload(input);
  } catch (err) {
    return err.message;
  }
  assert.fail('expected a reject for ' + input);
}

test('public GitHub profile and repository URLs normalize to the canonical HTTPS payload', function () {
  const profile = api.buildGitHubPayload(PROFILE);
  assert.equal(profile.payload, PROFILE);
  assert.equal(profile.url, PROFILE);
  assert.equal(profile.type, 'profile');
  assert.equal(profile.owner, 'octocat');
  assert.equal(profile.repo, '');
  assert.equal(profile.host, 'github.com');
  assert.equal(profile.normalized, false);
  assert.match(profile.warning, /not official GitHub/i);
  assert.match(profile.warning, /does not bypass/i);
  api.assertStaticGitHubPayload(profile);

  const repo = api.buildGitHubPayload(REPO);
  assert.equal(repo.payload, REPO);
  assert.equal(repo.type, 'repository');
  assert.equal(repo.owner, 'octocat');
  assert.equal(repo.repo, 'Hello-World');
  api.assertStaticGitHubPayload(repo);
});

test('full URLs, http, www, omitted scheme, trailing slash, and .git are normalized', function () {
  assert.equal(api.buildGitHubPayload('https://github.com/octocat').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('http://github.com/octocat').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('https://www.github.com/octocat').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('github.com/octocat').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('https://github.com/octocat/').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('http://www.github.com/octocat/').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('WWW.GITHUB.COM/octocat').payload, PROFILE);
  assert.equal(api.buildGitHubPayload('github.com/octocat/Hello-World').payload, REPO);
  assert.equal(api.buildGitHubPayload('https://github.com/octocat/Hello-World/').payload, REPO);
  assert.equal(api.buildGitHubPayload('https://github.com/octocat/Hello-World.git').payload, REPO);
  assert.equal(api.buildGitHubPayload('https://github.com/octocat/Hello-World.git/').payload, REPO);
  assert.equal(api.buildGitHubPayload('http://www.github.com/octocat/Hello-World.git').payload, REPO);

  const quoted = api.buildGitHubPayload('  "https://github.com/octocat"  ');
  assert.equal(quoted.payload, PROFILE);
  const zw = api.buildGitHubPayload('https://github.com/\u200Boctocat');
  assert.equal(zw.payload, PROFILE);
});

test('shorthands owner/repo and @owner normalize to the canonical GitHub URL', function () {
  const repo = api.buildGitHubPayload('octocat/Hello-World');
  assert.equal(repo.payload, REPO);
  assert.equal(repo.type, 'repository');
  assert.equal(repo.owner, 'octocat');
  assert.equal(repo.repo, 'Hello-World');
  assert.equal(repo.normalized, true);

  const gitSuffix = api.buildGitHubPayload('octocat/Hello-World.git');
  assert.equal(gitSuffix.payload, REPO);

  const profile = api.buildGitHubPayload('@octocat');
  assert.equal(profile.payload, PROFILE);
  assert.equal(profile.type, 'profile');
  assert.equal(profile.owner, 'octocat');
  assert.equal(profile.normalized, true);

  assert.equal(api.buildGitHubPayload('@octocat/').payload, PROFILE);
  api.assertStaticGitHubPayload(repo);
  api.assertStaticGitHubPayload(profile);
});

test('owner and repository names keep the pasted letter case', function () {
  const mixed = api.buildGitHubPayload('https://github.com/OctoCat/Hello-World');
  assert.equal(mixed.payload, 'https://github.com/OctoCat/Hello-World');
  assert.equal(mixed.owner, 'OctoCat');
  assert.equal(mixed.repo, 'Hello-World');
});

test('empty input is a clear error and encodes nothing', function () {
  ['', '   ', '""', "''", null, undefined].forEach(function (value) {
    rejected(value, /Nothing was encoded/);
  });
  rejected('https://github.com', /missing/i);
  rejected('https://github.com/', /missing/i);
});

test('non-main GitHub hosts, Pages, raw content, and short links are rejected', function () {
  [
    'https://gist.github.com/octocat',
    'https://gist.github.com/octocat/aa5a315d61ae9438b18d',
    'https://raw.githubusercontent.com/octocat/Hello-World/master/README',
    'https://octocat.github.io/',
    'https://octocat.github.io/Hello-World',
    'https://pages.github.com/',
    'https://api.github.com/users/octocat'
  ].forEach(function (url) {
    rejected(url, /not encoded/i);
  });
  rejected('https://gist.github.com/octocat', /gist\.github\.com/i);
  rejected('https://raw.githubusercontent.com/octocat/Hello-World/master/README', /raw\.githubusercontent\.com/i);
  rejected('https://octocat.github.io/Hello-World', /github\.io/i);

  [
    'https://bit.ly/octocat',
    'https://tinyurl.com/octocat',
    'http://t.co/abc',
    'www.bit.ly/octocat'
  ].forEach(function (url) {
    rejected(url, /short link/i);
    rejected(url, /not encoded/i);
  });

  rejected('https://example.com/octocat', /not a public GitHub/i);
  rejected('https://github.com.evil.example/octocat', /not encoded/i);
  rejected('https://qrstatic.app/github-qr-code-generator.html', /qrstatic\.app/i);
});

test('reserved single-segment GitHub paths are rejected', function () {
  RESERVED.forEach(function (segment) {
    rejected('https://github.com/' + segment, /reserved|not a public GitHub profile/i);
    rejected('https://www.github.com/' + segment.toUpperCase() + '/', /not encoded/i);
    rejected('github.com/' + segment, /not encoded/i);
  });
  rejected('https://github.com/login', /login/i);
  rejected('https://github.com/settings', /settings/i);
});

test('deep paths, query strings, and hashes are rejected', function () {
  rejected('https://github.com/octocat/Hello-World/issues', /more than two path segments|deep path/i);
  rejected('https://github.com/octocat/Hello-World/pull/1', /more than two path segments|deep path/i);
  rejected('https://github.com/octocat/Hello-World/blob/main/README.md', /not encoded/i);
  rejected('https://github.com/octocat/Hello-World/tree/main', /not encoded/i);
  rejected('https://github.com/octocat/Hello-World/releases', /not encoded/i);
  rejected('https://github.com/octocat/Hello-World/actions', /not encoded/i);
  rejected('https://github.com/octocat/Hello-World/wiki', /not encoded/i);
  rejected('https://github.com/octocat?tab=repositories', /query/i);
  rejected('https://github.com/octocat/Hello-World?tab=readme', /query/i);
  rejected('https://github.com/octocat#bio', /hash/i);
  rejected('https://github.com/octocat/Hello-World#readme', /hash/i);
  rejected('octocat/Hello-World?foo=1', /query/i);
});

test('invalid usernames and repository names are rejected', function () {
  rejected('https://github.com/-octocat', /username|owner/i);
  rejected('https://github.com/octocat-', /username|owner/i);
  rejected('https://github.com/octo--cat', /username|owner/i);
  rejected('https://github.com/octo_cat', /username|owner/i);
  rejected('https://github.com/' + 'a'.repeat(40), /username|owner/i);
  rejected('https://github.com/octocat/.', /repository name|repo/i);
  rejected('https://github.com/octocat/..', /repository name|repo/i);
  rejected('https://github.com/octocat/hello world', /space|repository name|repo/i);
  rejected('https://github.com/octocat/hello/world', /not encoded/i);
  rejected('@-octocat', /username|owner/i);
  rejected('octo--cat/Hello-World', /username|owner/i);
});

test('otpauth 2FA strings are rejected and point to the TOTP generator', function () {
  const message = messageFor('otpauth://totp/GitHub:octocat?secret=JBSWY3DPEHPK3PXP&issuer=GitHub');
  assert.match(message, /2FA|Authenticator|otpauth/i);
  assert.match(message, /totp-qr-code-generator\.html/);
  assert.match(message, /not encoded/i);
  rejected('OTPAUTH://totp/demo?secret=JBSWY3DPEHPK3PXP', /totp-qr-code-generator\.html/);
});

test('payload guard refuses non-canonical hosts, reserved paths, query strings, and empty payloads', function () {
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: 'https://gist.github.com/octocat' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: 'https://www.github.com/octocat' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: 'https://github.com/login' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: PROFILE + '?tab=repositories' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: PROFILE + '#bio' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: REPO + '.git' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticGitHubPayload({ payload: '' });
  }, /Refusing to encode/);
  api.assertStaticGitHubPayload({ payload: PROFILE });
  api.assertStaticGitHubPayload({ payload: REPO });
});

test('a successful payload is the normalized HTTPS GitHub URL and nothing else', function () {
  const built = api.buildGitHubPayload('http://www.github.com/octocat/Hello-World.git/');
  assert.equal(built.payload, REPO);
  assert.equal(built.payload.startsWith('https://github.com/'), true);
  assert.equal(built.host, 'github.com');
  assert.equal(built.payload.includes('qrstatic.app'), false);
  assert.equal(/[?#]/.test(built.payload), false);

  const payloadJs = fs.readFileSync(path.join(root, 'js/github-payload.js'), 'utf8');
  assert.match(payloadJs, /No network request/);
  assert.doesNotMatch(payloadJs, /fetch\s*\(|XMLHttpRequest|userAgent/);
});

test('page, sitemap, and homepage meet the GitHub tool contract', function () {
  const page = fs.readFileSync(path.join(root, 'github-qr-code-generator.html'), 'utf8');
  const pageJs = fs.readFileSync(path.join(root, 'js/github-page.js'), 'utf8');
  const payloadJs = fs.readFileSync(path.join(root, 'js/github-payload.js'), 'utf8');
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ads = fs.readFileSync(path.join(root, 'ads.txt'), 'utf8');
  const check = fs.readFileSync(path.join(root, 'scripts/check-site.js'), 'utf8');
  const facebookPage = fs.readFileSync(path.join(root, 'facebook-page-qr-code-generator.html'), 'utf8');
  const totpPage = fs.readFileSync(path.join(root, 'totp-qr-code-generator.html'), 'utf8');

  assert.match(page, /<html lang="en">/);
  assert.match(page, /<title>Free GitHub QR Code Generator \| QRStatic<\/title>/);
  assert.match(page, /<meta name="description" content="[^"]{40,}">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/qrstatic\.app\/github-qr-code-generator\.html">/);
  assert.match(page, /<meta property="og:title" content="[^"]+">/);
  assert.match(page, /<meta property="og:description" content="[^"]+">/);
  assert.match(page, /<meta property="og:url" content="https:\/\/qrstatic\.app\/github-qr-code-generator\.html">/);
  assert.match(page, /id="download-png"/);
  assert.match(page, /id="download-svg"/);
  assert.match(page, /Download PNG/);
  assert.match(page, /Download SVG/);
  assert.match(page, /id="opt-size"/);
  assert.match(page, /id="opt-ecc"/);
  assert.match(page, /ca-pub-8737820277849030/);
  assert.match(page, /G-JV95W19XS3/);
  assert.match(page, /vendor\/qrcode\.min\.js/);
  assert.match(page, /js\/qr-core\.js/);
  assert.match(page, /js\/github-payload\.js/);
  assert.match(page, /js\/github-page\.js/);
  assert.match(page, /js\/share\.js/);
  assert.match(page, /href="totp-qr-code-generator\.html"/);
  assert.match(page, /href="linkedin-qr-code-generator\.html"/);
  assert.match(page, /quiet zone/i);
  assert.match(page, /dark modules on a light background/i);
  assert.match(page, /do not overlay the official GitHub logo in the center of the code/i);
  assert.match(page, /static/i);
  assert.match(page, /direct/i);
  assert.match(page, /no redirect/i);
  assert.match(page, /no tracking/i);
  assert.match(page, /2FA|Authenticator/i);
  assert.match(page, /totp-qr-code-generator\.html/);
  assert.match(page, /not official GitHub/i);
  assert.match(page, /No signup/);
  assert.match(page, /in your browser/i);
  assert.doesNotMatch(page, /never expires/i);
  assert.doesNotMatch(page, /GitHub accounts? never expire|repositories themselves never expire/i);
  assert.doesNotMatch(page, /docs\.github\.com\/.*qr|official GitHub QR code help/i);
  assert.doesNotMatch(page, /search ranking|rank on|passive income|revenue|earnings|monetiz|guaranteed scans|scan volume|\bSEO\b|more clients|more leads/i);
  assert.doesNotMatch(pageJs, /userAgent|navigator\.platform|fetch\s*\(/);
  assert.doesNotMatch(payloadJs, /userAgent|fetch\s*\(/);
  assert.match(pageJs, /QRCode\.toCanvas\(canvas, built\.payload/);
  assert.doesNotMatch(check, /'github-qr-code-generator\.html'/);
  assert.doesNotMatch(facebookPage, /github-qr-code-generator/);
  assert.match(totpPage, /totp-qr-code-generator|otpauth/i);

  assert.equal((index.match(/href="github-qr-code-generator\.html"/g) || []).length, 1);
  assert.match(index, /<li><a href="github-qr-code-generator\.html">GitHub QR<\/a> —/);
  assert.match(index, /name="toolfound-verify" content="490c0cfeeb94b3d65d893e18dcff92dca9ab1b123e18a330"/);
  assert.match(index, /name="google-adsense-account" content="ca-pub-8737820277849030"/);
  assert.equal(ads, 'google.com, pub-8737820277849030, DIRECT, f08c47fec0942fa0\n');

  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(function (m) { return m[1]; });
  assert.equal(locs.length, 53);
  assert.equal(locs[locs.length - 1], 'https://qrstatic.app/twitch-qr-code-generator.html');
  assert.equal(locs[locs.length - 2], 'https://qrstatic.app/github-qr-code-generator.html');
  assert.equal(locs[locs.length - 3], 'https://qrstatic.app/facebook-page-qr-code-generator.html');
  assert.equal(
    (sitemap.match(/<loc>https:\/\/qrstatic\.app\/github-qr-code-generator\.html<\/loc>/g) || []).length,
    1
  );
  assert.match(
    sitemap,
    /<loc>https:\/\/qrstatic\.app\/facebook-page-qr-code-generator\.html<\/loc><lastmod>2026-11-29<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/github-qr-code-generator\.html<\/loc><lastmod>2026-12-21<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html<\/loc><lastmod>2026-12-25<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n<\/urlset>/
  );
});

test('generated SVG is a static image of the GitHub URL and not a short link', function () {
  const sandbox = loadIIFE('vendor/qrcode.min.js');
  const QRCode = sandbox.QRCode;
  assert.equal(typeof QRCode.toString, 'function');
  const opts = { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 256 };
  const payloads = [PROFILE, REPO].map(function (input) {
    return api.buildGitHubPayload(input).payload;
  });
  return Promise.all(payloads.map(function (payload) {
    return QRCode.toString(payload, opts);
  })).then(function (svgs) {
    assert.equal(svgs.length, 2);
    svgs.forEach(function (svg, i) {
      assert.match(svg, /<svg/);
      assert.equal(svg.includes('bit.ly'), false);
      assert.equal(svg.includes('qrstatic.app'), false);
      assert.equal(svg.includes('otpauth'), false);
      if (i > 0) assert.notEqual(svg, svgs[0]);
    });
  });
});
