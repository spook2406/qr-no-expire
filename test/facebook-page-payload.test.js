'use strict';

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { root, loadIIFE } = require('./helpers');

function loadPayload() {
  return loadIIFE('js/facebook-page-payload.js').FacebookPagePayload;
}

const api = loadPayload();
const PAGE = 'https://www.facebook.com/JaspersMarket';
const DOTS = 'https://www.facebook.com/john.smith55';
const MIXED = 'https://www.facebook.com/John.Smith55';

const RESERVED = {
  login: /login, logout, register, signup/i,
  logout: /login, logout, register, signup/i,
  register: /login, logout, register, signup/i,
  signup: /login, logout, register, signup/i,
  recover: /account recovery/i,
  password: /password, checkpoint, or oauth/i,
  checkpoint: /checkpoint, or oauth/i,
  oauth: /checkpoint, or oauth/i,
  settings: /settings, privacy, policies, or cookies/i,
  privacy: /settings, privacy, policies, or cookies/i,
  policies: /settings, privacy, policies, or cookies/i,
  cookies: /settings, privacy, policies, or cookies/i,
  help: /help or support/i,
  support: /help or support/i,
  about: /about, legal, or terms/i,
  legal: /about, legal, or terms/i,
  terms: /about, legal, or terms/i,
  groups: /Facebook Group URL/i,
  events: /Facebook Event URL/i,
  event: /Facebook Event URL/i,
  reels: /Facebook Reel URL/i,
  reel: /Facebook Reel URL/i,
  watch: /Facebook Watch URL/i,
  stories: /Facebook Story URL/i,
  story: /Facebook Story URL/i,
  marketplace: /Facebook Marketplace URL/i,
  gaming: /Facebook gaming URL/i,
  games: /Facebook gaming URL/i,
  ads: /ads or Business path/i,
  adsmanager: /ads or Business path/i,
  business: /ads or Business path/i,
  pages: /\/pages\//i,
  people: /\/people\//i,
  'profile.php': /profile\.php/i,
  messages: /messages path/i,
  notifications: /notifications, bookmarks, friends/i,
  bookmarks: /notifications, bookmarks, friends/i,
  friends: /notifications, bookmarks, friends/i,
  saved: /saved, or favorites/i,
  favorites: /saved, or favorites/i,
  jobs: /jobs or fundraisers/i,
  fundraisers: /jobs or fundraisers/i,
  live: /Facebook Live path/i,
  share: /share, sharer, or dialog/i,
  sharer: /share, sharer, or dialog/i,
  dialog: /share, sharer, or dialog/i,
  commerce: /commerce, shops, or store/i,
  shops: /commerce, shops, or store/i,
  store: /commerce, shops, or store/i,
  photos: /photos, videos, posts, notes, memories, or menu/i,
  videos: /photos, videos, posts, notes, memories, or menu/i,
  posts: /photos, videos, posts, notes, memories, or menu/i,
  notes: /photos, videos, posts, notes, memories, or menu/i,
  memories: /photos, videos, posts, notes, memories, or menu/i,
  menu: /photos, videos, posts, notes, memories, or menu/i
};

function rejected(input, pattern) {
  assert.throws(function () { api.buildFacebookPagePayload(input); }, pattern);
}

function messageFor(input) {
  try {
    api.buildFacebookPagePayload(input);
  } catch (err) {
    return err.message;
  }
  assert.fail('expected a reject for ' + input);
}

