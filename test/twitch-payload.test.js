'use strict';

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { root, loadIIFE } = require('./helpers');

function loadPayload() {
  return loadIIFE('js/twitch-payload.js').TwitchPayload;
}

const api = loadPayload();
const CHANNEL = 'https://www.twitch.tv/ninja';
const MIXED = 'https://www.twitch.tv/Ninja';

const RESERVED = [
  'directory', 'downloads', 'jobs', 'p', 'prime', 'turbo', 'wallet',
  'inventory', 'drops', 'subscriptions', 'settings', 'friends', 'messages',
  'whispers', 'search', 'videos', 'clips', 'popout', 'embed', 'moderator',
  'u', 'user', 'users', 'team', 'teams', 'squad', 'login', 'logout',
  'signup', 'register', 'activate', 'auth', 'oauth', 'oauth2', 'sso',
  'security', 'privacy', 'terms', 'legal', 'help', 'support', 'about',
  'blog', 'press', 'brand', 'developers', 'dev', 'creatorcamp',
  'broadcast', 'dashboard', 'studio', 'store', 'shop', 'merch', 'gift',
  'gifts', 'bits', 'ads', 'advertise', 'partners', 'affiliates', 'mobile',
  'tv', 'console', 'annual-recap', 'recap', 'events', 'event',
  'categories', 'tags', 'following', 'browse', 'explore', 'home', 'index',
  'api', 'graphql', 'status', 'safety', 'guidelines', 'community-guidelines'
];

const SUBDOMAINS = [
  'clips.twitch.tv', 'dashboard.twitch.tv', 'help.twitch.tv',
  'safety.twitch.tv', 'dev.twitch.tv', 'blog.twitch.tv',
  'status.twitch.tv', 'brand.twitch.tv', 'legal.twitch.tv',
  'subs.twitch.tv', 'bits.twitch.tv', 'music.twitch.tv',
  'link.twitch.tv', 'player.twitch.tv', 'embed.twitch.tv',
  'gql.twitch.tv', 'api.twitch.tv'
];

function rejected(input, pattern) {
  assert.throws(function () { api.buildTwitchPayload(input); }, pattern || /not encoded|Nothing was encoded/i);
}

function messageFor(input) {
  try {
    api.buildTwitchPayload(input);
  } catch (err) {
    return err.message;
  }
  assert.fail('expected a reject for ' + input);
}

test('public Twitch channel URLs normalize to the canonical HTTPS www payload', function () {
  const built = api.buildTwitchPayload(CHANNEL);
  assert.equal(built.payload, CHANNEL);
  assert.equal(built.url, CHANNEL);
  assert.equal(built.type, 'channel');
  assert.equal(built.channel, 'ninja');
  assert.equal(built.host, 'www.twitch.tv');
  assert.equal(built.normalized, false);
  assert.match(built.warning, /not official Twitch/i);
  assert.match(built.warning, /not affiliated with Twitch/i);
  assert.match(built.warning, /renamed|deleted|banned/i);
  api.assertStaticTwitchPayload(built);
});

