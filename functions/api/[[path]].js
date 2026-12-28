import seedStore from './seed.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const SESSION_COOKIE = 'yyh_sid';
const SESSION_TTL = 8 * 60 * 60 * 1000;

const json = (payload, status = 200, extra = {}) => new Response(JSON.stringify(payload), { status, headers: { ...JSON_HEADERS, ...extra } });
const bytesToHex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const randomHex = (length = 32) => bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')), char => char.charCodeAt(0));

function kv(env) {
  if (!env.CMS_KV) throw new Error('尚未绑定 Cloudflare KV：请在 Pages 设置中添加 CMS_KV');
  return env.CMS_KV;
}

async function parseCookies(request) {
  const pairs = (request.headers.get('Cookie') || '').split(';').map(value => value.trim()).filter(Boolean);
  return Object.fromEntries(pairs.map(pair => { const index = pair.indexOf('='); return [pair.slice(0, index), decodeURIComponent(pair.slice(index + 1))]; }));
}

async function hashPassword(password, saltHex, iterations = 100000) {
  const salt = Uint8Array.from(saltHex.match(/.{2}/g).map(hex => parseInt(hex, 16)));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return bytesToHex(bits);
}

function safeEqual(left, right) {
  const a = encoder.encode(left), b = encoder.encode(right); let mismatch = a.length === b.length ? 0 : 1;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) mismatch |= (a[i] || 0) ^ (b[i] || 0);
  return mismatch === 0;
}

async function ensureCredentials(env) {
  const existing = await kv(env).get('credentials.json', 'json');
  if (existing) return existing;
  const username = env.ADMIN_USERNAME || 'admin';
  const password = env.ADMIN_PASSWORD || 'YuanYanHui@2026';
  const salt = randomHex(16), iterations = 100000;
  const credentials = { username, salt, iterations, hash: await hashPassword(password, salt, iterations), mustChange: true, updatedAt: new Date().toISOString() };
  await kv(env).put('credentials.json', JSON.stringify(credentials));
  return credentials;
}