test('required public Page URLs normalize to the exact HTTPS www payload', function () {
  const canonical = api.buildFacebookPagePayload('https://www.facebook.com/JaspersMarket');
  assert.equal(canonical.payload, PAGE);
  assert.equal(canonical.url, PAGE);
  assert.equal(canonical.type, 'page');
  assert.equal(canonical.username, 'JaspersMarket');
  assert.equal(canonical.host, 'www.facebook.com');
  assert.equal(canonical.normalized, false);
  assert.equal(canonical.strippedTracking, false);
  assert.match(canonical.warning, /not official Facebook or Meta/i);
  assert.match(canonical.warning, /does not check over the network/i);
  assert.match(canonical.warning, /does not assume an old username redirects/i);
  assert.match(canonical.warning, /does not bypass a login wall/i);
  api.assertStaticFacebookPagePayload(canonical);

  assert.equal(api.buildFacebookPagePayload('http://facebook.com/JaspersMarket').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('https://facebook.com/JaspersMarket/').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('https://www.facebook.com/JaspersMarket?utm_source=x&fbclid=abc&gclid=1').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('https://www.facebook.com/JaspersMarket#section').payload, PAGE);

  const dots = api.buildFacebookPagePayload('https://www.facebook.com/john.smith55');
  assert.equal(dots.payload, DOTS);
  assert.equal(dots.username, 'john.smith55');
  assert.equal(dots.payload.includes('johnsmith55'), false);

  const mixed = api.buildFacebookPagePayload('https://www.facebook.com/John.Smith55');
  assert.equal(mixed.payload, MIXED);
  assert.equal(mixed.username, 'John.Smith55');
  assert.equal(mixed.payload === 'https://www.facebook.com/johnsmith55', false);
  assert.equal(mixed.payload === 'https://www.facebook.com/john.smith.55', false);
  api.assertStaticFacebookPagePayload(dots);
  api.assertStaticFacebookPagePayload(mixed);
});

test('scheme, www, hash, trailing slash, and tracking parameters are normalized and none are added', function () {
  assert.equal(api.buildFacebookPagePayload('facebook.com/JaspersMarket').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('www.facebook.com/JaspersMarket').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('//www.facebook.com/JaspersMarket').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('HTTP://FACEBOOK.COM/JaspersMarket').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('HTTPS://WWW.FACEBOOK.COM/JaspersMarket/').payload, PAGE);
  assert.equal(api.buildFacebookPagePayload('https://facebook.com/JaspersMarket///').payload, PAGE);

  const tracked = api.buildFacebookPagePayload(
    'http://facebook.com/JaspersMarket/?utm_source=x&utm_medium=social&fbclid=abc&gclid=1&affiliate=1#section'
  );
  assert.equal(tracked.payload, PAGE);
  assert.equal(tracked.strippedTracking, true);
  assert.equal(tracked.normalized, true);
  assert.equal(tracked.payload.includes('?'), false);
  assert.equal(tracked.payload.includes('#'), false);
  assert.equal(tracked.payload.includes('utm_'), false);
  assert.equal(tracked.payload.includes('fbclid'), false);
  assert.equal(tracked.payload.includes('gclid'), false);
  assert.equal(tracked.payload.includes('affiliate'), false);
  assert.equal(tracked.payload.includes('qrstatic.app'), false);
  api.assertStaticFacebookPagePayload(tracked);

  const quoted = api.buildFacebookPagePayload('  "https://www.facebook.com/JaspersMarket"  ');
  assert.equal(quoted.payload, PAGE);
  const zw = api.buildFacebookPagePayload('https://www.facebook.com/\u200BJaspersMarket');
  assert.equal(zw.payload, PAGE);
  assert.equal(zw.username, 'JaspersMarket');

  const collapsed = api.buildFacebookPagePayload('https://www.facebook.com/john.smith.55');
  assert.equal(collapsed.payload, 'https://www.facebook.com/john.smith.55');
  assert.equal(collapsed.username, 'john.smith.55');
  assert.equal(collapsed.payload.includes('johnsmith55'), false);
});