test('twitch.tv, www, m., http, omitted scheme, trailing slash, hash, and query are normalized', function () {
  assert.equal(api.buildTwitchPayload('https://www.twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('https://twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('http://twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('http://www.twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('https://m.twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('http://m.twitch.tv/ninja/').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('www.twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('m.twitch.tv/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('https://www.twitch.tv/ninja/').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('HTTPS://WWW.TWITCH.TV/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('HTTP://M.TWITCH.TV/ninja').payload, CHANNEL);
  assert.equal(api.buildTwitchPayload('Twitch.TV/ninja').payload, CHANNEL);

  const tracked = api.buildTwitchPayload(
    'http://www.twitch.tv/ninja/?utm_source=share&utm_medium=social&fbclid=f&gclid=g&tt_medium=twitch&tt_content=channel&referrer=raid#about'
  );
  assert.equal(tracked.payload, CHANNEL);
  assert.equal(tracked.payload.includes('utm_'), false);
  assert.equal(tracked.payload.includes('fbclid'), false);
  assert.equal(tracked.payload.includes('gclid'), false);
  assert.equal(tracked.payload.includes('tt_medium'), false);
  assert.equal(tracked.payload.includes('tt_content'), false);
  assert.equal(tracked.payload.includes('referrer'), false);
  assert.equal(tracked.payload.includes('#'), false);
  assert.equal(tracked.payload.includes('?'), false);
  assert.equal(tracked.normalized, true);
  assert.equal(tracked.strippedTracking, true);

  const quoted = api.buildTwitchPayload('  "https://www.twitch.tv/ninja"  ');
  assert.equal(quoted.payload, CHANNEL);
  const zw = api.buildTwitchPayload('https://www.twitch.tv/\u200Bninja');
  assert.equal(zw.payload, CHANNEL);
});

test('channel names keep the pasted letter case', function () {
  const mixed = api.buildTwitchPayload('https://www.twitch.tv/Ninja');
  assert.equal(mixed.payload, MIXED);
  assert.equal(mixed.channel, 'Ninja');
  assert.equal(api.buildTwitchPayload('https://twitch.tv/Some_Channel1').payload, 'https://www.twitch.tv/Some_Channel1');
});

test('empty input is a clear error and encodes nothing', function () {
  ['', '   ', '""', "''", null, undefined].forEach(function (value) {
    rejected(value, /Nothing was encoded/);
  });
  rejected('https://www.twitch.tv', /missing/i);
  rejected('https://www.twitch.tv/', /missing/i);
});

test('otpauth 2FA strings are rejected and point to the TOTP generator', function () {
  const message = messageFor('otpauth://totp/Twitch:ninja?secret=JBSWY3DPEHPK3PXP&issuer=Twitch');
  assert.match(message, /2FA|Authenticator|otpauth/i);
  assert.match(message, /totp-qr-code-generator\.html/);
  assert.match(message, /not encoded/i);
  rejected('OTPAUTH://totp/demo?secret=JBSWY3DPEHPK3PXP', /totp-qr-code-generator\.html/);
});

test('login, signup, and TV activation URLs are rejected', function () {
  [
    'https://www.twitch.tv/activate',
    'https://twitch.tv/login',
    'https://www.twitch.tv/signup',
    'https://m.twitch.tv/activate/',
    'https://id.twitch.tv/oauth2/authorize',
    'https://passport.twitch.tv/login'
  ].forEach(function (url) {
    rejected(url, /login|activation|account/i);
    rejected(url, /not encoded/i);
  });
  rejected('https://www.twitch.tv/activate', /activate/i);
  rejected('https://id.twitch.tv/oauth2/authorize', /id\.twitch\.tv/i);
  rejected('https://passport.twitch.tv/', /passport\.twitch\.tv/i);
});

test('non-channel Twitch subdomains are rejected', function () {
  SUBDOMAINS.forEach(function (host) {
    rejected('https://' + host + '/ninja', /not a public channel host|subdomain|not encoded/i);
    rejected('https://' + host + '/', /not encoded/i);
  });
  rejected('https://clips.twitch.tv/SomeClip', /clips\.twitch\.tv/i);
  rejected('https://dashboard.twitch.tv/', /dashboard\.twitch\.tv/i);
});

test('reserved single-segment Twitch paths are rejected', function () {
  RESERVED.forEach(function (segment) {
    rejected('https://www.twitch.tv/' + segment, /reserved|login|activation|not a public/i);
    rejected('https://twitch.tv/' + segment.toUpperCase() + '/', /not encoded/i);
    rejected('www.twitch.tv/' + segment, /not encoded/i);
  });
  rejected('https://www.twitch.tv/directory', /directory/i);
  rejected('https://www.twitch.tv/videos', /videos/i);
});

test('multi-segment paths are rejected', function () {
  [
    'https://www.twitch.tv/ninja/videos',
    'https://www.twitch.tv/ninja/clip/SomeClip',
    'https://www.twitch.tv/ninja/schedule',
    'https://www.twitch.tv/ninja/about',
    'https://www.twitch.tv/videos/123456',
    'https://www.twitch.tv/directory/game/Just-Chatting',
    'https://www.twitch.tv/popout/ninja/chat'
  ].forEach(function (url) {
    rejected(url, /more than one path segment|main channel|not encoded/i);
  });
});

test('other domains, shorteners, bare words, userinfo, ports, and XSS are rejected', function () {
  [
    'https://www.youtube.com/@ninja',
    'https://kick.com/ninja',
    'https://discord.gg/abcDEF12',
    'https://www.tiktok.com/@ninja',
    'https://example.com/ninja',
    'https://twitch.tv.evil.example/ninja'
  ].forEach(function (url) {
    rejected(url, /not a public Twitch|not encoded/i);
  });

  [
    'https://bit.ly/ninja',
    'https://tinyurl.com/ninja',
    'http://t.co/abc',
    'www.bit.ly/ninja'
  ].forEach(function (url) {
    rejected(url, /short link/i);
    rejected(url, /not encoded/i);
  });

  rejected('ninja', /not a public Twitch|not encoded/i);
  rejected('yourchannel', /not encoded/i);
  rejected('https://user@twitch.tv/ninja', /username or password/i);
  rejected('https://user:pass@www.twitch.tv/ninja', /username or password/i);
  rejected('https://www.twitch.tv:8443/ninja', /unexpected port/i);
  rejected('javascript:alert(1)', /javascript:|not encoded|script/i);
  rejected('data:text/html,hi', /data:|not encoded|script/i);
  rejected('<script>alert(1)</script>', /script|markup|not encoded/i);
  rejected('https://qrstatic.app/twitch-qr-code-generator.html', /qrstatic\.app/i);
});

test('invalid channel names are rejected', function () {
  rejected('https://www.twitch.tv/ab', /channel name|invalid/i);
  rejected('https://www.twitch.tv/_ninja', /channel name|invalid/i);
  rejected('https://www.twitch.tv/nin-ja', /channel name|invalid/i);
  rejected('https://www.twitch.tv/' + 'a'.repeat(26), /channel name|invalid/i);
  rejected('https://www.twitch.tv/ninja!', /channel name|invalid|path/i);
});

test('payload guard refuses non-canonical hosts, reserved paths, query strings, and empty payloads', function () {
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: 'https://twitch.tv/ninja' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: 'https://m.twitch.tv/ninja' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: 'https://www.twitch.tv/directory' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: CHANNEL + '?utm_source=x' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: CHANNEL + '#about' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticTwitchPayload({ payload: '' });
  }, /Refusing to encode/);
  api.assertStaticTwitchPayload({ payload: CHANNEL });
  api.assertStaticTwitchPayload({ payload: MIXED });
});

