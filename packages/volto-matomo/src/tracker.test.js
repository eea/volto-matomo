import { createInstance } from './tracker';

const matomoScripts = () =>
  Array.from(document.querySelectorAll('script[src]'));

describe('createInstance', () => {
  beforeEach(() => {
    delete window._paq;
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.title = 'Page title';
  });

  it('requires urlBase and siteId', () => {
    expect(() => createInstance({ siteId: 1 })).toThrow('urlBase');
    expect(() => createInstance({ urlBase: 'https://m.example/' })).toThrow(
      'siteId',
    );
  });

  it('sets up Matomo and loads matomo.js', () => {
    createInstance({ urlBase: 'https://m.example', siteId: 3 });
    expect(window._paq).toEqual([
      ['setTrackerUrl', 'https://m.example/matomo.php'],
      ['setSiteId', 3],
      ['enableHeartBeatTimer', 15],
      ['enableLinkTracking', true],
    ]);
    const scripts = matomoScripts();
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe('https://m.example/matomo.js');
    expect(scripts[0].async).toBe(true);
  });

  it('loads matomo.js before the first script of the page', () => {
    document.body.innerHTML = '<script id="first"></script>';
    createInstance({ urlBase: 'https://m.example/', siteId: 3 });
    expect(document.getElementById('first').previousSibling.src).toBe(
      'https://m.example/matomo.js',
    );
  });

  it('takes the options of config.settings.matomo', () => {
    createInstance({
      urlBase: 'https://m.example/',
      siteId: 3,
      userId: 'user',
      trackerUrl: 'https://t.example/track.php',
      srcUrl: 'https://t.example/track.js',
      heartBeat: { active: true, seconds: 30 },
      linkTracking: false,
      configurations: { disableCookies: true, setSecureCookie: true },
    });
    expect(window._paq).toEqual([
      ['setTrackerUrl', 'https://t.example/track.php'],
      ['setSiteId', 3],
      ['setUserId', 'user'],
      ['disableCookies', true],
      ['setSecureCookie', true],
      ['enableHeartBeatTimer', 30],
      ['enableLinkTracking', false],
    ]);
    expect(matomoScripts()[0].src).toBe('https://t.example/track.js');
  });

  it('can switch off the heart beat timer', () => {
    createInstance({
      urlBase: 'https://m.example/',
      siteId: 3,
      heartBeat: { active: false },
    });
    expect(window._paq.map(([name]) => name)).not.toContain(
      'enableHeartBeatTimer',
    );
  });

  it('loads nothing when disabled', () => {
    const tracker = createInstance({
      urlBase: 'https://m.example/',
      siteId: 3,
      disabled: true,
    });
    expect(window._paq).toEqual([]);
    expect(matomoScripts()).toHaveLength(0);
    tracker.trackPageView({ href: '/page' });
    expect(window._paq).toHaveLength(3);
  });

  it('sets up Matomo only once per page', () => {
    createInstance({ urlBase: 'https://m.example/', siteId: 3 });
    const instructions = window._paq.length;
    createInstance({ urlBase: 'https://m.example/', siteId: 4 });
    expect(window._paq).toHaveLength(instructions);
    expect(matomoScripts()).toHaveLength(1);
  });
});

describe('tracker', () => {
  let tracker;

  beforeEach(() => {
    window._paq = ['set up already'];
    document.title = 'Page title';
    tracker = createInstance({ urlBase: 'https://m.example/', siteId: 3 });
  });

  const sent = () => window._paq.slice(1);

  it('tracks a page view for href and documentTitle', () => {
    tracker.trackPageView({ href: '/page', documentTitle: 'Page' });
    expect(sent()).toEqual([
      ['setCustomUrl', '/page'],
      ['setDocumentTitle', 'Page'],
      ['trackPageView'],
    ]);
  });

  it('tracks the current address and title by default', () => {
    tracker.trackPageView();
    expect(sent()).toEqual([
      ['setCustomUrl', window.location.href],
      ['setDocumentTitle', 'Page title'],
      ['trackPageView'],
    ]);
  });

  it('sets custom dimensions before tracking', () => {
    tracker.trackPageView({
      href: '/page',
      customDimensions: [{ id: 1, value: 'one' }],
    });
    expect(sent()[0]).toEqual(['setCustomDimension', 1, 'one']);
  });

  it('tracks an event', () => {
    tracker.trackEvent({
      category: 'Video',
      action: 'Play',
      name: 'Intro',
      value: 2,
      href: '/page',
    });
    expect(sent()).toEqual([
      ['setCustomUrl', '/page'],
      ['setDocumentTitle', 'Page title'],
      ['trackEvent', 'Video', 'Play', 'Intro', 2],
    ]);
    expect(() => tracker.trackEvent({ category: 'Video' })).toThrow();
  });

  it('tracks a site search', () => {
    tracker.trackSiteSearch({
      keyword: 'water',
      category: 'news',
      count: 4,
      href: '/search',
    });
    expect(sent()[2]).toEqual(['trackSiteSearch', 'water', 'news', 4]);
    expect(() => tracker.trackSiteSearch({})).toThrow();
  });

  it('tracks a link, as an outlink by default', () => {
    tracker.trackLink({ href: 'https://example.com' });
    tracker.trackLink({ href: '/file.pdf', linkType: 'download' });
    expect(sent()).toEqual([
      ['trackLink', 'https://example.com', 'link'],
      ['trackLink', '/file.pdf', 'download'],
    ]);
  });

  it('pushes any instruction', () => {
    expect(tracker.pushInstruction('addTracker', 'url', 5)).toBe(tracker);
    expect(sent()).toEqual([['addTracker', 'url', 5]]);
  });
});