test('required rejects use distinct reasons and do not encode a payload', function () {
  const cases = [
    ['https://m.facebook.com/JaspersMarket', /mobile Facebook host \(m\.facebook\.com or mbasic\.facebook\.com\)/i],
    ['https://web.facebook.com/JaspersMarket', /web\.facebook\.com/i],
    ['https://fb.com/JaspersMarket', /That is fb\.com/i],
    ['https://fb.me/JaspersMarket', /fb\.me short link/i],
    ['https://m.me/JaspersMarket', /m\.me Messenger link/i],
    ['https://www.facebook.com/groups/somegroup', /Facebook Group URL/i],
    ['https://www.facebook.com/events/1234567890', /Facebook Event URL/i],
    ['https://www.facebook.com/reel/1234567890', /Facebook Reel URL/i],
    ['https://www.facebook.com/profile.php?id=1234567890', /profile\.php/i],
    ['https://www.facebook.com/pages/Some-Page/1234567890', /\/pages\//i],
    ['https://www.facebook.com/people/Some-Name/1234567890', /\/people\//i],
    ['https://www.facebook.com/1234567890', /only digits/i],
    ['https://www.facebook.com/abcd', /shorter than 5 characters/i],
    ['https://www.facebook.com/jasper_market', /underscore/i],
    ['https://www.facebook.com/JaspersMarket/posts/111', /more than one path segment/i],
    ['https://www.facebook.com/login', /login, logout, register, signup/i],
    ['https://www.facebook.com/help/203523569682738', /help or support/i],
    ['https://www.facebook.com/settings', /settings, privacy, policies, or cookies/i],
    ['https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.facebook.com%2FJaspersMarket', /l\.facebook\.com or lm\.facebook\.com/i],
    ['https://mybrand.example/JaspersMarket', /custom domain or another website/i]
  ];
  const messages = cases.map(function (pair) {
    const message = messageFor(pair[0]);
    assert.match(message, pair[1]);
    assert.match(message, /not encoded|Nothing was encoded/i);
    assert.equal(message.includes(PAGE), false);
    return message;
  });
  assert.equal(new Set(messages).size, messages.length);

  const group = messages[5];
  const messenger = messages[4];
  const profile = messages[8];
  assert.notEqual(group, messenger);
  assert.notEqual(group, profile);
  assert.notEqual(messenger, profile);
  assert.match(group, /Group/);
  assert.doesNotMatch(group, /m\.me Messenger/);
  assert.match(messenger, /m\.me/);
  assert.doesNotMatch(messenger, /Facebook Group URL/);
  assert.match(profile, /profile\.php\?id=/);
  assert.doesNotMatch(profile, /Facebook Group URL/);
  assert.doesNotMatch(profile, /m\.me Messenger/);
});

test('other hosts, short links, and custom domains are rejected without being followed', function () {
  rejected('https://mbasic.facebook.com/JaspersMarket', /mbasic\.facebook\.com/i);
  rejected('https://www.m.facebook.com/JaspersMarket', /mobile Facebook host/i);
  rejected('https://www.web.facebook.com/JaspersMarket', /web\.facebook\.com/i);
  rejected('https://www.fb.com/JaspersMarket', /That is fb\.com/i);
  rejected('https://www.fb.me/JaspersMarket', /fb\.me short link/i);
  rejected('https://m.me/JaspersMarket?text=Hello%20there', /m\.me Messenger link/i);
  rejected('http://messenger.com/t/JaspersMarket', /messenger\.com/i);
  rejected('https://www.messenger.com/t/JaspersMarket', /messenger\.com/i);
  rejected('https://instagram.com/JaspersMarket', /Instagram/i);
  rejected('https://www.instagram.com/JaspersMarket', /Instagram/i);
  rejected('https://business.facebook.com/latest/home', /business\.facebook\.com/i);
  rejected('https://developers.facebook.com/docs/pages', /developers\.facebook\.com/i);
  rejected('https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.facebook.com%2FJaspersMarket', /does not follow redirects or unwrap short links/i);
  rejected('https://lm.facebook.com/l.php?u=https%3A%2F%2Ffacebook.com%2FJaspersMarket', /lm\.facebook\.com/i);
  rejected('https://www.facebook.com/l.php?u=https%3A%2F%2Fwww.facebook.com%2FJaspersMarket', /l\.php or lm\.php link wrapper/i);
  rejected('https://af-za.facebook.com/JaspersMarket', /regional Facebook subdomain/i);
  rejected('https://en-gb.facebook.com/JaspersMarket', /regional Facebook subdomain/i);
  rejected('https://free.facebook.com/JaspersMarket', /other Facebook subdomains/i);
  rejected('https://example.com/JaspersMarket', /custom domain or another website/i);
  rejected('https://shop.example.com/facebook.com/JaspersMarket', /custom domain/i);
  rejected('https://facebook.com.evil.example/JaspersMarket', /custom domain/i);
  rejected('https://bit.ly/JaspersMarket', /short link/i);
  rejected('https://tinyurl.com/JaspersMarket', /does not follow it/i);
  rejected('https://qrstatic.app/facebook-page-qr-code-generator.html', /qrstatic\.app/i);
  rejected('https://www.qrstatic.app/r/page', /does not put qrstatic\.app inside the QR/i);
});

test('reserved Facebook paths are rejected with a reason for that path', function () {
  Object.keys(RESERVED).forEach(function (segment) {
    rejected('https://www.facebook.com/' + segment, RESERVED[segment]);
    rejected('https://facebook.com/' + segment.toUpperCase() + '/', RESERVED[segment]);
    rejected('https://www.facebook.com/' + segment + '?utm_source=x', /not encoded/i);
  });
  rejected('https://www.facebook.com/groups/somegroup/', /Facebook Group URL/i);
  rejected('https://facebook.com/events/1234567890', /Facebook Event URL/i);
  rejected('https://www.facebook.com/reels/123', /Facebook Reel URL/i);
  rejected('https://www.facebook.com/watch/123', /Facebook Watch URL/i);
  rejected('https://www.facebook.com/stories/123', /Facebook Story URL/i);
  rejected('https://www.facebook.com/marketplace/item/123', /Facebook Marketplace URL/i);
  rejected('https://www.facebook.com/profile.php', /profile\.php/i);
  rejected('https://facebook.com/profile.php?id=1234567890', /profile\.php/i);
  rejected('https://www.facebook.com/pages/Some-Page/1234567890/', /\/pages\//i);
  rejected('https://www.facebook.com/people/Some-Name/1234567890/', /\/people\//i);
  rejected('https://www.facebook.com/adsmanager/manage', /ads or Business/i);
  rejected('https://www.facebook.com/business/home', /ads or Business/i);
  rejected('https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fexample.com', /share, sharer, or dialog/i);
  rejected('https://www.facebook.com/login.php', /not encoded/);
});

test('digits-only paths, short names, illegal characters, and extra segments are rejected separately', function () {
  rejected('https://www.facebook.com/1234567890', /only digits/i);
  rejected('https://facebook.com/12345', /only digits/i);
  rejected('https://www.facebook.com/abcd', /shorter than 5 characters/i);
  rejected('https://www.facebook.com/ab', /shorter than 5 characters/i);
  rejected('https://www.facebook.com/jasper_market', /underscore/i);
  rejected('https://www.facebook.com/Jaspers-Market', /hyphen/i);
  rejected('https://www.facebook.com/@JaspersMarket', /contains @/i);
  rejected('@JaspersMarket', /display name starting with @/i);
  rejected('https://www.facebook.com/JaspersMarket/posts/111', /more than one path segment/i);
  rejected('https://www.facebook.com/JaspersMarket/photos', /posts, photos, about, reviews, events, or followers/i);
  rejected('https://www.facebook.com/JaspersMarket/about', /more than one path segment/i);
  rejected('https://www.facebook.com/JaspersMarket/reviews', /more than one path segment/i);
  rejected('https://facebook.com/JaspersMarket/followers', /more than one path segment/i);
  rejected('https://www.facebook.com/.....', /at least one letter or digit/i);
  rejected('https://www.facebook.com/JaspersMarket?locale=en_US', /will not encode/i);
  rejected('https://www.facebook.com/JaspersMarket?u=https://evil.example', /redirect/i);
  rejected('https://www.facebook.com/JaspersMarket?token=abc', /login or session parameter/i);
  rejected('https://www.facebook.com/my name', /space/i);
  rejected('https://user:pass@www.facebook.com/JaspersMarket', /username or password in the URL/i);
  rejected('https://www.facebook.com:8443/JaspersMarket', /unexpected port/i);
  rejected('javascript:alert(1)', /not encoded/i);
  rejected('https://www.facebook.com//JaspersMarket', /invalid/i);
  rejected('https://www.facebook.com/Jaspers%2FMarket', /invalid/i);
});

test('empty input and a missing username encode nothing', function () {
  ['', '   ', '""', "''", null, undefined].forEach(function (value) {
    rejected(value, /Nothing was encoded/);
  });
  rejected('https://www.facebook.com', /missing the username/i);
  rejected('https://www.facebook.com/', /missing the username/i);
  rejected('https://facebook.com/', /missing the username/i);
  rejected('https://www.facebook.com/?utm_source=x', /missing the username/i);
});

test('other in-site tool links are rejected instead of encoded', function () {
  rejected('https://www.linkedin.com/in/jane-doe', /another tool/i);
  rejected('https://wa.me/15551234567', /another tool/i);
  rejected('https://www.youtube.com/@example', /another tool/i);
  rejected('https://music.apple.com/us/album/1524801260', /another tool/i);
  rejected('https://linktr.ee/MyName', /another tool/i);
  rejected('mailto:ada@example.com', /another tool/i);
  rejected('BEGIN:VCARD\r\nFN:Ada\r\nEND:VCARD', /another tool/i);
});

test('payload guard refuses short links, reserved paths, query strings, and empty payloads', function () {
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://m.me/JaspersMarket' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.facebook.com%2FJaspersMarket' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://www.facebook.com/groups/somegroup' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://www.facebook.com/profile.php?id=1234567890' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://www.facebook.com/login' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://facebook.com/JaspersMarket' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: PAGE + '?utm_source=x' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: PAGE + '#section' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: 'https://www.facebook.com/1234567890' });
  }, /Refusing to encode/);
  assert.throws(function () {
    api.assertStaticFacebookPagePayload({ payload: '' });
  }, /Refusing to encode/);
  api.assertStaticFacebookPagePayload({ payload: PAGE });
  api.assertStaticFacebookPagePayload({ payload: MIXED });
});

test('a successful payload is the normalized HTTPS Page URL and the checker does not call the network', function () {
  const built = api.buildFacebookPagePayload(
    'http://www.facebook.com/JaspersMarket/?utm_source=card&fbclid=abc&gclid=xyz#top'
  );
  assert.equal(built.payload, PAGE);
  assert.equal(built.payload, 'https://www.facebook.com/JaspersMarket');
  assert.equal(built.host, 'www.facebook.com');
  assert.equal(/utm_|fbclid|gclid|#|\?/.test(built.payload), false);

  const payloadJs = fs.readFileSync(path.join(root, 'js/facebook-page-payload.js'), 'utf8');
  const pageJs = fs.readFileSync(path.join(root, 'js/facebook-page-page.js'), 'utf8');
  assert.match(payloadJs, /No network request/);
  assert.match(payloadJs, /single-payload/);
  assert.doesNotMatch(payloadJs, /fetch\s*\(|XMLHttpRequest|WebSocket|userAgent|navigator\.sendBeacon/);
  assert.doesNotMatch(pageJs, /fetch\s*\(|XMLHttpRequest|userAgent/);
  assert.match(pageJs, /QRCode\.toCanvas\(canvas, built\.payload/);
});

test('page, sitemap, and already-live pages meet the Facebook Page preview contract', function () {
  const page = fs.readFileSync(path.join(root, 'facebook-page-qr-code-generator.html'), 'utf8');
  const pageJs = fs.readFileSync(path.join(root, 'js/facebook-page-page.js'), 'utf8');
  const payloadJs = fs.readFileSync(path.join(root, 'js/facebook-page-payload.js'), 'utf8');
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ads = fs.readFileSync(path.join(root, 'ads.txt'), 'utf8');
  const check = fs.readFileSync(path.join(root, 'scripts/check-site.js'), 'utf8');
  const vcardPage = fs.readFileSync(path.join(root, 'vcard-qr-code-generator.html'), 'utf8');
  const linkedinPage = fs.readFileSync(path.join(root, 'linkedin-qr-code-generator.html'), 'utf8');
  const whatsappPage = fs.readFileSync(path.join(root, 'whatsapp-qr-code-generator.html'), 'utf8');
  const youtubePage = fs.readFileSync(path.join(root, 'youtube-channel-qr-code-generator.html'), 'utf8');
  const applePage = fs.readFileSync(path.join(root, 'apple-music-qr-code-generator.html'), 'utf8');
  const linktreePage = fs.readFileSync(path.join(root, 'linktree-qr-code-generator.html'), 'utf8');

  assert.match(page, /<html lang="en">/);
  assert.match(page, /<title>Free Facebook Page QR Code Generator \| QRStatic<\/title>/);
  assert.match(page, /<meta name="description" content="[^"]{40,}">/);
  assert.match(page, /<link rel="canonical" href="https:\/\/qrstatic\.app\/facebook-page-qr-code-generator\.html">/);
  assert.match(page, /<meta property="og:url" content="https:\/\/qrstatic\.app\/facebook-page-qr-code-generator\.html">/);
  assert.match(page, /id="download-png"/);
  assert.match(page, /id="download-svg"/);
  assert.match(page, /Download PNG/);
  assert.match(page, /Download SVG/);
  assert.match(page, /ca-pub-8737820277849030/);
  assert.match(page, /G-JV95W19XS3/);
  assert.match(page, /vendor\/qrcode\.min\.js/);
  assert.match(page, /js\/qr-core\.js/);
  assert.match(page, /js\/facebook-page-payload\.js/);
  assert.match(page, /js\/share\.js/);
  assert.match(page, /href="vcard-qr-code-generator\.html"/);
  assert.match(page, /href="https:\/\/qrstatic\.app\/vcard-qr-code-generator\.html"/);
  assert.match(page, /href="linkedin-qr-code-generator\.html"/);
  assert.match(page, /href="https:\/\/qrstatic\.app\/linkedin-qr-code-generator\.html"/);
  assert.match(page, /href="whatsapp-qr-code-generator\.html"/);
  assert.match(page, /href="youtube-channel-qr-code-generator\.html"/);
  assert.match(page, /quiet zone/i);
  assert.match(page, /dark modules on a light background/i);
  assert.match(page, /do not overlay the official Facebook logo in the center/i);
  assert.match(page, /web address for your profile or Page/);
  assert.match(page, /does not contact Facebook/);
  assert.match(page, /not a personal Profile tool/i);
  assert.match(page, /not a Group tool/i);
  assert.match(page, /Share via QR Code/);
  assert.match(page, /private hidden groups/);
  assert.match(page, /m\.me/);
  assert.match(page, /open a chat directly with your Page/);
  assert.match(page, /does not invent those steps/);
  assert.match(page, /removed for inactivity/);
  assert.match(page, /won’t affect your Page’s username/);
  assert.match(page, /does not assume an old username redirects/i);
  assert.match(page, /no timed expiry of its own/i);
  assert.match(page, /Official help does not say whether this kind of static URL code expires/);
  assert.match(page, /This site is not official Facebook or Meta/);
  assert.match(page, /not an official requirement to include www/);
  assert.match(page, /this site's choice/i);
  assert.match(page, /No signup/);
  assert.match(page, /in your browser/i);
  assert.doesNotMatch(page, /never expires/i);
  assert.doesNotMatch(page, /search ranking|rank on|passive income|revenue|earnings|monetiz|guaranteed scans|scan volume|\bSEO\b|more clients|more leads/i);
  assert.doesNotMatch(page, /facebook-group-qr-code-generator|github-qr-code-generator|twitch-qr-code-generator|threads-qr-code-generator|threads-profile/i);
  assert.doesNotMatch(page, /<img[^>]+facebook/i);
  assert.doesNotMatch(pageJs, /userAgent|navigator\.platform|fetch\s*\(/);
  assert.doesNotMatch(payloadJs, /userAgent|fetch\s*\(/);
  assert.doesNotMatch(check, /'facebook-page-qr-code-generator\.html'/);
  assert.doesNotMatch(check, /'linktree-qr-code-generator\.html'/);

  const guidesIndex = fs.readFileSync(path.join(root, 'guides/index.html'), 'utf8');
  assert.equal((index.match(/href="facebook-page-qr-code-generator\.html"/g) || []).length, 1);
  assert.match(index, /<li><a href="facebook-page-qr-code-generator\.html">Facebook Page QR<\/a> —/);
  assert.match(guidesIndex, /<a href="\.\.\/facebook-page-qr-code-generator\.html">Facebook Page QR generator<\/a>/);
  assert.doesNotMatch(vcardPage, /facebook-page-qr-code-generator/);
  assert.doesNotMatch(linkedinPage, /facebook-page-qr-code-generator/);
  assert.doesNotMatch(whatsappPage, /facebook-page-qr-code-generator/);
  assert.doesNotMatch(youtubePage, /facebook-page-qr-code-generator/);
  assert.doesNotMatch(applePage, /facebook-page-qr-code-generator/);
  assert.doesNotMatch(linktreePage, /facebook-page-qr-code-generator/);
  assert.match(index, /name="toolfound-verify" content="490c0cfeeb94b3d65d893e18dcff92dca9ab1b123e18a330"/);
  assert.match(index, /name="google-adsense-account" content="ca-pub-8737820277849030"/);
  assert.equal(ads, 'google.com, pub-8737820277849030, DIRECT, f08c47fec0942fa0\n');

  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(function (m) { return m[1]; });
  assert.equal(locs[locs.length - 1], 'https://qrstatic.app/twitch-qr-code-generator.html');
  assert.equal(locs[locs.length - 2], 'https://qrstatic.app/github-qr-code-generator.html');
  assert.equal(locs[locs.length - 3], 'https://qrstatic.app/facebook-page-qr-code-generator.html');
  assert.equal(locs[locs.length - 4], 'https://qrstatic.app/linktree-qr-code-generator.html');
  assert.equal(locs[locs.length - 5], 'https://qrstatic.app/apple-music-qr-code-generator.html');
  assert.equal(
    (sitemap.match(/<loc>https:\/\/qrstatic\.app\/facebook-page-qr-code-generator\.html<\/loc>/g) || []).length,
    1
  );
  assert.match(
    sitemap,
    /<loc>https:\/\/qrstatic\.app\/linktree-qr-code-generator\.html<\/loc><lastmod>2026-11-28<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/facebook-page-qr-code-generator\.html<\/loc><lastmod>2026-11-29<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/github-qr-code-generator\.html<\/loc><lastmod>2026-12-21<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n {2}<url><loc>https:\/\/qrstatic\.app\/twitch-qr-code-generator\.html<\/loc><lastmod>2026-12-25<\/lastmod><changefreq>weekly<\/changefreq><priority>0\.9<\/priority><\/url>\n<\/urlset>/
  );
});

test('generated SVG is a static image of the Page URL and not a short link', function () {
  const sandbox = loadIIFE('vendor/qrcode.min.js');
  const QRCode = sandbox.QRCode;
  assert.equal(typeof QRCode.toString, 'function');
  const opts = { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 256 };
  const payloads = [PAGE, DOTS, MIXED].map(function (input) {
    return api.buildFacebookPagePayload(input).payload;
  });
  assert.deepEqual(payloads, [PAGE, DOTS, MIXED]);
  return Promise.all(payloads.map(function (payload) {
    return QRCode.toString(payload, opts);
  })).then(function (svgs) {
    assert.equal(svgs.length, 3);
    svgs.forEach(function (svg, i) {
      assert.match(svg, /<svg/);
      assert.equal(svg.includes('bit.ly'), false);
      assert.equal(svg.includes('qrstatic.app'), false);
      assert.equal(svg.includes('m.me'), false);
      assert.equal(svg.includes('utm_'), false);
      assert.equal(svg.includes('fbclid'), false);
      assert.equal(svg.includes('userAgent'), false);
      if (i > 0) assert.notEqual(svg, svgs[0]);
    });
  });
});
