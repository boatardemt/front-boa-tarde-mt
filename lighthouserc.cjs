module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npx vite preview --port 4173',
      startServerReadyPattern: 'Local',
      url: [
        'http://localhost:4173/',
        'http://localhost:4173/all',
        'http://localhost:4173/latest',
        'http://localhost:4173/article/erika-hilton-aciona-a-justica-e-exige-direito-de-resposta-do-sbt-apos-declaracoes-de-ratinho',
      ],
      numberOfRuns: 3,
      settings: {
        preset: 'desktop',
        throttling: {
          rttMs: 40,
          throughputKbps: 10240,
          cpuSlowdownMultiplier: 1,
        },
        screenEmulation: {
          mobile: false,
          width: 1350,
          height: 940,
          deviceScaleFactor: 1,
          disabled: false,
        },
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci/reports',
    },
    assert: {
      assertions: {
        'categories:performance':    ['warn',  { minScore: 0.85 }],
        'categories:accessibility':  ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn',  { minScore: 0.9  }],
        'categories:seo':            ['warn',  { minScore: 0.9  }],

        'largest-contentful-paint':  ['warn',  { maxNumericValue: 2500 }],
        'cumulative-layout-shift':   ['warn',  { maxNumericValue: 0.1  }],
        'total-blocking-time':       ['warn',  { maxNumericValue: 400  }],
        'first-contentful-paint':    ['warn',  { maxNumericValue: 2000 }],

        'uses-text-compression':     'warn',
        'offscreen-images':          'warn',
        'unused-javascript':         'warn',
        'modern-image-formats':      'warn',
      },
    },
  },
};
