const mockIntegration = (name: string) =>
  jest.fn((options: unknown) => ({ name, options }));

jest.mock('@sentry/nestjs', () => ({
  init: jest.fn(),
  httpIntegration: mockIntegration('Http'),
  openAIIntegration: mockIntegration('OpenAI'),
  vercelAIIntegration: mockIntegration('VercelAI'),
}));
jest.mock('@sentry/nextjs', () => ({ init: jest.fn() }));

import * as SentryNest from '@sentry/nestjs';
import * as SentryNext from '@sentry/nextjs';
import { initializeSentry } from './initialize.sentry';
import { initializeSentryBasic } from '../../../react-shared-libraries/src/sentry/initialize.sentry.next.basic';

const SECRETS = [
  'texto do meu post',
  'prompt escrito para a ia',
  'cliente@exemplo.com',
  'senha-secreta',
  'token-secreto',
  'cookie-secreto',
  'Bearer abc',
];

const dirtyEvent = () => ({
  event_id: 'e1',
  message: 'texto do meu post',
  release: 'luna-social@9.9.9',
  tags: { service: 'backend', extra: 'cliente@exemplo.com' },
  user: { email: 'cliente@exemplo.com', ip_address: '10.0.0.1' },
  request: {
    url: 'https://luna.example/api?access_token=token-secreto',
    query_string: 'access_token=token-secreto',
    data: { password: 'senha-secreta', content: 'texto do meu post' },
    cookies: { auth: 'cookie-secreto' },
    headers: { Authorization: 'Bearer abc' },
  },
  breadcrumbs: [{ category: 'console', message: 'prompt escrito para a ia' }],
  extra: { prompt: 'prompt escrito para a ia' },
  contexts: { ai: { input: 'prompt escrito para a ia' } },
  transaction: 'GET /api?access_token=token-secreto',
  exception: {
    values: [
      {
        type: 'TypeError',
        value: 'falhou para cliente@exemplo.com: texto do meu post',
        stacktrace: {
          frames: [
            {
              filename: '/app/posts.service.js?token=token-secreto',
              lineno: 42,
              vars: { password: 'senha-secreta' },
              context_line: 'const x = "senha-secreta"',
            },
          ],
        },
      },
    ],
  },
});

const expectClean = (sent: unknown) => {
  const json = JSON.stringify(sent);
  for (const secret of SECRETS) {
    expect(json).not.toContain(secret);
  }
};

describe('Sentry da Luna Social', () => {
  const env = process.env;
  beforeAll(() => {
    process.env = {
      ...env,
      NEXT_PUBLIC_SENTRY_DSN: 'https://chave@sentry.invalid/1',
      NEXT_PUBLIC_VERSION: '9.9.9',
    };
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterAll(() => {
    process.env = env;
    jest.restoreAllMocks();
  });

  const checkOptions = (options: any, service: string) => {
    expect(options.sendDefaultPii).toBe(false);
    expect(options.enableLogs).toBe(false);
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.profilesSampleRate).toBeUndefined();
    expect(options.replaysSessionSampleRate).toBeUndefined();
    expect(options.replaysOnErrorSampleRate).toBeUndefined();
    expect(options.beforeBreadcrumb({})).toBeNull();
    expect(options.release).toBe('luna-social@9.9.9');
    expect(options.initialScope.tags.service).toBe(service);
    expect(JSON.stringify(options)).not.toMatch(/postiz/i);

    const sent = options.beforeSend(dirtyEvent());
    expectClean(sent);
    expect(sent.exception.values[0].type).toBe('TypeError');
    expect(sent.exception.values[0].value).toBeUndefined();
    expect(sent.exception.values[0].stacktrace.frames[0]).toMatchObject({
      filename: '/app/posts.service.js',
      lineno: 42,
    });
    expect(options.beforeSend({ message: 'texto do meu post' })).toBeNull();
  };

  it('backend: tudo desligado e nada pessoal sai', () => {
    initializeSentry('backend');

    checkOptions((SentryNest.init as jest.Mock).mock.calls[0][0], 'backend');
    for (const integration of [
      SentryNest.openAIIntegration,
      SentryNest.vercelAIIntegration,
    ]) {
      expect(integration).toHaveBeenCalledWith({
        recordInputs: false,
        recordOutputs: false,
      });
    }
    expect(SentryNest.httpIntegration).toHaveBeenCalledWith({
      maxIncomingRequestBodySize: 'none',
    });
  });

  it('tela: mesmas regras', () => {
    initializeSentryBasic(
      'production',
      'https://chave@sentry.invalid/1',
      'frontend-browser'
    );

    checkOptions(
      (SentryNext.init as jest.Mock).mock.calls[0][0],
      'frontend-browser'
    );
  });
});
