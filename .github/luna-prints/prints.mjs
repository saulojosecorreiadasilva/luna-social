import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'http://localhost:4007';
const OUT = '/tmp/prints';
const EMAIL = 'teste@example.com';
const PASS = process.env.TEST_PASS;
const SIZES = { pc: { width: 1440, height: 900 }, cel: { width: 390, height: 844 } };
const report = [];
const note = (line) => {
  report.push(line);
  console.log(line);
};
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = (viewport, extra = {}) =>
  browser.newContext({ viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', ...extra });

let failed = false;
const is404 = async (page) => (await page.getByText('This page could not be found').count()) > 0;

// Conteudo cortado: passa da tela ou de um pai que esconde o excesso.
const findClipped = (page) =>
  page.evaluate(() => {
    const out = new Set();
    for (const el of document.querySelectorAll('body *')) {
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!text && !el.matches('input,select,textarea,button,img,a')) continue;
      if (el.closest('svg,[aria-hidden="true"],.copilotKitWindow')) continue;
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (!r.width || !r.height || style.visibility === 'hidden' || style.opacity === '0') continue;
      let left = 0;
      let right = window.innerWidth;
      let wanted = false; // rolagem lateral de proposito ou reticencias
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.textOverflow === 'ellipsis') wanted = true;
        if (a === el) continue;
        // So as faixas que rolam de proposito; uma tela ou modal que rola para o lado e defeito.
        if (a.matches('.luna-scroll-x, .luna-agent-channels div')) wanted = true;
        if (s.overflowX !== 'visible') {
          const b = a.getBoundingClientRect();
          left = Math.max(left, b.left);
          right = Math.min(right, b.right);
        }
      }
      if (!wanted && (r.right > right + 1.5 || r.left < left - 1.5))
        out.add((el.textContent.trim() || el.getAttribute('aria-label') || el.tagName).slice(0, 30));
    }
    // Texto saindo do cartao ou do botao que o envolve.
    const boxed = (el) => {
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (a.matches('button') || parseFloat(s.borderLeftWidth) > 0 || s.backgroundColor !== 'rgba(0, 0, 0, 0)') return a;
        if (s.textOverflow === 'ellipsis' || /hidden|auto|scroll/.test(s.overflowX)) return null;
      }
      return null;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest('svg,[aria-hidden="true"],script,style,.copilotKitWindow')) continue;
      const box = boxed(el);
      if (!box || getComputedStyle(el).visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const b = box.getBoundingClientRect();
      for (const r of range.getClientRects()) {
        if (r.width && (r.left < b.left - 1.5 || r.right > b.right + 1.5 || r.top < b.top - 4 || r.bottom > b.bottom + 4)) out.add(`fora do cartao: ${n.textContent.trim().slice(0, 30)}`);
      }
    }
    return [...out].slice(0, 8);
  });

// O campo de escrever do assistente tem de estar inteiro na tela e sem nada por cima.
const checkComposer = async (page, name) => {
  const problem = await page.evaluate(() => {
    const field = document.querySelector('.luna-agent-main textarea');
    if (!field) return 'campo de escrever nao encontrado';
    const r = field.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
    if (r.bottom > window.innerHeight + 1 || r.top < 0) return 'campo de escrever fora da tela';
    return top === field || field.contains(top) ? '' : 'campo de escrever coberto';
  });
  if (problem) failed = true;
  note(`${name}: ${problem ? 'FALHOU ' + problem : 'campo de escrever visivel'}`);
};

// Rola tudo ate o fim: nada pode ficar atras da barra de baixo.
const findCovered = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('.luna-bar');
    if (!bar || !bar.getClientRects().length) return [];
    for (const el of [document.scrollingElement, ...document.querySelectorAll('body *')]) el.scrollTop = el.scrollHeight;
    const top = bar.getBoundingClientRect().top;
    const out = new Set();
    for (const el of document.querySelectorAll('.luna-content *')) {
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!text && !el.matches('input,select,textarea,button')) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.bottom > top + 1.5) out.add((el.textContent.trim() || el.tagName).slice(0, 30));
    }
    for (const el of [document.scrollingElement, ...document.querySelectorAll('body *')]) el.scrollTop = 0;
    return [...out].slice(0, 5);
  });

