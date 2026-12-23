import * as Sentry from '@sentry/nestjs';
import { sentryBaseOptions } from '@gitroom/helpers/sentry/scrub';

export const initializeSentry = (appName: string) => {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    return null;
  }

  try {
    const options = sentryBaseOptions(appName);
    Sentry.init({
      ...options,
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
      integrations: [
        Sentry.httpIntegration({ maxIncomingRequestBodySize: 'none' }),
        Sentry.openAIIntegration({
          recordInputs: false,
          recordOutputs: false,
        }),
        Sentry.vercelAIIntegration({
          recordInputs: false,
          recordOutputs: false,
        }),
      ],
    });
    console.log(`Sentry ligado: ${appName} ${options.release || ''}`);
  } catch (err) {
    console.log(err);
  }
  return true;
};
