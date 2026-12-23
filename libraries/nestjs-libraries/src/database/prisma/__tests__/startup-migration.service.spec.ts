import 'reflect-metadata';

// O tipo RepostService no construtor puxa integration.manager (nostr-tools e
// ESM e quebra o ts-jest); mock segue o padrao dos demais specs do repo.
jest.mock('@gitroom/nestjs-libraries/integrations/integration.manager', () => ({
  IntegrationManager: class {},
}));
jest.mock('@gitroom/nestjs-libraries/redis/redis.service', () => ({
  ioRedis: {},
}));

import { StartupMigrationService } from '../startup-migration.service';

describe('StartupMigrationService.cleanupExpiredUnmatchedComments', () => {
  let service: StartupMigrationService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      providerCredential: { count: jest.fn().mockResolvedValue(0) },
      organization: { count: jest.fn().mockResolvedValue(0) },
      integration: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      repostRule: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      repostRuleDestination: { upsert: jest.fn() },
      unmatchedComment: {
        count: jest.fn(),
        deleteMany: jest.fn(),
      },
      flow: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn(),
      $executeRawUnsafe: jest.fn(),
    };
    service = new StartupMigrationService(
      prisma,
      {
        reconcileWorkflows: jest.fn().mockResolvedValue({ started: 0 }),
      } as any,
      {
        ensureRefreshTokensCronWorkflow: jest
          .fn()
          .mockResolvedValue(undefined),
      } as any
    );
  });

  it('deve ser no-op quando nao ha PENDING > 30 dias', async () => {
    prisma.unmatchedComment.count.mockResolvedValue(0);

    await service.onModuleInit();

    expect(prisma.unmatchedComment.deleteMany).not.toHaveBeenCalled();
  });

  it('deve deletar PENDING anteriores ao cutoff de 30 dias', async () => {
    prisma.unmatchedComment.count.mockResolvedValue(5);
    prisma.unmatchedComment.deleteMany.mockResolvedValue({ count: 5 });

    await service.onModuleInit();

    expect(prisma.unmatchedComment.deleteMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: 'PENDING',
        createdAt: expect.objectContaining({ lt: expect.any(Date) }),
      }),
    });
  });

  it('nao deve derrubar o boot quando deleteMany falha', async () => {
    prisma.unmatchedComment.count.mockResolvedValue(3);
    prisma.unmatchedComment.deleteMany.mockRejectedValue(
      new Error('DB connection lost')
    );

    // Nao lanca — apenas loga
    await expect(service.onModuleInit()).resolves.toBeUndefined();
  });
});

describe('StartupMigrationService.backfillFlowsToDefaultProfile', () => {
  let service: StartupMigrationService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      providerCredential: { count: jest.fn().mockResolvedValue(0) },
      organization: { count: jest.fn().mockResolvedValue(0) },
      integration: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      repostRule: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      repostRuleDestination: { upsert: jest.fn() },
      unmatchedComment: {
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn(),
      },
      flow: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn(),
      $executeRawUnsafe: jest.fn(),
    };
    service = new StartupMigrationService(
      prisma,
      {
        reconcileWorkflows: jest.fn().mockResolvedValue({ started: 0 }),
      } as any,
      {
        ensureRefreshTokensCronWorkflow: jest
          .fn()
          .mockResolvedValue(undefined),
      } as any
    );
  });

  it('deve ser no-op quando nao ha flow com profileId null', async () => {
    prisma.flow.count.mockResolvedValue(0);

    await service.onModuleInit();

    expect(prisma.$executeRawUnsafe).not.toHaveBeenCalled();
  });

  it('deve rodar UPDATE atribuindo flows null ao perfil Default', async () => {
    prisma.flow.count.mockResolvedValue(2);

    await service.onModuleInit();

    expect(prisma.flow.count).toHaveBeenCalledWith({
      where: { profileId: null },
    });
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE "Flow"')
    );
  });

  it('nao deve derrubar o boot quando o UPDATE falha', async () => {
    prisma.flow.count.mockResolvedValue(1);
    prisma.$executeRawUnsafe.mockRejectedValue(new Error('DB down'));

    await expect(service.onModuleInit()).resolves.toBeUndefined();
  });
});

