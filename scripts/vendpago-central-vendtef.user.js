// ==UserScript==
// @name         VendPago - Central VendTEF
// @namespace    https://erpvending.com.br/
// @version      1.5
// @description  Central VendTEF v1.5: Integrado ao Guardião de Sessão (auto-relogin silencioso, SSO single-flight, eliminação de corridas Promise.all e sincronização de status).
// @author       Produção VendPago
// @match        https://www.erpvending.com.br/*
// @match        https://www.portalvendtef.com.br/*
// @match        https://agr3w.github.io/vendpago-scripts/*
// @updateURL    https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-vendtef.user.js
// @downloadURL  https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-vendtef.user.js
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      www.erpvending.com.br
// @connect      www.portalvendtef.com.br
// @connect      www.portalpayblu.com.br
// ==/UserScript==

(function () {
    'use strict';

    (function registerVpInstalled() {
        try {
            const w = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            w.__VP_INSTALLED__ = w.__VP_INSTALLED__ || {};
            w.__VP_INSTALLED__['central-vendtef'] = { id: 'central-vendtef', name: 'VendPago - Central VendTEF', version: '1.5' };
            try { w.dispatchEvent(new w.CustomEvent('vp-script-registered', { detail: { id: 'central-vendtef', version: '1.5' } })); } catch (_) {}
        } catch (_) {}
    })();
    if (window.location.hostname === 'agr3w.github.io') return;

    if (document.getElementById('vp-central-vendtef-host')) return;

    // =========================================================================
    // 1. CONFIGURAÇÃO & CONSTANTES (CONFIG)
    // =========================================================================
    const CONFIG = {
        VERSION: '1.5',
        STORAGE_KEY: 'vp_central_vendtef_v10',
        ERP_ORIGIN: 'https://www.erpvending.com.br',
        VENDTEF_ORIGIN: 'https://www.portalvendtef.com.br',
        PAYBLU_ORIGIN: 'https://www.portalpayblu.com.br',
        TIMEOUT_MS: 15000,
        RETRY_BACKOFF_MS: 400,
        VINCULO_RETRY_MS: 1500,
        DEFAULT_QTD_PAYBLU: 12
    };

    const sharedParser = new DOMParser();

    const ICONS = {
        card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
        zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
        layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        close: '<line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>',
        play: '<polygon points="6 3 20 12 6 21 6 3"/>',
        stop: '<rect width="14" height="14" x="5" y="5" rx="2"/>',
        refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
        terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
        copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        bug: '<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
        volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
        volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
        search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
        arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
        extLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
        plus: '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>',
        swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>'
    };

    function svgIcon(name, size = 14, cls = '') {
        return `<svg class="vp-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
    }

    const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    function normalizarTexto(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toUpperCase();
    }

    function limparInvisiveis(str) {
        return String(str || '').replace(/[\u200B-\u200D\uFEFF\u00A0\r]/g, '');
    }

    function formatarMac(raw, upper = true) {
        const hex = limparInvisiveis(raw).replace(/[^0-9a-fA-F]/g, '').slice(0, 12);
        if (!hex) return '';
        const pares = hex.match(/.{1,2}/g);
        const fmt = pares ? pares.join(':') : '';
        return upper ? fmt.toUpperCase() : fmt.toLowerCase();
    }

    function ehMacValido(mac) {
        return /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(String(mac || '').trim());
    }

    function extrairMacDeTexto(str) {
        const txt = limparInvisiveis(str);
        const m = txt.match(/([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}/);
        if (m) return formatarMac(m[0], false);
        const hex = txt.replace(/[^0-9a-fA-F]/g, '');
        if (hex.length === 12) return formatarMac(hex, false);
        return '';
    }

    function urlEditarMaquina(tid) {
        return `${CONFIG.VENDTEF_ORIGIN}/maquina/edit-maquina/mid/${encodeURIComponent(String(tid || ''))}/edicao/2`;
    }

    function appendZendCheckbox(params, name, checked) {
        params.append(name, '0');
        if (checked) params.append(name, '1');
    }

    // =========================================================================
    // ÁUDIO SINTETIZADO (WEB AUDIO API)
    // =========================================================================
    let audioCtx = null;
    let somAtivado = true;

    function tocarSom(tipo) {
        if (!somAtivado) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const agora = audioCtx.currentTime;
            const nota = (freq, inicio, duracao, ganho = 0.055, onda = 'sine') => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = onda;
                osc.frequency.setValueAtTime(freq, inicio);
                gain.gain.setValueAtTime(0.0001, inicio);
                gain.gain.exponentialRampToValueAtTime(ganho, inicio + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(inicio);
                osc.stop(inicio + duracao + 0.02);
            };

            if (tipo === 'scan') {
                nota(980, agora, 0.065, 0.04, 'sine');
            } else if (tipo === 'warn') {
                nota(660, agora, 0.09, 0.05, 'sine');
                nota(587.33, agora + 0.11, 0.12, 0.05, 'sine');
            } else if (tipo === 'success') {
                nota(523.25, agora, 0.14, 0.055, 'triangle');
                nota(659.25, agora + 0.08, 0.16, 0.055, 'triangle');
                nota(783.99, agora + 0.16, 0.24, 0.065, 'triangle');
            } else if (tipo === 'error') {
                nota(240, agora, 0.12, 0.055, 'sawtooth');
                nota(185, agora + 0.13, 0.18, 0.05, 'sawtooth');
            }
        } catch (_) {}
    }

    // =========================================================================
    // 2. TRANSPORTE HÍBRIDO, CSRF & AUTO-SSO MULTI-PORTAL (TRANSPORT / SSO)
    // =========================================================================
    class SessionExpiredError extends Error {
        constructor(portal) {
            super(`Sessão expirada no ${portal}.`);
            this.name = 'SessionExpiredError';
            this.portal = portal;
            this.isSessionExpired = true;
        }
    }

    const csrfTokens = { erp: '', vendtef: '', payblu: '' };
    const ssoPromises = { vendtef: null, payblu: null };
    const contextoAtivo = {
        vendtef: { oid: '', cid: '' },
        payblu: { oid: '', cid: '' }
    };
    const cacheClientesPorOid = new Map();
    const operatorAvailabilityCache = new Map(); // oid -> { freeVendtefMap, availablePaybluAndroidSet, availablePaybluMultiMap, utilizadosAndroidMap, qtdTerminaisPB, campoTerminaisPB }
    const vendtefStatusCache = new Map();        // `${oid}|${macLow}` -> result
    const paybluStatusCache = new Map();         // `${oid}|${macLow}|${vtLow}` -> result

    function limparCachesValidacao(oid = null) {
        if (oid) {
            const prefix = `${String(oid)}|`;
            operatorAvailabilityCache.delete(String(oid));
            for (const k of vendtefStatusCache.keys()) if (k.startsWith(prefix)) vendtefStatusCache.delete(k);
            for (const k of paybluStatusCache.keys()) if (k.startsWith(prefix)) paybluStatusCache.delete(k);
        } else {
            operatorAvailabilityCache.clear();
            vendtefStatusCache.clear();
            paybluStatusCache.clear();
        }
    }

    function detectarPortalPorUrl(url) {
        const u = String(url || '').toLowerCase();
        if (u.includes('portalvendtef.com.br')) return 'vendtef';
        if (u.includes('portalpayblu.com.br')) return 'payblu';
        if (u.includes('erpvending.com.br')) return 'erp';
        return '';
    }

    function extrairCsrfDeTexto(texto) {
        if (!texto) return '';
        if (texto.trim().startsWith('{')) {
            try {
                const j = JSON.parse(texto);
                if (j?.csrfToken) return String(j.csrfToken);
            } catch (_) {}
        }
        const m = texto.match(/csrfToken["']?\s*[:=]\s*["']([a-f0-9]{32,128})["']/i) ||
                  texto.match(/name=["']csrfToken["'][^>]*value=["']([a-f0-9]{32,128})["']/i) ||
                  texto.match(/value=["']([a-f0-9]{32,128})["'][^>]*name=["']csrfToken["']/i);
        return m && m[1] ? m[1] : '';
    }

    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    function getGuard() {
        try {
            return (pageWin && pageWin.__VP_SESSION__ && typeof pageWin.__VP_SESSION__.isActive === 'function' && pageWin.__VP_SESSION__.isActive())
                ? pageWin.__VP_SESSION__
                : null;
        } catch (_) {
            return null;
        }
    }

    function sincronizarCsrf(portal, token) {
        const tok = String(token || '').trim();
        if (!portal || !tok || !/^[a-f0-9]{32,128}$/i.test(tok)) return;
        csrfTokens[portal] = tok;
        const atualPortal = detectarPortalPorUrl(window.location.href);
        if (atualPortal === portal) {
            try { pageWin.csrfToken = tok; } catch (_) {}
            try { window.csrfToken = tok; } catch (_) {}
        }
        const g = getGuard();
        if (g) g.syncCsrf(portal, tok);
    }

    function lerCsrfDaPaginaAtual() {
        const g = getGuard();
        if (g) {
            for (const p of ['erp', 'vendtef', 'payblu']) {
                const gt = g.getCsrf(p);
                if (gt) csrfTokens[p] = gt;
            }
        }
        const atualPortal = detectarPortalPorUrl(window.location.href);
        if (!atualPortal) return;
        try {
            const tok = String(pageWin?.csrfToken || window.csrfToken || '').trim();
            if (tok && /^[a-f0-9]{32,128}$/i.test(tok)) csrfTokens[atualPortal] = tok;
        } catch (_) {}
    }

    // Detecção rigorosa de tela de login (zero falsos positivos em HTML normal)
    function respostaEhTelaLogin(res) {
        if (!res || res.error) return false;
        const finalUrl = String(res.finalUrl || '');
        try {
            const pathname = new URL(finalUrl).pathname.toLowerCase();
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
                const temFormSistema = Boolean(doc.querySelector('select[name="operador"], select[name="terminal_vinculo"], input[name="mac_address"], input[name="matricula"]'));
                if (!temFormSistema && (action.includes('login') || form?.querySelector('input[name="login"], input[name="email"], input[name="usuario"], #login'))) {
                    return true;
                }
            }
        }
        return false;
    }

    async function executarTransporteBruto({ method = 'GET', url, data = null, headers = {}, timeout = CONFIG.TIMEOUT_MS }) {
        let sameOrigin = false;
        try {
            sameOrigin = new URL(url).origin === window.location.origin;
        } catch (_) {}

        if (sameOrigin) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), timeout);
            try {
                const opts = { method, headers, credentials: 'include', redirect: 'follow', signal: ctrl.signal };
                if (data !== null && method !== 'GET' && method !== 'HEAD') opts.body = data;
                const res = await fetch(url, opts);
                const text = await res.text();
                const finalUrl = res.url || url;
                const portal = detectarPortalPorUrl(finalUrl);
                const tok = extrairCsrfDeTexto(text);
                if (tok) sincronizarCsrf(portal, tok);
                return { status: res.status, finalUrl, responseText: text };
            } catch (err) {
                const msg = err?.name === 'AbortError' ? `Timeout (${Math.round(timeout / 1000)}s)` : (err?.message || 'Falha de rede');
                return { status: 0, finalUrl: url, responseText: '', error: msg };
            } finally {
                clearTimeout(timer);
            }
        }

        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method, url, data, headers, timeout, anonymous: false,
                onload: (res) => {
                    const finalUrl = res.finalUrl || url;
                    const text = res.responseText || '';
                    const portal = detectarPortalPorUrl(finalUrl);
                    const tok = extrairCsrfDeTexto(text);
                    if (tok) sincronizarCsrf(portal, tok);
                    resolve({ status: res.status, finalUrl, responseText: text });
                },
                onerror: (err) => resolve({ status: 0, finalUrl: url, responseText: '', error: err?.statusText || 'Falha de rede' }),
                ontimeout: () => resolve({ status: 0, finalUrl: url, responseText: '', error: `Timeout (${Math.round(timeout / 1000)}s)` })
            });
        });
    }

    // Auto-SSO single-flight para Portal VendTEF ou Portal PayBlu (delega ao Guardião quando presente)
    async function renovarSsoPortal(portal, oidPreferido = null, cidPreferido = null) {
        if (portal !== 'vendtef' && portal !== 'payblu') return false;
        const oid = oidPreferido || contextoAtivo[portal].oid || '999';
        const cid = cidPreferido || contextoAtivo[portal].cid || '1016';

        const g = getGuard();
        if (g) {
            setPortalDot(portal, 'loading');
            const ok = await g.recoverPortal(portal, oid, cid);
            const tok = g.getCsrf(portal);
            if (tok) csrfTokens[portal] = tok;
            setPortalDot(portal, ok ? 'ok' : 'err');
            return ok;
        }

        if (ssoPromises[portal]) return ssoPromises[portal];

        ssoPromises[portal] = (async () => {
            const sistemas = portal === 'vendtef' ? ['vendtef', 'tef'] : ['payblu'];
            const originAlvo = portal === 'vendtef' ? CONFIG.VENDTEF_ORIGIN : CONFIG.PAYBLU_ORIGIN;

            setPortalDot(portal, 'loading');
            let ssoUrl = '';

            for (const sis of sistemas) {
                const resRedir = await executarTransporteBruto({
                    method: 'GET',
                    url: `${CONFIG.ERP_ORIGIN}/henger/redirectResumoTerminaisSystem/format/json?oid=${encodeURIComponent(oid)}&cid=${encodeURIComponent(cid)}&sistema=${sis}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 10000
                });
                if (respostaEhTelaLogin(resRedir)) {
                    setPortalDot('erp', 'err');
                    return false;
                }
                try {
                    const j = JSON.parse(resRedir.responseText);
                    if (j?.url) { ssoUrl = j.url; break; }
                } catch (_) {}
            }

            if (!ssoUrl) {
                setPortalDot(portal, 'err');
                return false;
            }

            await executarTransporteBruto({ method: 'GET', url: ssoUrl, timeout: 14000 });
            const resCheck = await executarTransporteBruto({
                method: 'GET',
                url: `${originAlvo}/dd-operadores-clientes/getSelecionado/format/json/`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            const ok = resCheck.status === 200 && !respostaEhTelaLogin(resCheck) && !resCheck.error && resCheck.responseText.trim().startsWith('{');
            setPortalDot(portal, ok ? 'ok' : 'err');
            if (ok) logDebug(() => `Auto-SSO renovou sessão em ${portal} (Op #${oid}).`);
            return ok;
        })();

        try {
            return await ssoPromises[portal];
        } finally {
            ssoPromises[portal] = null;
        }
    }

    async function requestHttp({ method = 'GET', url, data = null, headers = {}, timeout = CONFIG.TIMEOUT_MS, autoRetry = true }) {
        lerCsrfDaPaginaAtual();
        const portal = detectarPortalPorUrl(url);
        let res = await executarTransporteBruto({ method, url, data, headers, timeout });
        if (!autoRetry) return res;

        // Auto-relogin transparente para o ERP via Guardião de Sessão (1x antes de falhar)
        if (portal === 'erp' && respostaEhTelaLogin(res)) {
            const g = getGuard();
            if (g) {
                logDebug(() => `ERP retornou login em ${url}. Acionando Guardião.recoverErp()...`);
                const recovered = await g.recoverErp();
                if (recovered) {
                    let newData = data;
                    const newHeaders = { ...headers };
                    const tok = g.getCsrf('erp') || csrfTokens.erp;
                    if (tok) {
                        csrfTokens.erp = tok;
                        if ('X-CSRF-Token' in newHeaders) newHeaders['X-CSRF-Token'] = tok;
                        if (typeof newData === 'string' && newData.includes('csrfToken=')) {
                            newData = newData.replace(/csrfToken=[^&]*/i, `csrfToken=${encodeURIComponent(tok)}`);
                        }
                    }
                    res = await executarTransporteBruto({ method, url, data: newData, headers: newHeaders, timeout });
                    return res;
                }
            }
        }

        // Auto-SSO transparente para VendTEF / PayBlu se cair em login/401/403
        if ((portal === 'vendtef' || portal === 'payblu') && (respostaEhTelaLogin(res) || res.status === 401 || res.status === 403)) {
            logDebug(() => `${portal.toUpperCase()} retornou login/HTTP ${res.status} em ${url}. Acionando Auto-SSO...`);
            const ssoOk = await renovarSsoPortal(portal);
            if (ssoOk) {
                let newData = data;
                const newHeaders = { ...headers };
                const tok = csrfTokens[portal];
                if (tok) {
                    if ('X-CSRF-Token' in newHeaders) newHeaders['X-CSRF-Token'] = tok;
                    if (typeof newData === 'string' && newData.includes('csrfToken=')) {
                        newData = newData.replace(/csrfToken=[^&]*/i, `csrfToken=${encodeURIComponent(tok)}`);
                    }
                }
                res = await executarTransporteBruto({ method, url, data: newData, headers: newHeaders, timeout });
            }
            return res;
        }

        // Retry curto (400ms) para falha transitória de rede ou 5xx
        if ((res.error || res.status >= 500) && !runnerState.cancelar) {
            logDebug(() => `Falha transitória (${res.error || 'HTTP ' + res.status}) em ${url}. Retry em ${CONFIG.RETRY_BACKOFF_MS}ms...`);
            await sleep(CONFIG.RETRY_BACKOFF_MS);
            res = await executarTransporteBruto({ method, url, data, headers, timeout });
        }

        return res;
    }

    function extrairErrosDom(doc) {
        const msgs = [];
        const ignorar = 'Ocorreu um erro durante a requisição';

        doc.querySelectorAll('ul.errors li, .errors li').forEach(li => {
            const txt = li.textContent.replace(/\s+/g, ' ').trim();
            if (!txt || txt.includes(ignorar)) return;
            const dd = li.closest('dd');
            const dt = dd ? dd.previousElementSibling : null;
            const grp = li.closest('.form-group');
            const lbl = (dt?.textContent || grp?.querySelector('label')?.textContent || '')
                .replace(/[*:]/g, '').replace(/\s+/g, ' ').trim();
            const item = lbl ? `${lbl}: ${txt}` : txt;
            if (!msgs.includes(item)) msgs.push(item);
        });

        const sels = ['.alert-danger', '.alert-warning', '.has-error .help-block', '.vendpago-alert--danger', '.vendpago-alert-danger', '.invalid-feedback', '.msgErro'];
        for (const sel of sels) {
            doc.querySelectorAll(sel).forEach(el => {
                const txt = el.textContent.replace(/\s+/g, ' ').trim();
                if (!txt || txt.includes(ignorar)) return;
                if (!msgs.some(m => m.includes(txt) || txt.includes(m))) msgs.push(txt);
            });
        }
        return msgs;
    }

    function formatarPayloadParaLog(params) {
        const pares = [];
        for (const [k, v] of params.entries()) {
            if (k === 'campoTerminaisPB') {
                pares.push(`${k}=<JSON omitido: ${String(v).length} chars>`);
            } else {
                pares.push(`${k}=${v}`);
            }
        }
        return pares.join(' & ');
    }

    function setCampoNoForm(form, name, value, { onlyIfOptionExists = false, allowEmptySelect = false } = {}) {
        if (!form || !name) return;
        const escName = name.replace(/"/g, '\\"');
        const els = Array.from(form.querySelectorAll(`[name="${escName}"]`)).filter(el => !el.disabled && !el.closest('fieldset[disabled]'));
        if (els.length === 0) return;

        const cb = els.find(el => el.tagName === 'INPUT' && el.type === 'checkbox');
        if (cb) {
            if (typeof value === 'boolean') {
                cb.checked = value;
            } else {
                const vNorm = String(value ?? '').trim().toLowerCase();
                if (vNorm === '1' || vNorm === 'true' || vNorm === 'sim') cb.checked = true;
                else if (vNorm === '0' || vNorm === 'false' || vNorm === 'nao' || vNorm === 'não') cb.checked = false;
            }
            return;
        }

        const el = els[0];
        const valStr = value == null ? '' : String(value);

        if (el.tagName === 'SELECT') {
            const opts = Array.from(el.options);
            const existe = opts.some(o => o.value === valStr);
            if (existe) {
                el.value = valStr;
            } else if (valStr === '' && allowEmptySelect) {
                el.selectedIndex = -1;
            } else if (!onlyIfOptionExists) {
                const opt = el.ownerDocument.createElement('option');
                opt.value = valStr;
                opt.textContent = valStr;
                opt.selected = true;
                el.appendChild(opt);
                el.value = valStr;
            }
            return;
        }

        el.value = valStr;
    }

    function serializarFormFiel(form, csrfFallback = '', { incluirSaveFallback = true } = {}) {
        const params = new URLSearchParams();
        const controles = Array.from(form.elements || []);
        let temCsrf = false;

        for (const el of controles) {
            const name = el.getAttribute('name');
            if (!name) continue;
            if (el.disabled || el.closest('fieldset[disabled]')) continue;

            const tag = el.tagName.toUpperCase();
            const type = (el.getAttribute('type') || '').toLowerCase();

            if (tag === 'BUTTON' || type === 'submit' || type === 'button' || type === 'reset' || type === 'image' || type === 'file') {
                continue;
            }

            if (type === 'checkbox' || type === 'radio') {
                if (el.checked) {
                    params.append(name, el.value || '1');
                }
                continue;
            }

            if (tag === 'SELECT') {
                if (el.multiple) {
                    for (const opt of Array.from(el.selectedOptions)) {
                        params.append(name, opt.value);
                    }
                } else {
                    params.append(name, el.selectedIndex >= 0 ? el.value : '');
                }
                continue;
            }

            if (name === 'csrfToken') temCsrf = true;
            params.append(name, el.value ?? '');
        }

        if (csrfFallback) {
            if (temCsrf) params.set('csrfToken', csrfFallback);
            else params.append('csrfToken', csrfFallback);
        }

        const submitBtn = form.querySelector('input[type="submit"][name="save"], button[type="submit"][name="save"], input[name="save"]');
        if (submitBtn?.getAttribute('name')) {
            params.append(submitBtn.getAttribute('name'), submitBtn.getAttribute('value') || 'Salvar');
        } else if (incluirSaveFallback) {
            params.append('save', 'Salvar');
        }

        return params;
    }

    function formatarFlagsErp(flags) {
        if (!flags) return 'Desconhecido';
        const a = Boolean(flags.terminal_android);
        const m = Boolean(flags.mult_vend);
        if (a && m) return 'Android + MultiVend';
        if (a) return 'Android';
        if (m) return 'MultiVend';
        return 'Padrão (Android OFF · MultiVend OFF)';
    }

    function ehErroDuplicidade(msg) {
        const norm = normalizarTexto(msg);
        return ['JA CADASTRADO', 'JA EXISTE', 'DUPLICAD', 'EM USO', 'JA UTILIZAD', 'JA VINCULAD', 'EXISTE UM TERMINAL', 'REGISTRO JA', 'JA POSSUI']
            .some(p => norm.includes(p));
    }

    // =========================================================================
    // 3. ERP API (ETAPA 1 — /henger/terminais & /henger/add-terminal-vendtef)
    // =========================================================================
    const ERP_API = {
        async consultarTerminalPorMac(mac) {
            const macUpper = formatarMac(mac, true);
            const params = new URLSearchParams({
                pagina: '1', limit: '50',
                mac_address: macUpper,
                serial: '', numero_payblu: '', nome_operador: '',
                sistema: '', form_category: '', status: '',
                plano: '', plano_ativo: '', pesquisa: 'Pesquisar'
            });

            const res = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/henger/terminais`,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 12000
            });

            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
            if (res.error) throw new Error(`[ERP] ${res.error}`);
            if (res.status !== 200) throw new Error(`[ERP] HTTP ${res.status} em /henger/terminais`);

            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            const rows = Array.from(doc.querySelectorAll('table.vendpago-table tbody tr, table tbody tr'));
            const macLow = macUpper.toLowerCase();

            for (const tr of rows) {
                if (!tr.textContent.toLowerCase().includes(macLow)) continue;
                const tds = tr.querySelectorAll('td');
                const numero = tds[2] ? tds[2].textContent.trim() : '';
                const plano = tds[3] ? tds[3].textContent.trim() : '';
                const opTitle = tr.querySelector('.vendpago-table-title')?.textContent?.trim() || '';
                const opSub = tr.querySelector('.vendpago-table-subtitle')?.textContent?.trim() || '';
                const mOid = opSub.match(/#(\d+)/);
                const sistema = tds[5] ? tds[5].textContent.trim() : '';
                const status = tds[6] ? tds[6].textContent.replace(/\s+/g, ' ').trim() : '';
                const btnVis = tr.querySelector('.visualiza-terminal');
                const oid = btnVis?.getAttribute('data-oid') || (mOid ? mOid[1] : '');
                const cid = btnVis?.getAttribute('data-cid') || '';
                const linkEdit = tr.querySelector('a[href*="/henger/edit-terminal-"]');
                const href = linkEdit ? linkEdit.getAttribute('href') : '';
                const editUrl = href ? (href.startsWith('http') ? href : `${CONFIG.ERP_ORIGIN}${href}`) : '';

                return {
                    encontrado: true,
                    oid: String(oid || ''),
                    cid: String(cid || ''),
                    operadorNome: opTitle || (oid ? `Operador #${oid}` : ''),
                    numero, plano, sistema, status, editUrl
                };
            }
            return { encontrado: false };
        },

        async carregarFormAddVendtef() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.ERP_ORIGIN}/henger/add-terminal-vendtef`,
                timeout: 14000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
            if (res.error) throw new Error(`[ERP] ${res.error}`);
            if (res.status !== 200) throw new Error(`[ERP] HTTP ${res.status} em /henger/add-terminal-vendtef`);

            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            const identificador = doc.querySelector('input[name="identificador"], #identificador')?.value || '';
            return { doc, html: res.responseText, identificador };
        },

        async cadastrarVendtef(macUpper, payloadCfg) {
            const { doc, identificador } = await this.carregarFormAddVendtef();
            const params = new URLSearchParams();

            params.append('vendbluAtivo', '');
            params.append('tipoEdicao', '');
            params.append('cliente_ant', '');
            params.append('mac_address', macUpper);
            params.append('operador', payloadCfg.operador);
            params.append('tipo', payloadCfg.plano);
            params.append('configuracao', payloadCfg.configuracao);
            params.append('servidor_tef', payloadCfg.servidorTef);
            params.append('versao', payloadCfg.versao);
            params.append('creditomdb', payloadCfg.creditoMdb);
            params.append('evadts_protocolo', payloadCfg.evadtsProtocolo);
            params.append('tipo_protocolo', payloadCfg.tipoProtocolo);
            params.append('valor_pulso', payloadCfg.valorPulsoErp);
            params.append('timeout_confirmacao', payloadCfg.timeoutConfirmacao);
            params.append('data_despache', payloadCfg.dataDespache);
            params.append('form_register', payloadCfg.formRegister);
            params.append('form_category', payloadCfg.categoria);
            params.append('bridge_port', payloadCfg.bridgePort);

            // Checkboxes padrão Zend (sempre 0, e 0+1 quando marcado)
            appendZendCheckbox(params, 'disable_evadts_crc', payloadCfg.disableEvadtsCrc);
            appendZendCheckbox(params, 'msg_retira_produto', payloadCfg.msgRetiraProduto);
            appendZendCheckbox(params, 'telemetria', payloadCfg.telemetria);
            appendZendCheckbox(params, 'escolher_adquirente', payloadCfg.escolherAdquirente);
            appendZendCheckbox(params, 'terminal_android', payloadCfg.terminalAndroid);
            appendZendCheckbox(params, 'mult_vend', payloadCfg.multVend);
            appendZendCheckbox(params, 'my_tag', payloadCfg.myTag);
            appendZendCheckbox(params, 'bill_acceptor', payloadCfg.billAcceptor);
            appendZendCheckbox(params, 'terminal_vendblu', false);
            appendZendCheckbox(params, 'face_recognition', payloadCfg.faceRecognition);

            params.append('mac_address_payblu', '');
            params.append('cliente_pb', '');
            params.append('tipo_payblu', '');
            params.append('tipo_protocolo_payblu', '0');
            params.append('tipo_maquina', '');
            params.append('identificador', identificador);
            params.append('observacoes', payloadCfg.observacoes);

            const csrf = csrfTokens.erp || extrairCsrfDeTexto(doc.documentElement.innerHTML);
            if (csrf) params.append('csrfToken', csrf);
            params.append('save', 'Salvar');

            logDebug(() => `POST /henger/add-terminal-vendtef | MAC=${macUpper} Op=${payloadCfg.operador} Plano=${payloadCfg.plano} Android=${payloadCfg.terminalAndroid} MultVend=${payloadCfg.multVend}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/henger/add-terminal-vendtef`,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 15000
            });

            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) throw new Error(`[ERP POST] ${postRes.error}`);

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const redirecionou = postRes.finalUrl.includes('/henger/terminais') ||
                                 Boolean(postDoc.querySelector('#pesquisaTerminais'));
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;

            if (redirecionou || alertOk) {
                return { status: 'created', identificador };
            }

            const msg = erros.join(' | ');
            if (ehErroDuplicidade(msg)) {
                return { status: 'exists', detalhe: msg };
            }
            throw new Error(msg || `ERP recusou cadastro VendTEF (HTTP ${postRes.status})`);
        },

        async ensureTerminalMode(macLower, targetFlags, currentFlags = null) {
            const macLow = formatarMac(macLower, false);
            if (!ehMacValido(macLow)) throw new Error('MAC VendTEF inválido para ajuste no ERP.');

            let flagsAtuais = currentFlags;
            if (!flagsAtuais || typeof flagsAtuais.terminal_android !== 'boolean' || typeof flagsAtuais.mult_vend !== 'boolean') {
                const mvMeta = await VENDTEF_API.isMultVend(macLow).catch(() => null);
                const typeMeta = await VENDTEF_API.getTypeConfigs(macLow).catch(() => null);
                if (mvMeta || typeMeta) {
                    flagsAtuais = {
                        terminal_android: Boolean(typeMeta?.configs?.terminal_android),
                        mult_vend: Boolean(mvMeta?.master)
                    };
                }
            }

            const alvo = {
                terminal_android: Boolean(targetFlags?.terminal_android),
                mult_vend: Boolean(targetFlags?.mult_vend)
            };

            if (flagsAtuais &&
                flagsAtuais.terminal_android === alvo.terminal_android &&
                flagsAtuais.mult_vend === alvo.mult_vend) {
                return { changed: false, flags: { ...flagsAtuais } };
            }

            const editUrl = `${CONFIG.ERP_ORIGIN}/henger/edit-terminal-vendtef/mac_address/${encodeURIComponent(macLow)}/edicao/1`;
            const getRes = await requestHttp({
                method: 'GET',
                url: editUrl,
                timeout: 15000
            });
            if (respostaEhTelaLogin(getRes)) throw new SessionExpiredError('ERP');
            if (getRes.error) throw new Error(`[ERP Edit GET] ${getRes.error}`);
            if (getRes.status !== 200) throw new Error(`[ERP Edit GET] HTTP ${getRes.status} ao abrir terminal ${macLow}`);

            const doc = sharedParser.parseFromString(getRes.responseText, 'text/html');
            const form = doc.querySelector('input[name="mac_address"]')?.closest('form') ||
                         doc.querySelector('select[name="operador"]')?.closest('form') ||
                         doc.querySelector('form');
            if (!form) throw new Error(`[ERP] Formulário de edição do terminal ${macLow} não encontrado.`);

            // Checa também o estado real dos checkboxes no próprio HTML do ERP caso a consulta prévia não estivesse disponível
            const cbAnd = form.querySelector('input[type="checkbox"][name="terminal_android"]');
            const cbMv = form.querySelector('input[type="checkbox"][name="mult_vend"]');
            if (cbAnd && cbMv && cbAnd.checked === alvo.terminal_android && cbMv.checked === alvo.mult_vend) {
                return { changed: false, flags: { ...alvo } };
            }

            // Sobrescreve SOMENTE as 2 flags Zend (preservando 100% dos demais campos e hiddens reais do ERP)
            setCampoNoForm(form, 'terminal_android', alvo.terminal_android);
            setCampoNoForm(form, 'mult_vend', alvo.mult_vend);

            const csrf = csrfTokens.erp || extrairCsrfDeTexto(getRes.responseText);
            const params = serializarFormFiel(form, csrf, { incluirSaveFallback: false });

            logDebug(() => `POST ${editUrl} | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: editUrl,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 16000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) {
                log(`[DIAGNÓSTICO POST edit-terminal-vendtef] Erro de rede: ${postRes.error}`, '#f59e0b');
                log(`[PAYLOAD ENVIADO ERP] ${formatarPayloadParaLog(params)}`, '#94a3b8');
                throw new Error(`[ERP Edit POST] ${postRes.error}`);
            }

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionou = pathFinal.includes('/henger/terminais') || Boolean(postDoc.querySelector('#pesquisaTerminais'));
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;

            if ((redirecionou && erros.length === 0) || alertOk) {
                // Aguarda 500ms para consistência de leitura entre ERP e Portal VendTEF
                await sleep(500);
                return { changed: true, flags: { ...alvo } };
            }

            log(`[DIAGNÓSTICO POST edit-terminal-vendtef] HTTP ${postRes.status} · URL final: ${postRes.finalUrl}`, '#f59e0b');
            if (erros.length > 0) log(`[ERROS DOM ERP] ${erros.join(' | ')}`, '#ef4444');
            log(`[PAYLOAD ENVIADO ERP] ${formatarPayloadParaLog(params)}`, '#94a3b8');
            throw new Error(erros.join(' | ') || `ERP recusou atualização de flags do terminal ${macLow} (HTTP ${postRes.status})`);
        }
    };

    // =========================================================================
    // 4. PORTAL VENDTEF API (ETAPA 2 — Contexto + /maquina/add-maquina)
    // =========================================================================
    const VENDTEF_API = {
        async verificarSessao() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.VENDTEF_ORIGIN}/dd-operadores-clientes/getSelecionado/format/json/`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000,
                autoRetry: false
            });
            const login = respostaEhTelaLogin(res) || res.status === 401 || res.status === 403;
            const ok = res.status === 200 && !login && !res.error && res.responseText.trim().startsWith('{');
            if (ok) {
                try {
                    const j = JSON.parse(res.responseText);
                    const oid = String(j?.oid_operador_selecionado || j?.clienteView?.oid || '');
                    const cid = String(j?.cid_cliente_selecionado || j?.clienteView?.idcliente || '');
                    if (oid) contextoAtivo.vendtef.oid = oid;
                    if (cid) contextoAtivo.vendtef.cid = cid;
                } catch (_) {}
            }
            return { ok, login, error: res.error };
        },

        async garantirContexto(oidAlvo) {
            const oidStr = String(oidAlvo || '999').trim();
            if (contextoAtivo.vendtef.oid === oidStr) {
                const check = await this.verificarSessao();
                if (check.ok && contextoAtivo.vendtef.oid === oidStr) return true;
            }

            const checkAntes = await this.verificarSessao();
            if (!checkAntes.ok) {
                const ssoOk = await renovarSsoPortal('vendtef', oidStr);
                if (!ssoOk) throw new SessionExpiredError('Portal VendTEF');
            }

            if (contextoAtivo.vendtef.oid !== oidStr) {
                const resOp = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.VENDTEF_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 9000
                });
                if (respostaEhTelaLogin(resOp)) throw new SessionExpiredError('Portal VendTEF');
                if (resOp.status === 200 && !resOp.error) {
                    contextoAtivo.vendtef.oid = oidStr;
                } else {
                    const ssoRetry = await renovarSsoPortal('vendtef', oidStr);
                    if (!ssoRetry) throw new SessionExpiredError('Portal VendTEF');
                    await requestHttp({
                        method: 'GET',
                        url: `${CONFIG.VENDTEF_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                        headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                        timeout: 9000
                    });
                    contextoAtivo.vendtef.oid = oidStr;
                }
            }

            setPortalDot('vendtef', 'ok');
            return true;
        },

        async carregarFormAddMaquina() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.VENDTEF_ORIGIN}/maquina/add-maquina`,
                timeout: 14000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal VendTEF');
            if (res.error) throw new Error(`[VendTEF] ${res.error}`);
            if (res.status !== 200) throw new Error(`[VendTEF] HTTP ${res.status} em /maquina/add-maquina`);

            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            const qtdTerminaisPB = parseInt(doc.querySelector('input[name="qtdTerminaisPB"]')?.value || String(CONFIG.DEFAULT_QTD_PAYBLU), 10) || CONFIG.DEFAULT_QTD_PAYBLU;
            const campoTerminaisPB = doc.querySelector('input[name="campoTerminaisPB"]')?.value || '';

            // Captura todos os checkboxes funcionarioXX presentes no form
            const funcionarios = [];
            doc.querySelectorAll('input[name^="funcionario"]').forEach(el => {
                const n = el.getAttribute('name');
                if (n && !funcionarios.includes(n)) funcionarios.push(n);
            });

            const formInfo = { doc, html: res.responseText, qtdTerminaisPB, campoTerminaisPB, funcionarios };
            if (contextoAtivo.vendtef.oid) {
                this.extrairDisponibilidadeDoForm(contextoAtivo.vendtef.oid, formInfo);
            }
            return formInfo;
        },

        extrairDisponibilidadeDoForm(oid, formInfo) {
            const oidStr = String(oid || '').trim();
            if (!oidStr || !formInfo?.doc) return null;

            const doc = formInfo.doc;
            const prev = operatorAvailabilityCache.get(oidStr);
            const freeVendtefMap = new Map();
            const availablePaybluAndroidSet = new Set();
            const availablePaybluMultiMap = new Map();
            const utilizadosAndroidMap = prev?.utilizadosAndroidMap ? new Map(prev.utilizadosAndroidMap) : new Map();

            const selVinc = doc.querySelector('select[name="terminal_vinculo"]');
            if (selVinc) {
                for (const opt of selVinc.options) {
                    if (!opt.value || opt.value === '0') continue;
                    const macLow = extrairMacDeTexto(opt.text);
                    if (macLow) freeVendtefMap.set(macLow, String(opt.value));
                }
            }

            const selPbAndroid = doc.querySelector('select[name="terminal_payblu"]');
            if (selPbAndroid) {
                for (const opt of selPbAndroid.options) {
                    if (!opt.value || opt.value === '0') continue;
                    const macLow = extrairMacDeTexto(opt.value) || extrairMacDeTexto(opt.text);
                    if (macLow) availablePaybluAndroidSet.add(macLow);
                }
            }

            let parsedCampo = false;
            if (formInfo.campoTerminaisPB) {
                try {
                    const obj = JSON.parse(formInfo.campoTerminaisPB);
                    if (obj && typeof obj === 'object') {
                        for (const [k, v] of Object.entries(obj)) {
                            if (!k || k === '0') continue;
                            const macLow = extrairMacDeTexto(k) || extrairMacDeTexto(v);
                            if (macLow) {
                                availablePaybluMultiMap.set(macLow, String(v || k));
                                parsedCampo = true;
                            }
                        }
                    }
                } catch (_) {}
            }

            if (!parsedCampo) {
                const selPbMulti = doc.querySelector('select[name="payblu_1"]');
                if (selPbMulti) {
                    for (const opt of selPbMulti.options) {
                        if (!opt.value || opt.value === '0') continue;
                        const macLow = extrairMacDeTexto(opt.value) || extrairMacDeTexto(opt.text);
                        if (macLow) availablePaybluMultiMap.set(macLow, opt.text.trim());
                    }
                }
            }

            const entry = {
                freeVendtefMap,
                availablePaybluAndroidSet,
                availablePaybluMultiMap,
                utilizadosAndroidMap,
                qtdTerminaisPB: formInfo.qtdTerminaisPB,
                campoTerminaisPB: formInfo.campoTerminaisPB
            };
            operatorAvailabilityCache.set(oidStr, entry);
            logDebug(() => `Cache Op #${oidStr}: ${freeVendtefMap.size} VendTEFs livres · ${availablePaybluAndroidSet.size} PayBlus Android · ${availablePaybluMultiMap.size} PayBlus Multi`);
            return entry;
        },

        async garantirDisponibilidadeOperador(oid) {
            const oidStr = String(oid || '999').trim();
            const cached = operatorAvailabilityCache.get(oidStr);
            if (cached) return cached;
            await this.garantirContexto(oidStr);
            const formInfo = await this.carregarFormAddMaquina();
            return this.extrairDisponibilidadeDoForm(oidStr, formInfo);
        },

        async listarResumoTerminais(search, pageSize = 20) {
            const q = String(search || '').trim();
            const url = `${CONFIG.VENDTEF_ORIGIN}/resumo-terminais/listar?format=json&status=operating,attention,critical,notOperating&search=${encodeURIComponent(q)}&page=1&pageSize=${pageSize}`;
            const res = await requestHttp({
                method: 'GET',
                url,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 12000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal VendTEF');
            if (res.error) throw new Error(`[VendTEF] ${res.error}`);
            if (res.status !== 200) throw new Error(`[VendTEF] HTTP ${res.status} em /resumo-terminais/listar`);
            try {
                const json = JSON.parse(res.responseText);
                const items = Array.isArray(json?.data?.items) ? json.data.items : [];
                return { success: Boolean(json?.success), items, pagination: json?.data?.pagination || {} };
            } catch (_) {
                throw new Error('[VendTEF] Resposta JSON inválida em /resumo-terminais/listar');
            }
        },

        async detalheResumoTerminal(tid) {
            if (!tid) return null;
            const url = `${CONFIG.VENDTEF_ORIGIN}/resumo-terminais/detalhe?format=json&tid=${encodeURIComponent(String(tid))}`;
            const res = await requestHttp({
                method: 'GET',
                url,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 10000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal VendTEF');
            if (res.error || res.status !== 200) return null;
            try {
                const json = JSON.parse(res.responseText);
                return json?.success ? (json.data || null) : null;
            } catch (_) {
                return null;
            }
        },

        async isMultVend(macLower) {
            const body = new URLSearchParams({ mac_address: formatarMac(macLower, false) }).toString();
            const res = await requestHttp({
                method: 'POST',
                url: `${CONFIG.VENDTEF_ORIGIN}/maquina/is-mult-vend/format/json`,
                data: body,
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 9000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal VendTEF');
            if (res.error || res.status !== 200) return null;
            try { return JSON.parse(res.responseText); } catch (_) { return null; }
        },

        async getTypeConfigs(macLower, oidForCache = null) {
            const body = new URLSearchParams({ mac_address: formatarMac(macLower, false) }).toString();
            const res = await requestHttp({
                method: 'POST',
                url: `${CONFIG.VENDTEF_ORIGIN}/maquina/get-type-configs/format/json`,
                data: body,
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 9000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal VendTEF');
            if (res.error || res.status !== 200) return null;
            try {
                const json = JSON.parse(res.responseText);
                if (oidForCache && Array.isArray(json?.utilizados)) {
                    const entry = operatorAvailabilityCache.get(String(oidForCache));
                    if (entry) {
                        for (const u of json.utilizados) {
                            const pbMac = extrairMacDeTexto(u?.payblu);
                            if (pbMac && u?.terminal) entry.utilizadosAndroidMap.set(pbMac, String(u.terminal));
                        }
                    }
                }
                return json;
            } catch (_) {
                return null;
            }
        },

        async checkVendtefStatus(oid, macVendtef, { force = false } = {}) {
            const oidStr = String(oid || '999').trim();
            const macUpper = formatarMac(macVendtef, true);
            const macLow = macUpper.toLowerCase();
            const cacheKey = `${oidStr}|${macLow}`;
            if (!force && vendtefStatusCache.has(cacheKey)) {
                return vendtefStatusCache.get(cacheKey);
            }

            // Execução serializada para evitar disputa de lock PHP/SSO entre ERP e Portal VendTEF
            const erpRes = await ERP_API.consultarTerminalPorMac(macUpper);

            // Caso C: Já existe no ERP em OUTRO operador
            if (erpRes.encontrado && erpRes.oid && String(erpRes.oid) !== oidStr) {
                const r = { status: 'other_op', oid: oidStr, mac: macUpper, erp: erpRes, editUrl: erpRes.editUrl };
                vendtefStatusCache.set(cacheKey, r);
                return r;
            }

            await this.garantirContexto(oidStr);
            const listRes = await this.listarResumoTerminais(macLow, 20);

            // Caso B: Já listado em uma máquina do operador selecionado no Portal VendTEF
            const itemMatch = (listRes?.items || []).find(it => extrairMacDeTexto(it.mac_address) === macLow);
            if (itemMatch && itemMatch.tid) {
                // Chamadas JSON leves sequenciais (evita disputa de lock PHPSESSID; NUNCA baixa edit-maquina!)
                const det = await this.detalheResumoTerminal(itemMatch.tid);
                const mvMeta = await this.isMultVend(macLow).catch(() => null);
                const typeMeta = await this.getTypeConfigs(macLow, oidStr).catch(() => null);
                const vinculos = Array.isArray(det?.paybluVinculados) ? det.paybluVinculados : [];
                const terminaisMv = Array.isArray(mvMeta?.terminais) ? mvMeta.terminais : [];
                const currentErpFlags = {
                    terminal_android: Boolean(typeMeta?.configs?.terminal_android),
                    mult_vend: Boolean(mvMeta?.master)
                };
                const isMultiVend = currentErpFlags.mult_vend || terminaisMv.length > 0;
                const isAndroid = currentErpFlags.terminal_android || !isMultiVend;
                const matClean = String(det?.matricula ?? itemMatch.matricula ?? '').trim();
                const machine = {
                    tid: String(det?.tid || itemMatch.tid),
                    mid: String(det?.mid || itemMatch.mid || ''),
                    nome: String(det?.nome || itemMatch.nome || 'Sem nome'),
                    matricula: matClean,
                    clienteNome: String(det?.clienteNome || itemMatch.clienteNome || '—'),
                    mac_address: String(det?.mac_address || itemMatch.mac_address || macLow),
                    paybluVinculados: vinculos,
                    terminaisMv,
                    isMultiVend,
                    isAndroid,
                    currentErpFlags,
                    editUrl: urlEditarMaquina(det?.tid || itemMatch.tid)
                };
                const r = { status: 'listed', oid: oidStr, mac: macUpper, erp: erpRes, machine, currentErpFlags, editUrl: machine.editUrl };
                vendtefStatusCache.set(cacheKey, r);
                return r;
            }

            // Caso A: Não listado no Portal VendTEF (Livre no Op ou Novo no ERP)
            const avail = operatorAvailabilityCache.get(oidStr);
            const toidLivre = avail?.freeVendtefMap?.get(macLow) || '';
            if (toidLivre || erpRes.encontrado) {
                const mvMeta = await this.isMultVend(macLow).catch(() => null);
                const typeMeta = await this.getTypeConfigs(macLow, oidStr).catch(() => null);
                const currentErpFlags = {
                    terminal_android: Boolean(typeMeta?.configs?.terminal_android),
                    mult_vend: Boolean(mvMeta?.master)
                };
                const r = {
                    status: 'free_op',
                    oid: oidStr,
                    mac: macUpper,
                    toid: toidLivre,
                    erp: erpRes,
                    currentErpFlags,
                    meta: {
                        master: currentErpFlags.mult_vend,
                        terminalAndroid: currentErpFlags.terminal_android,
                        terminais: Array.isArray(mvMeta?.terminais) ? mvMeta.terminais : []
                    }
                };
                vendtefStatusCache.set(cacheKey, r);
                return r;
            }

            const r = { status: 'new_erp', oid: oidStr, mac: macUpper, erp: erpRes };
            vendtefStatusCache.set(cacheKey, r);
            return r;
        },

        async checkMatriculaDuplicada(oid, matricula, macVendtef = '') {
            const mat = String(matricula || '').trim();
            if (!mat) return { duplicada: false };
            const matNorm = mat.toLowerCase();
            const macVtLow = extrairMacDeTexto(macVendtef);

            await this.garantirContexto(oid);
            const listRes = await this.listarResumoTerminais(mat, 20);
            const items = listRes?.items || [];
            if (items.length === 0) return { duplicada: false };

            // 1. Checa match direto pelo campo matricula do item retornado em listar
            for (const it of items) {
                if (it.matricula != null && String(it.matricula).trim().toLowerCase() === matNorm) {
                    const itMac = extrairMacDeTexto(it.mac_address);
                    if (macVtLow && itMac === macVtLow) continue;
                    return {
                        duplicada: true,
                        machine: {
                            tid: String(it.tid),
                            nome: String(it.nome || 'Sem nome'),
                            matricula: String(it.matricula),
                            clienteNome: String(it.clienteNome || '—'),
                            mac_address: String(it.mac_address || '—'),
                            editUrl: urlEditarMaquina(it.tid)
                        }
                    };
                }
            }

            // 2. Fallback: se listar não trouxe campo matricula preenchido, checa detalhe sequencialmente dos 5 primeiros suspeitos
            const suspeitos = items.filter(it => !it.matricula).slice(0, 5);
            if (suspeitos.length > 0) {
                for (const it of suspeitos) {
                    const det = await this.detalheResumoTerminal(it.tid);
                    if (!det) continue;
                    if (String(det.matricula || '').trim().toLowerCase() === matNorm) {
                        const detMac = extrairMacDeTexto(det.mac_address);
                        if (macVtLow && detMac === macVtLow) continue;
                        return {
                            duplicada: true,
                            machine: {
                                tid: String(det.tid),
                                nome: String(det.nome || 'Sem nome'),
                                matricula: String(det.matricula),
                                clienteNome: String(det.clienteNome || '—'),
                                mac_address: String(det.mac_address || '—'),
                                editUrl: urlEditarMaquina(det.tid)
                            }
                        };
                    }
                }
            }
            return { duplicada: false };
        },

        async checkPaybluStatus(oid, macPayblu, currentVendtefMac = '', { force = false } = {}) {
            const oidStr = String(oid || '999').trim();
            const macLow = extrairMacDeTexto(macPayblu);
            if (!macLow) return { status: 'invalid', mac: '' };
            const vtLow = extrairMacDeTexto(currentVendtefMac);
            const cacheKey = `${oidStr}|${macLow}|${vtLow}`;
            if (!force && paybluStatusCache.has(cacheKey)) {
                return paybluStatusCache.get(cacheKey);
            }

            const avail = await this.garantirDisponibilidadeOperador(oidStr);
            const noOperador = Boolean(
                avail?.availablePaybluAndroidSet?.has(macLow) ||
                avail?.availablePaybluMultiMap?.has(macLow)
            );

            await this.garantirContexto(oidStr);
            const listRes = await this.listarResumoTerminais(macLow, 10);
            const tidSet = new Set();
            for (const it of (listRes?.items || []).slice(0, 5)) {
                if (it?.tid) tidSet.add(String(it.tid));
            }
            const tidUtilizado = avail?.utilizadosAndroidMap?.get(macLow);
            if (tidUtilizado) tidSet.add(String(tidUtilizado));

            let matchedMachine = null;
            if (tidSet.size > 0) {
                for (const tid of Array.from(tidSet)) {
                    const det = await this.detalheResumoTerminal(tid);
                    if (!det) continue;
                    const vinculos = Array.isArray(det.paybluVinculados) ? det.paybluVinculados : [];
                    const bateuVinculo = vinculos.some(v => extrairMacDeTexto(v?.payblu) === macLow);
                    const bateuUtilizado = Boolean(tidUtilizado && String(det.tid) === String(tidUtilizado));
                    if (bateuVinculo || bateuUtilizado) {
                        matchedMachine = {
                            tid: String(det.tid),
                            nome: String(det.nome || 'Sem nome'),
                            clienteNome: String(det.clienteNome || '—'),
                            matricula: String(det.matricula || '—'),
                            mac_address: String(det.mac_address || '—'),
                            editUrl: urlEditarMaquina(det.tid)
                        };
                        break;
                    }
                }
            }

            let result;
            if (matchedMachine) {
                const parentMacLow = extrairMacDeTexto(matchedMachine.mac_address);
                if (vtLow && parentMacLow && parentMacLow === vtLow) {
                    result = { status: 'linked_same', mac: macLow, oid: oidStr, machine: matchedMachine, editUrl: matchedMachine.editUrl };
                } else {
                    result = { status: 'linked_other', mac: macLow, oid: oidStr, machine: matchedMachine, editUrl: matchedMachine.editUrl };
                }
            } else if (!noOperador) {
                result = { status: 'missing_op', mac: macLow, oid: oidStr };
            } else {
                result = { status: 'free', mac: macLow, oid: oidStr };
            }

            paybluStatusCache.set(cacheKey, result);
            return result;
        },

        encontrarOptionPorMac(selectEl, macAlvo) {
            if (!selectEl || !macAlvo) return null;
            const low = macAlvo.toLowerCase();
            const semPontos = low.replace(/[^a-f0-9]/g, '');
            for (const opt of selectEl.options) {
                if (!opt.value || opt.value === '0') continue;
                const txtLow = opt.text.toLowerCase();
                const valLow = opt.value.toLowerCase();
                if (txtLow.includes(low) || valLow.includes(low) || txtLow.replace(/[^a-f0-9]/g, '').includes(semPontos)) {
                    return { value: opt.value, text: opt.text.trim() };
                }
            }
            return null;
        },

        localizarFormPrincipalMaquina(doc) {
            return doc.querySelector('input[name="nome"]')?.closest('form') ||
                   doc.querySelector('select[name="terminal_vinculo"]')?.closest('form') ||
                   doc.querySelector('form');
        },

        setCampoNoForm(form, name, value, opts) {
            return setCampoNoForm(form, name, value, opts);
        },

        serializarFormFiel(form, csrfFallback = '', opts) {
            return serializarFormFiel(form, csrfFallback, opts);
        },

        async criarMaquinaEVincular({ oid, macVendtef, modo, formCfg, paybluPulso, payblusGrid, veioDeCadastroNovo }) {
            await this.garantirContexto(oid);

            let formInfo = await this.carregarFormAddMaquina();
            let selVinculo = formInfo.doc.querySelector('select[name="terminal_vinculo"]');
            let vinculoOpt = this.encontrarOptionPorMac(selVinculo, macVendtef);

            // Retry automático de 1500ms logo após cadastro na Etapa 1
            if (!vinculoOpt && veioDeCadastroNovo) {
                log(`   ↳ Aguardando replicação do MAC ${macVendtef} no Portal VendTEF (1,5s)...`, '#f59e0b');
                await sleep(CONFIG.VINCULO_RETRY_MS);
                formInfo = await this.carregarFormAddMaquina();
                selVinculo = formInfo.doc.querySelector('select[name="terminal_vinculo"]');
                vinculoOpt = this.encontrarOptionPorMac(selVinculo, macVendtef);
            }

            if (!vinculoOpt) {
                throw new Error(`Terminal VendTEF (${macVendtef}) não encontrado livre para vínculo no Op #${oid} — pode já estar vinculado a outra máquina.`);
            }

            logDebug(() => `terminal_vinculo resolvido: ${vinculoOpt.value} ("${vinculoOpt.text}")`);

            const { doc, qtdTerminaisPB } = formInfo;
            const form = this.localizarFormPrincipalMaquina(doc);
            if (!form) throw new Error('[VendTEF] Formulário principal de /maquina/add-maquina não encontrado.');

            // Aplica sobre o <form> real APENAS os valores informados pelo usuário (preservando hidden, defaults e ignorando disabled)
            this.setCampoNoForm(form, 'nome', formCfg.identificacao);
            this.setCampoNoForm(form, 'matricula', formCfg.matricula);
            this.setCampoNoForm(form, 'cliente', formCfg.cliente, { onlyIfOptionExists: true });
            this.setCampoNoForm(form, 'terminal_vinculo', vinculoOpt.value, { onlyIfOptionExists: true });

            if (formCfg.mascara !== '' && formCfg.mascara != null) {
                this.setCampoNoForm(form, 'mascara', formCfg.mascara, { onlyIfOptionExists: true });
            }
            if (formCfg.modelo !== '' && formCfg.modelo != null) {
                this.setCampoNoForm(form, 'modelo', formCfg.modelo, { onlyIfOptionExists: true });
            }
            if (formCfg.credito !== '' && formCfg.credito != null) {
                this.setCampoNoForm(form, 'credito', formCfg.credito);
            }
            if (formCfg.maxParcelas !== '' && formCfg.maxParcelas != null) {
                this.setCampoNoForm(form, 'max_de_parcelas', formCfg.maxParcelas);
            }
            if (formCfg.valorMinParcela !== '' && formCfg.valorMinParcela != null) {
                this.setCampoNoForm(form, 'valor_minimo_parcela', formCfg.valorMinParcela);
            }
            if (formCfg.fornecedorPinpad !== '' && formCfg.fornecedorPinpad != null) {
                this.setCampoNoForm(form, 'fornecedorpinpad', formCfg.fornecedorPinpad, { onlyIfOptionExists: true });
            }
            if (formCfg.seriePinpad !== '' && formCfg.seriePinpad != null) {
                this.setCampoNoForm(form, 'seriepinpad', formCfg.seriePinpad);
            }

            this.setCampoNoForm(form, 'disable_revert', Boolean(formCfg.disableRevert));
            this.setCampoNoForm(form, 'evadtshabilitado', Boolean(formCfg.evadtsHabilitado));
            this.setCampoNoForm(form, 'aceitar_parcelamento', Boolean(formCfg.aceitarParcelamento));
            this.setCampoNoForm(form, 'parcelado_loja', Boolean(formCfg.parceladoLoja));

            let payblusVinculados = 0;

            if (modo === 'pulso') {
                const macPbLow = formatarMac(paybluPulso?.mac || '', false);
                const selPb = form.querySelector('select[name="terminal_payblu"]');
                if (macPbLow && ehMacValido(macPbLow)) {
                    const pbOpt = this.encontrarOptionPorMac(selPb, macPbLow);
                    if (pbOpt) {
                        this.setCampoNoForm(form, 'terminal_payblu', pbOpt.value);
                        payblusVinculados = 1;
                        logDebug(() => `terminal_payblu validado no dropdown: ${pbOpt.value}`);
                    } else {
                        log(`   ↳ ⚠️ PayBlu ${macPbLow} não localizado em select[name="terminal_payblu"] do Op #${oid}. Enviando MAC direto.`, '#f59e0b');
                        this.setCampoNoForm(form, 'terminal_payblu', macPbLow);
                        payblusVinculados = 1;
                    }
                } else {
                    const emptyPbVal = selPb?.options?.[0]?.value ?? '';
                    this.setCampoNoForm(form, 'terminal_payblu', emptyPbVal, { allowEmptySelect: true });
                }

                if (form.querySelector('[name="pulsos"]')) {
                    this.setCampoNoForm(form, 'pulsos', formCfg.pulsosVendtef || '0');
                }

                // Espelha maquina.js quando multVend === false: limpa todos os slots .terminalpb para "" e ativo = false
                for (let i = 1; i <= qtdTerminaisPB; i++) {
                    this.setCampoNoForm(form, `payblu_${i}`, '', { allowEmptySelect: true });
                    this.setCampoNoForm(form, `identificacao_${i}`, '');
                    this.setCampoNoForm(form, `posicao_${i}`, '', { allowEmptySelect: true });
                    this.setCampoNoForm(form, `tipo_servico_${i}`, '', { allowEmptySelect: true });
                    this.setCampoNoForm(form, `blocked_time_${i}`, '');
                    this.setCampoNoForm(form, `terminalpb_ativo_${i}`, false);
                }
            } else {
                // Modo MultiVend / Lavanderia: limpa terminal_payblu e preenche slots 1..N
                this.setCampoNoForm(form, 'terminal_payblu', '', { allowEmptySelect: true });
                const selPbRef = form.querySelector('select[name="payblu_1"]');
                const limite = Math.min(payblusGrid.length, qtdTerminaisPB);

                for (let i = 1; i <= qtdTerminaisPB; i++) {
                    const item = i <= limite ? payblusGrid[i - 1] : null;
                    const selPbSlot = form.querySelector(`select[name="payblu_${i}"]`) || selPbRef;
                    if (item && ehMacValido(item.mac)) {
                        const macLow = formatarMac(item.mac, false);
                        const pbOpt = this.encontrarOptionPorMac(selPbSlot, macLow);
                        if (!pbOpt) {
                            log(`   ↳ ⚠️ PayBlu #${i} (${macLow}) não listado no dropdown do Op #${oid}. Enviando valor direto.`, '#f59e0b');
                        }
                        this.setCampoNoForm(form, `payblu_${i}`, pbOpt ? pbOpt.value : macLow);
                        this.setCampoNoForm(form, `identificacao_${i}`, item.identificacao || `Máquina ${i}`);
                        this.setCampoNoForm(form, `posicao_${i}`, String(item.posicao || i));
                        this.setCampoNoForm(form, `tipo_servico_${i}`, item.tipoServico || '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `blocked_time_${i}`, item.blockedTime || '');
                        this.setCampoNoForm(form, `terminalpb_ativo_${i}`, item.ativo !== false);
                        payblusVinculados++;
                    } else {
                        const defVal = selPbSlot?.options?.[0]?.value ?? '';
                        this.setCampoNoForm(form, `payblu_${i}`, defVal, { allowEmptySelect: true });
                        this.setCampoNoForm(form, `identificacao_${i}`, '');
                        this.setCampoNoForm(form, `posicao_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `tipo_servico_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `blocked_time_${i}`, '');
                        this.setCampoNoForm(form, `terminalpb_ativo_${i}`, false);
                    }
                }
            }

            const csrf = csrfTokens.vendtef || extrairCsrfDeTexto(formInfo.html);
            const params = this.serializarFormFiel(form, csrf);

            logDebug(() => `POST /maquina/add-maquina | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.VENDTEF_ORIGIN}/maquina/add-maquina`,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 16000
            });

            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal VendTEF');
            if (postRes.error) {
                log(`[DIAGNÓSTICO POST /maquina/add-maquina] Erro de rede: ${postRes.error}`, '#f59e0b');
                log(`[PAYLOAD ENVIADO] ${formatarPayloadParaLog(params)}`, '#94a3b8');
                throw new Error(`[VendTEF POST] ${postRes.error}`);
            }

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionouListagem = (pathFinal === '/maquina' || pathFinal === '/maquina/' || pathFinal.includes('/maquina/index')) && !pathFinal.includes('add-maquina');
            const semFormAdd = !postDoc.querySelector('select[name="terminal_vinculo"]') && erros.length === 0 && postRes.status === 200;

            if (redirecionouListagem || semFormAdd || (Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0)) {
                return { vinculoId: vinculoOpt.value, payblusVinculados };
            }

            // Diagnóstico rico automático no Log Técnico em caso de falha
            log(`[DIAGNÓSTICO POST /maquina/add-maquina] HTTP ${postRes.status} · URL final: ${postRes.finalUrl}`, '#f59e0b');
            if (erros.length > 0) log(`[ERROS DOM] ${erros.join(' | ')}`, '#ef4444');
            log(`[PAYLOAD ENVIADO] ${formatarPayloadParaLog(params)}`, '#94a3b8');

            throw new Error(erros.join(' | ') || `Portal VendTEF recusou o cadastro da máquina (HTTP ${postRes.status})`);
        },

        async atualizarPayblusMaquina({ oid, tid, modo, paybluPulsoMac, payblusGrid, eraMultiVend = false }) {
            await this.garantirContexto(oid);
            const editUrl = urlEditarMaquina(tid);

            const getRes = await requestHttp({
                method: 'GET',
                url: editUrl,
                timeout: 22000
            });
            if (respostaEhTelaLogin(getRes)) throw new SessionExpiredError('Portal VendTEF');
            if (getRes.error) throw new Error(`[VendTEF Edit GET] ${getRes.error}`);
            if (getRes.status !== 200) throw new Error(`[VendTEF Edit GET] HTTP ${getRes.status} ao abrir máquina #${tid}`);

            const doc = sharedParser.parseFromString(getRes.responseText, 'text/html');
            const form = doc.querySelector('input[name="mid"]')?.closest('form') || this.localizarFormPrincipalMaquina(doc);
            if (!form) throw new Error(`[VendTEF] Formulário de edição da máquina #${tid} não encontrado.`);

            let payblusSalvos = 0;
            const qtdTerminaisPB = parseInt(form.querySelector('input[name="qtdTerminaisPB"]')?.value || '16', 10) || 16;

            if (modo === 'pulso') {
                const macPbLow = formatarMac(paybluPulsoMac || '', false);
                const selPb = form.querySelector('select[name="terminal_payblu"]');
                if (!selPb) throw new Error('[VendTEF] Campo terminal_payblu não encontrado no formulário de edição.');

                if (macPbLow && ehMacValido(macPbLow)) {
                    const pbOpt = this.encontrarOptionPorMac(selPb, macPbLow);
                    if (!pbOpt) {
                        throw new Error(`PayBlu ${macPbLow.toUpperCase()} não disponível no Op #${oid}.`);
                    }
                    this.setCampoNoForm(form, 'terminal_payblu', pbOpt.value);
                    payblusSalvos = 1;
                    logDebug(() => `Edit máquina #${tid}: terminal_payblu = ${pbOpt.value}`);
                } else {
                    const emptyPbVal = selPb.options?.[0]?.value ?? '';
                    this.setCampoNoForm(form, 'terminal_payblu', emptyPbVal, { allowEmptySelect: true });
                    logDebug(() => `Edit máquina #${tid}: terminal_payblu desvinculado ("${emptyPbVal}")`);
                }

                // Se virou de MultiVend -> Android, limpa os slots payblu_1..N para evitar lixo no banco
                if (eraMultiVend) {
                    const selPbRef = form.querySelector('select[name="payblu_1"]');
                    for (let i = 1; i <= qtdTerminaisPB; i++) {
                        const selPbSlot = form.querySelector(`select[name="payblu_${i}"]`) || selPbRef;
                        const defVal = selPbSlot?.options?.[0]?.value ?? '0';
                        this.setCampoNoForm(form, `payblu_${i}`, defVal, { allowEmptySelect: true });
                        this.setCampoNoForm(form, `identificacao_${i}`, '');
                        this.setCampoNoForm(form, `posicao_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `tipo_servico_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `blocked_time_${i}`, '');
                        this.setCampoNoForm(form, `terminalpb_ativo_${i}`, false);
                    }
                }
            } else {
                // Se virou de Android -> MultiVend, limpa terminal_payblu
                if (!eraMultiVend) {
                    const selPbSingle = form.querySelector('select[name="terminal_payblu"]');
                    if (selPbSingle) {
                        const emptyPbVal = selPbSingle.options?.[0]?.value ?? '';
                        this.setCampoNoForm(form, 'terminal_payblu', emptyPbVal, { allowEmptySelect: true });
                    }
                }
                const campoPbRaw = form.querySelector('input[name="campoTerminaisPB"]')?.value || '';
                const selPbRef = form.querySelector('select[name="payblu_1"]');

                // Monta conjunto de PayBlus válidos neste form de edição (#campoTerminaisPB + options de payblu_1..N)
                const disponiveisEdit = new Map();
                if (campoPbRaw) {
                    try {
                        const obj = JSON.parse(campoPbRaw);
                        if (obj && typeof obj === 'object') {
                            for (const [k, v] of Object.entries(obj)) {
                                if (!k || k === '0') continue;
                                const m = extrairMacDeTexto(k) || extrairMacDeTexto(v);
                                if (m) disponiveisEdit.set(m, k);
                            }
                        }
                    } catch (_) {}
                }
                for (let i = 1; i <= qtdTerminaisPB; i++) {
                    const s = form.querySelector(`select[name="payblu_${i}"]`);
                    if (!s) continue;
                    for (const opt of s.options) {
                        if (!opt.value || opt.value === '0') continue;
                        const m = extrairMacDeTexto(opt.value) || extrairMacDeTexto(opt.text);
                        if (m && !disponiveisEdit.has(m)) disponiveisEdit.set(m, opt.value);
                    }
                }

                const limite = Math.min(payblusGrid.length, qtdTerminaisPB);
                for (let i = 0; i < limite; i++) {
                    const it = payblusGrid[i];
                    if (!it || !ehMacValido(it.mac)) continue;
                    const macLow = formatarMac(it.mac, false);
                    if (disponiveisEdit.size > 0 && !disponiveisEdit.has(macLow)) {
                        throw new Error(`PayBlu ${macLow.toUpperCase()} (posição ${it.posicao || (i + 1)}) não disponível no Op #${oid}.`);
                    }
                }

                for (let i = 1; i <= qtdTerminaisPB; i++) {
                    const item = i <= limite ? payblusGrid[i - 1] : null;
                    const selPbSlot = form.querySelector(`select[name="payblu_${i}"]`) || selPbRef;
                    if (item && ehMacValido(item.mac)) {
                        const macLow = formatarMac(item.mac, false);
                        const pbVal = disponiveisEdit.get(macLow) || macLow;
                        this.setCampoNoForm(form, `payblu_${i}`, pbVal);
                        this.setCampoNoForm(form, `identificacao_${i}`, item.identificacao || `Máquina ${i}`);
                        this.setCampoNoForm(form, `posicao_${i}`, String(item.posicao || i));
                        this.setCampoNoForm(form, `tipo_servico_${i}`, item.tipoServico || '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `blocked_time_${i}`, item.blockedTime || '');
                        this.setCampoNoForm(form, `terminalpb_ativo_${i}`, item.ativo !== false);
                        payblusSalvos++;
                    } else {
                        const defVal = selPbSlot?.options?.[0]?.value ?? '0';
                        this.setCampoNoForm(form, `payblu_${i}`, defVal, { allowEmptySelect: true });
                        this.setCampoNoForm(form, `identificacao_${i}`, '');
                        this.setCampoNoForm(form, `posicao_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `tipo_servico_${i}`, '', { allowEmptySelect: true });
                        this.setCampoNoForm(form, `blocked_time_${i}`, '');
                        this.setCampoNoForm(form, `terminalpb_ativo_${i}`, false);
                    }
                }
            }

            const csrf = csrfTokens.vendtef || extrairCsrfDeTexto(getRes.responseText);
            const params = this.serializarFormFiel(form, csrf);

            logDebug(() => `POST ${editUrl} | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: editUrl,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 20000
            });

            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal VendTEF');
            if (postRes.error) {
                log(`[DIAGNÓSTICO POST edit-maquina #${tid}] Erro de rede: ${postRes.error}`, '#f59e0b');
                log(`[PAYLOAD ENVIADO] ${formatarPayloadParaLog(params)}`, '#94a3b8');
                throw new Error(`[VendTEF Edit POST] ${postRes.error}`);
            }

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionou = (pathFinal.includes('/maquina') || pathFinal.includes('/resumo-terminais')) && !pathFinal.includes('edit-maquina');
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;
            const semErrosHttpOk = postRes.status === 200 && erros.length === 0 && !postDoc.querySelector('ul.errors li, .errors li');

            if (redirecionou || alertOk || semErrosHttpOk) {
                return { tid: String(tid), payblusSalvos, editUrl };
            }

            log(`[DIAGNÓSTICO POST edit-maquina #${tid}] HTTP ${postRes.status} · URL final: ${postRes.finalUrl}`, '#f59e0b');
            if (erros.length > 0) log(`[ERROS DOM] ${erros.join(' | ')}`, '#ef4444');
            log(`[PAYLOAD ENVIADO] ${formatarPayloadParaLog(params)}`, '#94a3b8');

            throw new Error(erros.join(' | ') || `Portal VendTEF recusou atualização da máquina #${tid} (HTTP ${postRes.status})`);
        }
    };

    // =========================================================================
    // 5. PORTAL PAYBLU API (ETAPA 3 — ESPELHO EXATO DA CENTRAL VENDPAGO v10.1-B)
    // =========================================================================
    const PAYBLU_API = {
        async verificarSessao() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/getSelecionado/format/json/`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000,
                autoRetry: false
            });
            const login = respostaEhTelaLogin(res) || res.status === 401 || res.status === 403;
            const ok = res.status === 200 && !login && !res.error && res.responseText.trim().startsWith('{');
            if (ok) {
                try {
                    const j = JSON.parse(res.responseText);
                    const oid = String(j?.oid_operador_selecionado || j?.clienteView?.oid || '');
                    const cid = String(j?.cid_cliente_selecionado || j?.clienteView?.idcliente || '');
                    if (oid) contextoAtivo.payblu.oid = oid;
                    if (cid) contextoAtivo.payblu.cid = cid;
                } catch (_) {}
            }
            return { ok, login, error: res.error };
        },

        async obterInfoClientesOperador(oid, cidPreferido = '1') {
            const chave = String(oid);
            let cached = cacheClientesPorOid.get(chave);
            if (!cached) {
                const listaCids = [];
                let clienteAtivo = '';
                try {
                    const res = await requestHttp({
                        method: 'GET',
                        url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/carregarClientes/format/json/oid/${encodeURIComponent(chave)}`,
                        headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                        timeout: 8000
                    });
                    const json = JSON.parse(res.responseText);
                    for (const c of (json?.clientes || [])) {
                        const idCli = c?.cid ?? c?.idcliente ?? c?.id_cliente ?? c?.id;
                        if (idCli != null && String(idCli).trim() !== '') listaCids.push(String(idCli).trim());
                    }
                    if (json?.clienteativo != null) clienteAtivo = String(json.clienteativo);
                } catch (_) {}
                cached = { listaCids, clienteAtivo };
                if (listaCids.length > 0) cacheClientesPorOid.set(chave, cached);
            }

            const listaFinal = [...cached.listaCids];
            let cidEscolhido = String(cidPreferido || '1');
            if (listaFinal.length > 0) {
                if (cidPreferido && listaFinal.includes(String(cidPreferido))) cidEscolhido = String(cidPreferido);
                else if (cached.clienteAtivo && listaFinal.includes(cached.clienteAtivo)) cidEscolhido = cached.clienteAtivo;
                else cidEscolhido = listaFinal[0];
            }
            if (!listaFinal.includes(cidEscolhido)) listaFinal.unshift(cidEscolhido);
            return { cidEscolhido, listaCids: listaFinal };
        },

        async garantirContexto(oid, cid = '1') {
            const oidStr = String(oid);
            let cidStr = String(cid || '1');
            if (contextoAtivo.payblu.oid === oidStr && contextoAtivo.payblu.cid === cidStr) return cidStr;

            const resOp = await requestHttp({
                method: 'GET',
                url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });

            const infoCli = await this.obterInfoClientesOperador(oidStr, cidStr);
            cidStr = infoCli.cidEscolhido;

            const resCli = await requestHttp({
                method: 'GET',
                url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });

            if (resOp.status === 200 && !resOp.error && resCli.status === 200 && !resCli.error) {
                contextoAtivo.payblu.oid = oidStr;
                contextoAtivo.payblu.cid = cidStr;
                setPortalDot('payblu', 'ok');
                return cidStr;
            }

            const ssoOk = await renovarSsoPortal('payblu', oidStr, cidStr);
            if (!ssoOk) throw new SessionExpiredError('Portal PayBlu');

            await requestHttp({
                method: 'GET',
                url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            await requestHttp({
                method: 'GET',
                url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            contextoAtivo.payblu.oid = oidStr;
            contextoAtivo.payblu.cid = cidStr;
            setPortalDot('payblu', 'ok');
            return cidStr;
        },

        async pesquisarTidNaSessaoAtual(mac, cidsParaTestar = []) {
            const macLow = formatarMac(mac, false);
            const macSemPontos = macLow.replace(/[^a-f0-9]/g, '');

            const consultar = async (cidFiltro) => {
                const url = `${CONFIG.PAYBLU_ORIGIN}/resumo-terminais/listar?format=json&cid=${encodeURIComponent(cidFiltro)}&status=operating%2Cattention%2Ccritical%2CnotOperating&search=${encodeURIComponent(macLow)}&page=1&pageSize=50`;
                const res = await requestHttp({
                    method: 'GET', url,
                    headers: { 'Accept': 'application/json, text/javascript, */*; q=0.01', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 12000
                });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal PayBlu');
                if (res.error || !res.responseText) return null;
                try {
                    const json = JSON.parse(res.responseText);
                    const items = json?.data?.items || json?.items || json?.terminais || (Array.isArray(json?.data) ? json.data : []);
                    if (!Array.isArray(items) || items.length === 0) return null;
                    const match = items.find(it => {
                        const dump = JSON.stringify(it).toLowerCase();
                        return dump.includes(macLow) || dump.includes(macSemPontos);
                    }) || (items.length === 1 ? items[0] : null);
                    const tid = match?.tid || match?.id_terminal || match?.id;
                    if (tid) {
                        return {
                            tid: String(tid),
                            cidTerminal: String(match.cid || match.id_cliente || cidFiltro || contextoAtivo.payblu.cid || '1')
                        };
                    }
                } catch (_) {}
                return null;
            };

            const direto = await consultar('');
            if (direto) return direto;

            for (const cidFiltro of Array.from(new Set(cidsParaTestar.map(String).filter(Boolean)))) {
                await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.PAYBLU_ORIGIN}/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidFiltro)}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 7000
                });
                const ach = await consultar(cidFiltro);
                if (ach) return ach;
            }
            return null;
        },

        async buscarTidReal(mac, oidAlvo, cidAlvo) {
            const infoCli = await this.obterInfoClientesOperador(oidAlvo, cidAlvo);
            const achOp = await this.pesquisarTidNaSessaoAtual(mac, infoCli.listaCids);
            if (achOp?.tid) return { ...achOp, oidEncontrado: String(oidAlvo) };

            if (String(oidAlvo) !== '999') {
                log(`   ↳ PayBlu ${mac} não listado no Op #${oidAlvo}. Verificando Estoque VendPago (#999)...`, '#f59e0b');
                await this.garantirContexto('999', '1016');
                const achEst = await this.pesquisarTidNaSessaoAtual(mac, ['1016', '1']);
                if (achEst?.tid) return { ...achEst, oidEncontrado: '999', cidTerminal: achEst.cidTerminal || '1016' };
                await this.garantirContexto(oidAlvo, cidAlvo);
            }
            return null;
        },

        async editarPulsosTerminal(tidReal, { desc, valor, pulso }) {
            const editUrl = `${CONFIG.PAYBLU_ORIGIN}/terminal/edit/tid/${tidReal}`;
            const getRes = await requestHttp({ method: 'GET', url: editUrl, timeout: 14000 });
            if (respostaEhTelaLogin(getRes)) throw new SessionExpiredError('Portal PayBlu');
            if (getRes.error) throw new Error(`Erro ao abrir TID ${tidReal}: ${getRes.error}`);
            if (getRes.status !== 200 && getRes.status !== 302) throw new Error(`HTTP ${getRes.status} ao abrir TID ${tidReal}`);

            const doc = sharedParser.parseFromString(getRes.responseText, 'text/html');
            const form = doc.querySelector('form');
            if (!form) throw new Error(`Formulário do TID ${tidReal} não encontrado no PayBlu.`);

            form.querySelectorAll('input, select, textarea').forEach(el => {
                const name = el.getAttribute('name') || '';
                const id = el.getAttribute('id') || '';
                if (name.endsWith('_0') || id.endsWith('_0')) {
                    el.setAttribute('disabled', 'disabled');
                    el.disabled = true;
                } else {
                    el.removeAttribute('disabled');
                    el.disabled = false;
                }
            });

            const params = new URLSearchParams();
            for (const [k, v] of new FormData(form).entries()) {
                if (k.endsWith('_0')) continue;
                params.append(k, v);
            }

            const csrfLocal = csrfTokens.payblu || extrairCsrfDeTexto(getRes.responseText);
            const labelAtual = params.get('label_1') || '';
            params.set('label_1', desc || labelAtual || 'Pulso');
            params.set('valor_1', valor);
            params.set('pulso_1', pulso);
            params.set('dados_1', params.get('dados_1') || '');
            params.set('trava_1', '0');
            if (csrfLocal) params.set('csrfToken', csrfLocal);
            params.set('save', 'Salvar');

            const postRes = await requestHttp({
                method: 'POST', url: editUrl, data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 14000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal PayBlu');
            if (postRes.error) throw new Error(postRes.error);

            const salvou = postRes.status === 302 ||
                           postRes.finalUrl.includes('/resumo-terminais') ||
                           postRes.responseText.includes('alert-success') ||
                           postRes.responseText.includes('id="rt-table"') ||
                           postRes.responseText.includes(`value="${valor}"`) ||
                           postRes.responseText.includes('name="private_label"');

            if (!salvou) {
                const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
                const erros = extrairErrosDom(postDoc);
                throw new Error(`PayBlu recusou TID ${tidReal}: ${erros.join(' | ') || `HTTP ${postRes.status}`}`);
            }
            return tidReal;
        }
    };

    // =========================================================================
    // 6. INTERFACE SHADOW DOM (UI — DESIGN SYSTEM ULTRA-MINIMALISTA)
    // =========================================================================
    const host = document.createElement('div');
    host.id = 'vp-central-vendtef-host';
    host.style.cssText = 'position:fixed; z-index:999988; pointer-events:none; inset:0;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
        :host {
            --vp-navy: #003366;
            --vp-blue: #00519c;
            --vp-blue-mid: #0056b5;
            --vp-blue-soft: #eef6fc;
            --vp-bg: rgba(248, 250, 252, 0.97);
            --vp-surface: #ffffff;
            --vp-surface-alt: #f8fafc;
            --vp-border: #e2e8f0;
            --vp-border-strong: #cbd5e1;
            --vp-text: #0f172a;
            --vp-text-2: #334155;
            --vp-muted: #64748b;
            --vp-ok: #059669;
            --vp-ok-bg: #dcfce7;
            --vp-ok-border: #86efac;
            --vp-warn: #d97706;
            --vp-warn-bg: #fef3c7;
            --vp-warn-border: #fcd34d;
            --vp-err: #dc2626;
            --vp-err-bg: #fee2e2;
            --vp-err-border: #fca5a5;
            font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color-scheme: light;
        }
        * { box-sizing: border-box; }
        .vp-ico { display: inline-block; vertical-align: middle; flex-shrink: 0; }
        :where(button, input, select, textarea):focus-visible { outline: 2px solid var(--vp-blue-mid); outline-offset: 2px; }

        @keyframes vpSpringIn { 0% { opacity: 0; transform: scale(0.95) translateY(14px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes vpFadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
        @keyframes vpPopIn { 0% { opacity: 0; transform: scale(0.95) translateY(-4px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes vpSlideIn { 0% { opacity: 0; transform: translateX(8px); } 100% { opacity: 1; transform: translateX(0); } }
        @keyframes vpPulse { 0% { box-shadow: 0 0 0 0 rgba(0, 86, 181, 0.45); } 70% { box-shadow: 0 0 0 6px rgba(0, 86, 181, 0); } 100% { box-shadow: 0 0 0 0 rgba(0, 86, 181, 0); } }
        @keyframes vpSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .vp-spin { animation: vpSpin 1.05s linear infinite; }

        /* BOTÃO FLUTUANTE DISCRETO (À ESQUERDA DA CENTRAL LOTE) */
        #vp-vt-launcher {
            pointer-events: auto; position: fixed; bottom: 18px; right: 248px;
            background: linear-gradient(135deg, #003366 0%, #0056b5 100%);
            color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 12px; padding: 10px 15px; font-size: 13px; font-weight: 700;
            cursor: pointer; box-shadow: 0 8px 22px rgba(0, 51, 102, 0.28);
            display: inline-flex; align-items: center; gap: 8px; font-family: inherit;
            transition: transform 0.16s ease, box-shadow 0.16s ease;
        }
        #vp-vt-launcher:hover { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(0, 81, 156, 0.38); }
        #vp-vt-launcher kbd {
            background: rgba(255, 255, 255, 0.18); color: #fff; padding: 2px 6px;
            border-radius: 5px; font-size: 10px; font-weight: 700;
            border: 1px solid rgba(255, 255, 255, 0.3); font-family: inherit;
        }

        /* OVERLAY & MODAL */
        #vp-vt-overlay {
            pointer-events: auto; display: none; position: fixed; inset: 0;
            background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(5px);
            align-items: center; justify-content: center; padding: 14px;
        }
        #vp-vt-overlay.open { display: flex; animation: vpFadeIn 0.15s ease forwards; }

        #vp-vt-card {
            background: var(--vp-bg); backdrop-filter: blur(14px); color: var(--vp-text);
            width: 94vw; max-width: 1120px; height: 88vh; max-height: 760px;
            border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.85);
            border-top: 4px solid var(--vp-blue);
            box-shadow: 0 28px 64px rgba(0, 32, 66, 0.30), 0 0 0 1px rgba(0, 81, 156, 0.12);
            display: flex; flex-direction: column; overflow: hidden; position: relative;
        }
        #vp-vt-overlay.open #vp-vt-card { animation: vpSpringIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards; }

        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 99px; }
        ::-webkit-scrollbar-thumb:hover { background: var(--vp-blue-mid); }

        /* HEADER */
        .vp-topbar {
            display: flex; align-items: center; justify-content: space-between; gap: 12px;
            padding: 11px 20px; background: var(--vp-surface);
            border-bottom: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-brand { display: flex; align-items: center; gap: 10px; }
        .vp-brand-icon {
            width: 32px; height: 32px; border-radius: 9px;
            background: linear-gradient(135deg, #003366, #0056b5); color: #ffffff;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 4px 10px rgba(0, 81, 156, 0.24);
        }
        .vp-brand h3 { margin: 0; font-size: 15.5px; font-weight: 800; color: var(--vp-navy); display: flex; align-items: center; gap: 8px; }
        .vp-badge { background: #e0f2fe; color: var(--vp-blue); border: 1px solid #bae6fd; font-size: 10.5px; padding: 2px 8px; border-radius: 99px; font-weight: 800; }

        .vp-topbar-right { display: flex; align-items: center; gap: 8px; }
        #vp-status-pill {
            display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border-strong); border-radius: 99px;
            font-size: 11.5px; font-weight: 700; color: var(--vp-text-2); cursor: pointer; font-family: inherit;
            transition: all 0.14s ease;
        }
        #vp-status-pill:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-navy); }
        .vp-p-item { display: inline-flex; align-items: center; gap: 5px; }
        .vp-p-sep { color: #cbd5e1; font-weight: 900; }
        .vp-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; transition: background 0.2s; }
        .vp-dot.ok { background: var(--vp-ok); box-shadow: 0 0 6px rgba(5, 150, 105, 0.5); }
        .vp-dot.loading { background: var(--vp-blue-mid); animation: vpPulse 1.2s infinite; }
        .vp-dot.err { background: var(--vp-err); box-shadow: 0 0 6px rgba(220, 38, 38, 0.5); }

        .vp-opts-wrap { position: relative; }
        .vp-icon-btn {
            background: var(--vp-surface); color: var(--vp-text-2); border: 1px solid var(--vp-border-strong);
            border-radius: 9px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit;
            transition: all 0.14s ease;
        }
        .vp-icon-btn:hover { background: var(--vp-blue-soft); color: var(--vp-blue); border-color: #93c5fd; }
        .vp-icon-btn.active { background: #e0f2fe; color: var(--vp-blue); border-color: #38bdf8; }
        .vp-icon-btn.vp-close-btn:hover { background: #fef2f2; color: var(--vp-err); border-color: #fca5a5; }
        .vp-icon-btn.icon-only { width: 32px; height: 32px; padding: 0; }

        #vp-opts-menu {
            display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 60;
            width: 224px; background: var(--vp-surface); border: 1px solid var(--vp-border-strong);
            border-radius: 12px; padding: 6px;
            box-shadow: 0 16px 36px rgba(15, 23, 42, 0.18); transform-origin: top right;
        }
        #vp-opts-menu.open { display: flex; flex-direction: column; gap: 2px; animation: vpPopIn 0.15s ease-out; }
        .vp-menu-item {
            width: 100%; background: transparent; border: none; border-radius: 8px;
            padding: 8px 10px; font-size: 12.5px; font-weight: 600; color: var(--vp-text);
            cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px;
            text-align: left; font-family: inherit;
        }
        .vp-menu-item:hover { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-menu-left { display: inline-flex; align-items: center; gap: 8px; }
        .vp-menu-sep { height: 1px; background: #e2e8f0; margin: 4px 6px; }
        .vp-menu-pill { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px; background: #e2e8f0; color: #475569; }
        .vp-menu-pill.on { background: var(--vp-ok-bg); color: var(--vp-ok); }

        /* BARRA DE MODO (2 ABAS GRANDES) */
        .vp-mode-bar {
            display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
            padding: 10px 20px; background: #edf2f7; border-bottom: 1px solid var(--vp-border); flex-shrink: 0;
            transition: opacity 0.16s;
        }
        .vp-mode-bar.locked { opacity: 0.55; pointer-events: none; }
        .vp-mode-tab {
            background: rgba(255, 255, 255, 0.72); color: var(--vp-text-2);
            border: 1.5px solid transparent; border-radius: 11px;
            padding: 10px 14px; font-size: 13.5px; font-weight: 700; cursor: pointer;
            display: flex; align-items: center; justify-content: center; gap: 8px; font-family: inherit;
            transition: all 0.15s ease;
        }
        .vp-mode-tab:hover { background: var(--vp-surface); color: var(--vp-navy); border-color: #cbd5e1; }
        .vp-mode-tab.active {
            background: var(--vp-surface); color: var(--vp-blue); border-color: var(--vp-blue-mid);
            box-shadow: 0 4px 12px rgba(0, 81, 156, 0.12);
        }
        .vp-mode-sub { font-size: 11px; font-weight: 600; color: var(--vp-muted); }

        /* WORKSPACE 2 COLUNAS (1.05fr / 1fr) */
        .vp-workspace {
            display: grid; grid-template-columns: 1.05fr 1fr; gap: 18px;
            padding: 16px 20px; flex: 1; min-height: 0; overflow: hidden;
        }
        @media (max-width: 900px) { .vp-workspace { grid-template-columns: 1fr; overflow-y: auto; } }

        .vp-panel {
            background: var(--vp-surface); border: 1px solid var(--vp-border);
            border-radius: 14px; padding: 15px 17px;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
            display: flex; flex-direction: column; min-height: 0; overflow: hidden;
        }
        .vp-scroll { flex: 1; min-height: 0; overflow-y: auto; padding-right: 3px; }

        .vp-step-head {
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            margin-bottom: 12px; flex-shrink: 0;
        }
        .vp-step-title { display: flex; align-items: center; gap: 9px; font-size: 15px; font-weight: 800; color: var(--vp-navy); }
        .vp-step-num {
            width: 24px; height: 24px; border-radius: 7px; background: var(--vp-blue); color: #fff;
            display: inline-flex; align-items: center; justify-content: center; font-size: 12.5px; font-weight: 800;
        }

        /* FORMULÁRIOS & INPUTS */
        .vp-stack { display: flex; flex-direction: column; gap: 12px; }
        .vp-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .vp-lbl { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--vp-text-2); gap: 6px; }
        input[type="text"], input[type="number"], select, textarea {
            width: 100%; background: var(--vp-surface); border: 1.5px solid var(--vp-border-strong);
            border-radius: 9px; color: var(--vp-text); padding: 7px 11px; font-size: 13px;
            font-family: inherit; outline: none; transition: border-color 0.14s, box-shadow 0.14s;
        }
        input[type="text"], input[type="number"], select { height: 38px; }
        input[type="text"]:focus, input[type="number"]:focus, select:focus, textarea:focus {
            border-color: var(--vp-blue-mid); box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.13);
        }
        input[readonly] { background: #f1f5f9 !important; color: #475569 !important; cursor: default; }
        .vp-ro-hint { font-size: 10px; font-weight: 600; color: var(--vp-muted); display: none; }
        .vp-ro-hint.show { display: inline; }

        /* BARRA DE TROCA RÁPIDA (ANDROID / MULTIVEND v1.3) */
        .vp-swap-bar {
            display: none; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
            background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px;
            padding: 6px 9px; font-size: 11px; color: var(--vp-navy);
        }
        .vp-swap-bar.show { display: flex; }
        .vp-swap-info { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
        .vp-swap-tag {
            font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px;
            background: #dbeafe; color: var(--vp-blue); white-space: nowrap;
        }
        .vp-swap-tag.unlink { background: var(--vp-warn-bg); color: #92400e; }
        .vp-btn-unlink {
            background: #fff; color: var(--vp-err); border: 1px solid #fca5a5; border-radius: 6px;
            padding: 3px 8px; font-size: 10.5px; font-weight: 700; cursor: pointer; font-family: inherit;
            white-space: nowrap; transition: all 0.14s;
        }
        .vp-btn-unlink:hover { background: var(--vp-err); color: #fff; border-color: var(--vp-err); }

        .vp-mv-mac-cell { display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; }
        .vp-mv-mac-btn {
            background: none; border: none; padding: 0; cursor: pointer; font-family: 'Consolas', monospace;
            font-size: 11px; font-weight: 700; color: var(--vp-navy); text-align: left;
        }
        .vp-mv-mac-btn:hover { color: var(--vp-blue-mid); text-decoration: underline; }
        .vp-mv-swap-btn {
            background: #eff6ff; color: var(--vp-blue); border: 1px solid #bfdbfe; border-radius: 5px;
            padding: 1px 5px; font-size: 10px; font-weight: 800; cursor: pointer; font-family: inherit;
            display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0;
        }
        .vp-mv-swap-btn:hover { background: var(--vp-blue-mid); color: #fff; border-color: var(--vp-blue-mid); }
        .vp-mv-mac-edit { width: 132px !important; height: 26px !important; font-size: 11px !important; padding: 2px 5px !important; }
        .vp-mv-table tr.is-changed td { background: #eff6ff; }
        .vp-mv-table tr.is-changed td:first-child { box-shadow: inset 3px 0 0 var(--vp-blue-mid); }
        .vp-diff-pill {
            font-size: 9.5px; font-weight: 800; padding: 1px 5px; border-radius: 99px;
            background: #dbeafe; color: var(--vp-blue); white-space: nowrap;
        }

        .vp-mv-scope {
            display: none; align-items: center; gap: 12px; flex-wrap: wrap;
            padding: 6px 9px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px;
            font-size: 11.5px; font-weight: 600; color: var(--vp-navy);
        }
        .vp-mv-scope.show { display: flex; }
        .vp-mv-scope label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
        .vp-mv-scope input[type="radio"] { accent-color: var(--vp-blue-mid); margin: 0; cursor: pointer; }
        .vp-mono { font-family: 'Consolas', 'Cascadia Code', monospace !important; }
        .vp-mac-input { font-family: 'Consolas', monospace !important; text-transform: uppercase; letter-spacing: 0.4px; font-weight: 700; }

        .vp-row-mac { display: flex; gap: 8px; align-items: center; }
        .vp-btn-verify {
            height: 38px; padding: 0 12px; border-radius: 9px; background: var(--vp-blue-soft);
            color: var(--vp-blue); border: 1px solid #bae6fd; font-size: 12px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
            white-space: nowrap; flex-shrink: 0; transition: all 0.14s;
        }
        .vp-btn-verify:hover:not(:disabled) { background: var(--vp-blue-mid); color: #fff; border-color: var(--vp-blue-mid); }
        .vp-btn-verify:disabled { opacity: 0.5; cursor: not-allowed; }

        .vp-mac-check-line {
            display: none; font-size: 11.5px; font-weight: 700; margin-top: 3px;
            flex-direction: column; gap: 3px; padding: 6px 9px; border-radius: 8px;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
        }
        .vp-mac-check-line.show { display: flex; }
        .vp-mac-check-line.ok { color: var(--vp-ok); background: #f0fdf4; border-color: var(--vp-ok-border); }
        .vp-mac-check-line.warn { color: #92400e; background: #fffbeb; border-color: var(--vp-warn-border); }
        .vp-mac-check-line.err { color: var(--vp-err); background: #fef2f2; border-color: var(--vp-err-border); }
        .vp-check-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-check-sub { font-size: 10.5px; font-weight: 600; color: var(--vp-text-2); font-family: 'Consolas', monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .vp-mac-check-line a, .vp-pb-status-line a { color: var(--vp-blue-mid); text-decoration: none; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .vp-mac-check-line a:hover, .vp-pb-status-line a:hover { text-decoration: underline; }

        .vp-pb-status-line {
            display: none; font-size: 11px; font-weight: 700; margin-top: 2px;
            align-items: center; justify-content: space-between; gap: 8px;
            padding: 4px 8px; border-radius: 7px; border: 1px solid transparent;
        }
        .vp-pb-status-line.show { display: flex; }
        .vp-pb-status-line.ok { color: var(--vp-ok); background: #f0fdf4; border-color: var(--vp-ok-border); }
        .vp-pb-status-line.info { color: var(--vp-blue); background: #eff6ff; border-color: #bfdbfe; }
        .vp-pb-status-line.warn { color: #92400e; background: #fffbeb; border-color: var(--vp-warn-border); }
        .vp-pb-status-line.err { color: var(--vp-err); background: #fef2f2; border-color: var(--vp-err-border); }

        .vp-btn-verify-sm {
            height: 26px; padding: 0 9px; border-radius: 7px; background: var(--vp-blue-soft);
            color: var(--vp-blue); border: 1px solid #bae6fd; font-size: 11px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
            white-space: nowrap; transition: all 0.14s;
        }
        .vp-btn-verify-sm:hover:not(:disabled) { background: var(--vp-blue-mid); color: #fff; border-color: var(--vp-blue-mid); }
        .vp-btn-verify-sm:disabled { opacity: 0.5; cursor: not-allowed; }

        .vp-pb-badge {
            display: inline-flex; align-items: center; gap: 3px; font-size: 10px; font-weight: 800;
            padding: 2px 6px; border-radius: 99px; white-space: nowrap; text-decoration: none;
        }
        .vp-pb-badge.idle { background: #f1f5f9; color: #94a3b8; }
        .vp-pb-badge.checking { background: #e0f2fe; color: var(--vp-blue); }
        .vp-pb-badge.free { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-pb-badge.linked_same { background: #dbeafe; color: var(--vp-blue); }
        .vp-pb-badge.linked_other { background: var(--vp-warn-bg); color: #92400e; }
        .vp-pb-badge.linked_other:hover { text-decoration: underline; }
        .vp-pb-badge.missing_op { background: var(--vp-err-bg); color: var(--vp-err); }

        .vp-grid-ident { display: grid; grid-template-columns: 1.3fr 0.7fr; gap: 10px; }
        .vp-grid-3 { display: grid; grid-template-columns: 1fr 1fr 0.7fr; gap: 9px; }
        .vp-grid-3-eq { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 9px; }
        .vp-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

        .vp-divider-title {
            display: flex; align-items: center; gap: 8px; margin: 4px 0 2px;
            font-size: 11px; font-weight: 800; color: var(--vp-muted); text-transform: uppercase; letter-spacing: 0.4px;
        }
        .vp-divider-title::after { content: ''; flex: 1; height: 1px; background: var(--vp-border); }

        /* SWITCHES */
        .vp-switch { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px; font-weight: 700; color: var(--vp-text); user-select: none; }
        .vp-switch input[type="checkbox"] {
            appearance: none; -webkit-appearance: none; width: 32px; height: 18px;
            background: #cbd5e1; border-radius: 99px; position: relative; cursor: pointer;
            transition: background 0.16s ease; flex-shrink: 0; border: none; padding: 0; margin: 0;
        }
        .vp-switch input[type="checkbox"]::after {
            content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px;
            border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
            transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .vp-switch input[type="checkbox"]:checked { background: var(--vp-blue-mid); }
        .vp-switch input[type="checkbox"]:checked::after { transform: translateX(14px); }
        .vp-switch.sm { font-size: 11.5px; font-weight: 600; color: var(--vp-text-2); }
        .vp-switch-row { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; padding: 4px 0; }

        /* SUB-CARD PAYBLU PULSO & GRADE MULTIVEND */
        .vp-subbox {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; padding: 11px 12px; display: flex; flex-direction: column; gap: 10px;
        }
        .vp-mv-add-row { display: flex; gap: 8px; align-items: flex-start; }
        #vp-mv-input { height: 54px; resize: none; font-family: 'Consolas', monospace; font-size: 12px; text-transform: uppercase; line-height: 1.4; }
        .vp-btn-add-grid {
            height: 54px; padding: 0 12px; border-radius: 9px; background: var(--vp-blue-mid); color: #fff;
            border: none; font-size: 12px; font-weight: 700; cursor: pointer;
            display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
            font-family: inherit; white-space: nowrap; flex-shrink: 0;
        }
        .vp-btn-add-grid:hover { background: var(--vp-blue); }

        .vp-mv-grid-wrap {
            border: 1px solid var(--vp-border); border-radius: 10px; background: var(--vp-surface);
            max-height: 185px; overflow-y: auto;
        }
        .vp-mv-empty { padding: 16px; text-align: center; font-size: 12px; color: var(--vp-muted); }
        .vp-mv-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
        .vp-mv-table th {
            position: sticky; top: 0; background: #f1f5f9; color: var(--vp-text-2); font-weight: 700;
            text-align: left; padding: 6px 6px; border-bottom: 1px solid var(--vp-border); font-size: 10.5px;
        }
        .vp-mv-table td { padding: 5px 5px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
        .vp-mv-table tr:last-child td { border-bottom: none; }
        .vp-mv-table input[type="text"], .vp-mv-table input[type="number"], .vp-mv-table select {
            height: 28px; padding: 2px 6px; font-size: 11.5px; border-radius: 6px;
        }
        .vp-mv-pos { width: 42px !important; text-align: center; font-weight: 700; }
        .vp-mv-bloq { width: 52px !important; text-align: center; }
        .vp-mv-mac { font-family: 'Consolas', monospace; font-size: 11px; font-weight: 700; color: var(--vp-navy); white-space: nowrap; }
        .vp-mv-del {
            background: none; border: none; color: #94a3b8; cursor: pointer; padding: 2px 5px;
            border-radius: 5px; font-weight: 800; font-size: 14px; line-height: 1;
        }
        .vp-mv-del:hover { background: var(--vp-err-bg); color: var(--vp-err); }

        /* AUTOCOMPLETE OPERADOR */
        .vp-op-wrap { position: relative; }
        .vp-op-status { font-size: 11.5px; font-weight: 600; min-height: 15px; margin-top: 1px; }
        .vp-op-status.ok { color: var(--vp-ok); }
        .vp-op-status.warn { color: var(--vp-warn); }
        .vp-op-status.info { color: var(--vp-muted); }
        #vp-op-suggestions {
            display: none; position: absolute; left: 0; right: 0; top: 58px; z-index: 50;
            background: var(--vp-surface); border: 1.5px solid var(--vp-blue-mid); border-radius: 10px;
            box-shadow: 0 14px 28px rgba(0, 51, 102, 0.18); max-height: 175px; overflow-y: auto;
        }
        .vp-op-item {
            padding: 8px 11px; font-size: 12px; color: #1e293b; cursor: pointer;
            display: flex; justify-content: space-between; align-items: center; gap: 8px;
            border-bottom: 1px solid #f1f5f9;
        }
        .vp-op-item:last-child { border-bottom: none; }
        .vp-op-item:hover { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-op-item-id { font-family: 'Consolas', monospace; font-size: 11px; color: var(--vp-blue-mid); font-weight: 700; }

        /* ACORDEÃO AVANÇADO */
        .vp-adv-box {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; overflow: hidden;
        }
        .vp-adv-head {
            width: 100%; background: transparent; border: none; padding: 10px 13px;
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            cursor: pointer; text-align: left; font-family: inherit;
        }
        .vp-adv-summary { font-size: 11.5px; color: var(--vp-muted); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .vp-adv-toggle-lbl { font-size: 12px; font-weight: 700; color: var(--vp-blue-mid); white-space: nowrap; flex-shrink: 0; }
        .vp-adv-body {
            display: none; padding: 12px 13px 14px; border-top: 1px solid var(--vp-border);
            background: var(--vp-surface); flex-direction: column; gap: 11px;
        }
        .vp-adv-box.open .vp-adv-body { display: flex; }
        .vp-adv-body input[type="text"], .vp-adv-body input[type="number"], .vp-adv-body select { height: 34px; font-size: 12px; padding: 4px 9px; }
        .vp-adv-sec { font-size: 10.5px; font-weight: 800; color: var(--vp-navy); text-transform: uppercase; letter-spacing: 0.4px; margin-top: 2px; }
        .vp-chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 10px; }

        /* PAINEL DE ACOMPANHAMENTO (COLUNA DIREITA MODO 2) */
        .vp-right-view { display: none; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
        .vp-right-view.active { display: flex; animation: vpSlideIn 200ms ease-out; }

        #vp-btn-view-last {
            display: none; align-items: center; gap: 5px; background: var(--vp-blue-soft); color: var(--vp-blue);
            border: 1px solid #bae6fd; border-radius: 99px; padding: 4px 10px; font-size: 11px; font-weight: 700;
            cursor: pointer; font-family: inherit;
        }
        #vp-btn-view-last:hover { background: var(--vp-blue-mid); color: #fff; }

        .vp-mon-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-shrink: 0; }
        .vp-back-btn {
            background: var(--vp-surface-alt); color: var(--vp-navy); border: 1px solid var(--vp-border-strong);
            border-radius: 9px; padding: 6px 11px; font-size: 12px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 6px; font-family: inherit;
        }
        .vp-back-btn:hover:not(:disabled) { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-blue); }
        .vp-back-btn:disabled { opacity: 0.55; cursor: not-allowed; }

        .vp-seg { display: inline-flex; background: #e2e8f0; padding: 3px; border-radius: 9px; gap: 2px; }
        .vp-seg-btn {
            background: transparent; border: none; border-radius: 7px; padding: 5px 11px;
            font-size: 12px; font-weight: 700; color: #475569; cursor: pointer; font-family: inherit;
        }
        .vp-seg-btn.active { background: var(--vp-surface); color: var(--vp-navy); box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12); }

        /* TIMELINE 3 ETAPAS */
        .vp-timeline { display: flex; flex-direction: column; gap: 10px; }
        .vp-tl-card {
            border: 1px solid var(--vp-border); border-radius: 12px; padding: 12px 14px;
            background: var(--vp-surface-alt); display: flex; flex-direction: column; gap: 6px;
            transition: border-color 0.15s, background 0.15s;
        }
        .vp-tl-card.running { background: #eff6ff; border-color: #93c5fd; }
        .vp-tl-card.ok { background: #f0fdf4; border-color: var(--vp-ok-border); }
        .vp-tl-card.warn { background: #fffbeb; border-color: var(--vp-warn-border); border-left: 3px solid var(--vp-warn); }
        .vp-tl-card.err { background: #fef2f2; border-color: var(--vp-err-border); border-left: 3px solid var(--vp-err); }
        .vp-tl-card.skip { opacity: 0.55; }

        .vp-tl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-tl-left { display: flex; align-items: center; gap: 9px; font-size: 13px; font-weight: 800; color: var(--vp-navy); }
        .vp-tl-ico {
            width: 22px; height: 22px; border-radius: 50%; background: #e2e8f0; color: #64748b;
            display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0;
        }
        .vp-tl-card.running .vp-tl-ico { background: var(--vp-blue-mid); color: #fff; animation: vpPulse 1.2s infinite; }
        .vp-tl-card.ok .vp-tl-ico { background: var(--vp-ok); color: #fff; }
        .vp-tl-card.warn .vp-tl-ico { background: var(--vp-warn); color: #fff; }
        .vp-tl-card.err .vp-tl-ico { background: var(--vp-err); color: #fff; }

        .vp-tl-badge { font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 99px; background: #e2e8f0; color: #475569; white-space: nowrap; }
        .vp-tl-card.running .vp-tl-badge { background: #dbeafe; color: var(--vp-blue); }
        .vp-tl-card.ok .vp-tl-badge { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-tl-card.warn .vp-tl-badge { background: var(--vp-warn-bg); color: var(--vp-warn); }
        .vp-tl-card.err .vp-tl-badge { background: var(--vp-err-bg); color: var(--vp-err); }

        .vp-tl-msg { font-size: 12px; color: var(--vp-text-2); padding-left: 31px; line-height: 1.4; word-break: break-word; }
        .vp-tl-card.err .vp-tl-msg { color: #b91c1c; font-weight: 600; }
        .vp-tl-card.warn .vp-tl-msg { color: #92400e; font-weight: 600; }
        .vp-tl-link { color: var(--vp-blue-mid); font-weight: 700; text-decoration: none; margin-left: 6px; }
        .vp-tl-link:hover { text-decoration: underline; }

        .vp-pb-sublist { padding-left: 31px; display: flex; flex-direction: column; gap: 4px; margin-top: 2px; }
        .vp-pb-subitem { font-size: 11.5px; font-family: 'Consolas', monospace; padding: 4px 8px; border-radius: 6px; background: rgba(255, 255, 255, 0.78); border: 1px solid #e2e8f0; color: var(--vp-text-2); }
        .vp-pb-subitem.ok { border-color: var(--vp-ok-border); color: var(--vp-ok); }
        .vp-pb-subitem.err { border-color: var(--vp-err-border); color: var(--vp-err); }

        /* LOG TÉCNICO */
        #vp-log-view {
            display: none; flex: 1; min-height: 0; flex-direction: column;
            background: #0f172a; border-radius: 11px; overflow: hidden; border: 1px solid #1e293b;
        }
        .vp-log-toolbar {
            display: flex; align-items: center; justify-content: space-between;
            padding: 7px 12px; background: #1e293b; border-bottom: 1px solid #334155;
            font-size: 11.5px; color: #cbd5e1; flex-shrink: 0;
        }
        .vp-mini-btn {
            background: #334155; color: #f1f5f9; border: 1px solid #475569; border-radius: 7px;
            padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
        }
        .vp-mini-btn:hover { background: #475569; }
        #vp-log-terminal {
            flex: 1; min-height: 0; padding: 10px 13px; overflow-y: auto; font-family: 'Consolas', monospace;
            font-size: 11.5px; color: #38bdf8; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
        }

        /* BARRAS PÓS-EXECUÇÃO NO MONITOR */
        #vp-post-actions {
            display: none; align-items: center; justify-content: space-between; gap: 8px;
            margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--vp-border); flex-shrink: 0; flex-wrap: wrap;
        }
        #vp-post-actions.show { display: flex; }
        .vp-btn-retry-stage {
            display: none; background: #d97706; color: #fff; border: none; border-radius: 8px;
            padding: 7px 12px; font-size: 12px; font-weight: 700; cursor: pointer;
            align-items: center; gap: 5px; font-family: inherit;
        }
        .vp-btn-retry-stage.show { display: inline-flex; }
        .vp-btn-retry-stage:hover { background: #b45309; }
        .vp-btn-novo {
            background: var(--vp-blue-soft); color: var(--vp-blue); border: 1px solid #bae6fd;
            border-radius: 8px; padding: 7px 13px; font-size: 12px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 5px; font-family: inherit; margin-left: auto;
        }
        .vp-btn-novo:hover { background: var(--vp-blue-mid); color: #fff; }

        /* RODAPÉ FIXO */
        .vp-footer {
            display: flex; align-items: center; justify-content: space-between; gap: 14px;
            padding: 11px 20px; background: var(--vp-surface); border-top: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-readiness { font-size: 12.5px; color: var(--vp-text-2); font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .vp-readiness strong { color: var(--vp-navy); }
        .vp-readiness.warn { color: var(--vp-warn); }
        .vp-readiness.err { color: var(--vp-err); }
        .vp-footer-actions { display: flex; align-items: center; gap: 9px; flex-shrink: 0; }

        .vp-btn-run {
            background: linear-gradient(135deg, #00519c, #0056b5); color: #fff; border: none;
            padding: 9px 18px; border-radius: 10px; cursor: pointer; font-size: 13px; font-weight: 700;
            display: inline-flex; align-items: center; gap: 7px; font-family: inherit; white-space: nowrap;
            box-shadow: 0 4px 14px rgba(0, 81, 156, 0.26); transition: transform 0.14s, background 0.14s;
        }
        .vp-btn-run:hover:not(:disabled) { background: linear-gradient(135deg, #003d7a, #1483c1); transform: translateY(-1px); }
        .vp-btn-run:disabled { background: #94a3b8; cursor: not-allowed; box-shadow: none; transform: none; }
        .vp-btn-stop {
            background: var(--vp-err); color: #fff; border: none; padding: 9px 14px; border-radius: 10px;
            cursor: pointer; font-size: 12.5px; font-weight: 700; display: none; align-items: center; gap: 6px; font-family: inherit;
        }

        #vp-toast {
            position: absolute; bottom: 62px; left: 50%; transform: translateX(-50%) translateY(14px);
            background: var(--vp-navy); color: #fff; border: 1px solid #38bdf8;
            padding: 8px 16px; border-radius: 10px; font-size: 12px; font-weight: 600;
            box-shadow: 0 12px 28px rgba(0, 51, 102, 0.32); opacity: 0; pointer-events: none;
            transition: all 0.2s ease; z-index: 100;
        }
        #vp-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        @media (max-height: 790px) {
            #vp-vt-card { height: 93vh; max-height: 730px; }
            .vp-topbar { padding: 9px 18px; }
            .vp-mode-bar { padding: 8px 18px; }
            .vp-workspace { padding: 12px 18px; gap: 14px; }
            .vp-panel { padding: 12px 14px; }
            .vp-footer { padding: 9px 18px; }
        }
    `;
    shadow.appendChild(style);

    const container = document.createElement('div');
    container.innerHTML = `
        <button id="vp-vt-launcher" type="button">
            ${svgIcon('card', 15)} <span>Central VendTEF</span> <kbd>Alt+V</kbd>
        </button>

        <div id="vp-vt-overlay">
            <div id="vp-vt-card">
                <!-- HEADER COMPACTO -->
                <div class="vp-topbar">
                    <div class="vp-brand">
                        <div class="vp-brand-icon">${svgIcon('card', 16)}</div>
                        <h3>Central VendTEF <span class="vp-badge">v${CONFIG.VERSION}</span></h3>
                    </div>

                    <div class="vp-topbar-right">
                        <button type="button" id="vp-status-pill" title="Clique para ressincronizar sessões e opções">
                            <span class="vp-p-item"><span class="vp-dot" id="vp-dot-erp"></span>ERP</span>
                            <span class="vp-p-sep">·</span>
                            <span class="vp-p-item"><span class="vp-dot" id="vp-dot-vendtef"></span>VendTEF</span>
                            <span class="vp-p-sep">·</span>
                            <span class="vp-p-item"><span class="vp-dot" id="vp-dot-payblu"></span>PayBlu</span>
                        </button>

                        <div class="vp-opts-wrap">
                            <button type="button" class="vp-icon-btn icon-only" id="vp-btn-opts" title="Opções" aria-label="Opções">${svgIcon('settings', 15)}</button>
                            <div id="vp-opts-menu" role="menu">
                                <button type="button" class="vp-menu-item" id="vp-menu-reload" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('refresh', 14)} Recarregar opções</span>
                                </button>
                                <div class="vp-menu-sep"></div>
                                <button type="button" class="vp-menu-item" id="vp-menu-debug" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('bug', 14)} Modo Debug</span>
                                    <span class="vp-menu-pill" id="vp-debug-pill">OFF</span>
                                </button>
                                <button type="button" class="vp-menu-item" id="vp-menu-sound" role="menuitem">
                                    <span class="vp-menu-left"><span id="vp-sound-ico">${svgIcon('volumeOn', 14)}</span> Sons</span>
                                    <span class="vp-menu-pill on" id="vp-sound-pill">ON</span>
                                </button>
                            </div>
                        </div>

                        <button type="button" class="vp-icon-btn icon-only vp-close-btn" id="vp-btn-close" title="Fechar (Esc)">${svgIcon('close', 14)}</button>
                    </div>
                </div>

                <!-- BARRA DE MODO (2 ABAS GRANDES) -->
                <div class="vp-mode-bar" id="vp-mode-bar" role="tablist">
                    <button type="button" class="vp-mode-tab active" data-mode="pulso" role="tab" aria-selected="true">
                        ${svgIcon('zap', 16)} <span>Android / Pulso</span> <span class="vp-mode-sub">(1 PayBlu)</span>
                    </button>
                    <button type="button" class="vp-mode-tab" data-mode="multivend" role="tab" aria-selected="false">
                        ${svgIcon('layers', 16)} <span>MultiVend / Lavanderia</span> <span class="vp-mode-sub">(N PayBlus)</span>
                    </button>
                </div>

                <!-- WORKSPACE 2 COLUNAS -->
                <div class="vp-workspace">
                    <!-- COLUNA 1: EQUIPAMENTOS -->
                    <div class="vp-panel">
                        <div class="vp-step-head">
                            <div class="vp-step-title">
                                <span class="vp-step-num">1</span>
                                <span>Equipamentos</span>
                            </div>
                        </div>

                        <div class="vp-scroll">
                            <div class="vp-stack">
                                <!-- MAC VENDTEF + VERIFICAR -->
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-mac-vendtef"><span>MAC VendTEF</span></label>
                                    <div class="vp-row-mac">
                                        <input type="text" id="vp-mac-vendtef" class="vp-mac-input" maxlength="17" autocomplete="off" placeholder="B9:9B:59:6C:87:E8" />
                                        <button type="button" class="vp-btn-verify" id="vp-btn-verify">${svgIcon('search', 13)} Verificar</button>
                                    </div>
                                    <div class="vp-mac-check-line" id="vp-mac-check-line"></div>
                                </div>

                                <!-- IDENTIFICAÇÃO + MATRÍCULA -->
                                <div class="vp-grid-ident">
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-identificacao"><span>Identificação</span><span class="vp-ro-hint" id="vp-ident-hint">preservado na troca</span></label>
                                        <input type="text" id="vp-identificacao" placeholder="Maq Café 20154" />
                                    </div>
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-matricula"><span>Matrícula</span><span class="vp-ro-hint" id="vp-mat-hint">preservado</span></label>
                                        <input type="text" id="vp-matricula" class="vp-mono" placeholder="20154" />
                                    </div>
                                </div>

                                <div class="vp-divider-title">Vínculo PayBlu</div>

                                <!-- MODO PULSO (1 PAYBLU) -->
                                <div id="vp-pb-pulso-box" class="vp-subbox">
                                    <div class="vp-swap-bar" id="vp-pb-swap-bar">
                                        <div class="vp-swap-info" id="vp-pb-swap-info"></div>
                                        <button type="button" class="vp-btn-unlink" id="vp-btn-unlink-pb" title="Remover vínculo PayBlu desta máquina">Desvincular</button>
                                    </div>

                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-mac-pb-single"><span>MAC PayBlu <span style="font-weight:500;color:#64748b;">(opcional)</span></span></label>
                                        <div class="vp-row-mac">
                                            <input type="text" id="vp-mac-pb-single" class="vp-mac-input" maxlength="17" autocomplete="off" placeholder="B0:CB:D8:5F:CA:12" />
                                            <button type="button" class="vp-btn-verify" id="vp-btn-verify-pb">${svgIcon('search', 13)} Validar</button>
                                        </div>
                                        <div class="vp-pb-status-line" id="vp-pb-single-status"></div>
                                    </div>

                                    <label class="vp-switch sm">
                                        <input type="checkbox" id="vp-chk-cfg-pb-pulso" checked />
                                        <span>Configurar PayBlu (valor e pulsos)</span>
                                    </label>

                                    <div class="vp-grid-3-eq" id="vp-pb-pulso-params">
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-pb-val"><span>Valor Pulso (R$)</span></label>
                                            <input type="text" id="vp-pb-val" value="1,00" placeholder="1,00" />
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-pb-qtd"><span>Qtd. Pulsos</span></label>
                                            <input type="text" id="vp-pb-qtd" inputmode="numeric" value="1" placeholder="1" />
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-vt-pulsos"><span>Pulsos VendTEF</span></label>
                                            <input type="text" id="vp-vt-pulsos" inputmode="numeric" value="0" placeholder="0" />
                                        </div>
                                    </div>
                                </div>

                                <!-- MODO MULTIVEND / LAVANDERIA (N PAYBLUS) -->
                                <div id="vp-pb-mv-box" class="vp-subbox" style="display:none;">
                                    <div class="vp-mv-add-row">
                                        <textarea id="vp-mv-input" spellcheck="false" placeholder="Bipe ou cole MACs PayBlu (1 por linha)..."></textarea>
                                        <button type="button" class="vp-btn-add-grid" id="vp-btn-add-grid">${svgIcon('plus', 15)}<span>Adicionar</span></button>
                                    </div>

                                    <div class="vp-mv-grid-wrap" id="vp-mv-grid-wrap">
                                        <div class="vp-mv-empty">Nenhum PayBlu na grade.</div>
                                    </div>

                                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                                        <label class="vp-switch sm">
                                            <input type="checkbox" id="vp-chk-cfg-pb-mv" checked />
                                            <span>Aplicar valor/pulso nos PayBlus</span>
                                        </label>
                                        <div style="display:flex; align-items:center; gap:8px;">
                                            <button type="button" class="vp-btn-verify-sm" id="vp-btn-verify-mv" disabled>${svgIcon('search', 12)} Validar PayBlus</button>
                                            <span id="vp-mv-count" style="font-size:11px; font-weight:700; color:#64748b;">0 / 12 slots</span>
                                        </div>
                                    </div>

                                    <div id="vp-mv-pb-params" class="vp-stack" style="gap:8px;">
                                        <div class="vp-mv-scope" id="vp-mv-swap-scope">
                                            <label><input type="radio" name="vp-mv-scope" id="vp-scope-changed" value="changed" checked /><span>Apenas novos/trocados</span></label>
                                            <label><input type="radio" name="vp-mv-scope" id="vp-scope-all" value="all" /><span>Todos da grade</span></label>
                                        </div>
                                        <div class="vp-grid-2">
                                            <div class="vp-field">
                                                <label class="vp-lbl" for="vp-mv-val-padrao"><span>Valor Pulso Padrão (R$)</span></label>
                                                <input type="text" id="vp-mv-val-padrao" value="1,00" />
                                            </div>
                                            <div class="vp-field">
                                                <label class="vp-lbl" for="vp-mv-qtd-padrao"><span>Qtd. Pulsos Padrão</span></label>
                                                <input type="text" id="vp-mv-qtd-padrao" inputmode="numeric" value="1" />
                                            </div>
                                        </div>

                                        <div id="vp-mv-split-wrap" style="display:none;">
                                            <label class="vp-switch sm" style="margin-bottom:6px;">
                                                <input type="checkbox" id="vp-chk-mv-split" />
                                                <span>Valores diferentes para Lavagem e Secagem</span>
                                            </label>
                                            <div id="vp-mv-split-fields" class="vp-grid-2" style="display:none;">
                                                <div class="vp-field">
                                                    <label class="vp-lbl"><span>Lavagem (R$ / Pulsos)</span></label>
                                                    <div style="display:flex; gap:6px;">
                                                        <input type="text" id="vp-mv-val-lav" value="15,00" placeholder="R$" />
                                                        <input type="text" id="vp-mv-qtd-lav" inputmode="numeric" value="1" placeholder="Qtd" style="width:62px;" />
                                                    </div>
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl"><span>Secagem (R$ / Pulsos)</span></label>
                                                    <div style="display:flex; gap:6px;">
                                                        <input type="text" id="vp-mv-val-sec" value="15,00" placeholder="R$" />
                                                        <input type="text" id="vp-mv-qtd-sec" inputmode="numeric" value="1" placeholder="Qtd" style="width:62px;" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- COLUNA 2: CONFIGURAÇÃO <-> ACOMPANHAMENTO -->
                    <div class="vp-panel">
                        <!-- MODO CONFIGURAÇÃO -->
                        <div id="vp-right-config" class="vp-right-view active">
                            <div class="vp-step-head">
                                <div class="vp-step-title">
                                    <span class="vp-step-num">2</span>
                                    <span>Configuração</span>
                                </div>
                                <button type="button" id="vp-btn-view-last">Ver último resultado ${svgIcon('arrowRight', 12)}</button>
                            </div>

                            <div class="vp-scroll">
                                <div class="vp-stack">
                                    <!-- OPERADOR -->
                                    <div class="vp-field vp-op-wrap">
                                        <label class="vp-lbl" for="vp-operador-input"><span>Operador (ID ou Nome)</span></label>
                                        <input type="text" id="vp-operador-input" value="999" autocomplete="off" placeholder="999 ou nome do operador" />
                                        <div id="vp-op-suggestions"></div>
                                        <div id="vp-op-status" class="vp-op-status info">999 — VendPago</div>
                                    </div>

                                    <!-- CLIENTE (MÁQUINA) -->
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-cliente-select"><span>Cliente (Máquina)</span></label>
                                        <select id="vp-cliente-select"><option value="">Sincronizando...</option></select>
                                    </div>

                                    <!-- PLANO VENDTEF -->
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-plano-select"><span>Plano VendTEF (ERP)</span></label>
                                        <select id="vp-plano-select"><option value="">Sincronizando...</option></select>
                                    </div>

                                    <!-- PROTOCOLO + CATEGORIA + VERSÃO -->
                                    <div class="vp-grid-3">
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-protocolo"><span>Protocolo</span></label>
                                            <select id="vp-protocolo">
                                                <option value="0">MDB</option>
                                                <option value="1">Poltrona</option>
                                                <option value="2">Água</option>
                                                <option value="3">Serial</option>
                                                <option value="4">Nova TEF Pulso</option>
                                                <option value="5">Nova TEF Água</option>
                                                <option value="6">Toten</option>
                                                <option value="7">PowerVending</option>
                                                <option value="8">FotoNota</option>
                                            </select>
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-categoria"><span>Categoria</span></label>
                                            <select id="vp-categoria">
                                                <option value="1">Padrão</option>
                                                <option value="2">Vending</option>
                                                <option value="3">Grua</option>
                                                <option value="4">Lavanderia</option>
                                                <option value="7">PayBlu Plug</option>
                                            </select>
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-versao"><span>Versão</span></label>
                                            <input type="text" id="vp-versao" value="A" maxlength="10" placeholder="A" />
                                        </div>
                                    </div>

                                    <!-- ACORDEÃO AVANÇADO (COMEÇA RECOLHIDO) -->
                                    <div id="vp-adv-box" class="vp-adv-box">
                                        <button type="button" class="vp-adv-head" id="vp-adv-toggle" aria-expanded="false">
                                            <span class="vp-adv-summary" id="vp-adv-summary">Android · MicroTefClient · MDB 100 · 90s</span>
                                            <span class="vp-adv-toggle-lbl" id="vp-adv-toggle-lbl">Avançado ▾</span>
                                        </button>

                                        <div class="vp-adv-body">
                                            <div class="vp-adv-sec">Parâmetros ERP (Etapa 1)</div>
                                            <div class="vp-grid-2">
                                                <div class="vp-field"><label class="vp-lbl"><span>Configuração</span></label><select id="vp-erp-cfg"><option value="0">Padrão (0)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>VsPague</span></label><select id="vp-erp-tef"><option value="51">MicroTefClient (51)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Crédito MDB</span></label><input type="text" id="vp-erp-mdb" value="100" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Protocolo Evadts</span></label><select id="vp-erp-evadts"><option value="0">DEX/UCS (0)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Timeout (s)</span></label><input type="text" id="vp-erp-timeout" value="90" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Valor Pulso ERP</span></label><input type="text" id="vp-erp-valpulso" value="" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Formulário Cadastro</span></label><select id="vp-erp-formreg"><option value="0">Padrão (0)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Bridge Port</span></label><input type="text" id="vp-erp-bridge" value="" /></div>
                                            </div>
                                            <div class="vp-field"><label class="vp-lbl"><span>Data Despache</span></label><input type="text" id="vp-erp-despache" placeholder="dd/mm/aaaa" /></div>
                                            <div class="vp-chk-grid">
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-chk-android" checked /><span>Terminal Android</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-chk-multvend" /><span>Terminal MultVend</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-msgretira" checked /><span>Msg Retira Produto</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-nocrc" /><span>Desab. EVADTS CRC</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-telemetria" /><span>Telemetria</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-adquirente" /><span>Escolher Adquirente</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-mytag" /><span>MyTag</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-bill" /><span>Bill Acceptor</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-erp-face" /><span>Face Recognition</span></label>
                                            </div>
                                            <div class="vp-field"><label class="vp-lbl"><span>Observações</span></label><input type="text" id="vp-erp-obs" placeholder="Opcional" /></div>

                                            <div class="vp-adv-sec" style="margin-top:6px;">Parâmetros Máquina (Etapa 2)</div>
                                            <div class="vp-grid-2">
                                                <div class="vp-field"><label class="vp-lbl"><span>Definição de Estoque</span></label><select id="vp-maq-mascara"><option value="0">Sem estoque (0)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Modelo Master</span></label><select id="vp-maq-modelo"><option value="">Nenhum</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Crédito</span></label><input type="text" id="vp-maq-credito" value="" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Máx. Parcelas</span></label><input type="text" id="vp-maq-maxparc" value="" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Valor Mín. Parcela</span></label><input type="text" id="vp-maq-valmin" value="" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Fornecedor PinPad</span></label><select id="vp-maq-fornpin"><option value="">Nenhum</option></select></div>
                                            </div>
                                            <div class="vp-field"><label class="vp-lbl"><span>Série PinPad</span></label><input type="text" id="vp-maq-seriepin" value="" /></div>
                                            <div class="vp-chk-grid">
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-maq-disablerevert" /><span>Desativar Estornos</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-maq-evadts" /><span>EVADTS Habilitado</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-maq-parc" /><span>Aceitar Parcelamento</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-maq-parcloja" /><span>Parcelado Loja</span></label>
                                                <label class="vp-switch sm" style="grid-column:1/-1;"><input type="checkbox" id="vp-maq-block-mv-conflict" /><span>Bloquear MultiVend se PayBlu já estiver em uso</span></label>
                                            </div>

                                            <div class="vp-adv-sec" style="margin-top:6px;">Controle de Etapas</div>
                                            <div class="vp-stack" style="gap:6px;">
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-1" checked /><span>1. Cadastrar VendTEF (ERP)</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-2" checked /><span>2. Criar Máquina &amp; Linkar (VendTEF)</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-3" checked /><span>3. Configurar Pulsos (PayBlu)</span></label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- MODO ACOMPANHAMENTO -->
                        <div id="vp-right-monitor" class="vp-right-view">
                            <div class="vp-mon-top">
                                <button type="button" class="vp-back-btn" id="vp-btn-back">${svgIcon('arrowLeft', 13)} <span>Voltar para Configuração</span></button>
                                <div class="vp-seg" role="tablist">
                                    <button type="button" class="vp-seg-btn active" id="vp-tab-summary" role="tab">Resumo</button>
                                    <button type="button" class="vp-seg-btn" id="vp-tab-log" role="tab">Log técnico</button>
                                </div>
                            </div>

                            <div id="vp-summary-view" class="vp-scroll">
                                <div class="vp-timeline">
                                    <div class="vp-tl-card" id="vp-tl-1">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-1">1</span><span>ERP · Cadastro VendTEF</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-1">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-1">Aguardando execução...</div>
                                    </div>

                                    <div class="vp-tl-card" id="vp-tl-2">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-2">2</span><span>VendTEF · Máquina &amp; Vínculo</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-2">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-2">Aguardando Etapa 1...</div>
                                    </div>

                                    <div class="vp-tl-card" id="vp-tl-3">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-3">3</span><span>PayBlu · Valores &amp; Pulsos</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-3">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-3">Aguardando Etapa 2...</div>
                                        <div class="vp-pb-sublist" id="vp-pb-sublist"></div>
                                    </div>
                                </div>
                            </div>

                            <div id="vp-log-view">
                                <div class="vp-log-toolbar">
                                    <span>Log técnico</span>
                                    <div style="display:flex; gap:6px;">
                                        <button type="button" class="vp-mini-btn" id="vp-btn-copy">${svgIcon('copy', 11)} Copiar log</button>
                                        <button type="button" class="vp-mini-btn" id="vp-btn-clear">${svgIcon('trash', 11)} Limpar</button>
                                    </div>
                                </div>
                                <div id="vp-log-terminal"></div>
                            </div>

                            <div id="vp-post-actions">
                                <button type="button" class="vp-btn-retry-stage" id="vp-btn-retry-stage">${svgIcon('refresh', 12)} Reprocessar etapa com falha</button>
                                <button type="button" class="vp-btn-novo" id="vp-btn-novo">${svgIcon('plus', 13)} Novo Terminal</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- RODAPÉ -->
                <div class="vp-footer">
                    <div class="vp-readiness" id="vp-readiness">Preencha o MAC VendTEF, Identificação e Matrícula</div>
                    <div class="vp-footer-actions">
                        <button type="button" class="vp-icon-btn" id="vp-btn-toggle-log">${svgIcon('terminal', 13)} Log</button>
                        <button type="button" class="vp-btn-stop" id="vp-btn-stop">${svgIcon('stop', 13)} Parar</button>
                        <button type="button" class="vp-btn-run" id="vp-btn-run" disabled>${svgIcon('play', 14)} Executar</button>
                    </div>
                </div>

                <div id="vp-toast"></div>
            </div>
        </div>
    `;
    shadow.appendChild(container);

    // =========================================================================
    // REFERÊNCIAS DOM & ESTADO DA UI
    // =========================================================================
    const $ = (sel) => shadow.querySelector(sel);
    const $$ = (sel) => shadow.querySelectorAll(sel);

    const launcherBtn = $('#vp-vt-launcher');
    const overlay = $('#vp-vt-overlay');
    const statusPill = $('#vp-status-pill');
    const dots = { erp: $('#vp-dot-erp'), vendtef: $('#vp-dot-vendtef'), payblu: $('#vp-dot-payblu') };

    const btnOpts = $('#vp-btn-opts');
    const optsMenu = $('#vp-opts-menu');
    const menuReload = $('#vp-menu-reload');
    const menuDebug = $('#vp-menu-debug');
    const debugPill = $('#vp-debug-pill');
    const menuSound = $('#vp-menu-sound');
    const soundPill = $('#vp-sound-pill');
    const soundIco = $('#vp-sound-ico');
    const btnClose = $('#vp-btn-close');

    const modeBar = $('#vp-mode-bar');
    const modeTabs = Array.from($$('.vp-mode-tab'));

    const inputMacVt = $('#vp-mac-vendtef');
    const btnVerify = $('#vp-btn-verify');
    const macCheckLine = $('#vp-mac-check-line');
    const inputIdent = $('#vp-identificacao');
    const inputMat = $('#vp-matricula');
    const identHintEl = $('#vp-ident-hint');
    const matHintEl = $('#vp-mat-hint');

    const pbPulsoBox = $('#vp-pb-pulso-box');
    const pbSwapBar = $('#vp-pb-swap-bar');
    const pbSwapInfo = $('#vp-pb-swap-info');
    const btnUnlinkPb = $('#vp-btn-unlink-pb');
    const inputMacPbSingle = $('#vp-mac-pb-single');
    const btnVerifyPb = $('#vp-btn-verify-pb');
    const pbSingleStatusEl = $('#vp-pb-single-status');
    const chkCfgPbPulso = $('#vp-chk-cfg-pb-pulso');
    const pbPulsoParams = $('#vp-pb-pulso-params');
    const inputPbVal = $('#vp-pb-val');
    const inputPbQtd = $('#vp-pb-qtd');
    const inputVtPulsos = $('#vp-vt-pulsos');

    const pbMvBox = $('#vp-pb-mv-box');
    const mvInput = $('#vp-mv-input');
    const btnAddGrid = $('#vp-btn-add-grid');
    const btnVerifyMv = $('#vp-btn-verify-mv');
    const mvGridWrap = $('#vp-mv-grid-wrap');
    const mvCountEl = $('#vp-mv-count');
    const chkCfgPbMv = $('#vp-chk-cfg-pb-mv');
    const mvPbParams = $('#vp-mv-pb-params');
    const mvSwapScopeEl = $('#vp-mv-swap-scope');
    const radioScopeChanged = $('#vp-scope-changed');
    const radioScopeAll = $('#vp-scope-all');
    const inputMvValPadrao = $('#vp-mv-val-padrao');
    const inputMvQtdPadrao = $('#vp-mv-qtd-padrao');
    const mvSplitWrap = $('#vp-mv-split-wrap');
    const chkMvSplit = $('#vp-chk-mv-split');
    const mvSplitFields = $('#vp-mv-split-fields');
    const inputMvValLav = $('#vp-mv-val-lav');
    const inputMvQtdLav = $('#vp-mv-qtd-lav');
    const inputMvValSec = $('#vp-mv-val-sec');
    const inputMvQtdSec = $('#vp-mv-qtd-sec');

    const rightConfigEl = $('#vp-right-config');
    const rightMonitorEl = $('#vp-right-monitor');
    const btnViewLast = $('#vp-btn-view-last');
    const btnBack = $('#vp-btn-back');
    const tabSummaryBtn = $('#vp-tab-summary');
    const tabLogBtn = $('#vp-tab-log');
    const summaryView = $('#vp-summary-view');
    const logView = $('#vp-log-view');

    const inputOperador = $('#vp-operador-input');
    const opSuggestions = $('#vp-op-suggestions');
    const opStatusEl = $('#vp-op-status');
    const selCliente = $('#vp-cliente-select');
    const selPlano = $('#vp-plano-select');
    const selProtocolo = $('#vp-protocolo');
    const selCategoria = $('#vp-categoria');
    const inputVersao = $('#vp-versao');
    const chkAndroid = $('#vp-chk-android');
    const chkMultvend = $('#vp-chk-multvend');

    const advBox = $('#vp-adv-box');
    const advToggle = $('#vp-adv-toggle');
    const advToggleLbl = $('#vp-adv-toggle-lbl');
    const advSummaryEl = $('#vp-adv-summary');

    // Avançado ERP
    const selErpCfg = $('#vp-erp-cfg');
    const selErpTef = $('#vp-erp-tef');
    const inputErpMdb = $('#vp-erp-mdb');
    const selErpEvadts = $('#vp-erp-evadts');
    const inputErpTimeout = $('#vp-erp-timeout');
    const inputErpValPulso = $('#vp-erp-valpulso');
    const selErpFormReg = $('#vp-erp-formreg');
    const inputErpBridge = $('#vp-erp-bridge');
    const inputErpDespache = $('#vp-erp-despache');
    const chkErpMsgRetira = $('#vp-erp-msgretira');
    const chkErpNoCrc = $('#vp-erp-nocrc');
    const chkErpTelemetria = $('#vp-erp-telemetria');
    const chkErpAdquirente = $('#vp-erp-adquirente');
    const chkErpMyTag = $('#vp-erp-mytag');
    const chkErpBill = $('#vp-erp-bill');
    const chkErpFace = $('#vp-erp-face');
    const inputErpObs = $('#vp-erp-obs');

    // Avançado Máquina
    const selMaqMascara = $('#vp-maq-mascara');
    const selMaqModelo = $('#vp-maq-modelo');
    const inputMaqCredito = $('#vp-maq-credito');
    const inputMaqMaxParc = $('#vp-maq-maxparc');
    const inputMaqValMin = $('#vp-maq-valmin');
    const selMaqFornPin = $('#vp-maq-fornpin');
    const inputMaqSeriePin = $('#vp-maq-seriepin');
    const chkMaqDisableRevert = $('#vp-maq-disablerevert');
    const chkMaqEvadts = $('#vp-maq-evadts');
    const chkMaqParc = $('#vp-maq-parc');
    const chkMaqParcLoja = $('#vp-maq-parcloja');
    const chkBlockMvConflict = $('#vp-maq-block-mv-conflict');

    // Etapas
    const chkStep1 = $('#vp-step-1');
    const chkStep2 = $('#vp-step-2');
    const chkStep3 = $('#vp-step-3');

    // Timeline & Monitor
    const tlCards = { 1: $('#vp-tl-1'), 2: $('#vp-tl-2'), 3: $('#vp-tl-3') };
    const tlIcos = { 1: $('#vp-tl-ico-1'), 2: $('#vp-tl-ico-2'), 3: $('#vp-tl-ico-3') };
    const tlBadges = { 1: $('#vp-tl-badge-1'), 2: $('#vp-tl-badge-2'), 3: $('#vp-tl-badge-3') };
    const tlMsgs = { 1: $('#vp-tl-msg-1'), 2: $('#vp-tl-msg-2'), 3: $('#vp-tl-msg-3') };
    const pbSublistEl = $('#vp-pb-sublist');
    const logBox = $('#vp-log-terminal');
    const btnCopyLog = $('#vp-btn-copy');
    const btnClearLog = $('#vp-btn-clear');
    const postActions = $('#vp-post-actions');
    const btnRetryStage = $('#vp-btn-retry-stage');
    const btnNovo = $('#vp-btn-novo');

    const readinessEl = $('#vp-readiness');
    const btnToggleLog = $('#vp-btn-toggle-log');
    const btnStop = $('#vp-btn-stop');
    const btnRun = $('#vp-btn-run');
    const toastEl = $('#vp-toast');

    let debugAtivo = false;
    let modoAtivo = 'pulso'; // 'pulso' | 'multivend'
    let rightView = 'config';
    let monitorTab = 'summary';
    let temHistorico = false;
    let sincronizado = false;
    let qtdMaxPayblu = CONFIG.DEFAULT_QTD_PAYBLU;
    let listaOperadores = [];
    let operadorSel = { oid: '999', nome: 'VendPago' };
    let multiVendGrid = []; // [{ mac, originalMac, posicao, identificacao, tipoServico, blockedTime, ativo, statusInfo, editingMac }]
    let editMachine = null; // v1.4: { tid, nome, matricula, clienteNome, macLower, editUrl, isMultiVend, isAndroid, currentErpFlags, originalPaybluSingle, originalPayblus }
    let lastVendtefCheck = null; // último resultado do Verificar (para recalcular aviso de auto-ajuste ERP ao trocar aba)
    let usuarioAlterouFlagsAdv = false;
    let timerToast = null;

    const runnerState = {
        executando: false,
        cancelar: false,
        etapaComFalha: null, // 1 | 2 | 3
        payblusFalhos: []    // [{ mac, desc, valor, pulso }]
    };

    function setPortalDot(portal, estado) {
        if (dots[portal]) dots[portal].className = `vp-dot ${estado}`;
    }

    function mostrarToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(timerToast);
        timerToast = setTimeout(() => toastEl.classList.remove('show'), 2800);
    }

    function log(msg, cor = '#38bdf8') {
        const hora = new Date().toLocaleTimeString();
        const div = document.createElement('div');
        div.style.color = cor;
        div.textContent = `[${hora}] ${msg}`;
        logBox.appendChild(div);
        logBox.scrollTop = logBox.scrollHeight;
    }

    function logDebug(msgOrFn) {
        if (!debugAtivo) return;
        const msg = typeof msgOrFn === 'function' ? msgOrFn() : msgOrFn;
        log(`[DEBUG] ${msg}`, '#94a3b8');
    }

    function obterTextoSelect(sel, fallback = '') {
        return sel?.selectedOptions?.[0]?.text?.trim() || fallback;
    }

    // =========================================================================
    // PERSISTÊNCIA SEPARADA POR MODO (pulso vs multivend)
    // =========================================================================
    function lerStorage() {
        try { return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '{}'); } catch (_) { return {}; }
    }

    function salvarPreferencias() {
        try {
            const atual = lerStorage();
            const prevModo = atual[modoAtivo] || {};
            atual.debugAtivo = debugAtivo;
            atual.somAtivado = somAtivado;
            atual.ultimoModo = modoAtivo;
            atual.operador = operadorSel.oid;
            atual[modoAtivo] = {
                plano: sincronizado ? selPlano.value : (selPlano.value || prevModo.plano || ''),
                protocolo: sincronizado ? selProtocolo.value : (prevModo.protocolo ?? selProtocolo.value),
                categoria: sincronizado ? selCategoria.value : (prevModo.categoria ?? selCategoria.value),
                versao: inputVersao.value.trim() || 'A',
                terminalAndroid: chkAndroid.checked,
                multVend: chkMultvend.checked,
                pbVal: inputPbVal.value,
                pbQtd: inputPbQtd.value,
                vtPulsos: inputVtPulsos.value,
                mvValPadrao: inputMvValPadrao.value,
                mvQtdPadrao: inputMvQtdPadrao.value,
                mvValLav: inputMvValLav.value,
                mvQtdLav: inputMvQtdLav.value,
                mvValSec: inputMvValSec.value,
                mvQtdSec: inputMvQtdSec.value,
                erpTef: sincronizado ? selErpTef.value : (prevModo.erpTef ?? selErpTef.value),
                erpMdb: inputErpMdb.value,
                erpTimeout: inputErpTimeout.value
            };
            localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(atual));
        } catch (_) {}
    }

    function aplicarPreferenciasDoModo(modo) {
        const s = lerStorage();
        if (typeof s.debugAtivo === 'boolean') debugAtivo = s.debugAtivo;
        if (typeof s.somAtivado === 'boolean') somAtivado = s.somAtivado;
        const cfg = s[modo];

        const setIfExists = (sel, val) => {
            if (val != null && Array.from(sel.options).some(o => o.value === String(val))) {
                sel.value = String(val);
            }
        };

        if (cfg) {
            setIfExists(selPlano, cfg.plano);
            setIfExists(selProtocolo, cfg.protocolo);
            setIfExists(selCategoria, cfg.categoria);
            if (cfg.versao) inputVersao.value = cfg.versao;
            chkAndroid.checked = typeof cfg.terminalAndroid === 'boolean' ? cfg.terminalAndroid : (modo === 'pulso');
            chkMultvend.checked = typeof cfg.multVend === 'boolean' ? cfg.multVend : (modo === 'multivend');
            if (cfg.pbVal) inputPbVal.value = cfg.pbVal;
            if (cfg.pbQtd) inputPbQtd.value = cfg.pbQtd;
            if (cfg.vtPulsos != null) inputVtPulsos.value = cfg.vtPulsos;
            if (cfg.mvValPadrao) inputMvValPadrao.value = cfg.mvValPadrao;
            if (cfg.mvQtdPadrao) inputMvQtdPadrao.value = cfg.mvQtdPadrao;
            if (cfg.mvValLav) inputMvValLav.value = cfg.mvValLav;
            if (cfg.mvQtdLav) inputMvQtdLav.value = cfg.mvQtdLav;
            if (cfg.mvValSec) inputMvValSec.value = cfg.mvValSec;
            if (cfg.mvQtdSec) inputMvQtdSec.value = cfg.mvQtdSec;
            setIfExists(selErpTef, cfg.erpTef);
            if (cfg.erpMdb) inputErpMdb.value = cfg.erpMdb;
            if (cfg.erpTimeout) inputErpTimeout.value = cfg.erpTimeout;
        } else {
            // Defaults independentes: Pulso -> Android ON, MultVend OFF | MultiVend -> Android OFF, MultVend ON
            chkAndroid.checked = modo === 'pulso';
            chkMultvend.checked = modo === 'multivend';
            if (modo === 'multivend') {
                setIfExists(selCategoria, '4'); // Lavanderia
            }
        }
        atualizarIndicadoresOpcoes();
        atualizarResumoAvancado();
    }

    function atualizarIndicadoresOpcoes() {
        debugPill.textContent = debugAtivo ? 'ON' : 'OFF';
        debugPill.classList.toggle('on', debugAtivo);
        soundPill.textContent = somAtivado ? 'ON' : 'OFF';
        soundPill.classList.toggle('on', somAtivado);
        soundIco.innerHTML = svgIcon(somAtivado ? 'volumeOn' : 'volumeOff', 14);
    }

    function atualizarResumoAvancado() {
        const flags = [];
        if (chkAndroid.checked) flags.push('Android');
        if (chkMultvend.checked) flags.push('MultVend');
        const prefixo = flags.length > 0 ? `${flags.join(' + ')} · ` : '';
        const tef = obterTextoSelect(selErpTef, 'MicroTefClient').slice(0, 18);
        const mdb = inputErpMdb.value.trim() || '100';
        const tout = inputErpTimeout.value.trim() || '90';
        advSummaryEl.textContent = `${prefixo}${tef} · MDB ${mdb} · ${tout}s`;
    }

    // =========================================================================
    // GRADE MULTIVEND / LAVANDERIA & BADGES DE VALIDAÇÃO (v1.1)
    // =========================================================================
    function renderizarBadgeGridPayblu(st) {
        if (!st) return '<span class="vp-pb-badge idle" title="Clique em Validar PayBlus">·</span>';
        if (st.status === 'checking') return '<span class="vp-pb-badge checking">…</span>';
        if (st.status === 'free') return '<span class="vp-pb-badge free" title="Livre neste operador">✓</span>';
        if (st.status === 'linked_same') return '<span class="vp-pb-badge linked_same" title="Já vinculado nesta mesma máquina">ℹ</span>';
        if (st.status === 'linked_other') {
            const m = st.machine || {};
            const nomeCurto = String(m.nome || 'Outra').slice(0, 14);
            const tip = `Em uso em: ${m.nome || 'Outra máquina'} (${m.mac_address || '—'}) · Mat. ${m.matricula || '—'} — clique para abrir`;
            return `<a class="vp-pb-badge linked_other" href="${escHtml(st.editUrl || '#')}" target="_blank" rel="noopener" title="${escHtml(tip)}">⚠ ${escHtml(nomeCurto)} ↗</a>`;
        }
        if (st.status === 'missing_op') {
            return `<span class="vp-pb-badge missing_op" title="PayBlu não encontrado no Op #${escHtml(st.oid || operadorSel.oid)}">⚠ Fora Op</span>`;
        }
        return '<span class="vp-pb-badge idle">?</span>';
    }

    function calcularTargetFlagsErp() {
        const temPaybluPulso = ehMacValido(formatarMac(inputMacPbSingle.value, true));
        const temPaybluMv = multiVendGrid.some(it => ehMacValido(it.mac));
        if (modoAtivo === 'pulso') {
            return {
                target: {
                    terminal_android: true,
                    mult_vend: Boolean(chkMultvend.checked)
                },
                temPayblu: temPaybluPulso
            };
        }
        return {
            target: {
                terminal_android: Boolean(chkAndroid.checked),
                mult_vend: true
            },
            temPayblu: temPaybluMv
        };
    }

    function montarAvisoAutoAjusteErp(currentErpFlags) {
        if (!currentErpFlags) return '';
        const { target, temPayblu } = calcularTargetFlagsErp();
        const modoAtualTxt = formatarFlagsErp(currentErpFlags);
        const diverge = currentErpFlags.terminal_android !== target.terminal_android ||
                        currentErpFlags.mult_vend !== target.mult_vend;
        const deveAjustar = diverge && (Boolean(editMachine) || modoAtivo === 'multivend' || temPayblu || usuarioAlterouFlagsAdv);
        const linhaFlag = `<div class="vp-check-sub" style="font-family:inherit;">ERP: <strong>${escHtml(modoAtualTxt)}</strong></div>`;
        if (!deveAjustar) return linhaFlag;
        return `${linhaFlag}<div class="vp-check-sub" style="font-family:inherit; color:var(--vp-blue);">↳ ERP será ajustado automaticamente para <strong>${escHtml(formatarFlagsErp(target))}</strong> antes de salvar.</div>`;
    }

    function renderizarStatusVendtef(res) {
        if (!res) {
            macCheckLine.classList.remove('show');
            return;
        }
        if (res.status === 'other_op') {
            const link = res.editUrl ? `<a href="${escHtml(res.editUrl)}" target="_blank" rel="noopener">Abrir no ERP ↗</a>` : '';
            macCheckLine.className = 'vp-mac-check-line show warn';
            macCheckLine.innerHTML = `<div class="vp-check-row"><span>⚠ No ERP em outro Op #${escHtml(res.erp?.oid)} (${escHtml(res.erp?.operadorNome)})</span>${link}</div>`;
            return;
        }
        if (res.status === 'listed') {
            const m = res.machine || {};
            const pbs = Array.isArray(m.paybluVinculados) ? m.paybluVinculados : [];
            const qtdPbs = m.isMultiVend && Array.isArray(m.terminaisMv) && m.terminaisMv.length > 0
                ? m.terminaisMv.length
                : pbs.length;
            const link = m.editUrl ? `<a href="${escHtml(m.editUrl)}" target="_blank" rel="noopener">Editar no Portal ↗</a>` : '';
            const matTxt = m.matricula || '—';
            const flagsHtml = montarAvisoAutoAjusteErp(res.currentErpFlags || m.currentErpFlags);
            macCheckLine.className = 'vp-mac-check-line show warn';
            macCheckLine.innerHTML = `
                <div class="vp-check-row">
                    <span>🔄 Máquina encontrada: ${escHtml(m.nome)} (Mat. ${escHtml(matTxt)}) · ${escHtml(m.clienteNome)} · ${qtdPbs} PayBlu(s)</span>
                    ${link}
                </div>
                ${flagsHtml}
                <div class="vp-check-sub" style="font-family:inherit;">Modo Troca de PayBlu ativo · Demais dados da máquina serão preservados.</div>`;
            return;
        }
        if (res.status === 'free_op') {
            const flagsHtml = montarAvisoAutoAjusteErp(res.currentErpFlags);
            macCheckLine.className = 'vp-mac-check-line show ok';
            macCheckLine.innerHTML = `
                <div class="vp-check-row"><span>✓ Livre no Op #${escHtml(res.oid)} (pronto para listar)</span></div>
                ${flagsHtml}`;
            return;
        }
        macCheckLine.className = 'vp-mac-check-line show ok';
        macCheckLine.innerHTML = `<div class="vp-check-row"><span>✓ Novo no ERP (será cadastrado e listado)</span></div>`;
    }

    function renderizarStatusPaybluSingle(res) {
        if (!res) {
            pbSingleStatusEl.classList.remove('show');
            return;
        }
        if (res.status === 'checking') {
            pbSingleStatusEl.className = 'vp-pb-status-line show info';
            pbSingleStatusEl.textContent = 'Validando vínculo do PayBlu...';
            return;
        }
        if (res.status === 'free') {
            pbSingleStatusEl.className = 'vp-pb-status-line show ok';
            pbSingleStatusEl.textContent = `✓ Livre no Op #${res.oid}`;
            return;
        }
        if (res.status === 'linked_same') {
            pbSingleStatusEl.className = 'vp-pb-status-line show info';
            pbSingleStatusEl.textContent = 'ℹ Já vinculado nesta máquina';
            return;
        }
        if (res.status === 'linked_other') {
            const m = res.machine || {};
            const link = res.editUrl ? `<a href="${escHtml(res.editUrl)}" target="_blank" rel="noopener">Abrir ↗</a>` : '';
            pbSingleStatusEl.className = 'vp-pb-status-line show info';
            pbSingleStatusEl.innerHTML = `<span title="${escHtml(m.mac_address || '')}">ℹ Também vinculado em: ${escHtml(m.nome)}</span>${link}`;
            return;
        }
        if (res.status === 'missing_op') {
            pbSingleStatusEl.className = 'vp-pb-status-line show err';
            pbSingleStatusEl.textContent = `⚠ Fora do Op #${res.oid} (não cadastrado ou em outro operador)`;
            return;
        }
        if (res.status === 'error') {
            pbSingleStatusEl.className = 'vp-pb-status-line show err';
            pbSingleStatusEl.textContent = `✗ ${res.message || 'Erro ao validar PayBlu'}`;
        }
    }

    // =========================================================================
    // MODO TROCA RÁPIDA DE PAYBLUS (v1.3 — ANDROID E MULTIVEND)
    // =========================================================================
    function atualizarBarraTrocaAndroid() {
        if (!editMachine || modoAtivo !== 'pulso') {
            pbSwapBar.classList.remove('show');
            return;
        }
        const orig = editMachine.originalPaybluSingle || '';
        const atual = formatarMac(inputMacPbSingle.value, true);
        let diffHtml = '';
        if (atual !== orig) {
            if (!atual && orig) {
                diffHtml = `<span class="vp-swap-tag unlink">Desvinculando ${escHtml(orig)}</span>`;
            } else if (ehMacValido(atual)) {
                diffHtml = orig
                    ? `<span class="vp-swap-tag">Troca: ${escHtml(orig)} → ${escHtml(atual)}</span>`
                    : `<span class="vp-swap-tag">Novo: ${escHtml(atual)}</span>`;
            }
        }
        pbSwapInfo.innerHTML = `<span>Atual: <strong class="vp-mono">${escHtml(orig || 'Nenhum')}</strong></span>${diffHtml}`;
        btnUnlinkPb.style.display = (orig || atual) ? 'inline-block' : 'none';
        pbSwapBar.classList.add('show');
    }

    function entrarModoTrocaPayblu(vtRes) {
        const m = vtRes?.machine;
        if (!m || !m.tid) return;

        const origSingle = formatarMac(extrairMacDeTexto(m.paybluVinculados?.[0]?.payblu || ''), true);
        const gridCarregada = [];

        if (m.isMultiVend) {
            const fonte = (Array.isArray(m.terminaisMv) && m.terminaisMv.length > 0)
                ? m.terminaisMv
                : (m.paybluVinculados || []).map((v, idx) => ({
                    mac_address: extrairMacDeTexto(v?.payblu || ''),
                    identificador: v?.identificador || `Máquina ${idx + 1}`,
                    posicao: idx + 1,
                    tipo: '',
                    blocked_time: '',
                    habilitado: true
                }));

            fonte.forEach((t, idx) => {
                const macFmt = formatarMac(extrairMacDeTexto(t.mac_address || ''), true);
                if (!ehMacValido(macFmt)) return;
                gridCarregada.push({
                    mac: macFmt,
                    originalMac: macFmt,
                    posicao: t.posicao || (idx + 1),
                    identificacao: t.identificador || `Máquina ${idx + 1}`,
                    tipoServico: t.tipo != null ? String(t.tipo) : '',
                    blockedTime: t.blocked_time != null ? String(t.blocked_time) : '',
                    ativo: t.habilitado !== false && t.habilitado !== 0 && t.habilitado !== '0',
                    statusInfo: null,
                    editingMac: false
                });
            });
        }

        editMachine = {
            tid: String(m.tid),
            nome: String(m.nome || ''),
            matricula: String(m.matricula || ''),
            clienteNome: String(m.clienteNome || ''),
            macLower: extrairMacDeTexto(m.mac_address || vtRes.mac),
            editUrl: m.editUrl || urlEditarMaquina(m.tid),
            isMultiVend: Boolean(m.isMultiVend),
            isAndroid: Boolean(m.isAndroid),
            currentErpFlags: vtRes.currentErpFlags || m.currentErpFlags || {
                terminal_android: Boolean(m.isAndroid),
                mult_vend: Boolean(m.isMultiVend)
            },
            originalPaybluSingle: origSingle,
            originalPayblus: gridCarregada.map(x => ({
                mac: x.mac, posicao: String(x.posicao), identificacao: x.identificacao,
                tipoServico: x.tipoServico, blockedTime: x.blockedTime, ativo: x.ativo
            }))
        };
        lastVendtefCheck = vtRes;

        // Preenche BOTH Identificação e Matrícula automaticamente (evitando aviso de campo vazio)
        inputIdent.value = editMachine.nome;
        inputMat.value = editMachine.matricula;
        inputIdent.readOnly = true;
        inputMat.readOnly = true;
        identHintEl.classList.add('show');
        matHintEl.classList.add('show');

        // Auto-seleciona a aba certa sem sobrescrever preferências salvas
        definirModo(editMachine.isMultiVend ? 'multivend' : 'pulso', false);

        if (editMachine.isMultiVend) {
            qtdMaxPayblu = Math.max(qtdMaxPayblu, 16, gridCarregada.length);
            multiVendGrid = gridCarregada;
            radioScopeChanged.checked = true;
            mvSwapScopeEl.classList.add('show');
            pbSwapBar.classList.remove('show');
            renderizarGradeMultiVend();
        } else {
            inputMacPbSingle.value = origSingle;
            pbSingleStatusEl.classList.remove('show');
            mvSwapScopeEl.classList.remove('show');
            atualizarBarraTrocaAndroid();
        }

        renderizarStatusVendtef(vtRes);
        atualizarProntidao();
    }

    function sairModoTrocaPayblu() {
        if (!editMachine) return;
        editMachine = null;
        inputIdent.readOnly = false;
        inputMat.readOnly = false;
        identHintEl.classList.remove('show');
        matHintEl.classList.remove('show');
        pbSwapBar.classList.remove('show');
        mvSwapScopeEl.classList.remove('show');
        multiVendGrid.forEach(it => { it.originalMac = null; it.editingMac = false; });
        renderizarGradeMultiVend();
        atualizarProntidao();
    }

    function contarAlteracoesTroca() {
        if (!editMachine) return 0;
        if (modoAtivo === 'pulso') {
            const atual = formatarMac(inputMacPbSingle.value, true);
            return atual !== (editMachine.originalPaybluSingle || '') ? 1 : 0;
        }
        let n = 0;
        const origMap = new Map(editMachine.originalPayblus.map(o => [o.mac, o]));
        const curOrigs = new Set();
        for (const it of multiVendGrid) {
            if (!it.originalMac) {
                n++;
            } else {
                curOrigs.add(it.originalMac);
                const o = origMap.get(it.originalMac);
                if (!o || it.mac !== o.mac || String(it.posicao) !== o.posicao ||
                    it.identificacao !== o.identificacao || it.tipoServico !== o.tipoServico ||
                    it.blockedTime !== o.blockedTime || it.ativo !== o.ativo) {
                    n++;
                }
            }
        }
        for (const o of editMachine.originalPayblus) {
            if (!curOrigs.has(o.mac)) n++;
        }
        return n;
    }

    function renderizarGradeMultiVend() {
        mvCountEl.textContent = `${multiVendGrid.length} / ${qtdMaxPayblu} slots`;
        btnVerifyMv.disabled = multiVendGrid.length === 0 || runnerState.executando;
        mvSwapScopeEl.classList.toggle('show', Boolean(editMachine));

        const temLav = multiVendGrid.some(x => x.tipoServico === '1');
        const temSec = multiVendGrid.some(x => x.tipoServico === '2');
        mvSplitWrap.style.display = (temLav && temSec) ? 'block' : 'none';
        mvSplitFields.style.display = (temLav && temSec && chkMvSplit.checked) ? 'grid' : 'none';

        if (multiVendGrid.length === 0) {
            mvGridWrap.innerHTML = '<div class="vp-mv-empty">Nenhum PayBlu na grade.</div>';
            atualizarProntidao();
            return;
        }

        const rowsHtml = multiVendGrid.map((item, idx) => {
            const ehNovo = Boolean(editMachine) && !item.originalMac;
            const ehTrocado = Boolean(editMachine) && Boolean(item.originalMac) && item.mac !== item.originalMac;
            const diffBadge = ehNovo
                ? '<span class="vp-diff-pill">Novo</span>'
                : (ehTrocado ? `<span class="vp-diff-pill" title="Original: ${escHtml(item.originalMac)}">Trocado</span>` : '');
            const macCellHtml = item.editingMac
                ? `<input type="text" class="vp-mv-mac-edit vp-mac-input" data-mac-edit="${idx}" maxlength="17" value="${escHtml(item.mac)}" placeholder="XX:XX:XX:XX:XX:XX" />`
                : `<div class="vp-mv-mac-cell">
                        <button type="button" class="vp-mv-mac-btn" data-swap="${idx}" title="Clique para trocar o MAC desta posição">${escHtml(item.mac)}</button>
                        <button type="button" class="vp-mv-swap-btn" data-swap="${idx}" title="Trocar MAC mantendo posição e dados">⇄</button>
                        ${diffBadge}
                   </div>`;

            return `
            <tr data-idx="${idx}" class="${(ehNovo || ehTrocado) ? 'is-changed' : ''}">
                <td><input type="number" class="vp-mv-pos" data-f="posicao" value="${escHtml(item.posicao)}" min="1" max="99" /></td>
                <td class="vp-mv-mac">${macCellHtml}</td>
                <td>${renderizarBadgeGridPayblu(item.statusInfo)}</td>
                <td><input type="text" data-f="identificacao" value="${escHtml(item.identificacao)}" placeholder="Máquina ${idx + 1}" /></td>
                <td>
                    <select data-f="tipoServico">
                        <option value=""${item.tipoServico === '' ? ' selected' : ''}>—</option>
                        <option value="1"${item.tipoServico === '1' ? ' selected' : ''}>Lavagem</option>
                        <option value="2"${item.tipoServico === '2' ? ' selected' : ''}>Secagem</option>
                    </select>
                </td>
                <td><input type="number" class="vp-mv-bloq" data-f="blockedTime" value="${escHtml(item.blockedTime)}" min="0" placeholder="—" /></td>
                <td style="text-align:center;"><input type="checkbox" data-f="ativo" ${item.ativo ? 'checked' : ''} style="cursor:pointer;" /></td>
                <td><button type="button" class="vp-mv-del" data-del="${idx}" title="Remover">&times;</button></td>
            </tr>`;
        }).join('');

        mvGridWrap.innerHTML = `
            <table class="vp-mv-table">
                <thead>
                    <tr><th>#</th><th>MAC PayBlu</th><th>St.</th><th>Identificação</th><th>Serviço</th><th>Bloq.</th><th>On</th><th></th></tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
        `;

        const activeEditInput = mvGridWrap.querySelector('input[data-mac-edit]');
        if (activeEditInput) {
            activeEditInput.focus();
            activeEditInput.select();
        }
        atualizarProntidao();
    }

    function adicionarMacsNaGrade(texto) {
        const tokens = limparInvisiveis(texto).split(/[\s,;]+/).filter(Boolean);
        let adicionados = 0;
        for (const tok of tokens) {
            const mac = formatarMac(tok, true);
            if (!ehMacValido(mac)) continue;
            if (multiVendGrid.length >= qtdMaxPayblu) {
                mostrarToast(`Limite de ${qtdMaxPayblu} PayBlus atingido.`);
                break;
            }
            if (multiVendGrid.some(x => x.mac === mac)) continue;
            const pos = multiVendGrid.length + 1;
            multiVendGrid.push({
                mac,
                originalMac: null,
                posicao: pos,
                identificacao: `Máquina ${pos}`,
                tipoServico: '',
                blockedTime: '',
                ativo: true,
                statusInfo: null,
                editingMac: false
            });
            adicionados++;
        }
        if (adicionados > 0) {
            mvInput.value = '';
            tocarSom('scan');
            renderizarGradeMultiVend();
        }
    }

    btnAddGrid.addEventListener('click', () => adicionarMacsNaGrade(mvInput.value));
    mvInput.addEventListener('paste', () => setTimeout(() => adicionarMacsNaGrade(mvInput.value), 50));
    mvInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            adicionarMacsNaGrade(mvInput.value);
        }
    });

    mvGridWrap.addEventListener('input', (e) => {
        const macEditAttr = e.target.getAttribute('data-mac-edit');
        if (macEditAttr != null) {
            const fmt = formatarMac(e.target.value, true);
            if (fmt !== e.target.value) e.target.value = fmt;
            return;
        }
        const tr = e.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.getAttribute('data-idx'));
        const f = e.target.getAttribute('data-f');
        if (!multiVendGrid[idx] || !f) return;
        multiVendGrid[idx][f] = e.target.value;
        if (editMachine) atualizarProntidao();
    });

    function confirmarEdicaoMacGrade(idx, rawVal) {
        const item = multiVendGrid[idx];
        if (!item) return;
        const novoMac = formatarMac(rawVal, true);
        if (ehMacValido(novoMac)) {
            const duplicado = multiVendGrid.some((x, i) => i !== idx && x.mac === novoMac);
            if (duplicado) {
                mostrarToast(`MAC ${novoMac} já está na grade.`);
            } else if (novoMac !== item.mac) {
                item.mac = novoMac;
                item.statusInfo = null;
                tocarSom('scan');
            }
        }
        item.editingMac = false;
        renderizarGradeMultiVend();
    }

    mvGridWrap.addEventListener('keydown', (e) => {
        const macEditAttr = e.target.getAttribute('data-mac-edit');
        if (macEditAttr == null) return;
        const idx = Number(macEditAttr);
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmarEdicaoMacGrade(idx, e.target.value);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (multiVendGrid[idx]) multiVendGrid[idx].editingMac = false;
            renderizarGradeMultiVend();
        }
    });

    mvGridWrap.addEventListener('focusout', (e) => {
        const macEditAttr = e.target.getAttribute('data-mac-edit');
        if (macEditAttr == null) return;
        confirmarEdicaoMacGrade(Number(macEditAttr), e.target.value);
    });

    mvGridWrap.addEventListener('change', (e) => {
        const tr = e.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.getAttribute('data-idx'));
        const f = e.target.getAttribute('data-f');
        if (!multiVendGrid[idx] || !f) return;
        if (f === 'ativo') {
            multiVendGrid[idx].ativo = e.target.checked;
            atualizarProntidao();
        } else {
            multiVendGrid[idx][f] = e.target.value;
            if (f === 'tipoServico') {
                const curIdent = multiVendGrid[idx].identificacao;
                if (/^(Máquina|Lavadora|Secadora)\s+\d+$/i.test(curIdent)) {
                    const num = multiVendGrid[idx].posicao || (idx + 1);
                    multiVendGrid[idx].identificacao = e.target.value === '1'
                        ? `Lavadora ${num}`
                        : (e.target.value === '2' ? `Secadora ${num}` : `Máquina ${num}`);
                }
                renderizarGradeMultiVend();
            }
        }
    });

    mvGridWrap.addEventListener('click', (e) => {
        const swapBtn = e.target.closest('button[data-swap]');
        if (swapBtn) {
            const idx = Number(swapBtn.getAttribute('data-swap'));
            multiVendGrid.forEach((it, i) => { it.editingMac = (i === idx); });
            renderizarGradeMultiVend();
            return;
        }
        const btn = e.target.closest('button[data-del]');
        if (!btn) return;
        const idx = Number(btn.getAttribute('data-del'));
        multiVendGrid.splice(idx, 1);
        renderizarGradeMultiVend();
    });

    // =========================================================================
    // SINCRONIZAÇÃO INICIAL DOS 3 PORTAIS & POPULAÇÃO DINÂMICA DE SELECTS
    // =========================================================================
    function popularSelect(destino, origem) {
        if (origem && origem.options.length > 0) {
            destino.innerHTML = origem.innerHTML;
        }
    }

    async function recarregarClientesVendtef(oid) {
        selCliente.innerHTML = '<option value="">Carregando clientes...</option>';
        try {
            await VENDTEF_API.garantirContexto(oid);
            const formInfo = await VENDTEF_API.carregarFormAddMaquina();
            VENDTEF_API.extrairDisponibilidadeDoForm(oid, formInfo);
            qtdMaxPayblu = formInfo.qtdTerminaisPB || CONFIG.DEFAULT_QTD_PAYBLU;
            mvCountEl.textContent = `${multiVendGrid.length} / ${qtdMaxPayblu} slots`;

            const doc = formInfo.doc;
            popularSelect(selCliente, doc.querySelector('select[name="cliente"]'));
            popularSelect(selMaqMascara, doc.querySelector('select[name="mascara"]'));
            popularSelect(selMaqModelo, doc.querySelector('select[name="modelo"]'));
            popularSelect(selMaqFornPin, doc.querySelector('select[name="fornecedorpinpad"]'));

            // Seleciona 00Estoque automaticamente para Op #999, ou 1ª opção válida
            if (String(oid) === '999') {
                const est = Array.from(selCliente.options).find(o => normalizarTexto(o.text).includes('ESTOQUE'));
                if (est) selCliente.value = est.value;
            } else if (!selCliente.value) {
                const validOpt = Array.from(selCliente.options).find(o => o.value && o.value !== '0');
                if (validOpt) selCliente.value = validOpt.value;
            }
            setPortalDot('vendtef', 'ok');
        } catch (err) {
            setPortalDot('vendtef', 'err');
            selCliente.innerHTML = '<option value="">Erro ao carregar (clique nos status acima)</option>';
            log(`⚠️ Portal VendTEF: ${err.message}`, '#f59e0b');
        }
        atualizarProntidao();
    }

    async function sincronizarTodosPortais(forcar = false) {
        if (sincronizado && !forcar) return;
        if (forcar) {
            limparCachesValidacao();
            macCheckLine.classList.remove('show');
            pbSingleStatusEl.classList.remove('show');
            if (multiVendGrid.length > 0) {
                multiVendGrid.forEach(it => { it.statusInfo = null; });
                renderizarGradeMultiVend();
            }
        }
        setPortalDot('erp', 'loading');
        setPortalDot('vendtef', 'loading');
        setPortalDot('payblu', 'loading');

        try {
            // 1. ERP: lê add-terminal-vendtef (operadores + planos + selects)
            const erpForm = await ERP_API.carregarFormAddVendtef();
            const doc = erpForm.doc;
            setPortalDot('erp', 'ok');

            popularSelect(selPlano, doc.querySelector('select[name="tipo"]'));
            popularSelect(selProtocolo, doc.querySelector('select[name="tipo_protocolo"]'));
            popularSelect(selCategoria, doc.querySelector('select[name="form_category"]'));
            popularSelect(selErpCfg, doc.querySelector('select[name="configuracao"]'));
            popularSelect(selErpTef, doc.querySelector('select[name="servidor_tef"]'));
            popularSelect(selErpEvadts, doc.querySelector('select[name="evadts_protocolo"]'));
            popularSelect(selErpFormReg, doc.querySelector('select[name="form_register"]'));

            // Defaults seguros
            if (Array.from(selErpTef.options).some(o => o.value === '51')) selErpTef.value = '51';
            if (Array.from(selErpCfg.options).some(o => o.value === '0')) selErpCfg.value = '0';
            if (Array.from(selErpEvadts.options).some(o => o.value === '0')) selErpEvadts.value = '0';
            if (Array.from(selErpFormReg.options).some(o => o.value === '0')) selErpFormReg.value = '0';

            // Operadores lidos EXCLUSIVAMENTE do <select name="operador"> (zero /carregarOperadores!)
            const realOp = doc.querySelector('select[name="operador"], select#operador');
            if (realOp && realOp.options.length > 1) {
                listaOperadores = Array.from(realOp.options)
                    .filter(o => o.value && o.value.trim() !== '')
                    .map(o => ({ oid: o.value.trim(), nome: o.text.replace(/\s+/g, ' ').trim() }));
            }

            const saved = lerStorage();
            const oidIni = inputOperador.value.trim() || saved.operador || '999';
            const opMatch = listaOperadores.find(o => o.oid === oidIni);
            operadorSel = opMatch || { oid: oidIni, nome: oidIni === '999' ? 'VendPago' : `Operador #${oidIni}` };
            inputOperador.value = operadorSel.oid;
            opStatusEl.className = 'vp-op-status ok';
            opStatusEl.textContent = `✓ #${operadorSel.oid} — ${operadorSel.nome}`;

            aplicarPreferenciasDoModo(modoAtivo);

            // 2. Portal VendTEF (clientes + form add-maquina) SEQUENCIALMENTE antes do PayBlu (evita corrida de SSO)
            await recarregarClientesVendtef(operadorSel.oid);

            // 3. Checagem / Auto-SSO PayBlu após concluir VendTEF
            const stPb = await PAYBLU_API.verificarSessao();
            if (stPb.ok) {
                setPortalDot('payblu', 'ok');
            } else if (stPb.login) {
                await renovarSsoPortal('payblu', operadorSel.oid);
            } else {
                setPortalDot('payblu', 'err');
            }

            sincronizado = true;
            log(`✓ Portais sincronizados (${listaOperadores.length} operadores · Op #${operadorSel.oid})`, '#10b981');
        } catch (err) {
            if (err?.isSessionExpired) {
                setPortalDot('erp', 'err');
                log('⚠️ Sessão expirada no ERP. Faça login e clique nos status no topo.', '#f59e0b');
                readinessEl.className = 'vp-readiness err';
                readinessEl.innerHTML = `Sessão expirada no ERP · <a class="vp-tl-link" href="${CONFIG.ERP_ORIGIN}/auth/login" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                atualizarResumoAvancado();
                return;
            } else {
                setPortalDot('erp', 'err');
                log(`✗ Erro ao sincronizar: ${err.message}`, '#ef4444');
            }
        }
        atualizarResumoAvancado();
        atualizarProntidao();
    }

    // =========================================================================
    // AUTOCOMPLETE DE OPERADOR
    // =========================================================================
    function buscarOperadores(termo) {
        const t = String(termo || '').trim();
        if (!t || listaOperadores.length === 0) return [];
        const tNorm = normalizarTexto(t);
        const dig = t.replace(/^#/, '').trim();
        const palavras = tNorm.split(/[\s-]+/).filter(Boolean);
        const exato = listaOperadores.find(o => o.oid === dig);
        if (exato) return [exato];
        return listaOperadores.filter(o => {
            const n = normalizarTexto(o.nome);
            if (/^\d+$/.test(dig) && o.oid.startsWith(dig)) return true;
            return n.includes(tNorm) || (palavras.length > 0 && palavras.every(p => n.includes(p)));
        }).slice(0, 8);
    }

    let timerOp = null;
    async function selecionarOperador(oid, nome) {
        const anterior = operadorSel.oid;
        operadorSel = { oid: String(oid), nome: String(nome) };
        inputOperador.value = operadorSel.oid;
        opSuggestions.style.display = 'none';
        opStatusEl.className = 'vp-op-status ok';
        opStatusEl.textContent = `✓ #${operadorSel.oid} — ${operadorSel.nome}`;
        if (anterior !== operadorSel.oid) {
            lastVendtefCheck = null;
            usuarioAlterouFlagsAdv = false;
            sairModoTrocaPayblu();
            limparCachesValidacao(anterior);
            limparCachesValidacao(operadorSel.oid);
            macCheckLine.classList.remove('show');
            pbSingleStatusEl.classList.remove('show');
            if (multiVendGrid.length > 0) {
                multiVendGrid.forEach(it => { it.statusInfo = null; });
                renderizarGradeMultiVend();
            }
        }
        salvarPreferencias();
        await recarregarClientesVendtef(operadorSel.oid);
    }

    inputOperador.addEventListener('input', () => {
        clearTimeout(timerOp);
        timerOp = setTimeout(() => {
            const termo = inputOperador.value.trim();
            if (!termo) {
                opStatusEl.className = 'vp-op-status warn';
                opStatusEl.textContent = 'Informe o operador';
                opSuggestions.style.display = 'none';
                atualizarProntidao();
                return;
            }
            const encontrados = buscarOperadores(termo);
            if (encontrados.length === 0) {
                opStatusEl.className = 'vp-op-status warn';
                opStatusEl.textContent = `Operador "${termo}" não encontrado`;
                opSuggestions.style.display = 'none';
                return;
            }
            const melhor = encontrados[0];
            opStatusEl.className = 'vp-op-status ok';
            opStatusEl.textContent = `✓ #${melhor.oid} — ${melhor.nome}`;
            if (encontrados.length === 1 && termo === melhor.oid) {
                opSuggestions.style.display = 'none';
                if (operadorSel.oid !== melhor.oid) selecionarOperador(melhor.oid, melhor.nome);
            } else {
                opSuggestions.innerHTML = encontrados.map(o => `
                    <div class="vp-op-item" data-oid="${escHtml(o.oid)}" data-nome="${escHtml(o.nome)}">
                        <span>${escHtml(o.nome)}</span><span class="vp-op-item-id">#${escHtml(o.oid)}</span>
                    </div>
                `).join('');
                opSuggestions.style.display = 'block';
            }
        }, 160);
    });

    opSuggestions.addEventListener('mousedown', (e) => {
        const item = e.target.closest('.vp-op-item');
        if (!item) return;
        e.preventDefault();
        selecionarOperador(item.getAttribute('data-oid'), item.getAttribute('data-nome'));
    });

    // =========================================================================
    // CONTROLE DE MODOS, VISÕES, VALIDAÇÃO & PRONTIDÃO
    // =========================================================================
    function definirModo(novoModo, salvar = true) {
        if (runnerState.executando) return;
        modoAtivo = novoModo === 'multivend' ? 'multivend' : 'pulso';
        if (rightView === 'monitor') definirRightView('config');

        modeTabs.forEach(t => {
            const ativo = t.getAttribute('data-mode') === modoAtivo;
            t.classList.toggle('active', ativo);
            t.setAttribute('aria-selected', ativo ? 'true' : 'false');
        });

        pbPulsoBox.style.display = modoAtivo === 'pulso' ? 'flex' : 'none';
        pbMvBox.style.display = modoAtivo === 'multivend' ? 'flex' : 'none';
        usuarioAlterouFlagsAdv = false;

        aplicarPreferenciasDoModo(modoAtivo);
        if (editMachine) {
            atualizarBarraTrocaAndroid();
            mvSwapScopeEl.classList.toggle('show', modoAtivo === 'multivend');
        }
        if (lastVendtefCheck) {
            renderizarStatusVendtef(lastVendtefCheck);
        }
        if (salvar) salvarPreferencias();
        atualizarProntidao();
    }

    function definirMonitorTab(tab) {
        monitorTab = tab === 'log' ? 'log' : 'summary';
        summaryView.style.display = monitorTab === 'summary' ? 'block' : 'none';
        logView.style.display = monitorTab === 'log' ? 'flex' : 'none';
        tabSummaryBtn.classList.toggle('active', monitorTab === 'summary');
        tabLogBtn.classList.toggle('active', monitorTab === 'log');
        btnToggleLog.classList.toggle('active', rightView === 'monitor' && monitorTab === 'log');
        if (monitorTab === 'log') logBox.scrollTop = logBox.scrollHeight;
    }

    function definirRightView(view, subTab = null) {
        if (view === 'config' && runnerState.executando) return;
        rightView = view === 'monitor' ? 'monitor' : 'config';
        rightConfigEl.classList.toggle('active', rightView === 'config');
        rightMonitorEl.classList.toggle('active', rightView === 'monitor');
        if (rightView === 'monitor') {
            temHistorico = true;
            if (subTab) definirMonitorTab(subTab);
        }
        btnViewLast.style.display = (rightView === 'config' && temHistorico) ? 'inline-flex' : 'none';
        btnToggleLog.classList.toggle('active', rightView === 'monitor' && monitorTab === 'log');
    }

    function montarListaPayblusEtapa3() {
        if (!chkStep3.checked) return [];
        if (modoAtivo === 'pulso') {
            const mac = formatarMac(inputMacPbSingle.value, true);
            if (!chkCfgPbPulso.checked || !ehMacValido(mac)) return [];
            return [{
                mac,
                desc: inputIdent.value.trim() || 'Pulso',
                valor: inputPbVal.value.trim() || '1,00',
                pulso: inputPbQtd.value.trim() || '1'
            }];
        }
        if (!chkCfgPbMv.checked) return [];
        const usarSplit = chkMvSplit.checked && mvSplitWrap.style.display !== 'none';
        const apenasAlterados = Boolean(editMachine) && radioScopeChanged.checked;
        return multiVendGrid
            .filter(it => ehMacValido(it.mac) && it.ativo !== false)
            .filter(it => !apenasAlterados || !it.originalMac || it.mac !== it.originalMac)
            .map(it => {
                let valor = inputMvValPadrao.value.trim() || '1,00';
                let pulso = inputMvQtdPadrao.value.trim() || '1';
                if (usarSplit && it.tipoServico === '1') {
                    valor = inputMvValLav.value.trim() || valor;
                    pulso = inputMvQtdLav.value.trim() || pulso;
                } else if (usarSplit && it.tipoServico === '2') {
                    valor = inputMvValSec.value.trim() || valor;
                    pulso = inputMvQtdSec.value.trim() || pulso;
                }
                return { mac: it.mac, desc: it.identificacao || `Máquina ${it.posicao}`, valor, pulso };
            });
    }

    function atualizarProntidao() {
        if (runnerState.executando) {
            readinessEl.className = 'vp-readiness';
            readinessEl.textContent = editMachine ? 'Atualizando vínculos PayBlu...' : 'Provisionamento em andamento...';
            btnRun.disabled = true;
            return false;
        }

        const macVt = formatarMac(inputMacVt.value, true);
        const macOk = ehMacValido(macVt);
        const pbs3 = montarListaPayblusEtapa3();

        // MODO TROCA RÁPIDA DE PAYBLUS (v1.3): não exige Plano/Versão/Protocolo/Cliente
        if (editMachine) {
            btnRun.innerHTML = `${svgIcon('refresh', 14)} Salvar Troca de PayBlu`;
            readinessEl.className = 'vp-readiness';

            if (modoAtivo === 'pulso') {
                const rawPb = inputMacPbSingle.value.trim();
                const pbFmt = formatarMac(rawPb, true);
                if (rawPb.length > 0 && !ehMacValido(pbFmt)) {
                    btnRun.disabled = true;
                    readinessEl.classList.add('warn');
                    readinessEl.textContent = 'Informe um MAC PayBlu válido (12 hex) ou clique em Desvincular';
                    return false;
                }
            }

            const nAlt = contarAlteracoesTroca();
            const altTxt = nAlt > 0 ? `${nAlt} alteração(ões)` : 'sem alterações de MAC';
            const pb3Txt = pbs3.length > 0 ? ` · PayBlu (${pbs3.length})` : '';
            btnRun.disabled = false;
            readinessEl.innerHTML = `Modo Troca · <strong>Máquina #${escHtml(editMachine.tid)}</strong> · ${altTxt}${pb3Txt}`;
            return true;
        }

        // MODO CRIAÇÃO NORMAL
        btnRun.innerHTML = `${svgIcon('play', 14)} Executar`;
        const identOk = inputIdent.value.trim().length > 0;
        const matOk = inputMat.value.trim().length > 0;
        const planoOk = !chkStep1.checked || Boolean(selPlano.value);
        const versaoOk = !chkStep1.checked || inputVersao.value.trim().length > 0;
        const cliOk = !chkStep2.checked || Boolean(selCliente.value);

        const etapasAtivas = [];
        if (chkStep1.checked) etapasAtivas.push('ERP');
        if (chkStep2.checked) etapasAtivas.push('Máquina');
        if (pbs3.length > 0) etapasAtivas.push(`PayBlu (${pbs3.length})`);

        const pronto = macOk && (!chkStep2.checked || (identOk && matOk && cliOk)) && planoOk && versaoOk && etapasAtivas.length > 0;
        btnRun.disabled = !pronto;

        readinessEl.className = 'vp-readiness';
        if (!macOk) {
            readinessEl.textContent = 'Informe um MAC VendTEF válido (12 hex)';
        } else if (chkStep2.checked && (!identOk || !matOk)) {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'Preencha Identificação e Matrícula da máquina';
        } else if (chkStep1.checked && !planoOk) {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'Selecione o Plano VendTEF (ERP)';
        } else if (chkStep2.checked && !cliOk) {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'Selecione o Cliente (Máquina)';
        } else {
            readinessEl.innerHTML = `Pronto · <strong>${etapasAtivas.join(' → ')}</strong> · Op #${escHtml(operadorSel.oid)}`;
        }
        return pronto;
    }

    function setTimelineStep(num, estado, badgeTxt, msgHtml) {
        const card = tlCards[num];
        const ico = tlIcos[num];
        const badge = tlBadges[num];
        const msg = tlMsgs[num];
        if (!card) return;

        card.className = `vp-tl-card ${estado}`;
        badge.textContent = badgeTxt;
        msg.innerHTML = msgHtml;

        if (estado === 'running') ico.innerHTML = svgIcon('refresh', 11, 'vp-spin');
        else if (estado === 'ok') ico.innerHTML = svgIcon('check', 12);
        else if (estado === 'warn') ico.innerHTML = svgIcon('alert', 12);
        else if (estado === 'err') ico.innerHTML = svgIcon('close', 12);
        else ico.textContent = String(num);
    }

    // =========================================================================
    // 7. RUNNER DE EXECUÇÃO (3 ETAPAS + REPROCESSAR ETAPA COM FALHA)
    // =========================================================================
    async function executarProvisionamento({ somenteEtapa = null } = {}) {
        if (runnerState.executando) return;
        if (!somenteEtapa && !atualizarProntidao()) return;

        salvarPreferencias();
        fecharMenuOpcoes();

        const macVt = formatarMac(inputMacVt.value, true);
        const macVtLow = macVt.toLowerCase();
        const oid = operadorSel.oid || inputOperador.value.trim() || '999';
        const cid = selCliente.value;
        const emModoTroca = Boolean(editMachine);

        // Na v1.4, a Etapa 1 roda TAMBÉM no Modo Troca para garantir flags Android/MultiVend no ERP!
        const rodar1 = emModoTroca
            ? (!somenteEtapa || somenteEtapa === 1)
            : (somenteEtapa ? (somenteEtapa === 1) : chkStep1.checked);
        const rodar2 = emModoTroca
            ? (!somenteEtapa || somenteEtapa <= 2)
            : (somenteEtapa ? (somenteEtapa <= 2 && chkStep2.checked) : chkStep2.checked);
        const pbsEtapa3 = (somenteEtapa === 3 && runnerState.payblusFalhos.length > 0)
            ? [...runnerState.payblusFalhos]
            : montarListaPayblusEtapa3();
        const rodar3 = pbsEtapa3.length > 0 && (!somenteEtapa || somenteEtapa <= 3);

        runnerState.executando = true;
        runnerState.cancelar = false;
        runnerState.etapaComFalha = null;
        runnerState.payblusFalhos = [];

        modeBar.classList.add('locked');
        btnBack.disabled = true;
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;
        postActions.classList.remove('show');
        btnRetryStage.classList.remove('show');
        definirRightView('monitor', 'summary');
        atualizarProntidao();

        if (!somenteEtapa) {
            logBox.innerHTML = '';
            pbSublistEl.innerHTML = '';
            const msg3Skip = emModoTroca ? '⏭ Pulado (desmarcado ou sem PayBlu novo/trocado)' : 'Sem PayBlu para configurar';
            setTimelineStep(1, rodar1 ? '' : 'skip', rodar1 ? 'Pendente' : 'Pulado', rodar1 ? (emModoTroca ? 'Verificando flags Android/MultiVend no ERP...' : 'Aguardando...') : 'Etapa desmarcada');
            setTimelineStep(2, rodar2 ? '' : 'skip', rodar2 ? 'Pendente' : 'Pulado', rodar2 ? (emModoTroca ? `Aguardando verificação do ERP para editar máquina #${escHtml(editMachine.tid)}...` : 'Aguardando Etapa 1...') : 'Etapa desmarcada');
            setTimelineStep(3, rodar3 ? '' : 'skip', rodar3 ? 'Pendente' : 'Pulado', rodar3 ? `${pbsEtapa3.length} PayBlu(s) na fila...` : msg3Skip);
        }

        log(`🚀 Iniciando Central VendTEF v${CONFIG.VERSION} [${emModoTroca ? `TROCA #${editMachine.tid}` : 'NOVO'} · modo=${modoAtivo}] · MAC ${macVt} · Op #${oid}`, '#38bdf8');

        let veioDeCadastroNovo = false;
        let teveAviso = false;
        let teveErro = false;

        try {
            // -----------------------------------------------------------------
            // ETAPA 1 — ERP (CADASTRO NOVO OU AUTO-SYNC DE FLAGS ANDROID/MULTIVEND v1.4)
            // -----------------------------------------------------------------
            if (rodar1 && !runnerState.cancelar) {
                const { target: targetFlags, temPayblu } = calcularTargetFlagsErp();

                if (emModoTroca && editMachine) {
                    const precisaCheck = modoAtivo === 'multivend' || temPayblu || usuarioAlterouFlagsAdv ||
                        (editMachine.currentErpFlags &&
                         (editMachine.currentErpFlags.terminal_android !== targetFlags.terminal_android ||
                          editMachine.currentErpFlags.mult_vend !== targetFlags.mult_vend));

                    if (!precisaCheck) {
                        setTimelineStep(1, 'ok', 'Compatível', `✓ ERP já compatível (${escHtml(formatarFlagsErp(editMachine.currentErpFlags))})`);
                        log(`✓ Etapa 1 (ERP): Flags já compatíveis (${formatarFlagsErp(editMachine.currentErpFlags)}).`, '#10b981');
                    } else {
                        setTimelineStep(1, 'running', 'Sincronizando...', `Verificando/ajustando flags ERP para ${escHtml(formatarFlagsErp(targetFlags))}...`);
                        const resMode = await ERP_API.ensureTerminalMode(macVtLow, targetFlags, editMachine.currentErpFlags);
                        editMachine.currentErpFlags = resMode.flags;
                        if (lastVendtefCheck) lastVendtefCheck.currentErpFlags = resMode.flags;
                        if (resMode.changed) {
                            const txtFlags = `Android: ${resMode.flags.terminal_android ? 'ON' : 'OFF'} · MultiVend: ${resMode.flags.mult_vend ? 'ON' : 'OFF'}`;
                            setTimelineStep(1, 'ok', 'Atualizado', `✓ ERP atualizado (${txtFlags})`);
                            log(`✓ Etapa 1 (ERP Auto-Sync): ${macVt} atualizado -> ${txtFlags}.`, '#10b981');
                        } else {
                            setTimelineStep(1, 'ok', 'Compatível', `✓ ERP já compatível (${escHtml(formatarFlagsErp(resMode.flags))})`);
                            log(`✓ Etapa 1 (ERP): Já compatível (${formatarFlagsErp(resMode.flags)}).`, '#10b981');
                        }
                    }
                } else {
                    setTimelineStep(1, 'running', 'Executando...', 'Verificando MAC no ERP...');
                    const existente = await ERP_API.consultarTerminalPorMac(macVt);

                    if (existente.encontrado) {
                        if (existente.oid && String(existente.oid) !== String(oid)) {
                            const link = existente.editUrl ? `<a class="vp-tl-link" href="${escHtml(existente.editUrl)}" target="_blank" rel="noopener">Abrir no ERP ↗</a>` : '';
                            const txt = `MAC já cadastrado no Op #${escHtml(existente.oid)} (${escHtml(existente.operadorNome)}) — transfira antes de listar.${link}`;
                            setTimelineStep(1, 'warn', 'Outro operador', txt);
                            log(`⚠ Etapa 1 interrompida: MAC ${macVt} pertence ao Op #${existente.oid}.`, '#f59e0b');
                            teveAviso = true;
                            runnerState.etapaComFalha = 1;
                            throw { __abortedSoft: true };
                        }

                        // Já existe no mesmo operador: garante flags Android/MultiVend compatíveis antes da Etapa 2!
                        const precisaSync = modoAtivo === 'multivend' || temPayblu || usuarioAlterouFlagsAdv;
                        const link = existente.editUrl ? `<a class="vp-tl-link" href="${escHtml(existente.editUrl)}" target="_blank" rel="noopener">Abrir ↗</a>` : '';

                        if (!precisaSync) {
                            setTimelineStep(1, 'ok', 'Já existia', `✓ Já cadastrado no Op #${escHtml(oid)} (sem PayBlu p/ ajustar).${link}`);
                            log(`✓ Etapa 1: MAC ${macVt} já existia no Op #${oid}.`, '#10b981');
                        } else {
                            setTimelineStep(1, 'running', 'Verificando flags...', `Terminal já existe no Op #${escHtml(oid)} — validando flags ERP...`);
                            const knownFlags = (lastVendtefCheck && formatarMac(lastVendtefCheck.mac, false) === macVtLow)
                                ? lastVendtefCheck.currentErpFlags
                                : null;
                            const resMode = await ERP_API.ensureTerminalMode(macVtLow, targetFlags, knownFlags);
                            if (lastVendtefCheck && formatarMac(lastVendtefCheck.mac, false) === macVtLow) {
                                lastVendtefCheck.currentErpFlags = resMode.flags;
                            }
                            if (resMode.changed) {
                                const txtFlags = `Android: ${resMode.flags.terminal_android ? 'ON' : 'OFF'} · MultiVend: ${resMode.flags.mult_vend ? 'ON' : 'OFF'}`;
                                setTimelineStep(1, 'ok', 'Atualizado', `✓ ERP atualizado (${txtFlags}).${link}`);
                                log(`✓ Etapa 1 (ERP Auto-Sync): ${macVt} atualizado -> ${txtFlags}.`, '#10b981');
                            } else {
                                setTimelineStep(1, 'ok', 'Compatível', `✓ ERP já compatível (${escHtml(formatarFlagsErp(resMode.flags))}).${link}`);
                                log(`✓ Etapa 1 (ERP): Já compatível (${formatarFlagsErp(resMode.flags)}).`, '#10b981');
                            }
                        }
                    } else {
                        setTimelineStep(1, 'running', 'Cadastrando...', 'Enviando cadastro VendTEF no ERP...');
                        const resErp = await ERP_API.cadastrarVendtef(macVt, {
                            operador: oid,
                            plano: selPlano.value,
                            configuracao: selErpCfg.value || '0',
                            servidorTef: selErpTef.value || '51',
                            versao: inputVersao.value.trim() || 'A',
                            creditoMdb: inputErpMdb.value.trim() || '100',
                            evadtsProtocolo: selErpEvadts.value || '0',
                            tipoProtocolo: selProtocolo.value || '0',
                            valorPulsoErp: inputErpValPulso.value.trim(),
                            timeoutConfirmacao: inputErpTimeout.value.trim() || '90',
                            dataDespache: inputErpDespache.value.trim(),
                            formRegister: selErpFormReg.value || '0',
                            categoria: selCategoria.value || '1',
                            bridgePort: inputErpBridge.value.trim(),
                            disableEvadtsCrc: chkErpNoCrc.checked,
                            msgRetiraProduto: chkErpMsgRetira.checked,
                            telemetria: chkErpTelemetria.checked,
                            escolherAdquirente: chkErpAdquirente.checked,
                            terminalAndroid: targetFlags.terminal_android,
                            multVend: targetFlags.mult_vend,
                            myTag: chkErpMyTag.checked,
                            billAcceptor: chkErpBill.checked,
                            faceRecognition: chkErpFace.checked,
                            observacoes: inputErpObs.value.trim()
                        });

                        if (resErp.status === 'exists') {
                            setTimelineStep(1, 'warn', 'Já existia', escHtml(resErp.detalhe || 'Terminal já cadastrado no ERP.'));
                            log(`⚠ Etapa 1: ${resErp.detalhe}`, '#f59e0b');
                            teveAviso = true;
                        } else {
                            veioDeCadastroNovo = true;
                            setTimelineStep(1, 'ok', 'Cadastrado', `Cadastrado no Op #${escHtml(oid)} · ${escHtml(obterTextoSelect(selPlano))}`);
                            log(`✓ Etapa 1 concluída: ${macVt} cadastrado no ERP.`, '#10b981');
                        }
                    }
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 2 — PORTAL VENDTEF (TROCA CIRÚRGICA v1.3 OU CRIAÇÃO NOVA)
            // -----------------------------------------------------------------
            if (rodar2 && !runnerState.cancelar) {
                try {
                    if (emModoTroca && editMachine) {
                        setTimelineStep(2, 'running', 'Editando...', `Carregando formulário da máquina #${escHtml(editMachine.tid)} e trocando somente os PayBlus...`);
                        const resEdit = await VENDTEF_API.atualizarPayblusMaquina({
                            oid,
                            tid: editMachine.tid,
                            modo: modoAtivo,
                            paybluPulsoMac: inputMacPbSingle.value,
                            payblusGrid: multiVendGrid,
                            eraMultiVend: editMachine.isMultiVend
                        });

                        // Atualiza snapshot local para refletir os novos PayBlus salvos e eventual virada de modo
                        editMachine.isMultiVend = modoAtivo === 'multivend';
                        editMachine.isAndroid = modoAtivo === 'pulso';
                        if (modoAtivo === 'pulso') {
                            editMachine.originalPaybluSingle = formatarMac(inputMacPbSingle.value, true);
                            atualizarBarraTrocaAndroid();
                        } else {
                            multiVendGrid.forEach(it => { it.originalMac = it.mac; it.editingMac = false; });
                            editMachine.originalPayblus = multiVendGrid.map(x => ({
                                mac: x.mac, posicao: String(x.posicao), identificacao: x.identificacao,
                                tipoServico: x.tipoServico, blockedTime: x.blockedTime, ativo: x.ativo
                            }));
                            renderizarGradeMultiVend();
                        }
                        if (lastVendtefCheck) renderizarStatusVendtef(lastVendtefCheck);
                        limparCachesValidacao(oid);

                        const linkConf = `<a class="vp-tl-link" href="${escHtml(resEdit.editUrl)}" target="_blank" rel="noopener">Conferir ↗</a>`;
                        setTimelineStep(2, 'ok', 'Atualizado', `✓ Vínculos PayBlu atualizados na máquina #${escHtml(resEdit.tid)} (${resEdit.payblusSalvos} vínculo(s)).${linkConf}`);
                        log(`✓ Etapa 2 (Troca Cirúrgica): Máquina #${resEdit.tid} atualizada com sucesso.`, '#10b981');
                    } else {
                        setTimelineStep(2, 'running', 'Validando...', 'Verificando se VendTEF, Matrícula e PayBlus estão livres...');
                        // 2.1 Anti-duplicação: Raio-X no Portal VendTEF antes de qualquer POST
                        const vtStatus = await VENDTEF_API.checkVendtefStatus(oid, macVt, { force: veioDeCadastroNovo });
                        renderizarStatusVendtef(vtStatus);

                        if (vtStatus.status === 'other_op') {
                            const link = vtStatus.editUrl ? `<a class="vp-tl-link" href="${escHtml(vtStatus.editUrl)}" target="_blank" rel="noopener">Abrir no ERP ↗</a>` : '';
                            setTimelineStep(2, 'warn', 'Outro operador', `VendTEF pertence ao Op #${escHtml(vtStatus.erp?.oid)} (${escHtml(vtStatus.erp?.operadorNome)}).${link}`);
                            log(`⚠ Etapa 2 bloqueada: VendTEF ${macVt} está em outro operador (#${vtStatus.erp?.oid}).`, '#f59e0b');
                            teveAviso = true;
                            runnerState.etapaComFalha = 2;
                            throw { __abortedSoft: true };
                        }

                        if (vtStatus.status === 'listed') {
                            const m = vtStatus.machine || {};
                            const nPbs = Array.isArray(m.paybluVinculados) ? m.paybluVinculados.length : 0;
                            const link = m.editUrl ? `<a class="vp-tl-link" href="${escHtml(m.editUrl)}" target="_blank" rel="noopener">Editar ↗</a>` : '';
                            setTimelineStep(2, 'warn', 'Já listado', `Já listado: ${escHtml(m.nome)} (Mat. ${escHtml(m.matricula || '—')}) · ${escHtml(m.clienteNome)} · ${nPbs} PayBlu(s) (pulado).${link}`);
                            log(`⚠ Etapa 2 pulada (anti-duplicação): ${macVt} já listado em "${m.nome}" (TID ${m.tid}). Seguindo para Etapa 3...`, '#f59e0b');
                            teveAviso = true;
                        } else {
                            // 2.2 Pré-checagem de Matrícula duplicada
                            const matVal = inputMat.value.trim();
                            const dupMat = await VENDTEF_API.checkMatriculaDuplicada(oid, matVal, macVt);
                            if (dupMat.duplicada) {
                                const m = dupMat.machine;
                                const link = m.editUrl ? `<a class="vp-tl-link" href="${escHtml(m.editUrl)}" target="_blank" rel="noopener">Editar ↗</a>` : '';
                                setTimelineStep(2, 'err', 'Matrícula em uso', `Matrícula "${escHtml(m.matricula)}" já usada em "${escHtml(m.nome)}" (${escHtml(m.mac_address)}).${link}`);
                                log(`✗ Etapa 2 bloqueada: Matrícula ${m.matricula} já está em uso na máquina "${m.nome}" (${m.mac_address}).`, '#ef4444');
                                runnerState.etapaComFalha = 2;
                                teveErro = true;
                                throw { __abortedSoft: true };
                            }

                            // 2.3 Validação de PayBlus (v1.2: linked_other NÃO bloqueia em Android; em MultiVend só bloqueia se trava rígida ligada)
                            const macsPbParaValidar = modoAtivo === 'pulso'
                                ? (ehMacValido(formatarMac(inputMacPbSingle.value, true)) ? [formatarMac(inputMacPbSingle.value, true)] : [])
                                : multiVendGrid.filter(it => ehMacValido(it.mac) && it.ativo !== false).map(it => it.mac);

                            if (macsPbParaValidar.length > 0) {
                                setTimelineStep(2, 'running', 'Validando PayBlu...', `Checando ${macsPbParaValidar.length} PayBlu(s) em RASP/Moderninhas...`);
                                const bloqueantes = [];
                                const informativos = [];

                                for (const pbMac of macsPbParaValidar) {
                                    if (runnerState.cancelar) break;
                                    const stPb = await VENDTEF_API.checkPaybluStatus(oid, pbMac, macVt, { force: false });
                                    if (modoAtivo === 'pulso') {
                                        renderizarStatusPaybluSingle(stPb);
                                    } else {
                                        const rowItem = multiVendGrid.find(x => x.mac === pbMac);
                                        if (rowItem) rowItem.statusInfo = stPb;
                                    }

                                    if (stPb.status === 'missing_op') {
                                        bloqueantes.push(stPb);
                                    } else if (stPb.status === 'linked_other') {
                                        if (modoAtivo === 'multivend' && chkBlockMvConflict.checked) {
                                            bloqueantes.push(stPb);
                                        } else {
                                            informativos.push(stPb);
                                        }
                                    }
                                }
                                if (modoAtivo === 'multivend') renderizarGradeMultiVend();

                                for (const info of informativos) {
                                    const m = info.machine || {};
                                    if (modoAtivo === 'pulso') {
                                        log(`ℹ PayBlu ${info.mac} também vinculado em "${m.nome}" (${m.mac_address}) — permitido em Android.`, '#38bdf8');
                                    } else {
                                        log(`⚠ PayBlu ${info.mac} já em uso em "${m.nome}" (${m.mac_address}) — prosseguindo (trava rígida desligada).`, '#f59e0b');
                                        teveAviso = true;
                                    }
                                }

                                if (bloqueantes.length > 0) {
                                    const detalhesHtml = bloqueantes.map(c => {
                                        if (c.status === 'linked_other') {
                                            const m = c.machine || {};
                                            const link = c.editUrl ? `<a class="vp-tl-link" href="${escHtml(c.editUrl)}" target="_blank" rel="noopener">Abrir ↗</a>` : '';
                                            return `• <b>${escHtml(c.mac)}</b> em uso em "${escHtml(m.nome)}" (${escHtml(m.mac_address)})${link}`;
                                        }
                                        return `• <b>${escHtml(c.mac)}</b> fora do Op #${escHtml(c.oid)} (não consta no dropdown do operador)`;
                                    }).join('<br/>');
                                    setTimelineStep(2, 'err', 'PayBlu bloqueado', `Envio interrompido na pré-validação:<br/>${detalhesHtml}`);
                                    log(`✗ Etapa 2 bloqueada: ${bloqueantes.length} PayBlu(s) inválido(s) ou com trava ativa.`, '#ef4444');
                                    runnerState.etapaComFalha = 2;
                                    teveErro = true;
                                    throw { __abortedSoft: true };
                                }
                            }

                            // 2.4 Criar Máquina & Vincular no Portal VendTEF
                            setTimelineStep(2, 'running', 'Criando máquina...', 'Enviando /maquina/add-maquina no Portal VendTEF...');
                            const resVt = await VENDTEF_API.criarMaquinaEVincular({
                                oid,
                                macVendtef: macVt,
                                modo: modoAtivo,
                                veioDeCadastroNovo,
                                paybluPulso: { mac: inputMacPbSingle.value },
                                payblusGrid: multiVendGrid,
                                formCfg: {
                                    identificacao: inputIdent.value.trim(),
                                    matricula: matVal,
                                    cliente: cid,
                                    pulsosVendtef: inputVtPulsos.value.trim() || '0',
                                    mascara: selMaqMascara.value || '0',
                                    modelo: selMaqModelo.value || '',
                                    credito: inputMaqCredito.value.trim(),
                                    maxParcelas: inputMaqMaxParc.value.trim(),
                                    valorMinParcela: inputMaqValMin.value.trim(),
                                    fornecedorPinpad: selMaqFornPin.value || '',
                                    seriePinpad: inputMaqSeriePin.value.trim(),
                                    disableRevert: chkMaqDisableRevert.checked,
                                    evadtsHabilitado: chkMaqEvadts.checked,
                                    aceitarParcelamento: chkMaqParc.checked,
                                    parceladoLoja: chkMaqParcLoja.checked
                                }
                            });
                            limparCachesValidacao(oid);
                            const txtPb = resVt.payblusVinculados > 0
                                ? ` + ${resVt.payblusVinculados} PayBlu(s) vinculado(s)`
                                : '';
                            setTimelineStep(2, 'ok', 'Listada', `Máquina "${escHtml(inputIdent.value.trim())}" criada (vínculo #${escHtml(resVt.vinculoId)})${txtPb}`);
                            log(`✓ Etapa 2 concluída: Máquina listada no Portal VendTEF${txtPb}.`, '#10b981');
                        }
                    }
                } catch (err2) {
                    if (err2?.__abortedSoft) throw err2;
                    runnerState.etapaComFalha = 2;
                    let msg2 = escHtml(err2.message);
                    if (err2?.isSessionExpired) {
                        setPortalDot('vendtef', 'err');
                        msg2 += ` <a class="vp-tl-link" href="${CONFIG.VENDTEF_ORIGIN}/auth/login" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                    }
                    setTimelineStep(2, 'err', 'Erro', msg2);
                    log(`✗ Etapa 2 falhou: ${err2.message}`, '#ef4444');
                    teveErro = true;
                    throw { __abortedSoft: true };
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 3 — PORTAL PAYBLU
            // -----------------------------------------------------------------
            if (rodar3 && !runnerState.cancelar) {
                setTimelineStep(3, 'running', 'Configurando...', `Preparando contexto PayBlu (Op #${oid})...`);
                pbSublistEl.innerHTML = '';

                let pbOk = 0;
                let pbFail = 0;

                try {
                    const cidPb = await PAYBLU_API.garantirContexto(oid, cid || '1');

                    for (let i = 0; i < pbsEtapa3.length; i++) {
                        if (runnerState.cancelar) break;
                        const pb = pbsEtapa3[i];
                        setTimelineStep(3, 'running', `${i + 1}/${pbsEtapa3.length}`, `Configurando PayBlu ${pb.mac}...`);

                        const subRow = document.createElement('div');
                        subRow.className = 'vp-pb-subitem';
                        subRow.textContent = `⏳ ${pb.mac} (${pb.desc})...`;
                        pbSublistEl.appendChild(subRow);

                        try {
                            const achado = await PAYBLU_API.buscarTidReal(pb.mac, oid, cidPb);
                            if (!achado?.tid) {
                                throw new Error(`TID não localizado no PayBlu (Op #${oid})`);
                            }
                            if (achado.oidEncontrado !== contextoAtivo.payblu.oid || achado.cidTerminal !== contextoAtivo.payblu.cid) {
                                await PAYBLU_API.garantirContexto(achado.oidEncontrado, achado.cidTerminal);
                            }
                            await PAYBLU_API.editarPulsosTerminal(achado.tid, pb);
                            subRow.className = 'vp-pb-subitem ok';
                            subRow.textContent = `✓ ${pb.mac} — R$ ${pb.valor} / ${pb.pulso} pulso(s) (TID ${achado.tid})`;
                            log(`✓ Etapa 3 PayBlu: ${pb.mac} (TID ${achado.tid}) -> R$ ${pb.valor} / ${pb.pulso}p`, '#10b981');
                            pbOk++;
                        } catch (pbErr) {
                            subRow.className = 'vp-pb-subitem err';
                            subRow.textContent = `✗ ${pb.mac} — ${pbErr.message}`;
                            log(`✗ Etapa 3 PayBlu (${pb.mac}): ${pbErr.message}`, '#ef4444');
                            runnerState.payblusFalhos.push(pb);
                            pbFail++;
                        }
                    }

                    if (pbFail === 0) {
                        setTimelineStep(3, 'ok', 'Concluído', `${pbOk} PayBlu(s) configurado(s) com sucesso.`);
                    } else {
                        runnerState.etapaComFalha = 3;
                        teveErro = true;
                        setTimelineStep(3, pbOk > 0 ? 'warn' : 'err', `${pbOk} OK · ${pbFail} erro`, `${pbFail} PayBlu(s) falharam — Etapas 1 e 2 preservadas.`);
                    }
                } catch (err3) {
                    runnerState.etapaComFalha = 3;
                    runnerState.payblusFalhos = [...pbsEtapa3];
                    teveErro = true;
                    let msg3 = escHtml(err3.message);
                    if (err3?.isSessionExpired) {
                        setPortalDot('payblu', 'err');
                        msg3 += ` <a class="vp-tl-link" href="${CONFIG.PAYBLU_ORIGIN}/auth/login" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                    }
                    setTimelineStep(3, 'err', 'Erro', msg3);
                    log(`✗ Etapa 3 falhou: ${err3.message}`, '#ef4444');
                }
            }
        } catch (err) {
            if (!err?.__abortedSoft) {
                teveErro = true;
                runnerState.etapaComFalha = runnerState.etapaComFalha || 1;
                let msgErr = escHtml(err?.message || 'Erro inesperado');
                if (err?.isSessionExpired) {
                    setPortalDot('erp', 'err');
                    msgErr += ` <a class="vp-tl-link" href="${CONFIG.ERP_ORIGIN}/auth/login" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                }
                setTimelineStep(runnerState.etapaComFalha, 'err', 'Erro', msgErr);
                log(`✗ Erro na Etapa ${runnerState.etapaComFalha}: ${err?.message || err}`, '#ef4444');
            }
        }

        runnerState.executando = false;
        modeBar.classList.remove('locked');
        btnBack.disabled = false;
        btnStop.style.display = 'none';
        postActions.classList.add('show');
        btnRetryStage.classList.toggle('show', runnerState.etapaComFalha !== null);
        atualizarProntidao();

        if (!runnerState.cancelar) {
            if (teveErro) {
                tocarSom('error');
            } else if (teveAviso) {
                tocarSom('warn');
                mostrarToast('Provisionamento concluído com avisos.');
            } else {
                tocarSom('success');
                mostrarToast('Provisionamento VendTEF concluído!');
            }
        }
    }

    // =========================================================================
    // EVENTOS DE UI, VERIFICAÇÃO RÁPIDA & ATALHOS (ALT+V / ESC)
    // =========================================================================
    let timerPbSingle = null;
    async function executarValidacaoPaybluSingle(force = false) {
        const mac = formatarMac(inputMacPbSingle.value, true);
        if (!ehMacValido(mac)) {
            pbSingleStatusEl.classList.remove('show');
            if (force) {
                mostrarToast('Digite um MAC PayBlu válido primeiro.');
                inputMacPbSingle.focus();
            }
            return;
        }
        btnVerifyPb.disabled = true;
        renderizarStatusPaybluSingle({ status: 'checking' });
        try {
            const oid = operadorSel.oid || inputOperador.value.trim() || '999';
            const res = await VENDTEF_API.checkPaybluStatus(oid, mac, inputMacVt.value, { force });
            renderizarStatusPaybluSingle(res);
            if (force) {
                if (res.status === 'missing_op') tocarSom('warn');
                else tocarSom('scan');
            }
        } catch (err) {
            renderizarStatusPaybluSingle({ status: 'error', message: err.message });
            if (err?.isSessionExpired) setPortalDot('vendtef', 'err');
        } finally {
            btnVerifyPb.disabled = false;
        }
    }

    async function executarValidacaoGradePayblus(force = true) {
        if (multiVendGrid.length === 0) return;
        btnVerifyMv.disabled = true;
        const oid = operadorSel.oid || inputOperador.value.trim() || '999';
        const vtMac = inputMacVt.value;

        multiVendGrid.forEach(it => { it.statusInfo = { status: 'checking' }; });
        renderizarGradeMultiVend();

        let livres = 0, conflitos = 0;
        // Execução serial (1 worker + 150ms) para evitar lock de PHPSESSID no Portal VendTEF
        for (let i = 0; i < multiVendGrid.length; i++) {
            const item = multiVendGrid[i];
            try {
                const res = await VENDTEF_API.checkPaybluStatus(oid, item.mac, vtMac, { force });
                item.statusInfo = res;
                if (res.status === 'free' || res.status === 'linked_same') livres++;
                else conflitos++;
            } catch (err) {
                item.statusInfo = { status: 'error', message: err.message };
                if (err?.isSessionExpired) setPortalDot('vendtef', 'err');
            }
            if (i + 1 < multiVendGrid.length) await sleep(150);
        }

        btnVerifyMv.disabled = false;
        renderizarGradeMultiVend();
        tocarSom(conflitos > 0 ? 'warn' : 'scan');
        mostrarToast(conflitos > 0
            ? `Validação: ${livres} livre(s) · ${conflitos} conflito(s)`
            : `Todos os ${livres} PayBlu(s) estão livres!`);
    }

    function vincularAutoFormatMac(inputEl) {
        inputEl.addEventListener('input', () => {
            const posAntes = inputEl.selectionStart;
            const antes = inputEl.value;
            const hexAntes = limparInvisiveis(antes.slice(0, posAntes)).replace(/[^0-9a-fA-F]/g, '').length;
            const fmt = formatarMac(antes, true);
            if (fmt !== antes) {
                inputEl.value = fmt;
                let novaPos = 0, cont = 0;
                while (novaPos < fmt.length && cont < hexAntes) {
                    if (/[0-9A-F]/i.test(fmt[novaPos])) cont++;
                    novaPos++;
                }
                inputEl.setSelectionRange(novaPos, novaPos);
            }
            if (inputEl === inputMacVt) {
                macCheckLine.classList.remove('show');
                if (lastVendtefCheck && formatarMac(fmt, false) !== formatarMac(lastVendtefCheck.mac, false)) {
                    lastVendtefCheck = null;
                }
                if (editMachine && formatarMac(fmt, false) !== editMachine.macLower) {
                    sairModoTrocaPayblu();
                }
            } else if (inputEl === inputMacPbSingle) {
                if (editMachine) atualizarBarraTrocaAndroid();
                if (lastVendtefCheck) renderizarStatusVendtef(lastVendtefCheck);
                clearTimeout(timerPbSingle);
                if (ehMacValido(fmt)) {
                    timerPbSingle = setTimeout(() => executarValidacaoPaybluSingle(false), 400);
                } else {
                    pbSingleStatusEl.classList.remove('show');
                }
            }
            atualizarProntidao();
        });
    }

    vincularAutoFormatMac(inputMacVt);
    vincularAutoFormatMac(inputMacPbSingle);

    btnUnlinkPb.addEventListener('click', () => {
        inputMacPbSingle.value = '';
        pbSingleStatusEl.classList.remove('show');
        atualizarBarraTrocaAndroid();
        if (lastVendtefCheck) renderizarStatusVendtef(lastVendtefCheck);
        atualizarProntidao();
        inputMacPbSingle.focus();
        mostrarToast('PayBlu marcado para desvincular ao salvar.');
    });

    [radioScopeChanged, radioScopeAll].forEach(r => r.addEventListener('change', () => atualizarProntidao()));

    [chkAndroid, chkMultvend].forEach(cb => cb.addEventListener('change', () => {
        usuarioAlterouFlagsAdv = true;
        if (lastVendtefCheck) renderizarStatusVendtef(lastVendtefCheck);
    }));

    btnVerify.addEventListener('click', async () => {
        const mac = formatarMac(inputMacVt.value, true);
        if (!ehMacValido(mac)) {
            mostrarToast('Digite um MAC VendTEF válido primeiro.');
            inputMacVt.focus();
            return;
        }
        btnVerify.disabled = true;
        macCheckLine.className = 'vp-mac-check-line show';
        macCheckLine.innerHTML = '<div class="vp-check-row"><span>Consultando ERP e Portal VendTEF...</span></div>';
        try {
            const oid = operadorSel.oid || inputOperador.value.trim() || '999';
            const res = await VENDTEF_API.checkVendtefStatus(oid, mac, { force: true });
            lastVendtefCheck = res;
            if (res.status === 'listed') {
                entrarModoTrocaPayblu(res);
                tocarSom('scan');
            } else {
                sairModoTrocaPayblu();
                renderizarStatusVendtef(res);
                tocarSom(res.status === 'other_op' ? 'warn' : 'scan');
            }
        } catch (err) {
            lastVendtefCheck = null;
            sairModoTrocaPayblu();
            macCheckLine.className = 'vp-mac-check-line show err';
            macCheckLine.innerHTML = `<div class="vp-check-row"><span>✗ ${escHtml(err.message)}</span></div>`;
            if (err?.isSessionExpired) setPortalDot('vendtef', 'err');
        } finally {
            btnVerify.disabled = false;
        }
    });

    btnVerifyPb.addEventListener('click', () => executarValidacaoPaybluSingle(true));
    btnVerifyMv.addEventListener('click', () => executarValidacaoGradePayblus(true));

    modeTabs.forEach(t => t.addEventListener('click', () => definirModo(t.getAttribute('data-mode'))));

    chkCfgPbPulso.addEventListener('change', () => {
        pbPulsoParams.style.opacity = chkCfgPbPulso.checked ? '1' : '0.4';
        atualizarProntidao();
    });
    chkCfgPbMv.addEventListener('change', () => {
        mvPbParams.style.opacity = chkCfgPbMv.checked ? '1' : '0.4';
        atualizarProntidao();
    });
    chkMvSplit.addEventListener('change', () => {
        mvSplitFields.style.display = chkMvSplit.checked ? 'grid' : 'none';
    });

    advToggle.addEventListener('click', () => {
        const open = advBox.classList.toggle('open');
        advToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        advToggleLbl.textContent = open ? 'Recolher ▴' : 'Avançado ▾';
    });

    [inputIdent, inputMat, inputVersao, selCliente, selPlano, selProtocolo, selCategoria,
     chkAndroid, chkMultvend, chkStep1, chkStep2, chkStep3, selErpTef, inputErpMdb, inputErpTimeout,
     inputPbVal, inputPbQtd, inputVtPulsos, inputMvValPadrao, inputMvQtdPadrao,
     inputMvValLav, inputMvQtdLav, inputMvValSec, inputMvQtdSec, chkMvSplit].forEach(el => {
        el.addEventListener('change', () => { salvarPreferencias(); atualizarResumoAvancado(); atualizarProntidao(); });
        el.addEventListener('input', () => { atualizarResumoAvancado(); atualizarProntidao(); });
    });

    function fecharMenuOpcoes() { optsMenu.classList.remove('open'); }
    btnOpts.addEventListener('click', (e) => { e.stopPropagation(); optsMenu.classList.toggle('open'); });
    statusPill.addEventListener('click', () => sincronizarTodosPortais(true));
    menuReload.addEventListener('click', () => { fecharMenuOpcoes(); sincronizarTodosPortais(true); });
    menuDebug.addEventListener('click', () => {
        debugAtivo = !debugAtivo;
        atualizarIndicadoresOpcoes();
        salvarPreferencias();
        mostrarToast(debugAtivo ? 'Modo Debug ativado' : 'Modo Debug desativado');
    });
    menuSound.addEventListener('click', () => {
        somAtivado = !somAtivado;
        atualizarIndicadoresOpcoes();
        salvarPreferencias();
        if (somAtivado) tocarSom('scan');
        mostrarToast(somAtivado ? 'Sons ativados' : 'Modo silencioso');
    });

    btnBack.addEventListener('click', () => definirRightView('config'));
    btnViewLast.addEventListener('click', () => definirRightView('monitor'));
    tabSummaryBtn.addEventListener('click', () => definirMonitorTab('summary'));
    tabLogBtn.addEventListener('click', () => definirMonitorTab('log'));
    btnToggleLog.addEventListener('click', () => {
        if (rightView === 'monitor' && monitorTab === 'log') {
            if (!runnerState.executando) definirRightView('config');
            else definirMonitorTab('summary');
        } else {
            definirRightView('monitor', 'log');
        }
    });

    btnCopyLog.addEventListener('click', () => navigator.clipboard.writeText(logBox.innerText).then(() => mostrarToast('Log copiado')));
    btnClearLog.addEventListener('click', () => { logBox.innerHTML = ''; });
    btnRun.addEventListener('click', () => executarProvisionamento());
    btnRetryStage.addEventListener('click', () => {
        if (runnerState.etapaComFalha) executarProvisionamento({ somenteEtapa: runnerState.etapaComFalha });
    });
    btnStop.addEventListener('click', () => {
        runnerState.cancelar = true;
        btnStop.disabled = true;
        log('⏹️ Parada solicitada...', '#f59e0b');
    });

    btnNovo.addEventListener('click', () => {
        lastVendtefCheck = null;
        usuarioAlterouFlagsAdv = false;
        sairModoTrocaPayblu();
        inputMacVt.value = '';
        inputIdent.value = '';
        inputMat.value = '';
        inputMacPbSingle.value = '';
        mvInput.value = '';
        multiVendGrid = [];
        macCheckLine.classList.remove('show');
        pbSingleStatusEl.classList.remove('show');
        renderizarGradeMultiVend();
        definirRightView('config');
        atualizarProntidao();
        inputMacVt.focus();
        mostrarToast('Pronto para o próximo terminal!');
    });

    function abrirModal() {
        host.style.zIndex = '1000010';
        overlay.classList.add('open');
        atualizarIndicadoresOpcoes();
        if (!sincronizado) sincronizarTodosPortais(false);
        else atualizarProntidao();
        inputMacVt.focus();
    }

    function fecharModal() {
        fecharMenuOpcoes();
        opSuggestions.style.display = 'none';
        overlay.classList.remove('open');
        host.style.zIndex = '999988';
    }

    launcherBtn.addEventListener('click', abrirModal);
    btnClose.addEventListener('click', fecharModal);

    document.addEventListener('click', (e) => {
        const path = e.composedPath ? e.composedPath() : [];
        if (!path.some(el => el?.classList?.contains('vp-opts-wrap'))) fecharMenuOpcoes();
        if (!path.some(el => el?.classList?.contains('vp-op-wrap'))) opSuggestions.style.display = 'none';
    });

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'v') {
            e.preventDefault();
            if (overlay.classList.contains('open')) fecharModal();
            else abrirModal();
        } else if (e.key === 'Escape' && overlay.classList.contains('open')) {
            if (optsMenu.classList.contains('open')) fecharMenuOpcoes();
            else fecharModal();
        }
    });

    // Sincroniza bolinhas ERP · VendTEF · PayBlu com o Guardião de Sessão (quando instalado)
    const guardInit = getGuard();
    if (guardInit) {
        guardInit.onStatusChange((st) => {
            if (!st) return;
            if (st.erp === true) setPortalDot('erp', 'ok');
            else if (st.erp === false) setPortalDot('erp', 'err');
            if (st.vendtef === true) setPortalDot('vendtef', 'ok');
            else if (st.vendtef === false) setPortalDot('vendtef', 'err');
            if (st.payblu === true) setPortalDot('payblu', 'ok');
            else if (st.payblu === false) setPortalDot('payblu', 'err');
        });
    }

    // Restaura último modo salvo sem disparar rede nem sobrescrever preferências pré-sync
    const savedInit = lerStorage();
    if (savedInit.ultimoModo === 'multivend') definirModo('multivend', false);
    else atualizarIndicadoresOpcoes();
})();
