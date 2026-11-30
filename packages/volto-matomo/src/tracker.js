/**
 * A Matomo tracker on top of the Matomo JavaScript tracking code: every call
 * pushes an instruction to window._paq, which matomo.js runs. See
 * https://developer.matomo.org/guides/tracking-javascript-guide and
 * https://developer.matomo.org/guides/spa-tracking.
 *
 * createInstance takes the options of createInstance in
 * @datapunt/matomo-tracker-react, which this add-on used before, so the
 * settings in config.settings.matomo keep working:
 *
 * - configurations: object of extra instructions, { name: argument }
 * - heartBeat: { active, seconds }, on with 15 seconds by default
 * - linkTracking: outlink and download tracking, true by default
 * - disabled: true to load nothing
 */

const pushInstruction = (name, ...args) => {
  window._paq.push([name, ...args]);
};

/** Sends the instruction in data for href and documentTitle. */
const track = ({
  data,
  documentTitle = window.document.title,
  href = window.location.href,
  customDimensions,
}) => {
  if (Array.isArray(customDimensions)) {
    customDimensions.forEach(({ id, value }) =>
      pushInstruction('setCustomDimension', id, value),
    );
  }
  pushInstruction('setCustomUrl', href);
  pushInstruction('setDocumentTitle', documentTitle);
  pushInstruction(...data);
};

/** Matomo's tracking code: tracker URL, site and settings, then matomo.js. */
const setUp = ({
  urlBase,
  siteId,
  userId,
  trackerUrl,
  srcUrl,
  heartBeat,
  linkTracking = true,
  configurations = {},
}) => {
  const base = urlBase.endsWith('/') ? urlBase : `${urlBase}/`;
  pushInstruction('setTrackerUrl', trackerUrl ?? `${base}matomo.php`);
  pushInstruction('setSiteId', siteId);
  if (userId) pushInstruction('setUserId', userId);
  Object.entries(configurations).forEach(([name, argument]) =>
    pushInstruction(name, argument),
  );
  if (!heartBeat || heartBeat.active) {
    pushInstruction('enableHeartBeatTimer', heartBeat?.seconds ?? 15);
  }
  pushInstruction('enableLinkTracking', linkTracking);

  const script = document.createElement('script');
  script.type = 'text/javascript';
  script.async = true;
  script.defer = true;
  script.src = srcUrl || `${base}matomo.js`;
  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  } else {
    document.head.appendChild(script);
  }
};

export const createInstance = (options) => {
  if (!options.urlBase) throw new Error('Matomo urlBase is required.');
  if (!options.siteId) throw new Error('Matomo siteId is required.');

  // Set up Matomo once per page: when _paq already has instructions, an
  // earlier instance (or the site itself) did.
  window._paq = window._paq || [];
  if (window._paq.length === 0 && !options.disabled) setUp(options);

  const tracker = {
    pushInstruction: (name, ...args) => {
      pushInstruction(name, ...args);
      return tracker;
    },
    trackPageView: (params) => track({ ...params, data: ['trackPageView'] }),
    trackEvent: ({ category, action, name, value, ...params }) => {
      if (!category || !action) {
        throw new Error('Error: category and action are required.');
      }
      track({ ...params, data: ['trackEvent', category, action, name, value] });
    },
    trackSiteSearch: ({ keyword, category, count, ...params }) => {
      if (!keyword) throw new Error('Error: keyword is required.');
      track({
        ...params,
        data: ['trackSiteSearch', keyword, category, count],
      });
    },
    trackLink: ({ href, linkType = 'link' }) =>
      pushInstruction('trackLink', href, linkType),
  };
  return tracker;
};