describe('StartupMigrationService.reconcileRefreshTokensCron', () => {
  const buildPrisma = () => ({
    providerCredential: { count: jest.fn().mockResolvedValue(0) },
    organization: { count: jest.fn().mockResolvedValue(0) },
    integration: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    repostRule: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    repostRuleDestination: { upsert: jest.fn() },
    unmatchedComment: {
      count: jest.fn().mockResolvedValue(0),
      deleteMany: jest.fn(),
    },
    flow: { count: jest.fn().mockResolvedValue(0) },
    $transaction: jest.fn(),
    $executeRawUnsafe: jest.fn(),
  });

  const buildService = (ensure: jest.Mock) =>
    new StartupMigrationService(
      buildPrisma() as any,
      { reconcileWorkflows: jest.fn().mockResolvedValue({ started: 0 }) } as any,
      { ensureRefreshTokensCronWorkflow: ensure } as any
    );

  it('garante o workflow cron de refresh (singleton) no boot', async () => {
    const ensure = jest.fn().mockResolvedValue(undefined);

    await buildService(ensure).onModuleInit();

    expect(ensure).toHaveBeenCalledTimes(1);
  });

  it('nao derruba o boot quando o start do cron falha', async () => {
    const ensure = jest.fn().mockRejectedValue(new Error('temporal down'));

    await expect(buildService(ensure).onModuleInit()).resolves.toBeUndefined();
  });
});