async function shot(page, name) {
  await page.waitForTimeout(2000);
  if (await is404(page)) {
    failed = true;
    note(`FALHOU ${name}: pagina 404 em ${new URL(page.url()).pathname}`);
  }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const info = await page.evaluate(() => {
    const small = new Set();
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own || !el.getClientRects().length || el.closest('svg')) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 13) small.add(el.textContent.trim().slice(0, 30));
    }
    return { scroll: document.documentElement.scrollWidth, width: window.innerWidth, small: [...small].slice(0, 8) };
  });
  const overlap = await page.evaluate(() => {
    const out = [];
    const box = (el) => el.getBoundingClientRect();
    const panel = document.querySelector('.luna-menu-panel');
    if (panel) {
      for (const item of document.querySelectorAll('#left-menu a, #left-menu button')) {
        if (box(item).right > box(panel).right + 0.5) out.push(`menu passa da borda: ${item.textContent.trim()}`);
        const label = item.lastElementChild;
        if (label && label.scrollWidth > label.clientWidth) out.push(`menu com texto cortado: ${item.textContent.trim()}`);
      }
    }
    const balloon = document.querySelector('.copilotKitButton');
    if (balloon) {
      const a = box(balloon);
      for (const button of document.querySelectorAll('button')) {
        const b = box(button);
        if (button !== balloon && /Agendar|Verifique|Publicar|rascunho/i.test(button.textContent) && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
          out.push(`balao encosta em: ${button.textContent.trim()}`);
      }
    }
    return out;
  });
  for (const problem of overlap) note(`${name}: ${problem}`);
  const badge = await page.evaluate(() => {
    const el = [...document.querySelectorAll('body *')].find(
      (e) => e.children.length === 0 && /Powered by CopilotKit/i.test(e.textContent) && e.getClientRects().length
    );
    return el ? `${el.parentElement.parentElement.className} | ${el.parentElement.outerHTML.slice(0, 200)}` : '';
  });
  if (badge) {
    failed = true;
    note(`${name}: FALHOU credito do CopilotKit na tela: ${badge}`);
  }
  const mobile = info.width < 768;
  const editor = name.startsWith('criar-post') || name.startsWith('tocar-no-post');
  const clipped = await findClipped(page);
  if (clipped.length) {
    // O editor de post so muda no item 3 da Etapa 2; no computador nada mudou de desenho.
    const fails = mobile && !editor;
    failed ||= fails;
    note(`${name}: ${fails ? 'FALHOU ' : ''}conteudo cortado${editor ? ' (editor, item 3)' : ''}: ${JSON.stringify(clipped)}`);
  }
  if (mobile && !editor) {
    const covered = await findCovered(page);
    if (covered.length) {
      failed = true;
      note(`${name}: FALHOU coberto pela barra: ${JSON.stringify(covered)}`);
    }
  }
  note(`${name}: largura ${info.width}, conteudo ${info.scroll}${info.scroll > info.width ? ' (ROLA PARA O LADO)' : ''}${info.small.length ? `, menor que 13px: ${JSON.stringify(info.small)}` : ''}`);
}

async function step(name, fn) {
  try {
    await fn();
  } catch (error) {
    failed = true;
    note(`FALHOU ${name}: ${String(error.message).split('\n')[0]}`);
  }
}

// 1. Login sem sessao, em varios tamanhos.
for (const [name, viewport] of Object.entries({ ...SIZES, tablet: { width: 900, height: 800 }, cel360: { width: 360, height: 740 }, celbaixo: { width: 390, height: 600 } })) {
  await step(`login-${name}`, async () => {
    const page = await (await context(viewport)).newPage();
    await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
    await shot(page, `login-${name}`);
  });
}

