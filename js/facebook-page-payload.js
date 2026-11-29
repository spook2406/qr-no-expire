(function (global) {
  'use strict';

  /**
   * Public Facebook Page URLs only: facebook.com/{username} and
   * www.facebook.com/{username}. Upgrade to HTTPS, fold those two hosts
   * into https://www.facebook.com/{username}, keep the pasted username
   * capitalization and periods, drop the hash, drop trailing slashes,
   * and strip tracking and affiliate parameters.
   * The www host on the encoded link is this site's single-payload
   * choice. Official help examples write facebook.com/username without
   * www. That is not an official requirement to use www.
   * The QR holds that URL directly.
   * No network request, no redirect follow, no short-link unwrap, no
   * signup, and no affiliate or campaign parameter added.
   * Other hosts, Messenger m.me links, Groups, Events, Reels, Watch,
   * Stories, Marketplace, profile.php, /pages/, /people/, all-digit
   * paths, and reserved site paths stay out of the code.
   * This does not bypass a login wall or open non-public content.
   */

  var RESERVED = {
    login: 'login', 'login.php': 'login', logout: 'login', register: 'login', signup: 'login',
    recover: 'login', password: 'login', checkpoint: 'login', oauth: 'login',
    settings: 'settings', privacy: 'settings', policies: 'settings', cookies: 'settings',
    help: 'help', support: 'help',
    about: 'site', legal: 'site', terms: 'site',
    groups: 'group',
    events: 'event', event: 'event',
    reels: 'reel', reel: 'reel',
    watch: 'watch',
    stories: 'story', story: 'story',
    marketplace: 'marketplace',
    gaming: 'gaming', games: 'gaming',
    ads: 'ads', adsmanager: 'ads', business: 'ads',
    pages: 'pages',
    people: 'people',
    'profile.php': 'profile',
    messages: 'messages',
    notifications: 'account', bookmarks: 'account', friends: 'account',
    saved: 'account', favorites: 'account',
    jobs: 'jobs', fundraisers: 'jobs',
    live: 'live',
    share: 'share', sharer: 'share', dialog: 'share',
    commerce: 'commerce', shops: 'commerce', store: 'commerce',
    photos: 'tab', videos: 'tab', posts: 'tab', notes: 'tab', memories: 'tab', menu: 'tab'
  };

  var TRACKING_EXACT = {
    fbclid: true, gclid: true, gbraid: true, wbraid: true, dclid: true,
    msclkid: true, twclid: true, ttclid: true, igshid: true, igsh: true,
    mc_cid: true, mc_eid: true, _ga: true, _gl: true, gad_source: true,
    gad_campaignid: true, gclsrc: true, yclid: true, srsltid: true,
    mkt_tok: true, _hsenc: true, _hsmi: true, fb_action_ids: true,
    fb_action_types: true, fb_source: true, fb_ref: true, ref: true,
    ref_src: true, ref_url: true, si: true, source: true, src: true,
    campaign: true, affiliate: true, affiliates: true, cid: true,
    irclickid: true, irgwc: true, clickid: true, click_id: true,
    partner: true, partnerid: true, mibextid: true, _ft_: true, rdid: true
  };

  var REDIRECT_KEYS = {
    session_redirect: true, sessionredirect: true, redirect: true, url: true,
    dest: true, destination: true, target: true, next: true, goto: true,
    redir: true, redirecturl: true, redirect_uri: true, 'return': true,
    returnurl: true, return_url: true, q: true, u: true, continue: true
  };

  var SHORT_SUFFIXES = [
    'bit.ly', 'bitly.com', 'tinyurl.com', 'tiny.cc', 't.co', 'goo.gl',
    'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rebrand.ly', 'rb.gy', 't.ly',
    'short.io', 'lnk.to', 'ffm.to', 'smarturl.it', 'tr.ee',
    'onelink.me', 'app.link', 'branch.io', 'bnc.lt', 'qrco.de', 'flowcode.com',
    'bit.do', 'tiny.one', 'dub.sh', 'smart.link', 'lnkd.in'
  ];

  var SHARE_WARNING = 'Share only a public Facebook Page URL you have the right to share. QRStatic is not official Facebook or Meta. This page encodes the pasted public URL and does not check over the network whether that username is a Page rather than a personal profile. This QR does not bypass a login wall or open non-public content. If the username changes, the username is removed, or the Page is no longer public, a code that was already printed can stop opening that Page and must be remade from the current public URL. This page does not assume an old username redirects to a new one.';

  function fail(message) {
    throw new Error(message);
  }

  function has(map, key) {
    return Object.prototype.hasOwnProperty.call(map, key);
  }

  function endsWithLabel(host, suffix) {
    return host === suffix || host.slice(-(suffix.length + 1)) === '.' + suffix;
  }

  function cleanInput(input) {
    var raw = String(input == null ? '' : input).replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    if ((raw.charAt(0) === '"' && raw.charAt(raw.length - 1) === '"') ||
        (raw.charAt(0) === "'" && raw.charAt(raw.length - 1) === "'")) {
      raw = raw.slice(1, -1).trim();
    }
    return raw;
  }

  function emptyError() {
    return 'Paste a public Facebook Page URL: facebook.com/username or www.facebook.com/username. Nothing was encoded.';
  }

  function atDisplayError() {
    return 'That looks like a display name starting with @, such as @JaspersMarket. The @ name is not a URL path. Paste the public Page URL, facebook.com/username, without @. It was not encoded.';
  }

  function mobileError() {
    return 'That is a mobile Facebook host (m.facebook.com or mbasic.facebook.com), not the public Page web address. This page only accepts facebook.com and www.facebook.com. It was not encoded.';
  }

  function webError() {
    return 'That is web.facebook.com, not the public Page web address. This page only accepts facebook.com and www.facebook.com. It was not encoded.';
  }

  function fbComError() {
    return 'That is fb.com, not a public Facebook Page URL. Official Page web-address examples use facebook.com/username. It was not encoded.';
  }

  function fbMeError() {
    return 'That is an fb.me short link. This page does not follow short links or unwrap them. Paste the public facebook.com/username Page URL. It was not encoded.';
  }

  function mmeError() {
    return 'That is an m.me Messenger link. Official help describes m.me links as a way to open a chat with a Page, including with a QR code. This page does not encode Messenger chat links. It was not encoded.';
  }

  function wrapperError() {
    return 'That is a Facebook link wrapper (l.facebook.com or lm.facebook.com). This page does not follow redirects or unwrap short links such as l.php. Paste the public facebook.com/username Page URL. It was not encoded.';
  }

  function pathWrapperError() {
    return 'That is an l.php or lm.php link wrapper on facebook.com. This page does not follow redirects or unwrap short links. Paste the public facebook.com/username Page URL. It was not encoded.';
  }

  function businessHostError() {
    return 'That is business.facebook.com, not a public Page URL. It was not encoded.';
  }

  function developersError() {
    return 'That is developers.facebook.com, not a public Page URL. It was not encoded.';
  }

  function regionalError() {
    return 'That is a regional Facebook subdomain, not the public Page web address. This page only accepts facebook.com and www.facebook.com. It was not encoded.';
  }

  function fbSubError() {
    return 'That Facebook host is not facebook.com or www.facebook.com. This page does not accept other Facebook subdomains. It was not encoded.';
  }

  function messengerError() {
    return 'That is messenger.com, not a public Facebook Page URL. It was not encoded.';
  }

  function instagramError() {
    return 'That is Instagram, not a public Facebook Page URL. It was not encoded.';
  }

  function customError() {
    return 'That is a custom domain or another website, not a public Facebook Page URL. This page does not follow redirects to check where it leads. It was not encoded.';
  }

  function shortLinkError() {
    return 'That is a short link. This page does not follow it and does not encode it. Paste the public facebook.com/username Page URL. It was not encoded.';
  }

  function ourShortLinkError() {
    return 'That is a short link or redirect on qrstatic.app, not a public Facebook Page URL. This page does not follow redirects and does not put qrstatic.app inside the QR. It was not encoded.';
  }

  function otherToolError() {
    return 'That is a link for another tool on this site, not a public Facebook Page URL. Use the matching generator. It was not encoded.';
  }

  function loginError() {
    return 'That is a Facebook login, logout, register, signup, account recovery, password, checkpoint, or oauth page, not a public Page URL. This page does not bypass a login wall. It was not encoded.';
  }

  function settingsError() {
    return 'That is a Facebook settings, privacy, policies, or cookies page, not a public Page URL. It was not encoded.';
  }

  function helpError() {
    return 'That is a Facebook help or support page, not a public Page URL. It was not encoded.';
  }

  function siteError() {
    return 'That is a Facebook about, legal, or terms page, not a public Page URL. It was not encoded.';
  }

  function groupError() {
    return 'That is a Facebook Group URL (facebook.com/groups/…). Group web addresses and the official Group QR code are a different feature. This page only encodes a public Facebook Page URL. It was not encoded.';
  }

  function eventError() {
    return 'That is a Facebook Event URL, not a public Page URL. It was not encoded.';
  }

  function reelError() {
    return 'That is a Facebook Reel URL, not a public Page URL. It was not encoded.';
  }

  function watchError() {
    return 'That is a Facebook Watch URL, not a public Page URL. It was not encoded.';
  }

  function storyError() {
    return 'That is a Facebook Story URL, not a public Page URL. It was not encoded.';
  }

  function marketplaceError() {
    return 'That is a Facebook Marketplace URL, not a public Page URL. It was not encoded.';
  }

  function gamingError() {
    return 'That is a Facebook gaming URL, not a public Page URL. It was not encoded.';
  }

  function adsError() {
    return 'That is a Facebook ads or Business path, not a public Page URL. It was not encoded.';
  }

  function pagesError() {
    return 'That is a /pages/ URL. Official Page web-address examples use facebook.com/username, and this round of help does not document /pages/ as that address. It was not encoded.';
  }

  function peopleError() {
    return 'That is a /people/ URL. Official Page web-address examples use facebook.com/username, and this round of help does not document /people/ as that address. It was not encoded.';
  }

  function profileError() {
    return 'That is a profile.php link. Official Page web-address examples use facebook.com/username, and the Page ID help article does not write profile.php or profile.php?id= as the Page web address. A profile and a Page cannot be told apart in this shape without a network check, so it was not encoded.';
  }

  function messagesError() {
    return 'That is a Facebook messages path, not a public Page URL. It was not encoded.';
  }

  function accountError() {
    return 'That is a Facebook notifications, bookmarks, friends, saved, or favorites path, not a public Page URL. It was not encoded.';
  }

  function jobsError() {
    return 'That is a Facebook jobs or fundraisers path, not a public Page URL. It was not encoded.';
  }

  function liveError() {
    return 'That is a Facebook Live path, not a public Page URL. It was not encoded.';
  }

  function shareError() {
    return 'That is a Facebook share, sharer, or dialog path, not a public Page URL. It was not encoded.';
  }

  function commerceError() {
    return 'That is a Facebook commerce, shops, or store path, not a public Page URL. It was not encoded.';
  }

  function tabError() {
    return 'That is a Facebook photos, videos, posts, notes, memories, or menu path, not a public Page URL. It was not encoded.';
  }

  function multiError() {
    return 'That Facebook URL has more than one path segment. This page only encodes the public Page itself, shaped as {host}/{username}, not a posts, photos, about, reviews, events, or followers tab. It was not encoded.';
  }

  function missingError() {
    return 'That Facebook URL is missing the username. Paste a public Page URL such as facebook.com/username. It was not encoded.';
  }

  function invalidPathError() {
    return 'That Facebook path looks invalid. Copy the public Page URL again. It was not encoded.';
  }

  function digitsError() {
    return 'That path is only digits. A Page ID is not the public Page web-address shape documented for this page. It was not encoded.';
  }

  function shortError() {
    return 'That username is shorter than 5 characters. Official username guidelines require at least 5 characters. It was not encoded.';
  }

  function underscoreError() {
    return 'That username contains an underscore. Official username guidelines allow only letters (A–Z), digits (0–9), and periods. It was not encoded.';
  }

  function hyphenError() {
    return 'That username contains a hyphen. Official username guidelines allow only letters (A–Z), digits (0–9), and periods. It was not encoded.';
  }

  function atError() {
    return 'That path contains @. A display name such as @JaspersMarket is not a URL path. Paste the public Page URL without @. It was not encoded.';
  }

  function spaceError() {
    return 'That link contains a space. Paste one public Facebook Page URL with no extra text. It was not encoded.';
  }

  function invalidCharError() {
    return 'That username contains a character official guidelines do not allow. Only letters (A–Z), digits (0–9), and periods are accepted. It was not encoded.';
  }

  function noAlnumError() {
    return 'That username needs at least one letter or digit. A path of only periods is not a username. It was not encoded.';
  }

  function extraParamError() {
    return 'That Facebook link has a parameter this page will not encode. Paste the public Page URL. Tracking and affiliate parameters are removed; other parameters are not encoded. It was not encoded.';
  }

  function redirectError() {
    return 'That link contains a redirect parameter. This page does not follow redirects or unwrap them. It was not encoded.';
  }

  function loginParamError() {
    return 'That Facebook link contains a login or session parameter. This page does not bypass a login wall. It was not encoded.';
  }

  function schemeError() {
    return 'Use an http(s) Facebook Page URL. Other schemes are not encoded.';
  }

  function matchesList(host, list) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (endsWithLabel(host, list[i])) return true;
    }
    return false;
  }

  function bareHost(url) {
    var host = String(url.hostname || '').toLowerCase().replace(/\.+$/, '');
    if (host.indexOf('www.') === 0) host = host.slice(4);
    return host;
  }

  function facebookHostKind(host) {
    if (host === 'facebook.com') return 'page';
    if (host === 'm.me' || endsWithLabel(host, 'm.me')) return 'mme';
    if (host === 'fb.me' || endsWithLabel(host, 'fb.me')) return 'fbme';
    if (host === 'fb.com' || endsWithLabel(host, 'fb.com')) return 'fbcom';
    if (host === 'messenger.com' || endsWithLabel(host, 'messenger.com')) return 'messenger';
    if (host === 'instagram.com' || endsWithLabel(host, 'instagram.com')) return 'instagram';
    if (host === 'm.facebook.com' || host === 'mbasic.facebook.com') return 'mobile';
    if (host === 'web.facebook.com') return 'web';
    if (host === 'l.facebook.com' || host === 'lm.facebook.com') return 'wrapper';
    if (host === 'business.facebook.com') return 'business';
    if (host === 'developers.facebook.com') return 'developers';
    if (/^[a-z]{2}-[a-z]{2}\.facebook\.com$/.test(host)) return 'regional';
    if (endsWithLabel(host, 'facebook.com')) return 'fb-sub';
    return '';
  }

  function failHost(kind) {
    if (kind === 'mobile') fail(mobileError());
    if (kind === 'web') fail(webError());
    if (kind === 'fbcom') fail(fbComError());
    if (kind === 'fbme') fail(fbMeError());
    if (kind === 'mme') fail(mmeError());
    if (kind === 'wrapper') fail(wrapperError());
    if (kind === 'business') fail(businessHostError());
    if (kind === 'developers') fail(developersError());
    if (kind === 'regional') fail(regionalError());
    if (kind === 'fb-sub') fail(fbSubError());
    if (kind === 'messenger') fail(messengerError());
    if (kind === 'instagram') fail(instagramError());
    fail(customError());
  }

  function isTrackingKey(key) {
    var k = String(key || '').toLowerCase();
    if (k.indexOf('utm_') === 0 || k === 'utm') return true;
    return has(TRACKING_EXACT, k);
  }

  function isAuthKey(key) {
    return /token|session|password|csrf|challenge|otp|auth/.test(key);
  }

  function toolKindFromText(raw) {
    if (/^otpauth:/i.test(raw)) return 'other';
    if (/BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(raw)) return 'other';
    if (/BEGIN:VCARD/i.test(raw)) return 'other';
    if (/^WIFI:/i.test(raw)) return 'other';
    if (/^mailto:/i.test(raw)) return 'other';
    if (/^tel:/i.test(raw)) return 'other';
    if (/^sms:/i.test(raw)) return 'other';
    if (/^geo:/i.test(raw)) return 'other';
    return '';
  }

  function toolKindFromUrl(url) {
    var host = bareHost(url);
    var path = String(url.pathname || '');
    if (host === 'meet.google.com') return 'other';
    if (host === 'teams.microsoft.com' || host === 'teams.live.com') return 'other';
    if (host === 'zoom.us' || endsWithLabel(host, 'zoom.us')) return 'other';
    if (host === 'forms.gle') return 'other';
    if (host === 'docs.google.com' && /\/forms(\/|$)/i.test(path)) return 'other';
    if (host === 'apps.apple.com' || host === 'itunes.apple.com' || host === 'play.google.com') return 'other';
    if (host === 'music.apple.com' || endsWithLabel(host, 'music.apple.com')) return 'other';
    if (host === 'open.spotify.com' || host === 'spotify.link' || host === 'spotify.com' || endsWithLabel(host, 'spotify.com')) return 'other';
    if (host === 't.me' || host === 'telegram.me' || endsWithLabel(host, 'telegram.org')) return 'other';
    if (host === 'discord.gg' || host === 'discord.com') return 'other';
    if (host === 'wa.me' || host === 'chat.whatsapp.com' || host === 'api.whatsapp.com' || host === 'whatsapp.com') return 'other';
    if (host === 'calendly.com' || endsWithLabel(host, 'calendly.com')) return 'other';
    if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com' || endsWithLabel(host, 'youtube.com')) return 'other';
    if (host === 'linkedin.com' || endsWithLabel(host, 'linkedin.com')) return 'other';
    if (host === 'linktr.ee' || host === 'linktr.biz' || endsWithLabel(host, 'linktr.ee') || endsWithLabel(host, 'linktr.biz')) return 'other';
    if (host === 'maps.google.com' || (host === 'google.com' && /^\/maps(\/|$)/i.test(path))) return 'other';
    return '';
  }

  function toUrl(raw) {
    if (/\s/.test(raw)) fail(spaceError());
    var candidate = raw;
    if (/^[a-z][a-z0-9+.-]*:/i.test(candidate) && !/^https?:/i.test(candidate)) fail(schemeError());
    if (!/^https?:\/\//i.test(candidate)) {
      if (/^\/\//.test(candidate)) {
        candidate = 'https:' + candidate;
      } else if (/^[a-z0-9.-]+\.[a-z]{2,}([/:?#]|$)/i.test(candidate)) {
        candidate = 'https://' + candidate.replace(/^\/\//, '');
      } else {
        fail(customError());
      }
    }
    var url;
    try {
      url = new URL(candidate);
    } catch (e) {
      fail('That does not look like a valid Facebook Page URL. Paste a public facebook.com/username or www.facebook.com/username link. It was not encoded.');
    }
    if (url.username || url.password) {
      fail('Paste the Facebook Page link without a username or password in the URL. It was not encoded.');
    }
    var protocol = String(url.protocol || '').toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') fail(schemeError());
    if (url.port && url.port !== '443' && url.port !== '80') {
      fail('That link uses an unexpected port. Paste the normal https://www.facebook.com or https://facebook.com URL. It was not encoded.');
    }
    return url;
  }

  function rejectHost(url) {
    var host = bareHost(url);
    var kind = facebookHostKind(host);
    if (kind === 'page') return;
    if (kind) failHost(kind);
    if (endsWithLabel(host, 'qrstatic.app')) fail(ourShortLinkError());
    if (matchesList(host, SHORT_SUFFIXES)) fail(shortLinkError());
    if (toolKindFromUrl(url)) fail(otherToolError());
    fail(customError());
  }

  function readParts(url) {
    var path = String(url.pathname || '/');
    if (/%2f|%5c/i.test(path)) fail(invalidPathError());
    var trimmed = path.replace(/\/+$/, '');
    if (/\/{2,}/.test(trimmed)) fail(invalidPathError());
    if (!trimmed) return [];
    var parts = trimmed.split('/').filter(function (p) { return p.length > 0; });
    try {
      parts = parts.map(function (p) { return decodeURIComponent(p); });
    } catch (e) {
      fail(invalidPathError());
    }
    if (parts.some(function (p) { return /[\/\\?#]/.test(p) || p === '.' || p === '..'; })) {
      fail(invalidPathError());
    }
    return parts;
  }

  function classify(parts) {
    if (!parts.length) return 'missing';
    var root = String(parts[0]).toLowerCase();
    if (root === 'l.php' || root === 'lm.php') return 'wrapper-path';
    if (has(RESERVED, root)) return RESERVED[root];
    if (parts.length > 1) return 'multi';
    return 'ok';
  }

  function failKind(kind) {
    if (kind === 'login') fail(loginError());
    if (kind === 'settings') fail(settingsError());
    if (kind === 'help') fail(helpError());
    if (kind === 'site') fail(siteError());
    if (kind === 'group') fail(groupError());
    if (kind === 'event') fail(eventError());
    if (kind === 'reel') fail(reelError());
    if (kind === 'watch') fail(watchError());
    if (kind === 'story') fail(storyError());
    if (kind === 'marketplace') fail(marketplaceError());
    if (kind === 'gaming') fail(gamingError());
    if (kind === 'ads') fail(adsError());
    if (kind === 'pages') fail(pagesError());
    if (kind === 'people') fail(peopleError());
    if (kind === 'profile') fail(profileError());
    if (kind === 'messages') fail(messagesError());
    if (kind === 'account') fail(accountError());
    if (kind === 'jobs') fail(jobsError());
    if (kind === 'live') fail(liveError());
    if (kind === 'share') fail(shareError());
    if (kind === 'commerce') fail(commerceError());
    if (kind === 'tab') fail(tabError());
    if (kind === 'multi') fail(multiError());
    if (kind === 'missing') fail(missingError());
    if (kind === 'wrapper-path') fail(pathWrapperError());
    fail(invalidPathError());
  }

  function usernameProblem(seg) {
    if (seg.indexOf('@') !== -1) return atError();
    if (/\s/.test(seg)) return spaceError();
    if (seg.indexOf('_') !== -1) return underscoreError();
    if (seg.indexOf('-') !== -1) return hyphenError();
    if (!/^[A-Za-z0-9.]+$/.test(seg)) return invalidCharError();
    if (/^[0-9]+$/.test(seg)) return digitsError();
    if (seg.length < 5) return shortError();
    if (!/[A-Za-z0-9]/.test(seg)) return noAlnumError();
    return '';
  }

  function applyQuery(url) {
    var keys = [];
    var stripped = false;
    url.searchParams.forEach(function (_value, key) { keys.push(key); });
    var i;
    for (i = 0; i < keys.length; i++) {
      var key = keys[i];
      var lower = String(key || '').toLowerCase();
      var values = url.searchParams.getAll(key);
      if (isTrackingKey(lower)) {
        url.searchParams.delete(key);
        stripped = true;
        continue;
      }
      if (values.length !== 1) fail(extraParamError());
      var value = String(values[0] == null ? '' : values[0]);
      if (has(REDIRECT_KEYS, lower) || /:\/\//.test(value) || /javascript:/i.test(value)) fail(redirectError());
      if (isAuthKey(lower) || lower === 'login' || lower === 'password' || lower === 'signup') fail(loginParamError());
      fail(extraParamError());
    }
    return stripped;
  }

  /**
   * @param {string} input
   * @returns {{
   *   payload: string,
   *   url: string,
   *   type: string,
   *   username: string,
   *   host: string,
   *   warning: string,
   *   normalized: boolean,
   *   strippedTracking: boolean
   * }}
   */
  function normalizeFacebookPage(input) {
    var raw = cleanInput(input);
    if (!raw) fail(emptyError());
    if (/^@/.test(raw)) fail(atDisplayError());
    if (toolKindFromText(raw)) fail(otherToolError());
    var url = toUrl(raw);
    rejectHost(url);
    var parts = readParts(url);
    var kind = classify(parts);
    if (kind !== 'ok') failKind(kind);
    var username = parts[0];
    var problem = usernameProblem(username);
    if (problem) fail(problem);
    var strippedTracking = applyQuery(url);
    if (url.search) fail(extraParamError());
    var payload = 'https://www.facebook.com/' + username;
    return {
      payload: payload,
      url: payload,
      type: 'page',
      username: username,
      host: 'www.facebook.com',
      warning: SHARE_WARNING,
      normalized: payload !== raw,
      strippedTracking: strippedTracking
    };
  }

  /**
   * @param {{payload: string}} built
   */
  function assertStaticFacebookPagePayload(built) {
    var payload = built && built.payload;
    if (typeof payload !== 'string' || !payload) fail('Refusing to encode an empty payload.');
    if (!/^https:\/\/www\.facebook\.com\/[A-Za-z0-9.]{5,}$/.test(payload)) {
      fail('Refusing to encode a link that is not an HTTPS www.facebook.com public Page URL.');
    }
    if (/[?#]|qrstatic\.app|javascript:/i.test(payload)) {
      fail('Refusing to encode a short link, redirect, hash, or tracking parameter. Nothing was encoded.');
    }
    var again;
    try {
      again = normalizeFacebookPage(payload);
    } catch (e) {
      fail('Refusing to encode a link that is not a public Facebook Page URL.');
    }
    if (!again || again.payload !== payload) {
      fail('Refusing to encode a link that is not a public Facebook Page URL.');
    }
    return built;
  }

  function buildFacebookPagePayload(input) {
    return assertStaticFacebookPagePayload(normalizeFacebookPage(input));
  }

  global.FacebookPagePayload = {
    buildFacebookPagePayload: buildFacebookPagePayload,
    assertStaticFacebookPagePayload: assertStaticFacebookPagePayload
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
