// Unico lugar que decide o que sai para o Sentry: so tipo do erro, arquivo,
// linha, servico e versao. Tudo que nao esta listado aqui fica de fora.

const path = (file?: string) => file?.split(/[?#]/)[0];

export const scrubEvent = (event: any): any => {
  const values = event?.exception?.values;
  // Sem excecao (captureMessage) sobraria so a mensagem, que e apagada.
  if (!values?.length) {
    return null;
  }

  return {
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    sdk: event.sdk,
    tags: { service: event.tags?.service },
    exception: {
      values: values.map((value: any) => ({
        type: value.type,
        mechanism: value.mechanism && {
          type: value.mechanism.type,
          handled: value.mechanism.handled,
        },
        stacktrace: value.stacktrace && {
          frames: value.stacktrace.frames?.map((frame: any) => ({
            filename: path(frame.filename),
            lineno: frame.lineno,
            colno: frame.colno,
            in_app: frame.in_app,
          })),
        },
      })),
    },
  };
};

export const sentryBaseOptions = (service: string) => {
  const version = process.env.NEXT_PUBLIC_VERSION;
  return {
    release: version ? `luna-social@${version}` : undefined,
    initialScope: { tags: { service } },
    sendDefaultPii: false,
    enableLogs: false,
    enableMetrics: false,
    sendClientReports: false,
    // Sem tracesSampleRate: tracing desligado.
    beforeBreadcrumb: (): null => null,
    beforeSendTransaction: (): null => null,
    beforeSend: (event: any): any => scrubEvent(event),
  };
};