// 2. Usuario de teste e entrada pela tela.
const ctx = await context(SIZES.pc);
const page = await ctx.newPage();
const register = await page.request.post(`${BASE}/api/auth/register`, {
  data: { email: EMAIL, password: PASS, company: 'Teste', provider: 'LOCAL', providerToken: '' },
});
note(`cadastro do usuario de teste: ${register.status()}`);
await ctx.clearCookies();
await page.goto(`${BASE}/auth/login`, { waitUntil: 'networkidle' });
await page.fill('input[autocomplete="email"]', EMAIL);
await page.fill('input[autocomplete="current-password"]', PASS);
await page.click('button[type="submit"]');
await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30000 });
note('entrar pela tela: ok');
const session = await ctx.storageState();

// O verificador de 404 precisa reconhecer um endereco que nao existe.
await page.goto(`${BASE}/endereco-que-nao-existe`, { waitUntil: 'networkidle' });
const detects = await is404(page);
failed ||= !detects;
note(`verificador de 404: ${detects ? 'ok' : 'FALHOU'}`);
await page.setContent('<div style="width:100px;overflow:hidden;white-space:nowrap"><span>texto de proposito maior que a caixa que o esconde</span></div>');
const sees = (await findClipped(page)).length > 0;
failed ||= !sees;
note(`verificador de corte: ${sees ? 'ok' : 'FALHOU'}`);
await page.setContent('<div style="overflow:auto;width:100vw"><button style="width:40px;border:1px solid;white-space:nowrap">texto que nao cabe no botao</button><div style="width:2000px">largo</div></div>');
const found = await findClipped(page);
const spill = found.some((f) => f.startsWith('fora do cartao'));
failed ||= !spill;
note(`verificador de texto fora do cartao: ${spill ? 'ok' : 'FALHOU'}`);

async function screen(name, path, after) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    await step(`${name}-${size}`, async () => {
      const c = await context(viewport, { storageState: session });
      const p = await c.newPage();
      await p.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      await p.keyboard.press('Escape');
      if (after) await after(p);
      await shot(p, `${name}-${size}`);
      await c.close();
    });
  }
}

await screen('resultados-vazios', '/analytics');
await screen('conectar-redes', '/analytics', (p) => p.getByRole('button', { name: 'Conectar rede' }).click());

// 3. Canal falso, so no banco de teste: nao fala com nenhuma rede.
const sql = (query) =>
  execSync(`docker exec -i postiz-postgres psql -U postiz-user -d postiz-db-local -tA`, { input: query }).toString().trim();
sql(`INSERT INTO "Integration" (id,"internalId","organizationId",name,"providerIdentifier",type,token,"tokenExpiration","profileId","updatedAt","postingTimes")
  SELECT 'canal-teste','canal-teste',o.id,'Canal de teste','linkedin','social','falso','2035-01-01',
    (SELECT p.id FROM "Profile" p WHERE p."organizationId"=o.id AND p."isDefault" LIMIT 1), now(), '[{"time":740},{"time":1030},{"time":1320}]' FROM "Organization" o LIMIT 1;`);

// 4. Ponta a ponta pela API, com a sessao do usuario de teste.
await step('ponta-a-ponta', async () => {
  const when = new Date(Date.now() + 2 * 86400000);
  const body = (type) => ({
    type, shortLink: false, date: when.toISOString(), tags: [],
    posts: [{ integration: { id: 'canal-teste' }, value: [{ content: 'Post de teste', image: [] }], settings: { __type: 'linkedin' } }],
  });
  const call = async (label, method, path, data) => {
    const res = await page.request.fetch(`${BASE}/api${path}`, { method, data });
    note(`${label}: ${res.status()}${res.ok() ? '' : ' ' + (await res.text()).slice(0, 200)}`);
    return res.ok() ? res.json().catch(() => null) : null;
  };
  await call('criar rascunho', 'POST', '/posts', body('draft'));
  const scheduled = await call('agendar', 'POST', '/posts', body('schedule'));
  const id = scheduled?.[0]?.postId;
  await screen('calendario-com-posts-semana', '/launches?display=week');
  await screen('calendario-com-posts-mes', '/launches?display=month');
  if (id) {
    await call('editar a hora', 'PUT', `/posts/${id}/date`, { date: new Date(when.getTime() + 3600000).toISOString() });
    const group = sql(`SELECT "group" FROM "Post" WHERE id='${id.replace(/'/g, '')}';`);
    await call('apagar', 'DELETE', `/posts/${group}`);
  }
});

