(function (global) {
  'use strict';

  /**
   * Public Twitch channel URLs only: https://www.twitch.tv/{channel}.
   * Accepts twitch.tv, www.twitch.tv, and m.twitch.tv (host is
   * case-insensitive). Scheme may be omitted, http://, or https://.
   * HTTPS www host, strip hash, strip trailing slash, strip every query
   * parameter (utm_*, fbclid, gclid, tt_medium, tt_content, referrer,
   * and any other query). Channel names keep the pasted letter case.
   * The QR holds that URL directly.
   * No network request, no redirect follow, no short-link unwrap, no
   * signup, and no affiliate or tracking parameter added.
   * Twitch 2FA / Authenticator otpauth:// strings are not encoded here.
   * Login, TV activation, non-channel subdomains, reserved paths, and
   * multi-segment paths stay out of the code.
   * This does not bypass a login wall or open a private dashboard.
   */

  var RESERVED = {
    directory: true, downloads: true, jobs: true, p: true, prime: true,
    turbo: true, wallet: true, inventory: true, drops: true,
    subscriptions: true, settings: true, friends: true, messages: true,
    whispers: true, search: true, videos: true, clips: true, popout: true,
    embed: true, moderator: true, u: true, user: true, users: true,
    team: true, teams: true, squad: true, login: true, logout: true,
    signup: true, register: true, activate: true, auth: true, oauth: true,
    oauth2: true, sso: true, security: true, privacy: true, terms: true,
    legal: true, help: true, support: true, about: true, blog: true,
    press: true, brand: true, developers: true, dev: true,
    creatorcamp: true, broadcast: true, dashboard: true, studio: true,
    store: true, shop: true, merch: true, gift: true, gifts: true,
    bits: true, ads: true, advertise: true, partners: true,
    affiliates: true, mobile: true, tv: true, console: true,
    'annual-recap': true, recap: true, events: true, event: true,
    categories: true, tags: true, following: true, browse: true,
    explore: true, home: true, index: true, api: true, graphql: true,
    status: true, safety: true, guidelines: true,
    'community-guidelines': true
  };

  var LOGIN_PATH = {
    activate: true, login: true, signup: true, logout: true,
    register: true, auth: true, oauth: true, oauth2: true, sso: true
  };

  var AUTH_HOST = {
    'id.twitch.tv': true,
    'passport.twitch.tv': true
  };

  var SHORT_SUFFIXES = [
    'bit.ly', 'bitly.com', 'tinyurl.com', 'tiny.cc', 't.co', 'goo.gl',
    'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rebrand.ly', 'rb.gy', 't.ly',
    'short.io', 'lnk.to', 'ffm.to', 'smarturl.it', 'tr.ee',
    'onelink.me', 'app.link', 'branch.io', 'bnc.lt', 'qrco.de', 'flowcode.com',
    'bit.do', 'tiny.one', 'dub.sh', 'smart.link', 'lnkd.in'
  ];

  var SHARE_WARNING = 'Share only a public Twitch channel URL you have the right to share. QRStatic is not official Twitch and is not affiliated with Twitch. This QR does not bypass a login wall, a TV activation flow, or a private dashboard. If the channel name changes, the account is deleted, or the channel is banned, a code that was already printed can stop opening that channel and must be remade from the current public URL. This page does not assume an old name redirects to a new one.';

  function fail(message) {
    throw new Error(message);
  }

  function has(map, key) {
    return Object.prototype.hasOwnProperty.call(map, key);
  }

  function endsWithLabel(host, suffix) {
    return host === suffix || host.slice(-(suffix.length + 1)) === '.' + suffix;
  }

  function matchesList(host, list) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (endsWithLabel(host, list[i])) return true;
    }
    return false;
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
    return 'Paste a public Twitch channel URL: twitch.tv/channel, www.twitch.tv/channel, or m.twitch.tv/channel. Nothing was encoded.';
  }

  function missingError() {
    return 'That Twitch URL is missing the channel name. Paste a public channel such as https://www.twitch.tv/yourchannel. It was not encoded.';
  }

  function domainError() {
    return 'That is not a public Twitch channel on twitch.tv, www.twitch.tv, or m.twitch.tv. Other websites are not encoded. It was not encoded.';
  }

  function shortLinkError() {
    return 'That is a short link. This page does not follow it and does not encode it. Paste the public Twitch channel URL. It was not encoded.';
  }

  function ourShortLinkError() {
    return 'That is a short link or redirect on qrstatic.app, not a public Twitch channel URL. This page does not follow redirects and does not put qrstatic.app inside the QR. It was not encoded.';
  }

  function authHostError(host) {
    return 'That is ' + host + ', a Twitch login or account host, not a public channel URL. This page only encodes public channel links. It does not encode TV activation codes or account login. It was not encoded.';
  }

  function subdomainError(host) {
    return 'That Twitch host (' + host + ') is not a public channel host. This page only accepts twitch.tv, www.twitch.tv, and m.twitch.tv. Other Twitch subdomains such as clips, dashboard, help, player, and embed are not encoded. It was not encoded.';
  }

  function loginPathError(segment) {
    return 'That is a Twitch login, signup, or activation path (/' + segment + '), not a public channel URL. This page only encodes public channel links. It does not encode TV activation codes or account login. It was not encoded.';
  }

  function reservedError(segment) {
    return 'That is a reserved Twitch path (/' + segment + '), not a public channel. Paths such as /directory, /videos, /clips, /login, /signup, /activate, /settings, /dashboard, and /popout are not encoded. It was not encoded.';
  }

  function deepPathError() {
    return 'That Twitch URL has more than one path segment. This page only encodes the public channel itself, shaped as https://www.twitch.tv/yourchannel, not /videos, /clip/..., /schedule, /about, /directory/game/..., or /popout/.../chat. Paste the main channel link. It was not encoded.';
  }

  function channelError() {
    return 'That Twitch channel name is invalid. A channel name must be 3–25 characters, start with a letter or digit, and use only letters, digits, and underscores. It was not encoded.';
  }

  function totpError() {
    return 'That is a Twitch 2FA / Authenticator otpauth:// string, not a public channel URL. This page does not encode two-factor setup codes. Use totp-qr-code-generator.html for 2FA / Authenticator QR codes. It was not encoded.';
  }

  function schemeError() {
    return 'Use an http(s) Twitch channel URL. Other schemes such as javascript: and data: are not encoded.';
  }

  function spaceError() {
    return 'That link contains a space. Paste one Twitch channel URL with no extra text. It was not encoded.';
  }

  function invalidPathError() {
    return 'That Twitch path looks invalid. Copy the public channel URL again. It was not encoded.';
  }

  function xssError() {
    return 'That input looks like a script or markup string, not a public Twitch channel URL. It was not encoded.';
  }

  function userinfoError() {
    return 'Paste the Twitch link without a username or password in the URL. It was not encoded.';
  }

  function portError() {
    return 'That link uses an unexpected port. Paste the normal https://www.twitch.tv URL. It was not encoded.';
  }

  function bareHost(url) {
    return String(url.hostname || '').toLowerCase().replace(/\.+$/, '');
  }

  function validChannel(name) {
    return /^[A-Za-z0-9][A-Za-z0-9_]{2,24}$/.test(name);
  }

  function looksLikeXss(raw) {
    return /<\s*script|javascript:|data:text\/html|onerror\s*=|onload\s*=/i.test(raw);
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
        fail(domainError());
      }
    }
    var url;
    try {
      url = new URL(candidate);
    } catch (e) {
      fail('That does not look like a valid Twitch URL. Paste twitch.tv/channel, www.twitch.tv/channel, or m.twitch.tv/channel. It was not encoded.');
    }
    if (url.username || url.password) fail(userinfoError());
    var protocol = String(url.protocol || '').toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') fail(schemeError());
    if (url.port && url.port !== '443' && url.port !== '80') fail(portError());
    return url;
  }

  function rejectHost(url) {
    var host = bareHost(url);
    if (host === 'twitch.tv' || host === 'www.twitch.tv' || host === 'm.twitch.tv') return;
    if (has(AUTH_HOST, host)) fail(authHostError(host));
    if (endsWithLabel(host, 'twitch.tv')) fail(subdomainError(host));
    if (endsWithLabel(host, 'qrstatic.app')) fail(ourShortLinkError());
    if (matchesList(host, SHORT_SUFFIXES)) fail(shortLinkError());
    fail(domainError());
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
    if (parts.some(function (p) { return /[\/\\?#]/.test(p) || p === '.' || p === '..' || /\s/.test(p); })) {
      fail(invalidPathError());
    }
    return parts;
  }

  function fromParts(parts, raw, stripped) {
    if (!parts.length) fail(missingError());
    var channel = parts[0];
    var lower = String(channel).toLowerCase();
    if (has(LOGIN_PATH, lower)) fail(loginPathError(lower));
    if (has(RESERVED, lower)) fail(reservedError(lower));
    if (parts.length > 1) fail(deepPathError());
    if (!validChannel(channel)) fail(channelError());
    var payload = 'https://www.twitch.tv/' + channel;
    return {
      payload: payload,
      url: payload,
      type: 'channel',
      channel: channel,
      host: 'www.twitch.tv',
      warning: SHARE_WARNING,
      normalized: payload !== raw,
      strippedTracking: !!stripped
    };
  }

  /**
   * @param {string} input
   * @returns {{
   *   payload: string,
   *   url: string,
   *   type: string,
   *   channel: string,
   *   host: string,
   *   warning: string,
   *   normalized: boolean,
   *   strippedTracking: boolean
   * }}
   */
  function normalizeTwitch(input) {
    var raw = cleanInput(input);
    if (!raw) fail(emptyError());
    if (/^otpauth:/i.test(raw)) fail(totpError());
    if (looksLikeXss(raw)) fail(xssError());
    var url = toUrl(raw);
    rejectHost(url);
    var stripped = !!(url.search || url.hash);
    return fromParts(readParts(url), raw, stripped);
  }

  /**
   * @param {{payload: string}} built
   */
  function assertStaticTwitchPayload(built) {
    var payload = built && built.payload;
    if (typeof payload !== 'string' || !payload) fail('Refusing to encode an empty payload.');
    if (!/^https:\/\/www\.twitch\.tv\/[A-Za-z0-9][A-Za-z0-9_]{2,24}$/.test(payload)) {
      fail('Refusing to encode a link that is not an HTTPS www.twitch.tv public channel URL.');
    }
    if (/[?#]|qrstatic\.app|javascript:|otpauth:/i.test(payload)) {
      fail('Refusing to encode a short link, redirect, hash, query, or tracking parameter. Nothing was encoded.');
    }
    var channel = payload.slice('https://www.twitch.tv/'.length);
    if (has(RESERVED, channel.toLowerCase()) || has(LOGIN_PATH, channel.toLowerCase())) {
      fail('Refusing to encode a reserved Twitch path. Nothing was encoded.');
    }
    var again;
    try {
      again = normalizeTwitch(payload);
    } catch (e) {
      fail('Refusing to encode a link that is not a public Twitch channel URL.');
    }
    if (!again || again.payload !== payload) {
      fail('Refusing to encode a link that is not a public Twitch channel URL.');
    }
    return built;
  }

  function buildTwitchPayload(input) {
    return assertStaticTwitchPayload(normalizeTwitch(input));
  }

  global.TwitchPayload = {
    buildTwitchPayload: buildTwitchPayload,
    assertStaticTwitchPayload: assertStaticTwitchPayload
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
