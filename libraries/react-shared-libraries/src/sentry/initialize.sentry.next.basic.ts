import * as Sentry from '@sentry/nextjs';
import { sentryBaseOptions } from '@gitroom/helpers/sentry/scrub';

export const initializeSentryBasic = (
  environment: string,
  dsn: string,
  service: 'frontend-browser' | 'frontend-server'
) => {
  if (!dsn) {
    return;
  }

  try {
    const options = sentryBaseOptions(service);
    Sentry.init({
      ...options,
      dsn,
      environment: environment || 'development',
      // Sem sessao, gravacao de tela, profiling, console nem feedback.
      integrations: (defaults) =>
        defaults.filter((integration) => integration.name !== 'BrowserSession'),
      ignoreErrors: [
        /^Failed to fetch/i,
        /^Load failed/i,
        /^NetworkError when attempting to fetch resource/i,
      ],
    });
    // eslint-disable-next-line no-console
    console.log(`Sentry ligado: ${service} ${options.release || ''}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Sentry.init failed:', err);
  }
};