await screen('calendario-semana', '/launches?display=week');
await screen('calendario-mes', '/launches?display=month');
await screen('calendario-lista', '/launches?display=list');
await screen('criar-post', '/launches?display=month', (p) =>
  p.viewportSize().width < 768
    ? p.locator('.luna-plus').click()
    : p.locator('div.flex-1.flex.px-\\[5px\\]').last().click()
);
// Botao "Criar publicacao": a data deve ser o proximo horario livre, em Sao Paulo.
await step('criar-post-botao-pc', async () => {
  const c = await context(SIZES.pc, { storageState: session });
  const p = await c.newPage();
  await p.goto(`${BASE}/launches?display=month`, { waitUntil: 'networkidle' });
  const { date } = await (await p.request.get(`${BASE}/api/posts/find-slot`)).json();
  const expected = new Date(`${date}Z`)
    .toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
    .replace(',', '');
  await p.getByText('Criar publicação', { exact: true }).first().click();
  await p.getByText(expected).waitFor({ timeout: 15000 });
  note(`criar-post pelo botao: proximo horario livre (Sao Paulo) = ${expected}`);
  await shot(p, 'criar-post-botao-pc');
  await c.close();
});
await step('assistente-pc', async () => {
  const c = await context(SIZES.pc, { storageState: session });
  const p = await c.newPage();
  await p.goto(`${BASE}/agents`, { waitUntil: 'networkidle' });
  await shot(p, 'assistente-pc');
  await checkComposer(p, 'assistente-pc');
  const right = await p.evaluate(() => {
    const main = document.querySelector('.luna-agent-main').getBoundingClientRect();
    const threads = document.querySelector('.luna-agent-threads > *').getBoundingClientRect();
    return threads.left >= main.right - 1;
  });
  failed ||= !right;
  note(`assistente-pc: conversas a direita: ${right ? 'ok' : 'FALHOU'}`);
  await c.close();
});
await screen('midia', '/media');
// Abre pelo menu, como uma pessoa faria.
await screen('respostas', '/launches', async (p) => {
  if (p.viewportSize().width < 768) {
    await p.locator('.luna-bar button[aria-expanded]').click();
    await p.locator('.luna-more a[href="/automacoes"]').click();
  } else await p.locator('#left-menu a[href="/automacoes"]').click();
  await p.waitForURL((url) => url.pathname === '/automacoes');
  await p.waitForLoadState('networkidle');
});
await screen('configuracoes', '/settings');
await step('tema-claro', async () => {
  const c = await context(SIZES.pc, { storageState: session });
  await c.addCookies([{ name: 'mode', value: 'light', url: BASE }]);
  const p = await c.newPage();
  await p.goto(`${BASE}/launches?display=week`, { waitUntil: 'networkidle' });
  await shot(p, 'calendario-tema-claro-pc');
});

// Posts para a lista do celular: hoje, amanha, rascunho e um que nao saiu.
await step('posts-da-lista', async () => {
  const add = async (type, hours, content) => {
    const res = await page.request.post(`${BASE}/api/posts`, {
      data: {
        type, shortLink: false, date: new Date(Date.now() + hours * 3600000).toISOString(), tags: [],
        posts: [{ integration: { id: 'canal-teste' }, value: [{ content, image: [] }], settings: { __type: 'linkedin' } }],
      },
    });
    note(`post "${content}": ${res.status()}`);
    return res.ok() ? (await res.json())[0]?.postId : null;
  };
  await add('schedule', 2, 'Horario de fim de ano');
  await add('schedule', 26, 'Tres sinais de que voce perde cliente');
  await add('schedule', 74, 'Metas para o ano que vem');
  await add('draft', 30, 'Rascunho de promocao');
  const bad = await add('schedule', 50, 'Post que nao saiu');
  if (bad) sql(`UPDATE "Post" SET state='ERROR' WHERE id='${bad.replace(/'/g, '')}';`);
});