test('a successful payload is the normalized HTTPS Twitch URL and nothing else', function () {
  const built = api.buildTwitchPayload(
    'http://m.twitch.tv/ninja/?utm_source=card&fbclid=abc&gclid=xyz&tt_medium=share#top'
  );
  assert.equal(built.payload, CHANNEL);
  assert.equal(built.payload.startsWith('https://www.twitch.tv/'), true);
  assert.equal(built.host, 'www.twitch.tv');
  assert.equal(built.payload.includes('qrstatic.app'), false);
  assert.equal(/[?#]/.test(built.payload), false);

  const payloadJs = fs.readFileSync(path.join(root, 'js/twitch-payload.js'), 'utf8');
  assert.match(payloadJs, /No network request/);
  assert.doesNotMatch(payloadJs, /fetch\s*\(|XMLHttpRequest|userAgent/);
});

test('page, sitemap, and homepage meet the Twitch tool contract', function () {
  const page = fs.readFileSync(path.join(root, 'twitch-qr-code-generator.html'), 'utf8');
  const pageJs = fs.readFileSync(path.join(root, 'js/twitch-page.js'), 'utf8');
  const payloadJs = fs.readFileSync(path.join(root, 'js/twitch-payload.js'), 'utf8');
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ads = fs.readFileSync(path.join(root, 'ads.txt'), 'utf8');
  const check = fs.readFileSync(path.join(root, 'scripts/check-site.js'), 'utf8');
  const githubPage = fs.readFileSync(path.join(root, 'github-qr-code-generator.html'), 'utf8');
  const totpPage = fs.readFileSync(path.join(root, 'totp-qr-code-generator.html'), 'utf8');
  const guidesIndex = fs.readFileSync(path.join(root, 'guides/index.html'), 'utf8');

  assert.match(page, /<html lang="en">/);
  assert.match(page, /<title>Free Twitch QR Code Generator \| QRStatic<\/title>/);
  assert.match(page, /<meta name="description" content="[^"]{40,}">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html">/);
  assert.match(page, /<meta property="og:title" content="[^"]+">/);
  assert.match(page, /<meta property="og:description" content="[^"]+">/);
  assert.match(page, /<meta property="og:url" content="https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html">/);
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
  assert.match(page, /js\/twitch-payload\.js/);
  assert.match(page, /js\/twitch-page\.js/);
  assert.match(page, /js\/share\.js/);
  assert.match(page, /href="youtube-channel-qr-code-generator\.html"/);
  assert.match(page, /href="discord-qr-code-generator\.html"/);
  assert.match(page, /href="linktree-qr-code-generator\.html"/);
  assert.match(page, /href="totp-qr-code-generator\.html"/);
  assert.match(page, /quiet zone/i);
  assert.match(page, /dark modules on a light background/i);
  assert.match(page, /do not overlay the official Twitch logo in the center of the code/i);
  assert.match(page, /OBS/i);
  assert.match(page, /overlay/i);
  assert.match(page, /badge/i);
  assert.match(page, /business card/i);
  assert.match(page, /sticker/i);
  assert.match(page, /static/i);
  assert.match(page, /direct/i);
  assert.match(page, /no redirect/i);
  assert.match(page, /no tracking/i);
  assert.match(page, /2FA|Authenticator/i);
  assert.match(page, /twitch\.tv\/activate/);
  assert.match(page, /otpauth:\/\//);
  assert.match(page, /not official Twitch/i);
  assert.match(page, /not affiliated with Twitch/i);
  assert.match(page, /No signup/);
  assert.match(page, /in your browser/i);
  assert.match(page, /renamed, deleted, or banned/i);
  assert.doesNotMatch(page, /never expires/i);
  assert.doesNotMatch(page, /Twitch channels? never expire/i);
  assert.doesNotMatch(page, /help\.twitch\.tv\/.*qr|official Twitch QR code help/i);
  assert.doesNotMatch(page, /search ranking|rank on|passive income|revenue|earnings|monetiz|guaranteed scans|scan volume|\bSEO\b|more followers|more clients|more leads/i);
  assert.doesNotMatch(page, /etsy-shop-qr-code-generator|patreon-|substack-|dropbox-|bluesky-|podcast-|apple-podcast/i);
  assert.doesNotMatch(pageJs, /userAgent|navigator\.platform|fetch\s*\(/);
  assert.doesNotMatch(payloadJs, /userAgent|fetch\s*\(/);
  assert.match(pageJs, /QRCode\.toCanvas\(canvas, built\.payload/);
  assert.match(pageJs, /clearPreview\(\)/);
  assert.doesNotMatch(check, /'twitch-qr-code-generator\.html'/);
  assert.doesNotMatch(githubPage, /twitch-qr-code-generator/);
  assert.match(totpPage, /totp-qr-code-generator|otpauth/i);
  assert.match(guidesIndex, /twitch-qr-code-generator\.html/);

  assert.equal((index.match(/href="twitch-qr-code-generator\.html"/g) || []).length, 1);
  assert.match(index, /<li><a href="twitch-qr-code-generator\.html">Twitch QR<\/a> —/);
  assert.match(index, /name="toolfound-verify" content="490c0cfeeb94b3d65d893e18dcff92dca9ab1b123e18a330"/);
  assert.match(index, /name="google-adsense-account" content="ca-pub-8737820277849030"/);
  assert.equal(ads, 'google.com, pub-8737820277849030, DIRECT, f08c47fec0942fa0\n');

  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(function (m) { return m[1]; });
  assert.equal(locs.length, 53);
  assert.equal(locs[locs.length - 1], 'https://qrstatic.app/twitch-qr-code-generator.html');
  assert.equal(locs[locs.length - 2], 'https://qrstatic.app/github-qr-code-generator.html');
  assert.equal(
    (sitemap.match(/<loc>https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html<\/loc>/g) || []).length,
    1
  );
  assert.match(
    sitemap,
    /<loc>https:\/\/qrstatic\.app\/github-qr-code-generator\.html<\/loc><lastmod>2026-12-21<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html<\/loc><lastmod>2026-12-25<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n<\/urlset>/
  );
});

test('generated SVG is a static image of the Twitch URL and not a short link', function () {
  const sandbox = loadIIFE('vendor/qrcode.min.js');
  const QRCode = sandbox.QRCode;
  assert.equal(typeof QRCode.toString, 'function');
  const opts = { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 256 };
  const payloads = [CHANNEL, MIXED].map(function (input) {
    return api.buildTwitchPayload(input).payload;
  });
  return Promise.all(payloads.map(function (payload) {
    return QRCode.toString(payload, opts);
  })).then(function (svgs) {
    assert.equal(svgs.length, 2);
    svgs.forEach(function (svg, i) {
      assert.match(svg, /<svg/);
      assert.doesNotMatch(svg, /<script/i);
      assert.equal(svg.includes('bit.ly'), false);
      assert.equal(svg.includes('qrstatic.app'), false);
      assert.equal(svg.includes('otpauth'), false);
      if (i > 0) assert.notEqual(svg, svgs[0]);
    });
  });
});
