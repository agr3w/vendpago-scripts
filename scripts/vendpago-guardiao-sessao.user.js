// ==UserScript==
// @name         VendPago - Guardião de Sessão
// @namespace    https://erpvending.com.br/
// @version      1.1
// @description  Guardião central de sessão VendPago v1.1: keep-alive oficial sequencial (aba líder), cofre seguro de credenciais, auto-relogin silencioso do ERP, SSO single-flight, sincronização global de CSRF e aviso automático de atualizações da suíte.
// @author       Produção VendPago
// @run-at       document-start
// @match        https://www.erpvending.com.br/*
// @match        https://www.portalpayblu.com.br/*
// @match        https://www.portalvendtef.com.br/*
// @match        https://www.portalmicromarket.com.br/*
// @match        https://agr3w.github.io/vendpago-scripts/*
// @updateURL    https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-guardiao-sessao.user.js
// @downloadURL  https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-guardiao-sessao.user.js
// @connect      www.erpvending.com.br
// @connect      www.portalpayblu.com.br
// @connect      www.portalvendtef.com.br
// @connect      www.portalmicromarket.com.br
// @connect      raw.githubusercontent.com
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// ==/UserScript==

(function () {
    'use strict';

    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

    (function registerVpInstalled() {
        try {
            pageWin.__VP_INSTALLED__ = pageWin.__VP_INSTALLED__ || {};
            pageWin.__VP_INSTALLED__['guardiao-sessao'] = { id: 'guardiao-sessao', name: 'VendPago - Guardião de Sessão', version: '1.1' };
            try { pageWin.dispatchEvent(new pageWin.CustomEvent('vp-script-registered', { detail: { id: 'guardiao-sessao', version: '1.1' } })); } catch (_) {}
        } catch (_) {}
    })();
    if (window.location.hostname === 'agr3w.github.io') return;

    if (pageWin.__VP_SESSION__ && pageWin.__VP_SESSION__.isActive?.()) return;

    // =========================================================================
    // 1. CONSTANTES, ORIGENS & COFRE SEGURO (GM_getValue / GM_setValue)
    // =========================================================================
    const VERSION = '1.1';
    const PORTAL_SCRIPTS_URL = 'https://agr3w.github.io/vendpago-scripts/';
    const MANIFEST_URL = 'https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/manifest.json';
    const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 horas
    const ORIGINS = {
        erp: 'https://www.erpvending.com.br',
        payblu: 'https://www.portalpayblu.com.br',
        vendtef: 'https://www.portalvendtef.com.br',
        micromarket: 'https://www.portalmicromarket.com.br'
    };

    const VAULT_KEYS = {
        USER: 'vp_guard_username',
        PASS: 'vp_guard_password',
        AUTO_RELOGIN: 'vp_guard_auto_relogin',
        KEEPALIVE: 'vp_guard_keepalive',
        INTERVAL_SEC: 'vp_guard_interval_sec',
        ACTIVE_PORTALS: 'vp_guard_active_portals',
        SEEN_SCRIPTS: 'vp_guard_seen_scripts_v1',
        MANIFEST_CACHE: 'vp_guard_manifest_cache_v1',
        DISMISSED_DIGEST: 'vp_guard_dismissed_digest_v1'
    };

    const LEADER_KEY = 'vp_guard_leader_v1';
    const SYNC_STORAGE_KEY = 'vp_guard_sync_evt_v1';
    const LEADER_TTL_MS = 95000;
    const TAB_ID = `vp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const sharedParser = new DOMParser();

    function lerConfigCofre() {
        return {
            username: String(GM_getValue(VAULT_KEYS.USER, '') || ''),
            password: String(GM_getValue(VAULT_KEYS.PASS, '') || ''),
            autoReloginEnabled: GM_getValue(VAULT_KEYS.AUTO_RELOGIN, true) !== false,
            keepAliveEnabled: GM_getValue(VAULT_KEYS.KEEPALIVE, true) !== false,
            intervalSec: Math.max(30, Math.min(300, Number(GM_getValue(VAULT_KEYS.INTERVAL_SEC, 90)) || 90))
        };
    }

    function salvarConfigCofre({ username, password, autoReloginEnabled, keepAliveEnabled, intervalSec }) {
        if (username !== undefined) GM_setValue(VAULT_KEYS.USER, String(username || '').trim());
        if (password !== undefined) GM_setValue(VAULT_KEYS.PASS, String(password || ''));
        if (typeof autoReloginEnabled === 'boolean') GM_setValue(VAULT_KEYS.AUTO_RELOGIN, autoReloginEnabled);
        if (typeof keepAliveEnabled === 'boolean') GM_setValue(VAULT_KEYS.KEEPALIVE, keepAliveEnabled);
        if (intervalSec !== undefined) {
            const sec = Math.max(30, Math.min(300, Number(intervalSec) || 90));
            GM_setValue(VAULT_KEYS.INTERVAL_SEC, sec);
        }
    }

    function limparCredenciaisCofre() {
        GM_deleteValue(VAULT_KEYS.USER);
        GM_deleteValue(VAULT_KEYS.PASS);
        reloginState.pausado = false;
        reloginState.falhasRecentes = [];
    }

    function detectarPortalPorUrl(url) {
        const u = String(url || '').toLowerCase();
        if (u.includes('portalpayblu.com.br')) return 'payblu';
        if (u.includes('portalvendtef.com.br')) return 'vendtef';
        if (u.includes('portalmicromarket.com.br')) return 'micromarket';
        if (u.includes('erpvending.com.br')) return 'erp';
        return '';
    }

    function registrarPortalAtivo(portal) {
        if (!portal || portal === 'erp' || !ORIGINS[portal]) return;
        try {
            const atual = JSON.parse(String(GM_getValue(VAULT_KEYS.ACTIVE_PORTALS, '[]') || '[]'));
            const set = new Set(Array.isArray(atual) ? atual : []);
            if (!set.has(portal)) {
                set.add(portal);
                GM_setValue(VAULT_KEYS.ACTIVE_PORTALS, JSON.stringify(Array.from(set)));
            }
        } catch (_) {}
    }

    function obterPortaisAtivos() {
        const set = new Set();
        const atual = detectarPortalPorUrl(window.location.href);
        if (atual && atual !== 'erp') set.add(atual);
        try {
            const salvos = JSON.parse(String(GM_getValue(VAULT_KEYS.ACTIVE_PORTALS, '[]') || '[]'));
            if (Array.isArray(salvos)) {
                for (const p of salvos) if (p !== 'erp' && ORIGINS[p]) set.add(p);
            }
        } catch (_) {}
        return Array.from(set);
    }

    // Marca portal atual caso já esteja em PayBlu / VendTEF / MicroMarket
    registrarPortalAtivo(detectarPortalPorUrl(window.location.href));

    // =========================================================================
    // 2. ESTADO GLOBAL, LOG (30 EVENTOS), CSRF & BARRAMENTO CROSS-TAB
    // =========================================================================
    const csrfCache = { erp: '', payblu: '', vendtef: '', micromarket: '' };
    const statusAtual = {
        erp: null,          // true | false | null
        vendtef: null,
        payblu: null,
        micromarket: null,
        hora: ''
    };
    const statusListeners = new Set();
    const eventLog = []; // últimos 30 eventos

    const reloginState = {
        pausado: false,
        falhasRecentes: [] // timestamps das últimas falhas
    };

    function registrarEvento(msg, tipo = 'info') {
        const hora = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        eventLog.push({ hora, msg, tipo });
        if (eventLog.length > 30) eventLog.shift();
        atualizarUiLog();
    }

    function notificarStatusListeners() {
        const snap = { ...statusAtual };
        for (const cb of statusListeners) {
            try { cb(snap); } catch (_) {}
        }
        atualizarUiStatus();
    }

    let bc = null;
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            bc = new BroadcastChannel('vp_session_guard');
            bc.onmessage = (ev) => processarMensagemSync(ev?.data);
        }
    } catch (_) {}

    window.addEventListener('storage', (ev) => {
        if (ev.key === SYNC_STORAGE_KEY && ev.newValue) {
            try { processarMensagemSync(JSON.parse(ev.newValue)); } catch (_) {}
        }
    });

    function emitirSync(payload) {
        const msg = { ...payload, sender: TAB_ID, ts: Date.now() };
        try { if (bc) bc.postMessage(msg); } catch (_) {}
        try { localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(msg)); } catch (_) {}
    }

    function processarMensagemSync(msg) {
        if (!msg || msg.sender === TAB_ID) return;
        if (msg.type === 'csrf' && msg.portal && msg.token) {
            syncCsrf(msg.portal, msg.token, false);
        } else if (msg.type === 'status' && msg.status) {
            for (const k of ['erp', 'vendtef', 'payblu', 'micromarket']) {
                if (msg.status[k] !== undefined && msg.status[k] !== null) {
                    statusAtual[k] = msg.status[k];
                }
            }
            if (msg.status.hora) statusAtual.hora = msg.status.hora;
            notificarStatusListeners();
        }
    }

    function extrairCsrfDeTexto(texto) {
        if (!texto) return '';
        const t = texto.trim();
        if (t.startsWith('{')) {
            try {
                const j = JSON.parse(t);
                if (j?.csrfToken) return String(j.csrfToken);
            } catch (_) {}
        }
        const m = texto.match(/csrfToken["']?\s*[:=]\s*["']([a-f0-9]{32,128})["']/i) ||
                  texto.match(/name=["']csrfToken["'][^>]*value=["']([a-f0-9]{32,128})["']/i) ||
                  texto.match(/value=["']([a-f0-9]{32,128})["'][^>]*name=["']csrfToken["']/i);
        return m && m[1] ? m[1] : '';
    }

    function getCsrf(portal) {
        const p = String(portal || '').toLowerCase();
        const portalPag = detectarPortalPorUrl(window.location.href);
        if (p === portalPag) {
            try {
                const pageTok = String(pageWin.csrfToken || '').trim();
                if (pageTok && /^[a-f0-9]{32,128}$/i.test(pageTok)) {
                    csrfCache[p] = pageTok;
                }
            } catch (_) {}
        }
        return csrfCache[p] || '';
    }

    function syncCsrf(portal, token, propagar = true) {
        const p = String(portal || '').toLowerCase();
        const tok = String(token || '').trim();
        if (!ORIGINS[p] || !tok || !/^[a-f0-9]{32,128}$/i.test(tok)) return;
        csrfCache[p] = tok;
        if (detectarPortalPorUrl(window.location.href) === p) {
            try { pageWin.csrfToken = tok; } catch (_) {}
        }
        if (propagar) emitirSync({ type: 'csrf', portal: p, token: tok });
    }

    // =========================================================================
    // 3. MUTEX GLOBAL CROSS-TAB & CROSS-SCRIPT (navigator.locks + fallback)
    // =========================================================================
    const memLocks = new Map();

    async function withLock(lockName, fn) {
        const name = String(lockName || 'vp_lock_default');
        if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
            return navigator.locks.request(name, async () => fn());
        }
        const prev = memLocks.get(name) || Promise.resolve();
        let release;
        const next = new Promise(r => { release = r; });
        memLocks.set(name, prev.then(() => next));
        await prev;
        try {
            return await fn();
        } finally {
            release();
            if (memLocks.get(name) === next) memLocks.delete(name);
        }
    }

    // =========================================================================
    // 4. TRANSPORTE HTTP (GM_xmlhttpRequest com anonymous: false)
    // =========================================================================
    function respostaEhTelaLogin(res) {
        if (!res || res.error) return false;
        try {
            const pathname = new URL(res.finalUrl || '').pathname.toLowerCase();
            if (pathname.includes('/auth/login') || pathname === '/login' || pathname.startsWith('/login/')) {
                return true;
            }
        } catch (_) {}

        const html = String(res.responseText || '');
        if (html && /type=["']password["']/i.test(html)) {
            const doc = sharedParser.parseFromString(html, 'text/html');
            const passInput = doc.querySelector('form input[type="password"]');
            if (passInput) {
                const form = passInput.closest('form');
                const action = (form?.getAttribute('action') || '').toLowerCase();
                if (action.includes('login') || form?.querySelector('input[name="username"], input[name="login"], input[name="email"], #login')) {
                    return true;
                }
            }
        }
        return false;
    }

    function gmRequest({ method = 'GET', url, data = null, headers = {}, timeout = 12000 }) {
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method,
                url,
                data,
                headers,
                timeout,
                anonymous: false,
                onload: (res) => {
                    const finalUrl = res.finalUrl || url;
                    const text = res.responseText || '';
                    const portal = detectarPortalPorUrl(finalUrl);
                    const tok = extrairCsrfDeTexto(text);
                    if (tok && portal) syncCsrf(portal, tok, true);
                    resolve({ status: res.status, finalUrl, responseText: text });
                },
                onerror: (err) => resolve({ status: 0, finalUrl: url, responseText: '', error: err?.statusText || 'Falha de rede' }),
                ontimeout: () => resolve({ status: 0, finalUrl: url, responseText: '', error: `Timeout (${Math.round(timeout / 1000)}s)` })
            });
        });
    }

    // =========================================================================
    // 5. CORE DE AUTENTICAÇÃO: CHECK ERP, AUTO-RELOGIN & SSO SINGLE-FLIGHT
    // =========================================================================
    async function verificarErpHeartbeat() {
        const res = await gmRequest({
            method: 'GET',
            url: `${ORIGINS.erp}/index/get-date-js/format/json`,
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            timeout: 9000
        });
        if (res.error || res.status !== 200 || respostaEhTelaLogin(res)) {
            return { ok: false, login: respostaEhTelaLogin(res) || res.status === 401 || res.status === 403, error: res.error };
        }
        const txt = res.responseText.trim();
        try {
            const j = JSON.parse(txt);
            const valido = Boolean(j && typeof j === 'object');
            return { ok: valido, login: !valido, data: j };
        } catch (_) {
            return { ok: false, login: true, error: 'JSON inválido' };
        }
    }

    async function verificarPortalSessao(portal) {
        if (!ORIGINS[portal] || portal === 'erp') return { ok: false, login: false };
        const res = await gmRequest({
            method: 'GET',
            url: `${ORIGINS[portal]}/dd-operadores-clientes/getSelecionado/format/json/`,
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            timeout: 9000
        });
        const login = respostaEhTelaLogin(res) || res.status === 401 || res.status === 403;
        const ok = res.status === 200 && !login && !res.error && res.responseText.trim().startsWith('{');
        return { ok, login, error: res.error };
    }

    function podeTentarRelogin() {
        const cfg = lerConfigCofre();
        if (!cfg.autoReloginEnabled) return { ok: false, motivo: 'Auto-relogin desativado' };
        if (!cfg.username || !cfg.password) return { ok: false, motivo: 'Credenciais não configuradas' };
        if (reloginState.pausado) return { ok: false, motivo: 'Auto-relogin pausado (verifique usuário/senha)' };
        const agora = Date.now();
        reloginState.falhasRecentes = reloginState.falhasRecentes.filter(ts => (agora - ts) < 30000);
        if (reloginState.falhasRecentes.length >= 2) {
            reloginState.pausado = true;
            mostrarToast('Guardião: Auto-relogin pausado após 2 falhas. Confira as credenciais (Alt+S).');
            registrarEvento('Auto-relogin pausado (anti-loop: 2 falhas em <30s)', 'err');
            return { ok: false, motivo: 'Cooldown anti-loop ativo' };
        }
        return { ok: true, cfg };
    }

    // Núcleo interno (SEMPRE chamar dentro de vp_lock_auth)
    async function _recoverErpCore(forcadoManual = false) {
        const check = forcadoManual
            ? { ok: Boolean(lerConfigCofre().username && lerConfigCofre().password), cfg: lerConfigCofre(), motivo: 'Credenciais não configuradas' }
            : podeTentarRelogin();

        if (!check.ok) {
            statusAtual.erp = false;
            notificarStatusListeners();
            registrarEvento(`ERP expirado — ${check.motivo}`, 'warn');
            return false;
        }

        if (forcadoManual) {
            reloginState.pausado = false;
            reloginState.falhasRecentes = [];
        }

        registrarEvento('ERP expirado — executando auto-relogin silencioso...', 'warn');

        const body = new URLSearchParams();
        body.append('username', check.cfg.username);
        body.append('password', check.cfg.password);
        body.append('rememberAccess', '1');

        const postRes = await gmRequest({
            method: 'POST',
            url: `${ORIGINS.erp}/auth/login/index?ref=/henger/terminais`,
            data: body.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 14000
        });

        const html = String(postRes.responseText || '');
        const credInvalida = /usu[aá]rio\s*(ou|e)\s*senha\s*inv[aá]lid|credenciais?\s*inv[aá]lid|dados\s*inv[aá]lid|senha\s*incorret/i.test(html);
        const caiuLogin = respostaEhTelaLogin(postRes) || postRes.error || postRes.status === 0;

        if (credInvalida) {
            reloginState.pausado = true;
            statusAtual.erp = false;
            notificarStatusListeners();
            mostrarToast('Guardião: Usuário ou senha inválidos! Auto-relogin pausado (Alt+S).');
            registrarEvento('Auto-relogin falhou: usuário/senha inválidos (pausado)', 'err');
            return false;
        }

        if (caiuLogin) {
            reloginState.falhasRecentes.push(Date.now());
            statusAtual.erp = false;
            notificarStatusListeners();
            registrarEvento(`Auto-relogin ERP falhou (${postRes.error || 'HTTP ' + postRes.status})`, 'err');
            return false;
        }

        // Captura e sincroniza novo csrfToken (da resposta ou de GET /henger/terminais)
        let tok = extrairCsrfDeTexto(html);
        if (!tok) {
            const getTerm = await gmRequest({
                method: 'GET',
                url: `${ORIGINS.erp}/henger/terminais`,
                timeout: 12000
            });
            if (respostaEhTelaLogin(getTerm)) {
                reloginState.falhasRecentes.push(Date.now());
                statusAtual.erp = false;
                notificarStatusListeners();
                registrarEvento('Auto-relogin não manteve sessão ao abrir /henger/terminais', 'err');
                return false;
            }
            tok = extrairCsrfDeTexto(getTerm.responseText);
        }

        if (tok) syncCsrf('erp', tok, true);
        reloginState.falhasRecentes = [];
        reloginState.pausado = false;
        statusAtual.erp = true;
        statusAtual.hora = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        notificarStatusListeners();
        emitirSync({ type: 'status', status: { ...statusAtual } });
        registrarEvento(`Auto-relogin ERP concluído com sucesso${tok ? ' (CSRF sincronizado)' : ''}`, 'ok');
        return true;
    }

    async function recoverErp(forcadoManual = false) {
        return withLock('vp_lock_auth', async () => {
            if (!forcadoManual) {
                // Revalida dentro do lock: outra aba/script pode ter acabado de relogar
                const recheck = await verificarErpHeartbeat();
                if (recheck.ok) {
                    statusAtual.erp = true;
                    notificarStatusListeners();
                    return true;
                }
            }
            return _recoverErpCore(forcadoManual);
        });
    }

    async function ensureErp() {
        const hb = await verificarErpHeartbeat();
        if (hb.ok) {
            statusAtual.erp = true;
            statusAtual.hora = new Date().toLocaleTimeString('pt-BR', { hour12: false });
            notificarStatusListeners();
            return true;
        }
        return recoverErp(false);
    }

    // Núcleo interno SSO (SEMPRE chamar dentro de vp_lock_auth)
    async function _recoverPortalCore(portal, oid = '999', cid = '1016') {
        const p = String(portal || '').toLowerCase();
        if (!ORIGINS[p] || p === 'erp') return false;
        registrarPortalAtivo(p);

        // 1. Confirma ERP logado; se expirou, recupera ERP primeiro
        const hb = await verificarErpHeartbeat();
        if (!hb.ok) {
            const erpOk = await _recoverErpCore(false);
            if (!erpOk) {
                statusAtual[p] = false;
                notificarStatusListeners();
                return false;
            }
        } else {
            statusAtual.erp = true;
        }

        const sistemas = p === 'vendtef' ? ['vendtef', 'tef']
            : (p === 'micromarket' ? ['micromarket', 'mm'] : ['payblu']);

        let ssoUrl = '';
        for (const sis of sistemas) {
            const resRedir = await gmRequest({
                method: 'GET',
                url: `${ORIGINS.erp}/henger/redirectResumoTerminaisSystem/format/json?oid=${encodeURIComponent(String(oid || '999'))}&cid=${encodeURIComponent(String(cid || '1016'))}&sistema=${sis}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 10000
            });
            if (respostaEhTelaLogin(resRedir)) {
                statusAtual.erp = false;
                statusAtual[p] = false;
                notificarStatusListeners();
                return false;
            }
            try {
                const j = JSON.parse(resRedir.responseText);
                if (j?.url) { ssoUrl = j.url; break; }
            } catch (_) {}
        }

        if (!ssoUrl) {
            statusAtual[p] = false;
            notificarStatusListeners();
            registrarEvento(`SSO ${p}: redirectResumoTerminaisSystem não retornou URL`, 'err');
            return false;
        }

        // 2. Segue URL de SSO (anonymous: false)
        await gmRequest({ method: 'GET', url: ssoUrl, timeout: 14000 });

        // 3. Confirma sessão e sincroniza CSRF do portal
        const conf = await verificarPortalSessao(p);
        statusAtual[p] = conf.ok;
        statusAtual.hora = new Date().toLocaleTimeString('pt-BR', { hour12: false });
        notificarStatusListeners();
        emitirSync({ type: 'status', status: { ...statusAtual } });
        registrarEvento(conf.ok ? `SSO ${p} renovado com sucesso (Op #${oid})` : `SSO ${p} falhou na confirmação`, conf.ok ? 'ok' : 'err');
        return conf.ok;
    }

    async function recoverPortal(portal, oid = '999', cid = '1016') {
        const p = String(portal || '').toLowerCase();
        if (!ORIGINS[p] || p === 'erp') return false;
        return withLock('vp_lock_auth', async () => _recoverPortalCore(p, oid, cid));
    }

    // =========================================================================
    // 6. KEEP-ALIVE OFICIAL & SEQUENCIAL (ABA LÍDER + VISIBILITYCHANGE)
    // =========================================================================
    function tentarAssumirLideranca(forcar = false) {
        const agora = Date.now();
        try {
            const raw = localStorage.getItem(LEADER_KEY);
            if (raw && !forcar) {
                const data = JSON.parse(raw);
                if (data?.tabId && data.tabId !== TAB_ID && (agora - Number(data.ts || 0)) < LEADER_TTL_MS) {
                    return false;
                }
            }
            localStorage.setItem(LEADER_KEY, JSON.stringify({ tabId: TAB_ID, ts: agora }));
            return true;
        } catch (_) {
            return true;
        }
    }

    async function executarCicloKeepAlive({ manual = false, forcarRenovarTodos = false } = {}) {
        const cfg = lerConfigCofre();
        if (!manual && !cfg.keepAliveEnabled) return;
        if (!manual && !tentarAssumirLideranca(false)) return;

        return withLock('vp_lock_keepalive', async () => {
            if (!manual) tentarAssumirLideranca(true);

            // 1. ERP primeiro (endpoint oficial)
            let erpOk = false;
            const hb = await verificarErpHeartbeat();
            if (hb.ok) {
                erpOk = true;
                statusAtual.erp = true;
            } else {
                erpOk = await recoverErp(false);
            }

            // 2. Portais ativos SEQUENCIALMENTE (um de cada vez — NUNCA Promise.all)
            const portais = forcarRenovarTodos ? ['vendtef', 'payblu', 'micromarket'] : obterPortaisAtivos();
            for (const p of portais) {
                const st = await verificarPortalSessao(p);
                if (st.ok && !forcarRenovarTodos) {
                    statusAtual[p] = true;
                } else if (erpOk && (st.login || forcarRenovarTodos)) {
                    await recoverPortal(p, '999', '1016');
                } else {
                    statusAtual[p] = st.ok;
                }
            }

            statusAtual.hora = new Date().toLocaleTimeString('pt-BR', { hour12: false });
            notificarStatusListeners();
            emitirSync({ type: 'status', status: { ...statusAtual } });

            const resumo = ['erp', ...portais].map(k => `${k.toUpperCase()}:${statusAtual[k] ? 'OK' : 'OFF'}`).join(' · ');
            registrarEvento(`${manual ? 'Renovação manual' : 'Keep-alive'}: ${resumo}`, erpOk ? 'ok' : 'warn');
        });
    }

    let timerKeepAlive = null;
    function reagendarKeepAlive() {
        if (timerKeepAlive) clearInterval(timerKeepAlive);
        const cfg = lerConfigCofre();
        if (!cfg.keepAliveEnabled) return;
        timerKeepAlive = setInterval(() => {
            executarCicloKeepAlive({ manual: false });
        }, cfg.intervalSec * 1000);
    }

    let ocultoDesde = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            ocultoDesde = Date.now();
        } else if (ocultoDesde && (Date.now() - ocultoDesde) > 60000) {
            ocultoDesde = 0;
            executarCicloKeepAlive({ manual: false });
        }
    });

    // =========================================================================
    // 7. AUTO-LOGIN NA NAVEGAÇÃO NORMAL (/auth/login)
    // =========================================================================
    function verificarAutoLoginPagina() {
        const path = window.location.pathname.toLowerCase();
        if (!window.location.origin.includes('erpvending.com.br')) return;
        if (!path.includes('/auth/login') && path !== '/login') return;

        const check = podeTentarRelogin();
        if (!check.ok) return;

        // Não entra em loop se a página já mostra mensagem de erro de credenciais
        const bodyTxt = document.body?.textContent || '';
        if (/usu[aá]rio\s*(ou|e)\s*senha\s*inv[aá]lid|credenciais?\s*inv[aá]lid|senha\s*incorret/i.test(bodyTxt)) {
            reloginState.pausado = true;
            registrarEvento('Tela /auth/login com erro de credenciais — auto-login abortado', 'err');
            return;
        }

        const params = new URLSearchParams(window.location.search);
        const refRaw = params.get('ref') || '/henger/terminais';
        const destino = refRaw.startsWith('/') && !refRaw.startsWith('//') && !refRaw.toLowerCase().includes('/auth/login')
            ? refRaw
            : '/henger/terminais';

        registrarEvento(`Tela /auth/login detectada — autenticando e redirecionando para ${destino}...`, 'warn');
        recoverErp(false).then((ok) => {
            if (ok) {
                window.location.replace(`${ORIGINS.erp}${destino}`);
            }
        });
    }

    // =========================================================================
    // 8. API PÚBLICA GLOBAL (unsafeWindow.__VP_SESSION__) — IMEDIATA NO DOCUMENT-START
    // =========================================================================
    const PUBLIC_API = Object.freeze({
        version: VERSION,
        isActive: () => true,
        getCsrf: (portal) => getCsrf(portal),
        syncCsrf: (portal, token) => syncCsrf(portal, token, true),
        withLock: (name, fn) => withLock(name, fn),
        ensureErp: () => ensureErp(),
        recoverErp: () => recoverErp(false),
        recoverPortal: (portal, oid = '999', cid = '1016') => recoverPortal(portal, oid, cid),
        getStatus: () => ({ ...statusAtual }),
        openConfig: () => abrirModalConfig(),
        onStatusChange: (callback) => {
            if (typeof callback !== 'function') return () => {};
            statusListeners.add(callback);
            try { callback({ ...statusAtual }); } catch (_) {}
            return () => statusListeners.delete(callback);
        }
    });

    try {
        pageWin.__VP_SESSION__ = PUBLIC_API;
    } catch (_) {}

    // =========================================================================
    // 9. UI MÍNIMA EM SHADOW DOM (ALT+S + GM_registerMenuCommand)
    // =========================================================================
    let uiMontada = false;
    let uiEls = null;
    let toastTimer = null;

    function mostrarToast(msg) {
        if (!uiEls?.toast) return;
        uiEls.toast.textContent = msg;
        uiEls.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => uiEls.toast.classList.remove('show'), 3200);
    }

    function atualizarUiStatus() {
        if (!uiEls) return;
        const map = { erp: uiEls.dotErp, vendtef: uiEls.dotVt, payblu: uiEls.dotPb, micromarket: uiEls.dotMm };
        for (const [k, el] of Object.entries(map)) {
            if (!el) continue;
            const v = statusAtual[k];
            el.className = `vpg-dot ${v === true ? 'ok' : (v === false ? 'err' : 'idle')}`;
        }
        if (uiEls.lastPing) {
            uiEls.lastPing.textContent = statusAtual.hora ? `Último ping: ${statusAtual.hora}` : 'Aguardando ping...';
        }
    }

    function atualizarUiLog() {
        if (!uiEls?.logBox) return;
        uiEls.logBox.innerHTML = eventLog.map(ev => {
            const cor = ev.tipo === 'ok' ? '#34d399' : (ev.tipo === 'err' ? '#f87171' : (ev.tipo === 'warn' ? '#fbbf24' : '#38bdf8'));
            const safeMsg = String(ev.msg).replace(/&/g, '&amp;').replace(/</g, '&lt;');
            return `<div style="color:${cor};">[${ev.hora}] ${safeMsg}</div>`;
        }).join('');
        uiEls.logBox.scrollTop = uiEls.logBox.scrollHeight;
    }

    function montarUiShadowDom() {
        if (uiMontada || !document.body) return;
        uiMontada = true;

        const host = document.createElement('div');
        host.id = 'vp-session-guard-host';
        host.style.cssText = 'position:fixed; inset:0; z-index:1000020; pointer-events:none;';
        document.body.appendChild(host);

        const shadow = host.attachShadow({ mode: 'open' });
        const style = document.createElement('style');
        style.textContent = `
            :host { font-family: 'Inter', system-ui, -apple-system, sans-serif; color-scheme: light; }
            * { box-sizing: border-box; }
            #vpg-overlay {
                pointer-events: auto; display: none; position: fixed; inset: 0;
                background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(4px);
                align-items: center; justify-content: center; padding: 14px;
            }
            #vpg-overlay.open { display: flex; }
            #vpg-card {
                width: 94vw; max-width: 520px; background: #ffffff; color: #0f172a;
                border-radius: 14px; border-top: 4px solid #00519c;
                box-shadow: 0 24px 60px rgba(0, 32, 66, 0.32); overflow: hidden;
                display: flex; flex-direction: column; max-height: 88vh; position: relative;
            }
            .vpg-head {
                display: flex; align-items: center; justify-content: space-between;
                padding: 12px 16px; border-bottom: 1px solid #e2e8f0; background: #f8fafc;
            }
            .vpg-title { font-size: 14.5px; font-weight: 800; color: #003366; display: flex; align-items: center; gap: 8px; }
            .vpg-badge { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px; background: #e0f2fe; color: #00519c; }
            .vpg-close {
                background: #fff; border: 1px solid #cbd5e1; color: #334155; width: 28px; height: 28px;
                border-radius: 8px; cursor: pointer; font-weight: 800; font-size: 14px;
            }
            .vpg-close:hover { background: #fef2f2; color: #dc2626; border-color: #fca5a5; }
            .vpg-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
            .vpg-status-bar {
                display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
                padding: 8px 11px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 11.5px; font-weight: 700;
            }
            .vpg-dots { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
            .vpg-p { display: inline-flex; align-items: center; gap: 5px; color: #334155; }
            .vpg-dot { width: 8px; height: 8px; border-radius: 50%; background: #94a3b8; }
            .vpg-dot.ok { background: #059669; box-shadow: 0 0 6px rgba(5, 150, 105, 0.5); }
            .vpg-dot.err { background: #dc2626; box-shadow: 0 0 6px rgba(220, 38, 38, 0.5); }
            .vpg-ping { font-size: 11px; color: #64748b; font-weight: 600; }

            .vpg-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .vpg-field { display: flex; flex-direction: column; gap: 4px; }
            .vpg-field label { font-size: 11.5px; font-weight: 700; color: #334155; }
            .vpg-field input {
                height: 36px; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 6px 10px;
                font-size: 12.5px; font-family: inherit; color: #0f172a; outline: none; width: 100%;
            }
            .vpg-field input:focus { border-color: #0056b5; box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.12); }
            .vpg-pass-wrap { display: flex; gap: 5px; }
            .vpg-eye {
                height: 36px; padding: 0 9px; border-radius: 8px; border: 1.5px solid #cbd5e1;
                background: #f8fafc; color: #334155; cursor: pointer; font-size: 11.5px; font-weight: 700; flex-shrink: 0;
            }
            .vpg-toggles { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 12px; font-weight: 600; color: #334155; }
            .vpg-toggles label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
            .vpg-toggles input[type="number"] { width: 64px; height: 30px; padding: 3px 7px; border: 1.5px solid #cbd5e1; border-radius: 7px; font-size: 12px; }

            .vpg-actions { display: flex; gap: 8px; flex-wrap: wrap; }
            .vpg-btn {
                border-radius: 8px; padding: 7px 12px; font-size: 12px; font-weight: 700; cursor: pointer;
                font-family: inherit; border: 1px solid #cbd5e1; background: #f8fafc; color: #1e293b;
            }
            .vpg-btn:hover { background: #eef6fc; border-color: #0056b5; color: #003366; }
            .vpg-btn.primary { background: linear-gradient(135deg, #00519c, #0056b5); color: #fff; border: none; }
            .vpg-btn.primary:hover { background: linear-gradient(135deg, #003d7a, #0056b5); }
            .vpg-btn.danger { color: #dc2626; border-color: #fca5a5; background: #fef2f2; }
            .vpg-btn.danger:hover { background: #dc2626; color: #fff; }

            .vpg-log-wrap { background: #0f172a; border-radius: 9px; padding: 8px 10px; border: 1px solid #1e293b; }
            .vpg-log-title { font-size: 10.5px; font-weight: 700; color: #94a3b8; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.4px; }
            #vpg-log-box { height: 125px; overflow-y: auto; font-family: 'Consolas', monospace; font-size: 11px; line-height: 1.45; }

            .vpg-upd-bar {
                display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
                padding: 8px 11px; border-radius: 10px; border: 1px solid #e2e8f0; background: #f8fafc;
                font-size: 11.5px; font-weight: 600; color: #334155;
            }
            .vpg-upd-bar.has-upd { background: #fffbeb; border-color: #fcd34d; color: #92400e; }
            .vpg-upd-bar.all-ok { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
            .vpg-upd-actions { display: inline-flex; align-items: center; gap: 6px; }
            .vpg-link-btn {
                display: inline-flex; align-items: center; gap: 4px; text-decoration: none;
                border-radius: 7px; padding: 4px 9px; font-size: 11px; font-weight: 700;
                background: #00519c; color: #fff; border: none; cursor: pointer; font-family: inherit;
            }
            .vpg-link-btn:hover { background: #003d7a; }
            .vpg-link-btn.ghost { background: #fff; color: #334155; border: 1px solid #cbd5e1; }
            .vpg-link-btn.ghost:hover { background: #eef6fc; border-color: #0056b5; color: #003366; }

            #vpg-upd-pill {
                pointer-events: auto; display: none; position: fixed; top: 12px; right: 16px;
                background: #0f172a; color: #f8fafc; border: 1px solid #f59e0b; border-radius: 999px;
                padding: 6px 10px 6px 13px; font-size: 12px; font-weight: 700; align-items: center; gap: 9px;
                box-shadow: 0 10px 28px rgba(15, 23, 42, 0.35); z-index: 1000025;
            }
            #vpg-upd-pill.show { display: inline-flex; }
            #vpg-upd-pill a {
                background: #f59e0b; color: #0f172a; text-decoration: none; padding: 3px 9px;
                border-radius: 999px; font-size: 11px; font-weight: 800;
            }
            #vpg-upd-pill a:hover { background: #fbbf24; }
            #vpg-upd-pill button {
                background: transparent; border: none; color: #94a3b8; cursor: pointer;
                font-size: 14px; font-weight: 800; padding: 0 3px; line-height: 1;
            }
            #vpg-upd-pill button:hover { color: #fff; }

            #vpg-toast {
                pointer-events: none; position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%) translateY(12px);
                background: #003366; color: #fff; border: 1px solid #38bdf8; padding: 8px 15px; border-radius: 9px;
                font-size: 12px; font-weight: 600; box-shadow: 0 10px 26px rgba(0, 32, 66, 0.35);
                opacity: 0; transition: all 0.2s ease; z-index: 1000030;
            }
            #vpg-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
        `;
        shadow.appendChild(style);

        const wrap = document.createElement('div');
        wrap.innerHTML = `
            <div id="vpg-overlay">
                <div id="vpg-card">
                    <div class="vpg-head">
                        <div class="vpg-title">🛡️ Guardião de Sessão <span class="vpg-badge">v${VERSION}</span></div>
                        <button type="button" class="vpg-close" id="vpg-close" title="Fechar (Esc)">&times;</button>
                    </div>
                    <div class="vpg-body">
                        <div class="vpg-status-bar">
                            <div class="vpg-dots">
                                <span class="vpg-p"><span class="vpg-dot" id="vpg-dot-erp"></span>ERP</span>
                                <span class="vpg-p"><span class="vpg-dot" id="vpg-dot-vt"></span>VendTEF</span>
                                <span class="vpg-p"><span class="vpg-dot" id="vpg-dot-pb"></span>PayBlu</span>
                                <span class="vpg-p"><span class="vpg-dot" id="vpg-dot-mm"></span>MicroMarket</span>
                            </div>
                            <span class="vpg-ping" id="vpg-last-ping">Aguardando ping...</span>
                        </div>

                        <div class="vpg-grid">
                            <div class="vpg-field">
                                <label for="vpg-user">Usuário ERP</label>
                                <input type="text" id="vpg-user" autocomplete="off" placeholder="Seu login do ERP" />
                            </div>
                            <div class="vpg-field">
                                <label for="vpg-pass">Senha ERP (Cofre GM)</label>
                                <div class="vpg-pass-wrap">
                                    <input type="password" id="vpg-pass" autocomplete="off" placeholder="••••••••" />
                                    <button type="button" class="vpg-eye" id="vpg-eye" title="Mostrar/ocultar senha">👁</button>
                                </div>
                            </div>
                        </div>

                        <div class="vpg-toggles">
                            <label><input type="checkbox" id="vpg-auto-relogin" checked /> Auto-Relogin</label>
                            <label><input type="checkbox" id="vpg-keepalive" checked /> Keep-Alive</label>
                            <label>Intervalo (s): <input type="number" id="vpg-interval" min="30" max="300" value="90" /></label>
                        </div>

                        <div class="vpg-actions">
                            <button type="button" class="vpg-btn primary" id="vpg-save">Salvar</button>
                            <button type="button" class="vpg-btn" id="vpg-renew-all">Renovar Tudo Agora</button>
                            <button type="button" class="vpg-btn" id="vpg-test-login">Testar Auto-Login</button>
                            <button type="button" class="vpg-btn danger" id="vpg-clear">Limpar Credenciais</button>
                        </div>

                        <div class="vpg-upd-bar" id="vpg-upd-bar">
                            <span id="vpg-upd-text">Suíte VendPago · verificando versões...</span>
                            <span class="vpg-upd-actions">
                                <button type="button" class="vpg-link-btn ghost" id="vpg-upd-check">Checar</button>
                                <a class="vpg-link-btn" href="${PORTAL_SCRIPTS_URL}" target="_blank" rel="noopener">Portal ↗</a>
                            </span>
                        </div>

                        <div class="vpg-log-wrap">
                            <div class="vpg-log-title">Eventos de Sessão (últimos 30)</div>
                            <div id="vpg-log-box"></div>
                        </div>
                    </div>
                </div>
            </div>
            <div id="vpg-upd-pill">
                <span id="vpg-upd-pill-txt">⬆ Atualização VendPago disponível</span>
                <a href="${PORTAL_SCRIPTS_URL}" target="_blank" rel="noopener">Abrir Portal ↗</a>
                <button type="button" id="vpg-upd-pill-close" title="Dispensar aviso">&times;</button>
            </div>
            <div id="vpg-toast"></div>
        `;
        shadow.appendChild(wrap);

        const $ = (s) => shadow.querySelector(s);
        uiEls = {
            overlay: $('#vpg-overlay'),
            closeBtn: $('#vpg-close'),
            dotErp: $('#vpg-dot-erp'),
            dotVt: $('#vpg-dot-vt'),
            dotPb: $('#vpg-dot-pb'),
            dotMm: $('#vpg-dot-mm'),
            lastPing: $('#vpg-last-ping'),
            user: $('#vpg-user'),
            pass: $('#vpg-pass'),
            eye: $('#vpg-eye'),
            autoRelogin: $('#vpg-auto-relogin'),
            keepAlive: $('#vpg-keepalive'),
            interval: $('#vpg-interval'),
            btnSave: $('#vpg-save'),
            btnRenewAll: $('#vpg-renew-all'),
            btnTestLogin: $('#vpg-test-login'),
            btnClear: $('#vpg-clear'),
            updBar: $('#vpg-upd-bar'),
            updText: $('#vpg-upd-text'),
            btnUpdCheck: $('#vpg-upd-check'),
            updPill: $('#vpg-upd-pill'),
            updPillTxt: $('#vpg-upd-pill-txt'),
            updPillClose: $('#vpg-upd-pill-close'),
            logBox: $('#vpg-log-box'),
            toast: $('#vpg-toast')
        };

        uiEls.closeBtn.addEventListener('click', fecharModalConfig);
        uiEls.overlay.addEventListener('click', (e) => { if (e.target === uiEls.overlay) fecharModalConfig(); });
        uiEls.eye.addEventListener('click', () => {
            uiEls.pass.type = uiEls.pass.type === 'password' ? 'text' : 'password';
        });

        uiEls.btnSave.addEventListener('click', () => {
            salvarConfigCofre({
                username: uiEls.user.value,
                password: uiEls.pass.value,
                autoReloginEnabled: uiEls.autoRelogin.checked,
                keepAliveEnabled: uiEls.keepAlive.checked,
                intervalSec: uiEls.interval.value
            });
            reloginState.pausado = false;
            reloginState.falhasRecentes = [];
            reagendarKeepAlive();
            registrarEvento('Configurações salvas no cofre seguro', 'ok');
            mostrarToast('Configurações salvas no cofre GM!');
        });

        uiEls.btnClear.addEventListener('click', () => {
            limparCredenciaisCofre();
            uiEls.user.value = '';
            uiEls.pass.value = '';
            registrarEvento('Credenciais removidas do cofre', 'warn');
            mostrarToast('Credenciais limpas.');
        });

        uiEls.btnRenewAll.addEventListener('click', async () => {
            uiEls.btnRenewAll.disabled = true;
            mostrarToast('Renovando ERP e portais sequencialmente...');
            try {
                await executarCicloKeepAlive({ manual: true, forcarRenovarTodos: true });
                mostrarToast('Ciclo de renovação concluído!');
            } finally {
                uiEls.btnRenewAll.disabled = false;
            }
        });

        uiEls.btnTestLogin.addEventListener('click', async () => {
            salvarConfigCofre({
                username: uiEls.user.value,
                password: uiEls.pass.value,
                autoReloginEnabled: uiEls.autoRelogin.checked
            });
            uiEls.btnTestLogin.disabled = true;
            try {
                const ok = await recoverErp(true);
                mostrarToast(ok ? 'Auto-login ERP OK!' : 'Falha no auto-login. Confira o log.');
            } finally {
                uiEls.btnTestLogin.disabled = false;
            }
        });

        uiEls.btnUpdCheck.addEventListener('click', async () => {
            uiEls.btnUpdCheck.disabled = true;
            uiEls.updText.textContent = 'Consultando manifest.json no GitHub...';
            try {
                await verificarAtualizacoesSuite({ force: true, silentToast: false });
            } finally {
                uiEls.btnUpdCheck.disabled = false;
            }
        });

        uiEls.updPillClose.addEventListener('click', () => {
            if (ultimoResumoUpdates?.digest) {
                GM_setValue(VAULT_KEYS.DISMISSED_DIGEST, ultimoResumoUpdates.digest);
            }
            uiEls.updPill.classList.remove('show');
        });

        atualizarUiStatus();
        atualizarUiUpdates();
        atualizarUiLog();
    }

    // =========================================================================
    // 9B. VERIFICADOR DE ATUALIZAÇÕES DA SUÍTE (manifest.json NO GITHUB)
    // =========================================================================
    let ultimoResumoUpdates = null;

    function compararVersoes(vA, vB) {
        const clean = (v) => String(v || '0').replace(/[^0-9.]/g, '').split('.').map(n => parseInt(n, 10) || 0);
        const a = clean(vA);
        const b = clean(vB);
        const len = Math.max(a.length, b.length);
        for (let i = 0; i < len; i++) {
            const x = a[i] || 0;
            const y = b[i] || 0;
            if (x > y) return 1;
            if (x < y) return -1;
        }
        return 0;
    }

    function coletarScriptsInstalados() {
        let salvos = {};
        try {
            const raw = GM_getValue(VAULT_KEYS.SEEN_SCRIPTS, '{}');
            salvos = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
        } catch (_) { salvos = {}; }

        const agora = Date.now();
        salvos['guardiao-sessao'] = { version: VERSION, seenAt: agora };

        try {
            const reg = pageWin.__VP_INSTALLED__ || {};
            for (const [id, info] of Object.entries(reg)) {
                if (id && info?.version) {
                    salvos[id] = { version: String(info.version), seenAt: agora };
                }
            }
        } catch (_) {}

        try { GM_setValue(VAULT_KEYS.SEEN_SCRIPTS, JSON.stringify(salvos)); } catch (_) {}
        return salvos;
    }

    function avaliarManifest(manifest) {
        if (!manifest || !Array.isArray(manifest.scripts)) return null;
        const instalados = coletarScriptsInstalados();
        const outdated = [];
        const missing = [];

        for (const s of manifest.scripts) {
            if (!s || !s.id || !s.version) continue;
            const inst = instalados[s.id];
            if (!inst || !inst.version) {
                missing.push({ id: s.id, name: s.shortName || s.name || s.id, latest: s.version });
            } else if (compararVersoes(inst.version, s.version) < 0) {
                outdated.push({ id: s.id, name: s.shortName || s.name || s.id, current: inst.version, latest: s.version });
            }
        }

        const digest = [
            ...outdated.map(o => `u:${o.id}@${o.latest}`),
            ...missing.map(m => `n:${m.id}@${m.latest}`)
        ].sort().join('|');

        return {
            total: manifest.scripts.length,
            outdated,
            missing,
            digest,
            checkedAt: Date.now()
        };
    }

    function atualizarUiUpdates() {
        if (!uiEls || !ultimoResumoUpdates) return;
        const { outdated, missing, total, digest } = ultimoResumoUpdates;
        const qtdOut = outdated.length;
        const qtdNew = missing.length;

        if (qtdOut === 0 && qtdNew === 0) {
            uiEls.updBar.className = 'vpg-upd-bar all-ok';
            uiEls.updText.textContent = `✓ Suíte em dia (${total} scripts atualizados)`;
            uiEls.updPill.classList.remove('show');
            return;
        }

        const partes = [];
        if (qtdOut > 0) partes.push(`${qtdOut} atualização${qtdOut > 1 ? 'ões' : ''}`);
        if (qtdNew > 0) partes.push(`${qtdNew} novo${qtdNew > 1 ? 's' : ''}`);
        const resumo = partes.join(' · ');

        uiEls.updBar.className = 'vpg-upd-bar has-upd';
        uiEls.updText.textContent = `⬆ ${resumo} no Portal`;

        const dismissed = String(GM_getValue(VAULT_KEYS.DISMISSED_DIGEST, '') || '');
        if (digest && dismissed !== digest) {
            uiEls.updPillTxt.textContent = `⬆ VendPago: ${resumo}`;
            uiEls.updPill.classList.add('show');
        } else {
            uiEls.updPill.classList.remove('show');
        }
    }

    async function verificarAtualizacoesSuite({ force = false, silentToast = true } = {}) {
        try {
            let cached = null;
            try {
                const raw = GM_getValue(VAULT_KEYS.MANIFEST_CACHE, '');
                if (raw) cached = JSON.parse(raw);
            } catch (_) {}

            if (!force && cached && cached.manifest && (Date.now() - (cached.ts || 0) < UPDATE_CHECK_INTERVAL_MS)) {
                ultimoResumoUpdates = avaliarManifest(cached.manifest);
                atualizarUiUpdates();
                return ultimoResumoUpdates;
            }

            const res = await new Promise((resolve) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: `${MANIFEST_URL}?t=${Date.now()}`,
                    headers: { 'Accept': 'application/json' },
                    timeout: 10000,
                    anonymous: true,
                    onload: (r) => resolve({ ok: r.status === 200, text: r.responseText || '' }),
                    onerror: () => resolve({ ok: false, text: '' }),
                    ontimeout: () => resolve({ ok: false, text: '' })
                });
            });

            if (!res.ok || !res.text.trim().startsWith('{')) {
                if (!silentToast) mostrarToast('Não foi possível consultar o GitHub agora.');
                return ultimoResumoUpdates;
            }

            const manifest = JSON.parse(res.text);
            GM_setValue(VAULT_KEYS.MANIFEST_CACHE, JSON.stringify({ ts: Date.now(), manifest }));
            ultimoResumoUpdates = avaliarManifest(manifest);
            atualizarUiUpdates();

            if (!silentToast && ultimoResumoUpdates) {
                const pend = ultimoResumoUpdates.outdated.length + ultimoResumoUpdates.missing.length;
                mostrarToast(pend === 0 ? 'Todos os scripts estão atualizados!' : `${pend} pendência(s) encontrada(s) no Portal.`);
            }
            return ultimoResumoUpdates;
        } catch (_) {
            return ultimoResumoUpdates;
        }
    }

    function abrirModalConfig() {
        montarUiShadowDom();
        if (!uiEls) return;
        const cfg = lerConfigCofre();
        uiEls.user.value = cfg.username;
        uiEls.pass.value = cfg.password;
        uiEls.pass.type = 'password';
        uiEls.autoRelogin.checked = cfg.autoReloginEnabled;
        uiEls.keepAlive.checked = cfg.keepAliveEnabled;
        uiEls.interval.value = cfg.intervalSec;
        atualizarUiStatus();
        atualizarUiLog();
        uiEls.overlay.classList.add('open');
    }

    function fecharModalConfig() {
        if (uiEls?.overlay) uiEls.overlay.classList.remove('open');
    }

    try {
        GM_registerMenuCommand('Configurar Guardião de Sessão (Alt+S)', abrirModalConfig);
        GM_registerMenuCommand('Abrir Portal de Scripts VendPago ↗', () => window.open(PORTAL_SCRIPTS_URL, '_blank', 'noopener'));
    } catch (_) {}

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 's') {
            e.preventDefault();
            if (uiEls?.overlay?.classList.contains('open')) fecharModalConfig();
            else abrirModalConfig();
        } else if (e.key === 'Escape' && uiEls?.overlay?.classList.contains('open')) {
            fecharModalConfig();
        }
    });

    // =========================================================================
    // 10. INICIALIZAÇÃO SEGURA APÓS DOM READY
    // =========================================================================
    function inicializar() {
        montarUiShadowDom();
        const portalAtual = detectarPortalPorUrl(window.location.href);
        if (portalAtual) {
            const tokPage = getCsrf(portalAtual);
            if (tokPage) syncCsrf(portalAtual, tokPage, false);
        }
        verificarAutoLoginPagina();
        reagendarKeepAlive();
        setTimeout(() => executarCicloKeepAlive({ manual: false }), 2500);
        try {
            pageWin.addEventListener('vp-script-registered', () => {
                coletarScriptsInstalados();
                if (ultimoResumoUpdates) {
                    const raw = GM_getValue(VAULT_KEYS.MANIFEST_CACHE, '');
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed?.manifest) {
                            ultimoResumoUpdates = avaliarManifest(parsed.manifest);
                            atualizarUiUpdates();
                        }
                    }
                }
            });
        } catch (_) {}
        setTimeout(() => verificarAtualizacoesSuite({ force: false, silentToast: true }), 4500);
        registrarEvento(`Guardião v${VERSION} ativo (${portalAtual || 'site'})`, 'info');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inicializar, { once: true });
    } else {
        inicializar();
    }
})();