const MOBILE = {
  cel: SIZES.cel,
  cel360: { width: 360, height: 740 },
  celbaixo: { width: 390, height: 660 },
};
const TABS = {
  calendario: '/launches', assistente: '/agents', metricas: '/analytics', midia: '/media',
  divulgacoes: '/plugs', automacoes: '/automacoes', historico: '/automacoes/logs',
  integracoes: '/third-party', configuracoes: '/settings',
};
for (const [size, viewport] of Object.entries(MOBILE)) {
  for (const [name, path] of Object.entries({ ...TABS, mais: '/launches' })) {
    await step(`menu-${name}-${size}`, async () => {
      const c = await context(viewport, { storageState: session, hasTouch: true });
      const p = await c.newPage();
      await p.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
      // Simula a area segura de um iPhone com tela baixa.
      if (size === 'celbaixo') await p.addStyleTag({ content: ':root{--luna-safe:34px}' });
      if (name === 'mais') await p.locator('.luna-bar button[aria-expanded]').click();
      await shot(p, `menu-${name}-${size}`);
      if (name === 'assistente') {
        // O aviso de erro (CI sem chave de IA) cobre a faixa de canais.
        await p.waitForTimeout(6000);
        await p.screenshot({ path: `${OUT}/assistente-canais-${size}.png` });
        await p.locator('.luna-agent-toggle').click();
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${OUT}/assistente-conversas-${size}.png` });
        const open = await p.locator('.luna-agent-threads > *').isVisible();
        failed ||= !open;
        note(`assistente-conversas-${size}: ${open ? 'ok' : 'FALHOU lista nao abriu'}`);
        await p.locator('.luna-agent-toggle').click();
        await checkComposer(p, `menu-${name}-${size}`);
        // Teclado aberto: campo em foco e metade da altura.
        await p.locator('.luna-agent-main textarea').focus();
        await p.setViewportSize({ width: viewport.width, height: 420 });
        await p.waitForTimeout(800);
        await p.screenshot({ path: `${OUT}/assistente-teclado-${size}.png` });
        await checkComposer(p, `assistente-teclado-${size}`);
      }
      await c.close();
    });
  }
}
// Tocar num post da lista abre o editor de sempre.
await step('tocar-no-post-cel', async () => {
  const c = await context(SIZES.cel, { storageState: session, hasTouch: true });
  const p = await c.newPage();
  await p.goto(`${BASE}/launches`, { waitUntil: 'networkidle' });
  await p.locator('.luna-card').first().click();
  await p.getByRole('button', { name: 'Salvar como rascunho', exact: true }).waitFor({ timeout: 15000 });
  await shot(p, 'tocar-no-post-cel');
  await c.close();
});

await step('conectar-redes-cel360', async () => {
  const c = await context({ width: 360, height: 740 }, { storageState: session });
  const p = await c.newPage();
  await p.goto(`${BASE}/analytics`, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Conectar rede' }).click();
  await shot(p, 'conectar-redes-cel360');
  await c.close();
});

// 5. Cadastro fechado.
execSync('DISABLE_REGISTRATION=true docker compose up -d postiz', { cwd: process.env.GITHUB_WORKSPACE, stdio: 'ignore' });
for (const [size, viewport] of Object.entries(SIZES)) {
  await step(`cadastro-fechado-${size}`, async () => {
    const c = await context(viewport);
    const p = await c.newPage();
    let ok = 0;
    for (let i = 0; i < 90 && ok < 3; i++) {
      await p.waitForTimeout(4000);
      ok = (await p.goto(`${BASE}/auth/login`).catch(() => null))?.ok() ? ok + 1 : 0;
    }
    await p.goto(`${BASE}/auth`, { waitUntil: 'networkidle' });
    note(`cadastro fechado, /auth leva para: ${new URL(p.url()).pathname}`);
    await p.goto(`${BASE}/auth/register`, { waitUntil: 'networkidle' });
    await shot(p, `cadastro-fechado-${size}`);
    await c.close();
  });
}

writeFileSync(`${OUT}/relatorio.txt`, report.join('\n'));
await browser.close();
if (failed) process.exitCode = 1;
