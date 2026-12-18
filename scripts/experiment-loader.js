const isExperimentationEnabled = (doc) => doc.head.querySelector([
  '[name^="experiment"]',
  '[name^="campaign-"]',
  '[name^="audience-"]',
  '[property^="campaign:"]',
  '[property^="audience:"]',
].join(','))
  || [...doc.querySelectorAll('.section-metadata div')]
    .some((element) => /Experiment|Campaign|Audience/i.test(element.textContent));

export async function runExperimentation(doc, config) {
  if (!isExperimentationEnabled(doc)) {
    window.addEventListener('message', (event) => {
      if (event.data?.type === 'hlx:experimentation-get-config') {
        event.source.postMessage({
          type: 'hlx:experimentation-config',
          config: { experiments: [], audiences: [], campaigns: [] },
          source: 'no-experiments',
        }, '*');
      }
    });
    return null;
  }

  try {
    const { loadEager } = await import('../plugins/experimentation/src/index.js');
    return await loadEager(doc, config);
  } catch (error) {
    console.error('Failed to load experimentation module (eager):', error);
    return null;
  }
}

export async function runExperimentationLazy(doc, config) {
  const { host, hostname, origin } = window.location;
  const isPreview = hostname === 'localhost'
    || hostname.endsWith('.page')
    || (typeof config.isProd === 'function' && !config.isProd())
    || (config.prodHost && ![host, hostname, origin].includes(config.prodHost));
  if (!isPreview) return null;

  try {
    const { loadLazy } = await import('../plugins/experimentation/src/index.js');
    return await loadLazy(doc, config);
  } catch (error) {
    console.error('Failed to load experimentation module (lazy):', error);
    return null;
  }
}
