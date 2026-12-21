(function (global) {
  'use strict';

  /**
   * Public GitHub profile and repository URLs only:
   * https://github.com/{owner} and https://github.com/{owner}/{repo}.
   * HTTPS, strip www, strip a trailing slash, strip a trailing .git on the
   * repository name. Shorthands @owner and owner/repo are accepted.
   * Query strings and hashes are rejected. Deep paths, reserved top-level
   * routes, gist.github.com, raw.githubusercontent.com, *.github.io, short
   * links, and other hosts stay out of the code.
   * The QR holds that URL directly.
   * No network request, no redirect follow, no short-link unwrap, no
   * signup, and no tracking parameter added.
   * GitHub 2FA / Authenticator otpauth:// strings are not encoded here.
   * This does not bypass a login wall or open a private repository.
   */

  var RESERVED = {
    login: true, logout: true, signup: true, signin: true, join: true,
    sessions: true, session: true, settings: true, explore: true,
    marketplace: true, pricing: true, features: true, topics: true,
    trending: true, notifications: true, pulls: true, issues: true,
    sponsors: true, orgs: true, new: true, search: true, about: true,
    security: true, enterprise: true, dashboard: true, collections: true,
    events: true, watching: true, stars: true, account: true, apps: true,
    organizations: true, codespaces: true, copilot: true, gist: true,
    gists: true, site: true, contact: true, team: true, teams: true,
    repositories: true, projects: true, packages: true, discussions: true,
    users: true, showcases: true, readme: true, mobile: true, desktop: true,
    open_source: true, 'open-source': true, education: true, shop: true,
    git_guides: true, 'git-guides': true, resources: true, solutions: true,
    customer_stories: true, 'customer-stories': true, premium_support: true,
    'premium-support': true, security_lab: true, 'security-lab': true,
    ad_choices: true, 'ad-choices': true, accessibility: true, sitemap: true,
    mcp: true, models: true, universe: true, partners: true, careers: true,
    press: true, blog: true, support: true, help: true, status: true,
    legal: true, terms: true, privacy: true, cookies: true, home: true,
    homepage: true, nonprofit: true, why_github: true, 'why-github': true
  };

  var SHORT_SUFFIXES = [
    'bit.ly', 'bitly.com', 'tinyurl.com', 'tiny.cc', 't.co', 'goo.gl',
    'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rebrand.ly', 'rb.gy', 't.ly',
    'short.io', 'lnk.to', 'ffm.to', 'smarturl.it', 'tr.ee',
    'onelink.me', 'app.link', 'branch.io', 'bnc.lt', 'qrco.de', 'flowcode.com',
    'bit.do', 'tiny.one', 'dub.sh', 'smart.link', 'lnkd.in'
  ];

  var SHARE_WARNING = 'Share only a public GitHub profile or repository URL you have the right to share. QRStatic is not official GitHub. This QR does not bypass a login wall or open a private repository. If the username or repository name changes, the account is removed, or the repository is deleted or made private, a code that was already printed can stop opening that page and must be remade from the current public URL. This page does not assume an old name redirects to a new one.';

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
    return 'Paste a public GitHub profile or repository URL: github.com/owner or github.com/owner/repo. You can also paste @owner or owner/repo. Nothing was encoded.';
  }

  function missingError() {
    return 'That GitHub URL is missing the owner. Paste a public profile such as github.com/owner or a repository such as github.com/owner/repo. It was not encoded.';
  }

  function domainError() {
    return 'That is not a public GitHub profile or repository on github.com. Other websites are not encoded. It was not encoded.';
  }

  function gistError() {
    return 'That is gist.github.com, not a public GitHub profile or repository on github.com. Gist URLs are not encoded. It was not encoded.';
  }

  function rawError() {
    return 'That is raw.githubusercontent.com, not a public GitHub profile or repository page. Raw file URLs are not encoded. It was not encoded.';
  }

  function pagesError() {
    return 'That is a *.github.io GitHub Pages host, not github.com/{owner} or github.com/{owner}/{repo}. It was not encoded.';
  }

  function githubSubError() {
    return 'That GitHub host is not github.com or www.github.com. Other GitHub subdomains are not encoded. It was not encoded.';
  }

  function shortLinkError() {
    return 'That is a short link. This page does not follow it and does not encode it. Paste the public github.com profile or repository URL. It was not encoded.';
  }

  function ourShortLinkError() {
    return 'That is a short link or redirect on qrstatic.app, not a public GitHub URL. This page does not follow redirects and does not put qrstatic.app inside the QR. It was not encoded.';
  }

  function reservedError(segment) {
    return 'That is a reserved GitHub path (/' + segment + '), not a public profile or repository. Top-level routes such as /login, /signup, /settings, /explore, /marketplace, /pricing, /features, /topics, /trending, /notifications, /pulls, /issues, /sponsors, /orgs, /new, /search, /about, /security, /enterprise, /join, and /sessions are not encoded. It was not encoded.';
  }

  function deepPathError() {
    return 'That GitHub URL has more than two path segments. This page only encodes a public profile or repository, not a deep path such as /issues, /pull/1, /blob/..., /tree/..., /releases, /actions, or /wiki. It was not encoded.';
  }

  function queryError() {
    return 'That GitHub URL contains a query string. This page does not encode ?query parameters. Paste the plain profile or repository URL. It was not encoded.';
  }

  function hashError() {
    return 'That GitHub URL contains a hash. This page does not encode #hash fragments. Paste the plain profile or repository URL. It was not encoded.';
  }

  function ownerError() {
    return 'That GitHub username is invalid. An owner name must be 1–39 letters, digits, or single hyphens, cannot start or end with a hyphen, and cannot contain --. It was not encoded.';
  }

  function repoError() {
    return 'That GitHub repository name is invalid. A repository name cannot be . or .. and must use valid GitHub repository naming characters. It was not encoded.';
  }

  function totpError() {
    return 'That is a GitHub 2FA / Authenticator otpauth:// string, not a public profile or repository URL. This page does not encode two-factor setup codes. Use totp-qr-code-generator.html for 2FA / Authenticator QR codes. It was not encoded.';
  }

  function schemeError() {
    return 'Use an http(s) GitHub URL, @owner, or owner/repo. Other schemes are not encoded.';
  }

  function spaceError() {
    return 'That link contains a space. Paste one GitHub profile or repository URL with no extra text. It was not encoded.';
  }

  function invalidPathError() {
    return 'That GitHub path looks invalid. Copy the public profile or repository URL again. It was not encoded.';
  }

  function bareHost(url) {
    var host = String(url.hostname || '').toLowerCase().replace(/\.+$/, '');
    if (host.indexOf('www.') === 0) host = host.slice(4);
    return host;
  }

  function validOwner(name) {
    if (!name || name.length < 1 || name.length > 39) return false;
    if (name.charAt(0) === '-' || name.charAt(name.length - 1) === '-') return false;
    if (name.indexOf('--') !== -1) return false;
    return /^[A-Za-z0-9-]+$/.test(name);
  }

  function stripGitSuffix(name) {
    if (/\.git$/i.test(name)) return name.slice(0, -4);
    return name;
  }

  function validRepo(name) {
    if (!name || name === '.' || name === '..') return false;
    if (name.length > 100) return false;
    if (/[\/\\?#\s]/.test(name)) return false;
    return /^[A-Za-z0-9._-]+$/.test(name);
  }

  function looksLikeOwnerRepo(raw) {
    return /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+(?:\.git)?\/?$/.test(raw);
  }

  function rawPathname(candidate) {
    var withoutHash = String(candidate || '').split('#')[0];
    var withoutQuery = withoutHash.split('?')[0];
    var scheme = withoutQuery.match(/^https?:\/\/[^/]+(\/.*)?$/i);
    if (scheme) return scheme[1] || '/';
    var bare = withoutQuery.match(/^(?:\/\/)?[^/]+(\/.*)?$/);
    if (bare && /[.]/.test(withoutQuery.split('/')[0].replace(/^\/\//, ''))) return bare[1] || '/';
    return '';
  }

  function rejectDotSegments(pathname) {
    var parts = String(pathname || '').split('/');
    var i;
    for (i = 0; i < parts.length; i++) {
      var decoded = parts[i];
      try { decoded = decodeURIComponent(parts[i]); } catch (e) { fail(invalidPathError()); }
      if (decoded === '.' || decoded === '..') fail(repoError());
    }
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
      fail('That does not look like a valid GitHub URL. Paste github.com/owner or github.com/owner/repo. It was not encoded.');
    }
    if (url.username || url.password) {
      fail('Paste the GitHub link without a username or password in the URL. It was not encoded.');
    }
    var protocol = String(url.protocol || '').toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') fail(schemeError());
    if (url.port && url.port !== '443' && url.port !== '80') {
      fail('That link uses an unexpected port. Paste the normal https://github.com URL. It was not encoded.');
    }
    return url;
  }

  function rejectHost(url) {
    var host = bareHost(url);
    if (host === 'github.com') return;
    if (host === 'gist.github.com' || endsWithLabel(host, 'gist.github.com')) fail(gistError());
    if (host === 'raw.githubusercontent.com' || endsWithLabel(host, 'raw.githubusercontent.com')) fail(rawError());
    if (endsWithLabel(host, 'github.io')) fail(pagesError());
    if (endsWithLabel(host, 'githubusercontent.com')) fail(rawError());
    if (endsWithLabel(host, 'github.com')) fail(githubSubError());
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
    if (parts.some(function (p) { return /[\/\\?#]/.test(p) || /\s/.test(p); })) {
      fail(invalidPathError());
    }
    return parts;
  }

  function fromParts(parts, raw) {
    if (!parts.length) fail(missingError());
    var owner = parts[0];
    if (has(RESERVED, String(owner).toLowerCase())) fail(reservedError(String(owner).toLowerCase()));
    if (!validOwner(owner)) fail(ownerError());
    if (parts.length === 1) {
      var profile = 'https://github.com/' + owner;
      return {
        payload: profile,
        url: profile,
        type: 'profile',
        owner: owner,
        repo: '',
        host: 'github.com',
        warning: SHARE_WARNING,
        normalized: profile !== raw
      };
    }
    if (parts.length > 2) fail(deepPathError());
    if (parts[1] === '.' || parts[1] === '..') fail(repoError());
    var repo = stripGitSuffix(parts[1]);
    if (!validRepo(repo)) fail(repoError());
    var payload = 'https://github.com/' + owner + '/' + repo;
    return {
      payload: payload,
      url: payload,
      type: 'repository',
      owner: owner,
      repo: repo,
      host: 'github.com',
      warning: SHARE_WARNING,
      normalized: payload !== raw
    };
  }

  /**
   * @param {string} input
   * @returns {{
   *   payload: string,
   *   url: string,
   *   type: string,
   *   owner: string,
   *   repo: string,
   *   host: string,
   *   warning: string,
   *   normalized: boolean
   * }}
   */
  function normalizeGitHub(input) {
    var raw = cleanInput(input);
    if (!raw) fail(emptyError());
    if (/^otpauth:/i.test(raw)) fail(totpError());
    if (raw.indexOf('?') !== -1) fail(queryError());
    if (raw.indexOf('#') !== -1) fail(hashError());

    if (raw.charAt(0) === '@') {
      var handle = raw.slice(1).replace(/\/+$/, '');
      if (!handle || handle.indexOf('/') !== -1) fail(ownerError());
      return fromParts([handle], raw);
    }

    if (looksLikeOwnerRepo(raw)) {
      var bits = raw.replace(/\/+$/, '').split('/');
      return fromParts(bits, raw);
    }

    var url = toUrl(raw);
    if (url.search) fail(queryError());
    if (url.hash) fail(hashError());
    rejectDotSegments(rawPathname(raw.indexOf('://') === -1 && raw.indexOf('//') !== 0 ? 'https://' + raw : raw));
    rejectHost(url);
    return fromParts(readParts(url), raw);
  }

  /**
   * @param {{payload: string}} built
   */
  function assertStaticGitHubPayload(built) {
    var payload = built && built.payload;
    if (typeof payload !== 'string' || !payload) fail('Refusing to encode an empty payload.');
    if (!/^https:\/\/github\.com\/[A-Za-z0-9-]+(?:\/[A-Za-z0-9._-]+)?$/.test(payload)) {
      fail('Refusing to encode a link that is not an HTTPS github.com profile or repository URL.');
    }
    if (/[?#]|qrstatic\.app|javascript:|\.git$/i.test(payload)) {
      fail('Refusing to encode a short link, redirect, hash, query, or .git suffix. Nothing was encoded.');
    }
    var again;
    try {
      again = normalizeGitHub(payload);
    } catch (e) {
      fail('Refusing to encode a link that is not a public GitHub profile or repository URL.');
    }
    if (!again || again.payload !== payload) {
      fail('Refusing to encode a link that is not a public GitHub profile or repository URL.');
    }
    return built;
  }

  function buildGitHubPayload(input) {
    return assertStaticGitHubPayload(normalizeGitHub(input));
  }

  global.GitHubPayload = {
    buildGitHubPayload: buildGitHubPayload,
    assertStaticGitHubPayload: assertStaticGitHubPayload
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