async function ensureSettings(env) {
  const existing = await kv(env).get('settings.json', 'json');
  if (existing?.sessionSecret) return existing;
  const settings = { sessionSecret: env.SESSION_SECRET || randomHex(32), createdAt: new Date().toISOString() };
  await kv(env).put('settings.json', JSON.stringify(settings));
  return settings;
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

async function createSession(env, credentials) {
  const settings = await ensureSettings(env); const payload = { u: credentials.username, v: credentials.updatedAt, exp: Date.now() + SESSION_TTL, n: randomHex(6) };
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  return `${body}.${await hmac(settings.sessionSecret, body)}`;
}

async function currentSession(request, env) {
  const token = (await parseCookies(request))[SESSION_COOKIE]; if (!token) return null;
  const [body, signature] = token.split('.'); if (!body || !signature) return null;
  const settings = await ensureSettings(env); if (!safeEqual(signature, await hmac(settings.sessionSecret, body))) return null;
  try {
    const payload = JSON.parse(decoder.decode(fromB64url(body))); const credentials = await ensureCredentials(env);
    if (payload.u !== credentials.username || payload.v !== credentials.updatedAt || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

function sameOrigin(request) {
  const origin = request.headers.get('Origin'); if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}

async function readJson(request, limit = 1024 * 1024) {
  const text = await request.text(); if (encoder.encode(text).length > limit) { const error = new Error('请求内容过大'); error.status = 413; throw error; }
  if (!text) return {};
  try { return JSON.parse(text); } catch { const error = new Error('JSON 格式不正确'); error.status = 400; throw error; }
}

async function loadStore(env) {
  const existing = await kv(env).get('content.json', 'json'); if (existing) return existing;
  const initial = structuredClone(seedStore); await kv(env).put('content.json', JSON.stringify(initial)); return initial;
}

async function saveStore(env, store) { await kv(env).put('content.json', JSON.stringify(store)); }

function validateContent(content) {
  if (!content || typeof content !== 'object') return '内容结构不正确';
  if (!Array.isArray(content.modules) || !content.modules.length) return '缺少首页模块配置';
  if (!Array.isArray(content.pages) || !content.pages.length) return '缺少页面配置';
  if (!Array.isArray(content.news)) return '缺少新闻列表配置';
  const paths = new Set(), ids = new Set(), slugs = new Set(), reserved = new Set(['company', 'industry', 'tech', 'events']), categories = new Set(['company', 'industry', 'tech', 'events']);
  for (const page of content.pages) { if (!page?.path?.startsWith('/') || paths.has(page.path)) return '页面路径为空或重复'; paths.add(page.path); }
  for (const item of content.news) {
    if (!item?.id || ids.has(item.id)) return '新闻 ID 为空或重复';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug || '') || reserved.has(item.slug) || slugs.has(item.slug)) return `新闻链接标识无效或重复：${item.slug || '(空)'}`;
    if (!categories.has(item.category) || !String(item.title || '').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(item.date || '') || typeof item.body !== 'string') return `新闻内容不完整：${item.title || item.id}`;
    ids.add(item.id); slugs.add(item.slug);
  }
  return '';
}

async function rateLimited(env, ip) {
  const key = `ratelimit:${ip}`, record = await kv(env).get(key, 'json'); if (!record || record.resetAt < Date.now()) return false; return record.count >= 8;
}
async function recordFailure(env, ip) {
  const key = `ratelimit:${ip}`, record = await kv(env).get(key, 'json');
  const next = !record || record.resetAt < Date.now() ? { count: 1, resetAt: Date.now() + 300000 } : { ...record, count: record.count + 1 };
  await kv(env).put(key, JSON.stringify(next), { expirationTtl: 300 });
}

const cookieHeader = (token, maxAge = SESSION_TTL / 1000) => `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

export async function onRequest(context) {
  const { request, env } = context; const url = new URL(request.url); const pathname = url.pathname; const method = request.method;
  try {
    if (pathname === '/api/health' && method === 'GET') return json({ ok: true, service: 'yuanyanhui-cms', storage: 'cloudflare-kv', time: new Date().toISOString() });

    if (pathname === '/api/session' && method === 'GET') {
      const session = await currentSession(request, env); if (!session) return json({ authenticated: false });
      const credentials = await ensureCredentials(env); return json({ authenticated: true, username: session.u, mustChange: Boolean(credentials.mustChange) });
    }

    if (pathname === '/api/login' && method === 'POST') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const ip = request.headers.get('CF-Connecting-IP') || 'local'; if (await rateLimited(env, ip)) return json({ ok: false, error: '尝试次数过多，请 5 分钟后再试。' }, 429);
      const body = await readJson(request, 32768), credentials = await ensureCredentials(env);
      const hash = await hashPassword(String(body.password || ''), credentials.salt, credentials.iterations || 100000);
      if (String(body.username || '') !== credentials.username || !safeEqual(hash, credentials.hash)) { await recordFailure(env, ip); return json({ ok: false, error: '用户名或密码不正确。' }, 401); }
      return json({ ok: true, username: credentials.username, mustChange: Boolean(credentials.mustChange) }, 200, { 'Set-Cookie': cookieHeader(await createSession(env, credentials)) });
    }

    if (pathname === '/api/logout' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', 0) });

    const session = await currentSession(request, env);
    const requireAuth = () => session ? true : false;

    if (pathname === '/api/content' && method === 'GET') {
      const store = await loadStore(env); const preview = url.searchParams.get('preview') === '1' && Boolean(session);
      return json({ content: preview ? store.draft : store.published, mode: preview ? 'draft' : 'published', version: store.version, updatedAt: preview ? store.draftUpdatedAt : store.publishedAt, publishedAt: store.publishedAt });
    }

    if (pathname.startsWith('/api/admin/') && !requireAuth()) return json({ ok: false, error: '请先登录后台管理系统。' }, 401);

    if (pathname === '/api/admin/content' && method === 'GET') {
      const store = await loadStore(env); return json({ ok: true, draft: store.draft, published: store.published, draftUpdatedAt: store.draftUpdatedAt, publishedAt: store.publishedAt, version: store.version });
    }

    if (pathname === '/api/admin/content' && method === 'PUT') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const body = await readJson(request), error = validateContent(body.content); if (error) return json({ ok: false, error }, 400);
      const store = await loadStore(env); store.draft = body.content; store.draftUpdatedAt = new Date().toISOString(); store.draftUpdatedBy = session.u; await saveStore(env, store); return json({ ok: true, draftUpdatedAt: store.draftUpdatedAt });
    }

    if (pathname === '/api/admin/publish' && method === 'POST') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const store = await loadStore(env); store.published = structuredClone(store.draft); store.version = Number(store.version || 0) + 1; store.publishedAt = new Date().toISOString(); store.publishedBy = session.u; await saveStore(env, store); return json({ ok: true, version: store.version, publishedAt: store.publishedAt });
    }

    if (pathname === '/api/admin/discard' && method === 'POST') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const store = await loadStore(env); store.draft = structuredClone(store.published); store.draftUpdatedAt = new Date().toISOString(); await saveStore(env, store); return json({ ok: true, draft: store.draft, draftUpdatedAt: store.draftUpdatedAt });
    }

    if (pathname === '/api/admin/upload' && method === 'POST') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const body = await readJson(request, 14 * 1024 * 1024); const match = String(body.data || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return json({ ok: false, error: '仅支持 JPG、PNG、WebP 图片。' }, 400);
      const binary = atob(match[2]); if (binary.length > 10 * 1024 * 1024) return json({ ok: false, error: '图片不能超过 10 MB。' }, 413);
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0)), subtype = match[1];
      const valid = subtype === 'jpeg' ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff : subtype === 'png' ? bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10' : decoder.decode(bytes.slice(0, 4)) === 'RIFF' && decoder.decode(bytes.slice(8, 12)) === 'WEBP';
      if (!valid) return json({ ok: false, error: '图片文件内容与格式不匹配。' }, 400);
      const ext = subtype === 'jpeg' ? 'jpg' : subtype, name = `${crypto.randomUUID()}.${ext}`, contentType = `image/${subtype}`;
      await kv(env).put(`uploads/${name}`, bytes, { metadata: { contentType } }); return json({ ok: true, url: `/api/uploads/${name}`, size: bytes.length });
    }

    if (pathname === '/api/admin/password' && method === 'POST') {
      if (!sameOrigin(request)) return json({ ok: false, error: '来源校验失败' }, 403);
      const body = await readJson(request, 32768), credentials = await ensureCredentials(env); const currentHash = await hashPassword(String(body.currentPassword || ''), credentials.salt, credentials.iterations || 100000);
      if (!safeEqual(currentHash, credentials.hash)) return json({ ok: false, error: '当前密码不正确。' }, 400);
      const next = String(body.newPassword || ''); if (next.length < 10) return json({ ok: false, error: '新密码至少需要 10 位。' }, 400);
      const salt = randomHex(16), iterations = 100000, updated = { ...credentials, salt, iterations, hash: await hashPassword(next, salt, iterations), mustChange: false, updatedAt: new Date().toISOString() };
      await kv(env).put('credentials.json', JSON.stringify(updated)); return json({ ok: true });
    }

    if (pathname.startsWith('/api/uploads/') && method === 'GET') {
      const name = pathname.slice('/api/uploads/'.length); if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(name)) return json({ ok: false, error: '图片不存在' }, 404);
      const result = await kv(env).getWithMetadata(`uploads/${name}`, 'arrayBuffer'); if (!result.value) return json({ ok: false, error: '图片不存在' }, 404);
      return new Response(result.value, { headers: { 'Content-Type': result.metadata?.contentType || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
    }

    return json({ ok: false, error: '接口不存在' }, 404);
  } catch (error) {
    console.error(error); return json({ ok: false, error: error.status ? error.message : 'Cloudflare 后台服务内部错误' }, error.status || 500);
  }
}