// Linhas Skool gravadas antes de 23/10/2026 sao JWTs assinados com o JSON que
// o cliente enviou (oraculo de forja fechado no extension-refresh). A migracao
// reescreve em AES so com os cookies esperados.
describe('StartupMigrationService.migrateSkoolExtensionCookies', () => {
  const ORIGINAL_SECRET = process.env.JWT_SECRET;
  const secret = 'segredo-de-teste';
  // eslint-free: jsonwebtoken e CJS; sign real para o verifyJWT do helper
  const { sign } = jest.requireActual('jsonwebtoken') as typeof import('jsonwebtoken');
  const { AuthService } = jest.requireActual(
    '@gitroom/helpers/auth/auth.service'
  ) as typeof import('@gitroom/helpers/auth/auth.service');

  const build = () => {
    const prisma = {
      integration: {
        count: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new StartupMigrationService(
      prisma as any,
      {} as any,
      {} as any
    );
    const warn = jest
      .spyOn((service as any).logger, 'warn')
      .mockImplementation(() => undefined);
    jest.spyOn((service as any).logger, 'log').mockImplementation(() => undefined);
    const run = () => (service as any).migrateSkoolExtensionCookies();
    return { prisma, run, warn };
  };

  const row = (customInstanceDetails: string, id = 'int-1') => ({
    id,
    organizationId: 'org-1',
    customInstanceDetails,
  });

  beforeAll(() => {
    process.env.JWT_SECRET = secret;
  });

  afterAll(() => {
    if (ORIGINAL_SECRET === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = ORIGINAL_SECRET;
  });

  it('nao faz nada quando nenhuma linha esta no formato JWT (count guard)', async () => {
    const { prisma, run } = build();
    prisma.integration.count.mockResolvedValue(0);

    await run();

    expect(prisma.integration.findMany).not.toHaveBeenCalled();
    expect(prisma.integration.count).toHaveBeenCalledWith({
      where: {
        providerIdentifier: 'skool',
        customInstanceDetails: { startsWith: 'eyJ' },
      },
    });
  });

  it('converte um JWT legitimo para AES contendo apenas os cookies', async () => {
    const { prisma, run, warn } = build();
    prisma.integration.count.mockResolvedValue(1);
    prisma.integration.findMany.mockResolvedValue([
      row(sign({ client_id: 'cid', auth_token: 'tok' }, secret)),
    ]);

    await run();

    const data = prisma.integration.update.mock.calls[0][0].data;
    expect(
      JSON.parse(AuthService.fixedDecryption(data.customInstanceDetails))
    ).toEqual({ client_id: 'cid', auth_token: 'tok' });
    expect(data.customInstanceDetails.startsWith('eyJ')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it('descarta claims extras (adulteracao) e registra aviso', async () => {
    const { prisma, run, warn } = build();
    prisma.integration.count.mockResolvedValue(1);
    prisma.integration.findMany.mockResolvedValue([
      row(
        sign(
          { client_id: 'cid', auth_token: 'tok', id: 'vitima', saasName: 'x' },
          secret
        )
      ),
    ]);

    await run();

    const data = prisma.integration.update.mock.calls[0][0].data;
    expect(
      JSON.parse(AuthService.fixedDecryption(data.customInstanceDetails))
    ).toEqual({ client_id: 'cid', auth_token: 'tok' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('id, saasName'));
  });

  it('marca para reconexao quando o JWT nao tem os cookies ou nao verifica', async () => {
    const { prisma, run } = build();
    prisma.integration.count.mockResolvedValue(2);
    prisma.integration.findMany.mockResolvedValue([
      row(sign({ client_id: 'cid' }, secret), 'int-sem-token'),
      row(sign({ client_id: 'cid', auth_token: 'tok' }, 'outro'), 'int-outro-segredo'),
    ]);

    await run();

    expect(prisma.integration.update).toHaveBeenCalledWith({
      where: { id: 'int-sem-token' },
      data: { refreshNeeded: true },
    });
    expect(prisma.integration.update).toHaveBeenCalledWith({
      where: { id: 'int-outro-segredo' },
      data: { refreshNeeded: true },
    });
  });
});

describe('StartupMigrationService: nova tentativa ate o Temporal responder', () => {
  const build = (ensure: jest.Mock, reconcile: jest.Mock) => {
    const count = { count: jest.fn().mockResolvedValue(0) };
    const prisma = {
      providerCredential: count,
      organization: count,
      integration: { ...count, findMany: jest.fn().mockResolvedValue([]) },
      repostRule: { ...count, findMany: jest.fn().mockResolvedValue([]) },
      unmatchedComment: count,
      statusEvent: count,
      flow: count,
    };
    const service = new StartupMigrationService(
      prisma as any,
      { reconcileWorkflows: reconcile } as any,
      { ensureRefreshTokensCronWorkflow: ensure } as any
    );
    const error = jest
      .spyOn((service as any).logger, 'error')
      .mockImplementation(() => undefined);
    // Outros passos da partida logam seus proprios erros neste prisma falso.
    const errors = () =>
      error.mock.calls.filter(([msg]) => String(msg).startsWith('reconcile'));
    return { service, errors };
  };
  const ok = () => jest.fn().mockResolvedValue({ total: 0, reconciled: 0 });
  const notReady = new Error('Temporal Service is not initialized');

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('tenta de novo a cada 5s e nao registra erro quando consegue', async () => {
    const ensure = jest
      .fn()
      .mockRejectedValueOnce(notReady)
      .mockRejectedValueOnce(notReady)
      .mockResolvedValue({});
    const { service, errors } = build(ensure, ok());

    await service.onModuleInit();
    await jest.advanceTimersByTimeAsync(10_000);

    expect(ensure).toHaveBeenCalledTimes(3);
    expect(errors()).toHaveLength(0);
  });

  it('desiste na 12a tentativa e registra um erro so', async () => {
    const ensure = jest.fn().mockRejectedValue(notReady);
    const { service, errors } = build(ensure, ok());

    await service.onModuleInit();
    await jest.advanceTimersByTimeAsync(120_000);

    expect(ensure).toHaveBeenCalledTimes(12);
    expect(errors()).toHaveLength(1);
  });

  it('repete o repost enquanto sobrar regra sem workflow', async () => {
    const reconcile = jest
      .fn()
      .mockResolvedValueOnce({ total: 2, reconciled: 0 })
      .mockResolvedValue({ total: 2, reconciled: 2 });
    const { service, errors } = build(jest.fn().mockResolvedValue({}), reconcile);

    await service.onModuleInit();
    await jest.advanceTimersByTimeAsync(5_000);

    expect(reconcile).toHaveBeenCalledTimes(2);
    expect(errors()).toHaveLength(0);
  });
});
