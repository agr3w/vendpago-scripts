// ==UserScript==
// @name         VendPago - Central MicroMarket
// @namespace    https://erpvending.com.br/
// @version      1.3
// @description  Central MicroMarket v1.3: Busca oficial via POST /produtos/listar/format/json (ativos e inativos com data-product-id), reativação automática via /produtos/ativar/pid/{id} + Guardião de Sessão.
// @author       Weslley Kampa
// @match        https://www.erpvending.com.br/*
// @match        https://www.portalmicromarket.com.br/*
// @match        https://agr3w.github.io/vendpago-scripts/*
// @updateURL    https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-micromarket.user.js
// @downloadURL  https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-micromarket.user.js
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      www.erpvending.com.br
// @connect      www.portalmicromarket.com.br
// ==/UserScript==

(function () {
    'use strict';

    (function registerVpInstalled() {
        try {
            const w = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            w.__VP_INSTALLED__ = w.__VP_INSTALLED__ || {};
            w.__VP_INSTALLED__['central-micromarket'] = { id: 'central-micromarket', name: 'VendPago - Central MicroMarket', version: '1.3' };
            try { w.dispatchEvent(new w.CustomEvent('vp-script-registered', { detail: { id: 'central-micromarket', version: '1.3' } })); } catch (_) {}
        } catch (_) {}
    })();
    if (window.location.hostname === 'agr3w.github.io') return;

    if (document.getElementById('vp-central-micromarket-host')) return;

    // =========================================================================
    // 1. CONFIGURAÇÃO, CONSTANTES & UTILITÁRIOS (CONFIG)
    // =========================================================================
    const CONFIG = {
        VERSION: '1.3',
        STORAGE_KEY: 'vp_central_micromarket_v10',
        ERP_ORIGIN: 'https://www.erpvending.com.br',
        MM_ORIGIN: 'https://www.portalmicromarket.com.br',
        TIMEOUT_MS: 16000,
        RETRY_BACKOFF_MS: 400,
        TID_RETRY_MS: 1500,
        DEFAULTS: {
            PLANO_PREFERIDO_TEXTO: '202601 - MICROMARKET SMART - COMODATO',
            PLANO_PREFERIDO_VALUE: '186_0',
            SERVIDOR_TEF: '51',
            VERSAO: 'mm',
            FORM_CATEGORY: '1',
            TIPO_TRAVA: '2',
            PROD_CODIGO: '4015000090711',
            PROD_NOME: 'teste - cola print',
            PROD_PRECO: '0,30',
            ESTOQUE_PRECO: '0,30',
            ESTOQUE_NOME: 'teste',
            ESTOQUE_CAPACIDADE: '1',
            ESTOQUE_DIAS: '15'
        }
    };

    const sharedParser = new DOMParser();

    const ICONS = {
        cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
        lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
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
        alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
        plus: '<line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="19" y1="12" y2="12"/>'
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

    function formatarMac(raw, upper = false) {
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

    function formatarPayloadParaLog(params) {
        if (params instanceof FormData) {
            const pares = [];
            for (const [k, v] of params.entries()) {
                pares.push(v instanceof Blob ? `${k}=<Blob ${v.size}b>` : `${k}=${v}`);
            }
            return pares.join(' & ');
        }
        const pares = [];
        for (const [k, v] of params.entries()) {
            pares.push(`${k}=${v}`);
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

    function serializarFormFiel(form, csrfFallback = '', { incluirSaveFallback = true, saveName = 'save', saveVal = 'Salvar' } = {}) {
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
                if (el.checked) params.append(name, el.value || '1');
                continue;
            }

            if (tag === 'SELECT') {
                if (el.multiple) {
                    for (const opt of Array.from(el.selectedOptions)) params.append(name, opt.value);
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

        const submitBtn = form.querySelector(`input[type="submit"][name="${saveName}"], button[type="submit"][name="${saveName}"], input[name="${saveName}"]`);
        if (submitBtn?.getAttribute('name')) {
            params.append(submitBtn.getAttribute('name'), submitBtn.getAttribute('value') || saveVal);
        } else if (incluirSaveFallback) {
            params.append(saveName, saveVal);
        }

        return params;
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
            const nota = (freq, inicio, duracao, ganho = 0.05, onda = 'sine') => {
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
    // 2. TRANSPORTE HÍBRIDO, CSRF & AUTO-SSO (ERP <-> PORTAL MICROMARKET)
    // =========================================================================
    class SessionExpiredError extends Error {
        constructor(portal) {
            super(`Sessão expirada no ${portal}.`);
            this.name = 'SessionExpiredError';
            this.portal = portal;
            this.isSessionExpired = true;
        }
    }

    const csrfTokens = { erp: '', mm: '' };
    const contextoAtivo = {
        erp: { oid: '', cid: '' },
        mm: { oid: '', cid: '' }
    };
    let ssoPromiseMm = null;
    const cacheClientesPorOid = new Map();
    const cacheRaioXPorOid = new Map(); // oid -> { produto, estoques, estoqueTeste }

    function detectarPortalPorUrl(url) {
        const u = String(url || '').toLowerCase();
        if (u.includes('portalmicromarket.com.br')) return 'mm';
        if (u.includes('erpvending.com.br')) return 'erp';
        return '';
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
        const m = texto.match(/csrfToken["']?\s*[:=]\s*["']([a-f0-9]{20,128})["']/i) ||
                  texto.match(/name=["']csrfToken["'][^>]*value=["']([a-f0-9]{20,128})["']/i) ||
                  texto.match(/value=["']([a-f0-9]{20,128})["'][^>]*name=["']csrfToken["']/i);
        return m && m[1] ? m[1] : '';
    }

    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    function getGuard() {
        try {
            const g = pageWin.__VP_SESSION__;
            return (g && g.isActive) ? g : null;
        } catch (_) {
            return null;
        }
    }

    function sincronizarCsrf(portal, token) {
        const tok = String(token || '').trim();
        if (!portal || !tok || !/^[a-f0-9]{20,128}$/i.test(tok)) return;
        csrfTokens[portal] = tok;
        const atualPortal = detectarPortalPorUrl(window.location.href);
        if (atualPortal === portal) {
            try { window.csrfToken = tok; } catch (_) {}
            try { pageWin.csrfToken = tok; } catch (_) {}
        }
        const g = getGuard();
        if (g && typeof g.syncCsrf === 'function') {
            try { g.syncCsrf(portal === 'mm' ? 'micromarket' : portal, tok); } catch (_) {}
        }
    }

    function lerCsrfDaPaginaAtual() {
        const atualPortal = detectarPortalPorUrl(window.location.href);
        if (atualPortal) {
            try {
                const tok = String(pageWin.csrfToken || window.csrfToken || '').trim();
                if (tok && /^[a-f0-9]{20,128}$/i.test(tok)) csrfTokens[atualPortal] = tok;
            } catch (_) {}
        }
        const g = getGuard();
        if (g && typeof g.getCsrf === 'function') {
            try {
                const gErp = g.getCsrf('erp');
                if (gErp) csrfTokens.erp = gErp;
                const gMm = g.getCsrf('micromarket');
                if (gMm) csrfTokens.mm = gMm;
            } catch (_) {}
        }
    }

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
                const temFormSistema = Boolean(doc.querySelector('select[name="operador"], input[name="mac_address"], input[name="mac_address_trava"], input[name="codigo"]'));
                if (!temFormSistema && (action.includes('login') || form?.querySelector('input[name="login"], input[name="email"], input[name="usuario"], #login'))) {
                    return true;
                }
            }
        }
        return false;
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

    function ehErroDuplicidade(msg) {
        const norm = normalizarTexto(msg);
        return ['JA CADASTRAD', 'JA EXISTE', 'DUPLICAD', 'EM USO', 'JA UTILIZAD', 'JA VINCULAD', 'EXISTE UM', 'REGISTRO JA', 'JA POSSUI']
            .some(p => norm.includes(p));
    }

    async function executarTransporteBruto({ method = 'GET', url, data = null, headers = {}, timeout = CONFIG.TIMEOUT_MS }) {
        let sameOrigin = false;
        try {
            sameOrigin = new URL(url).origin === window.location.origin;
        } catch (_) {}

        const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
        const cleanHeaders = { ...headers };
        if (isFormData) {
            delete cleanHeaders['Content-Type'];
            delete cleanHeaders['content-type'];
        }

        if (sameOrigin) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), timeout);
            try {
                const opts = { method, headers: cleanHeaders, credentials: 'include', redirect: 'follow', signal: ctrl.signal };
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
                method, url, data, headers: cleanHeaders, timeout, anonymous: false,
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

    // Auto-SSO single-flight ERP -> Portal MicroMarket (delega ao Guardião quando ativo)
    async function renovarSsoMicroMarket(oidPreferido = null, cidPreferido = null) {
        const oid = String(oidPreferido || contextoAtivo.mm.oid || '999');
        const cid = String(cidPreferido || contextoAtivo.mm.cid || '1');
        const g = getGuard();
        if (g && typeof g.recoverPortal === 'function') {
            setPortalDot('mm', 'loading');
            try {
                const ok = await g.recoverPortal('micromarket', oid, cid);
                setPortalDot('mm', ok ? 'ok' : 'err');
                if (ok) logDebug(() => `Guardião renovou SSO no Portal MicroMarket (Op #${oid}).`);
                return Boolean(ok);
            } catch (_) {
                setPortalDot('mm', 'err');
                return false;
            }
        }

        if (ssoPromiseMm) return ssoPromiseMm;

        ssoPromiseMm = (async () => {
            setPortalDot('mm', 'loading');

            let ssoUrl = '';

            // 1. Tenta rota oficial JSON redirectResumoTerminaisSystem
            for (const sis of ['micromarket', 'mm']) {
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
                    if (j?.url && j.url.includes('portalmicromarket')) {
                        ssoUrl = j.url;
                        break;
                    }
                } catch (_) {}
            }

            // 2. Fallback: lê link fresco #navbarMicroMarket ou /token/ do HTML do ERP
            if (!ssoUrl) {
                const resErp = await executarTransporteBruto({
                    method: 'GET',
                    url: `${CONFIG.ERP_ORIGIN}/henger/terminais`,
                    timeout: 12000
                });
                if (respostaEhTelaLogin(resErp)) {
                    setPortalDot('erp', 'err');
                    return false;
                }
                if (resErp.status === 200 && resErp.responseText) {
                    const doc = sharedParser.parseFromString(resErp.responseText, 'text/html');
                    const navLink = doc.querySelector('#navbarMicroMarket, a[href*="portalmicromarket.com.br/token/"]');
                    const href = navLink?.getAttribute('href') || '';
                    if (href && href.includes('portalmicromarket')) {
                        ssoUrl = href;
                    }
                }
            }

            // 3. Fallback extremo: link #navbarMicroMarket na página atual se estamos no ERP
            if (!ssoUrl && window.location.origin.includes('erpvending.com.br')) {
                const domNav = document.querySelector('#navbarMicroMarket, a[href*="portalmicromarket.com.br/token/"]');
                if (domNav?.href) ssoUrl = domNav.href;
            }

            if (!ssoUrl) {
                setPortalDot('mm', 'err');
                return false;
            }

            await executarTransporteBruto({ method: 'GET', url: ssoUrl, timeout: 15000 });
            const resCheck = await executarTransporteBruto({
                method: 'GET',
                url: `${CONFIG.MM_ORIGIN}/dd-operadores-clientes/getSelecionado/format/json/`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 9000
            });
            const ok = resCheck.status === 200 && !respostaEhTelaLogin(resCheck) && !resCheck.error && resCheck.responseText.trim().startsWith('{');
            setPortalDot('mm', ok ? 'ok' : 'err');
            if (ok) logDebug(() => `Auto-SSO renovou sessão no Portal MicroMarket (Op #${oid}).`);
            return ok;
        })();

        try {
            return await ssoPromiseMm;
        } finally {
            ssoPromiseMm = null;
        }
    }

    async function requestHttp({ method = 'GET', url, data = null, headers = {}, timeout = CONFIG.TIMEOUT_MS, autoRetry = true }) {
        lerCsrfDaPaginaAtual();
        const portal = detectarPortalPorUrl(url);
        let res = await executarTransporteBruto({ method, url, data, headers, timeout });
        if (!autoRetry) return res;

        // Auto-relogin transparente do ERP via Guardião se cair em login/401/403
        if (portal === 'erp' && (respostaEhTelaLogin(res) || res.status === 401 || res.status === 403)) {
            const g = getGuard();
            if (g && typeof g.recoverErp === 'function') {
                logDebug(() => `ERP retornou login/HTTP ${res.status} em ${url}. Acionando Guardião (recoverErp)...`);
                const relogOk = await g.recoverErp().catch(() => false);
                if (relogOk) {
                    setPortalDot('erp', 'ok');
                    lerCsrfDaPaginaAtual();
                    let newData = data;
                    const newHeaders = { ...headers };
                    const tok = csrfTokens.erp;
                    if (tok) {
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

        // Auto-SSO transparente para Portal MicroMarket se cair em login/401/403
        if (portal === 'mm' && (respostaEhTelaLogin(res) || res.status === 401 || res.status === 403)) {
            logDebug(() => `MicroMarket retornou login/HTTP ${res.status} em ${url}. Acionando Auto-SSO...`);
            const ssoOk = await renovarSsoMicroMarket();
            if (ssoOk) {
                lerCsrfDaPaginaAtual();
                let newData = data;
                const newHeaders = { ...headers };
                const tok = csrfTokens.mm;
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

    // =========================================================================
    // 3. ERP API (ETAPAS 1, 2 E 3 — MicroMarket, Trava, Categoria & Produto)
    // =========================================================================
    const ERP_API = {
        async obterContextoAtual() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.ERP_ORIGIN}/dd-operadores-clientes/getSelecionado/format/json/`,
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
                    if (oid) contextoAtivo.erp.oid = oid;
                    if (cid) contextoAtivo.erp.cid = cid;
                } catch (_) {}
            }
            return { ok, login, oid: contextoAtivo.erp.oid, cid: contextoAtivo.erp.cid };
        },

        async garantirOperadorContexto(oidAlvo, cidAlvo = null) {
            const oidStr = String(oidAlvo || '').trim();
            if (!oidStr) return true;
            if (contextoAtivo.erp.oid === oidStr && (!cidAlvo || contextoAtivo.erp.cid === String(cidAlvo))) {
                return true;
            }
            const resOp = await requestHttp({
                method: 'GET',
                url: `${CONFIG.ERP_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 9000
            });
            if (respostaEhTelaLogin(resOp)) throw new SessionExpiredError('ERP');
            if (resOp.status === 200 && !resOp.error) {
                contextoAtivo.erp.oid = oidStr;
            }
            if (cidAlvo) {
                const resCli = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.ERP_ORIGIN}/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(String(cidAlvo))}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 8000
                });
                if (resCli.status === 200 && !resCli.error) {
                    contextoAtivo.erp.cid = String(cidAlvo);
                }
            }
            logDebug(() => `Contexto ERP ajustado para Op #${oidStr}${cidAlvo ? ` · Cli #${cidAlvo}` : ''}`);
            return true;
        },

        async carregarClientesOperador(oid) {
            const oidStr = String(oid || '').trim();
            if (!oidStr) return { clientes: [], clienteAtivo: '' };
            if (cacheClientesPorOid.has(oidStr)) return cacheClientesPorOid.get(oidStr);

            const urls = [
                `${CONFIG.ERP_ORIGIN}/dd-operadores-clientes/carregarClientes/format/json/operador/${encodeURIComponent(oidStr)}`,
                `${CONFIG.ERP_ORIGIN}/dd-operadores-clientes/carregarClientes/format/json/oid/${encodeURIComponent(oidStr)}`
            ];

            let clientes = [];
            let clienteAtivo = '';
            for (const url of urls) {
                const res = await requestHttp({
                    method: 'GET',
                    url,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 9000
                });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
                if (res.status !== 200 || !res.responseText) continue;
                try {
                    const j = JSON.parse(res.responseText);
                    const raw = j?.clientes || (Array.isArray(j) ? j : []);
                    if (Array.isArray(raw) && raw.length > 0) {
                        clientes = raw.map(c => ({
                            cid: String(c?.cid ?? c?.idcliente ?? c?.id_cliente ?? c?.id ?? '').trim(),
                            nome: String(c?.nome ?? c?.cliente ?? c?.razao_social ?? c?.label ?? '').trim()
                        })).filter(c => c.cid !== '');
                        if (j?.clienteativo != null) clienteAtivo = String(j.clienteativo);
                        break;
                    }
                } catch (_) {}
            }

            const out = { clientes, clienteAtivo };
            if (clientes.length > 0) cacheClientesPorOid.set(oidStr, out);
            return out;
        },

        async carregarFormAddMicroMarket() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.ERP_ORIGIN}/henger/add-terminal-micromarket`,
                timeout: 15000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
            if (res.error) throw new Error(`[ERP] ${res.error}`);
            if (res.status !== 200) throw new Error(`[ERP] HTTP ${res.status} em /henger/add-terminal-micromarket`);
            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            return { doc, html: res.responseText };
        },

        async carregarFormAddAccessory() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.ERP_ORIGIN}/accessory/add`,
                timeout: 12000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
            if (res.error || res.status !== 200) return { doc: null, html: '' };
            return { doc: sharedParser.parseFromString(res.responseText, 'text/html'), html: res.responseText };
        },

        async consultarTerminalPorMac(mac) {
            const macLow = formatarMac(mac, false);
            const macUpper = macLow.toUpperCase();

            const buscar = async (macBusca) => {
                const params = new URLSearchParams({
                    pagina: '1', limit: '50',
                    mac_address: macBusca,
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
                for (const tr of rows) {
                    if (!tr.textContent.toLowerCase().includes(macLow)) continue;
                    const tds = tr.querySelectorAll('td');
                    const opTitle = tr.querySelector('.vendpago-table-title')?.textContent?.trim() || '';
                    const opSub = tr.querySelector('.vendpago-table-subtitle')?.textContent?.trim() || '';
                    const mOid = opSub.match(/#(\d+)/);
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
                        plano: tds[3]?.textContent?.trim() || '',
                        sistema: tds[5]?.textContent?.trim() || '',
                        status: tds[6]?.textContent?.replace(/\s+/g, ' ').trim() || '',
                        editUrl
                    };
                }
                return { encontrado: false };
            };

            const r1 = await buscar(macLow);
            if (r1.encontrado) return r1;
            return buscar(macUpper);
        },

        // ETAPA 1 — Cadastrar MicroMarket no ERP
        async cadastrarMicroMarket(macLower, cfg) {
            const { doc, html } = await this.carregarFormAddMicroMarket();
            const form = doc.querySelector('input[name="mac_address"]')?.closest('form') ||
                         doc.querySelector('select[name="operador"]')?.closest('form') ||
                         doc.querySelector('form');
            if (!form) throw new Error('[ERP] Formulário de /henger/add-terminal-micromarket não encontrado.');

            setCampoNoForm(form, 'cliente_ant', '');
            setCampoNoForm(form, 'mac_address', formatarMac(macLower, false));
            setCampoNoForm(form, 'operador', String(cfg.operador));
            setCampoNoForm(form, 'cliente', String(cfg.cliente || ''));
            setCampoNoForm(form, 'tipo', String(cfg.plano));
            setCampoNoForm(form, 'servidor_tef', String(cfg.servidorTef || CONFIG.DEFAULTS.SERVIDOR_TEF));
            setCampoNoForm(form, 'versao', String(cfg.versao || CONFIG.DEFAULTS.VERSAO));
            setCampoNoForm(form, 'bridge_port', String(cfg.bridgePort || ''));
            setCampoNoForm(form, 'data_despache', String(cfg.dataDespache || ''));
            setCampoNoForm(form, 'form_category', String(cfg.formCategory || CONFIG.DEFAULTS.FORM_CATEGORY));
            setCampoNoForm(form, 'escolher_adquirente', Boolean(cfg.escolherAdquirente));
            setCampoNoForm(form, 'observacoes', String(cfg.observacoes || ''));

            const csrf = csrfTokens.erp || extrairCsrfDeTexto(html);
            const params = serializarFormFiel(form, csrf, { incluirSaveFallback: false });

            logDebug(() => `POST /henger/add-terminal-micromarket | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/henger/add-terminal-micromarket`,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 16000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) throw new Error(`[ERP POST MicroMarket] ${postRes.error}`);

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionou = pathFinal.includes('/henger/terminais') || Boolean(postDoc.querySelector('#pesquisaTerminais'));
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;

            if ((redirecionou && erros.length === 0) || alertOk) {
                return { status: 'created' };
            }

            const msg = erros.join(' | ');
            if (ehErroDuplicidade(msg)) return { status: 'exists', detalhe: msg };

            log(`[DIAGNÓSTICO POST /henger/add-terminal-micromarket] HTTP ${postRes.status} · URL: ${postRes.finalUrl}`, '#f59e0b');
            if (msg) log(`[ERROS DOM] ${msg}`, '#ef4444');
            log(`[PAYLOAD] ${formatarPayloadParaLog(params)}`, '#94a3b8');
            throw new Error(msg || `ERP recusou cadastro do MicroMarket (HTTP ${postRes.status})`);
        },

        // ETAPA 2 — Consultar & Cadastrar Trava no ERP (/accessory & /accessory/add)
        async consultarTravaPorMac(macTrava) {
            const macLow = formatarMac(macTrava, false);
            if (!ehMacValido(macLow)) return { encontrado: false };

            const tentarBusca = async (url, method = 'GET', data = null) => {
                const res = await requestHttp({
                    method, url, data,
                    headers: data ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {},
                    timeout: 12000
                });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
                if (res.error || res.status !== 200) return { encontrado: false };

                const doc = sharedParser.parseFromString(res.responseText, 'text/html');
                const rows = Array.from(doc.querySelectorAll('table tbody tr'));
                for (const tr of rows) {
                    const txt = tr.textContent.replace(/\s+/g, ' ').trim();
                    if (!txt.toLowerCase().includes(macLow)) continue;
                    const opSub = tr.querySelector('.vendpago-table-subtitle')?.textContent || '';
                    const mOid = opSub.match(/#(\d+)/) || txt.match(/#(\d{2,6})/);
                    const tds = Array.from(tr.querySelectorAll('td')).map(td => td.textContent.replace(/\s+/g, ' ').trim());
                    let oid = mOid ? mOid[1] : '';
                    let operadorNome = tr.querySelector('.vendpago-table-title')?.textContent?.trim() || '';
                    // Fallback: tenta casar nome de operador da lista carregada nas células
                    if (!oid && listaOperadores.length > 0) {
                        for (const cell of tds) {
                            const cNorm = normalizarTexto(cell);
                            const op = listaOperadores.find(o => cNorm === normalizarTexto(o.nome) || cNorm === o.oid);
                            if (op) { oid = op.oid; operadorNome = op.nome; break; }
                        }
                    }
                    return {
                        encontrado: true,
                        oid: String(oid || ''),
                        operadorNome: operadorNome || (oid ? `Operador #${oid}` : ''),
                        rawText: txt,
                        url: `${CONFIG.ERP_ORIGIN}/accessory`
                    };
                }
                return { encontrado: false };
            };

            const rGet = await tentarBusca(`${CONFIG.ERP_ORIGIN}/accessory`);
            if (rGet.encontrado) return rGet;
            // Tenta busca filtrada por query/POST caso a listagem seja paginada
            const rQuery = await tentarBusca(`${CONFIG.ERP_ORIGIN}/accessory?mac_address=${encodeURIComponent(macLow)}`);
            if (rQuery.encontrado) return rQuery;
            return { encontrado: false };
        },

        async cadastrarTrava(macTrava, oid, tipoTrava = CONFIG.DEFAULTS.TIPO_TRAVA) {
            const macLow = formatarMac(macTrava, false);
            const params = new URLSearchParams();
            params.append('type_accessory', String(tipoTrava || CONFIG.DEFAULTS.TIPO_TRAVA));
            params.append('mac_address', macLow);
            params.append('operador', String(oid));
            params.append('salvar', 'Salvar');

            logDebug(() => `POST /accessory/add | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/accessory/add`,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 14000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) throw new Error(`[ERP POST Trava] ${postRes.error}`);

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionou = (pathFinal === '/accessory' || pathFinal === '/accessory/' || pathFinal.includes('/accessory/index')) && !pathFinal.includes('/accessory/add');
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;

            if ((redirecionou && erros.length === 0) || alertOk) {
                return { status: 'created' };
            }

            const msg = erros.join(' | ');
            if (ehErroDuplicidade(msg)) {
                return { status: 'duplicate', detalhe: msg };
            }

            log(`[DIAGNÓSTICO POST /accessory/add] HTTP ${postRes.status} · URL: ${postRes.finalUrl}`, '#f59e0b');
            if (msg) log(`[ERROS DOM] ${msg}`, '#ef4444');
            log(`[PAYLOAD] ${formatarPayloadParaLog(params)}`, '#94a3b8');
            throw new Error(msg || `ERP recusou cadastro da trava (HTTP ${postRes.status})`);
        },

        // ETAPA 3 — Consultar Produto (via POST /produtos/listar/format/json), Reativar Inativo, Garantir Categoria & Cadastrar Produto
        async consultarProdutoNoOperador(oid, codigoAlvo, nomeAlvo) {
            await this.garantirOperadorContexto(oid);
            const codNorm = String(codigoAlvo || '').trim().toLowerCase();
            const nomeNorm = normalizarTexto(nomeAlvo || '');

            const extrairDeHtmlLinhas = (htmlBruto) => {
                if (!htmlBruto || !htmlBruto.trim()) return { encontrado: false };
                // Envolve em <table><tbody> porque DOMParser descarta <tr> solto fora de <table>
                const wrapped = /<table\b/i.test(htmlBruto) ? htmlBruto : `<table><tbody>${htmlBruto}</tbody></table>`;
                const doc = sharedParser.parseFromString(wrapped, 'text/html');
                const rows = Array.from(doc.querySelectorAll('tbody tr, tr[data-product-id]'));
                let matchParcial = null;

                for (const tr of rows) {
                    const txt = tr.textContent.replace(/\s+/g, ' ').trim();
                    if (!txt || /nenhum registro|sem registros|nenhum produto/i.test(txt)) continue;

                    const codCel = (tr.querySelector('.pc-product-code')?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
                    const nomeCelEl = tr.querySelector('.product-name-trunc');
                    const nomeCel = (nomeCelEl?.getAttribute('title') || nomeCelEl?.textContent || '').replace(/\s+/g, ' ').trim();

                    const bateCod = Boolean(codNorm && (codCel === codNorm || txt.toLowerCase().includes(codNorm)));
                    const bateNome = Boolean(nomeNorm && (normalizarTexto(nomeCel) === nomeNorm || normalizarTexto(txt).includes(nomeNorm)));
                    if (!bateCod && !bateNome) continue;

                    const attrPid = (tr.getAttribute('data-product-id') || tr.querySelector('[data-pid]')?.getAttribute('data-pid') || '').trim();
                    const linkPid = tr.querySelector('a[href*="/produtos/edit/pid/"], a[href*="/produtos/ativar/pid/"], a[href*="/produtos/inativar/pid/"], a[href*="/pid/"]');
                    const hrefPid = linkPid?.getAttribute('href') || '';
                    const mPid = hrefPid.match(/\/pid\/(\d+)/i) || tr.innerHTML.match(/\/pid\/(\d+)/i);
                    const productId = attrPid || (mPid ? mPid[1] : '');

                    // Atenção: nunca usar href*="ativar" pois casa com "/produtos/inativar/"!
                    const linkAtivar = tr.querySelector('a[href*="/produtos/ativar/"]');
                    const linkInativar = tr.querySelector('a[href*="/produtos/inativar/"]');
                    let ativarUrl = linkAtivar?.getAttribute('href') || '';
                    if (ativarUrl) {
                        try { ativarUrl = new URL(ativarUrl, CONFIG.ERP_ORIGIN).href; } catch (_) {}
                    }

                    const badgesTexto = Array.from(tr.querySelectorAll('.vendpago-status-badge, .badge, .label'))
                        .map(b => b.textContent.replace(/\s+/g, ' ').trim());
                    const temBadgeInativo = badgesTexto.some(t => /^inativ/i.test(t));
                    const temBadgeAtivo = badgesTexto.some(t => /^ativ/i.test(t));
                    const isActive = linkAtivar
                        ? false
                        : (temBadgeInativo ? false : (Boolean(linkInativar) || temBadgeAtivo || !/\binativo\b/i.test(txt)));

                    const item = {
                        encontrado: true,
                        productId,
                        isActive,
                        ativarUrl,
                        nomeEncontrado: nomeCel,
                        codigoEncontrado: codCel,
                        rawText: txt
                    };

                    if (bateCod) return item;
                    if (!matchParcial) matchParcial = item;
                }
                return matchParcial || { encontrado: false };
            };

            const consultarViaApiListar = async ({ codigo = '', nome = '', busca = '' }) => {
                const params = new URLSearchParams();
                params.set('codigo', codigo);
                params.set('nome', nome);
                params.set('preco_custo_de', '');
                params.set('preco_custo_ate', '');
                params.set('composto', '');
                params.set('categoria', '');
                params.set('fornecedor', '');
                params.set('situacao', '');
                params.set('page', '1');
                params.set('length', '20');
                params.set('sortColumn', '0');
                params.set('sortDirection', 'asc');
                params.set('busca', busca);

                const res = await requestHttp({
                    method: 'POST',
                    url: `${CONFIG.ERP_ORIGIN}/produtos/listar/format/json`,
                    data: params.toString(),
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                        'X-Requested-With': 'XMLHttpRequest',
                        'Accept': 'application/json, text/javascript, */*; q=0.01'
                    },
                    timeout: 14000
                });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
                if (res.error || res.status !== 200) {
                    logDebug(() => `POST /produtos/listar/format/json falhou (HTTP ${res.status || 0}: ${res.error || 'erro'})`);
                    return { encontrado: false };
                }

                const raw = (res.responseText || '').trim();
                if (raw.startsWith('{')) {
                    try {
                        const j = JSON.parse(raw);
                        logDebug(() => `POST /produtos/listar/format/json (cod="${codigo}" nome="${nome}") -> filtered=${j?.filtered ?? '?'} total=${j?.total ?? '?'}`);
                        if (j?.html) return extrairDeHtmlLinhas(j.html);
                    } catch (_) {}
                }
                return extrairDeHtmlLinhas(raw);
            };

            // 1. Busca exata por código via endpoint AJAX oficial (retorna ativos e inativos)
            if (codNorm) {
                const porCod = await consultarViaApiListar({ codigo: String(codigoAlvo).trim() });
                if (porCod.encontrado) return porCod;
            }

            // 2. Fallback por nome via endpoint AJAX oficial
            if (nomeNorm) {
                const porNome = await consultarViaApiListar({ nome: String(nomeAlvo).trim() });
                if (porNome.encontrado) return porNome;
            }

            // 3. Fallback por busca livre
            if (codNorm || nomeNorm) {
                const porBusca = await consultarViaApiListar({ busca: String(codigoAlvo || nomeAlvo).trim() });
                if (porBusca.encontrado) return porBusca;
            }

            return { encontrado: false };
        },

        async reativarProduto(oid, productId, ativarUrl = '') {
            await this.garantirOperadorContexto(oid);
            const pidStr = String(productId || '').trim();
            if (!pidStr) throw new Error('ID do produto (pid) ausente para reativação.');

            const urlAlvo = ativarUrl
                ? (ativarUrl.startsWith('http') ? ativarUrl : new URL(ativarUrl, CONFIG.ERP_ORIGIN).href)
                : `${CONFIG.ERP_ORIGIN}/produtos/ativar/pid/${encodeURIComponent(pidStr)}`;

            // 1. Carrega o formulário real de /produtos/ativar/pid/{pid}
            const getRes = await requestHttp({ method: 'GET', url: urlAlvo, timeout: 14000 });
            if (respostaEhTelaLogin(getRes)) throw new SessionExpiredError('ERP');
            if (getRes.error || getRes.status !== 200) {
                throw new Error(`[ERP] Falha ao abrir tela de reativação do produto #${pidStr} (HTTP ${getRes.status || 0})`);
            }

            const doc = sharedParser.parseFromString(getRes.responseText, 'text/html');
            const form = doc.querySelector('form input[name="pid"], form input[name="codigo"]')?.closest('form') || doc.querySelector('form');
            if (!form) throw new Error(`Formulário de reativação não encontrado em ${urlAlvo}.`);

            // 2. Serializa fielmente em multipart/form-data (validado em Ativar produto.har)
            const fd = new FormData();
            let nomeReal = '';
            let temPid = false;
            let temImagem = false;

            for (const el of Array.from(form.elements)) {
                const name = el.name;
                if (!name || el.disabled) continue;
                const tag = el.tagName.toUpperCase();
                const type = (el.type || '').toLowerCase();

                if (type === 'submit' || type === 'button' || type === 'reset' || type === 'image') continue;
                if (type === 'file') {
                    fd.append(name, new Blob([], { type: 'application/octet-stream' }), '');
                    if (name === 'imagem_produto') temImagem = true;
                    continue;
                }
                if ((type === 'checkbox' || type === 'radio') && !el.checked) continue;

                if (tag === 'SELECT' && el.multiple) {
                    Array.from(el.selectedOptions).forEach(opt => fd.append(name, opt.value));
                    continue;
                }

                const val = el.value ?? '';
                if (name === 'pid') {
                    fd.append('pid', val || pidStr);
                    temPid = true;
                } else {
                    if (name === 'nome' && val) nomeReal = val.trim();
                    fd.append(name, val);
                }
            }

            if (!temPid) fd.append('pid', pidStr);
            if (!temImagem) fd.append('imagem_produto', new Blob([], { type: 'application/octet-stream' }), '');

            const submitBtn = form.querySelector('input[type="submit"][name="ativar"], button[type="submit"][name="ativar"], input[type="submit"], button[type="submit"]');
            fd.append(submitBtn?.name || 'ativar', submitBtn?.value || 'Ativar');

            const actionAttr = form.getAttribute('action');
            const postUrl = actionAttr ? new URL(actionAttr, urlAlvo).href : urlAlvo;

            logDebug(() => `POST ${postUrl} (multipart reativar) | ${formatarPayloadParaLog(fd)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: postUrl,
                data: fd,
                timeout: 18000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) throw new Error(`[ERP POST Reativar Produto] ${postRes.error}`);

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const ok = (pathFinal.includes('/produtos') && !pathFinal.includes('/ativar') && erros.length === 0) ||
                       (Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0);

            if (!ok && erros.length > 0) {
                log(`[DIAGNÓSTICO POST /produtos/ativar] HTTP ${postRes.status} · URL: ${postRes.finalUrl}`, '#f59e0b');
                log(`[ERROS DOM] ${erros.join(' | ')}`, '#ef4444');
                throw new Error(`ERP recusou reativação do produto #${pidStr}: ${erros.join(' | ')}`);
            }

            return { ok: true, productId: pidStr, nomeReal };
        },

        async garantirCategoriaProduto(oid) {
            await this.garantirOperadorContexto(oid);
            const lerPrimeiraCategoria = async () => {
                const res = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.ERP_ORIGIN}/produtos/add`,
                    timeout: 12000
                });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('ERP');
                if (res.error || res.status !== 200) throw new Error(`[ERP] HTTP ${res.status} ao abrir /produtos/add`);
                const doc = sharedParser.parseFromString(res.responseText, 'text/html');
                const selCat = doc.querySelector('select[name="categoria"]');
                if (!selCat) return '';
                for (const opt of selCat.options) {
                    const v = String(opt.value || '').trim();
                    if (v !== '' && v !== '0') return v;
                }
                return '';
            };

            let catId = await lerPrimeiraCategoria();
            if (catId) return { categoriaId: catId, criada: false };

            // Nenhuma categoria disponível: cria categoria "teste" automaticamente
            log('   ↳ Nenhuma categoria encontrada no operador. Criando categoria "teste"...', '#f59e0b');
            const pCat = new URLSearchParams();
            pCat.append('cpid', '');
            pCat.append('nome', 'teste');
            pCat.append('descricao', '');
            pCat.append('save', 'Salvar');

            const postCat = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/categoria-produto/add`,
                data: pCat.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 12000
            });
            if (respostaEhTelaLogin(postCat)) throw new SessionExpiredError('ERP');
            if (postCat.error) throw new Error(`[ERP Categoria] ${postCat.error}`);

            catId = await lerPrimeiraCategoria();
            if (!catId) throw new Error('Categoria "teste" não apareceu em /produtos/add após criação.');
            return { categoriaId: catId, criada: true };
        },

        async cadastrarProdutoTeste(oid, { codigo, nome, preco, mostrarMenu }) {
            await this.garantirOperadorContexto(oid);
            const { categoriaId, criada } = await this.garantirCategoriaProduto(oid);

            // OBRIGATÓRIO: multipart/form-data via FormData (validado em Cadastro_Produto.har)
            const fd = new FormData();
            fd.append('pid', '');
            fd.append('codigo', codigo);
            fd.append('nome', nome);
            fd.append('categoria', String(categoriaId));
            fd.append('alcoholic', 'f');
            fd.append('preco', preco);
            fd.append('descricao', '');
            fd.append('mostrar_menu', '0');
            if (mostrarMenu) fd.append('mostrar_menu', '1');
            fd.append('CFOP', '');
            fd.append('cProd', '');
            fd.append('xProd', '');
            fd.append('valor_venda', '');
            fd.append('NCM', '');
            fd.append('CEST', '');
            fd.append('EXTIPI', '');
            fd.append('cEAN', codigo);
            fd.append('cEANTrib', codigo);
            fd.append('cBenef', '');
            fd.append('principal', '1');
            fd.append('quantidade_unitaria', '1');
            fd.append('valor', '0');
            fd.append('imagem_recortada', '');
            fd.append('remover_imagem', '0');
            fd.append('MAX_FILE_SIZE', '8388608');
            fd.append('imagem_produto', new Blob([], { type: 'application/octet-stream' }), '');

            logDebug(() => `POST /produtos/add (multipart) | ${formatarPayloadParaLog(fd)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.ERP_ORIGIN}/produtos/add`,
                data: fd,
                timeout: 18000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('ERP');
            if (postRes.error) throw new Error(`[ERP POST Produto] ${postRes.error}`);

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const ok = (pathFinal.includes('/produtos') && !pathFinal.includes('/produtos/add') && erros.length === 0) ||
                       (Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0);

            if (!ok && erros.length > 0 && !ehErroDuplicidade(erros.join(' '))) {
                log(`[DIAGNÓSTICO POST /produtos/add] HTTP ${postRes.status} · URL: ${postRes.finalUrl}`, '#f59e0b');
                log(`[ERROS DOM] ${erros.join(' | ')}`, '#ef4444');
                throw new Error(erros.join(' | '));
            }

            // Captura o productId numérico recém-criado (ou existente inativo, reativando automaticamente)
            const consulta = await this.consultarProdutoNoOperador(oid, codigo, nome);
            if (!consulta.encontrado || !consulta.productId) {
                throw new Error(`Produto "${nome}" enviado, mas ID interno (pid) não localizado em /produtos.`);
            }
            let reativado = false;
            if (!consulta.isActive) {
                await this.reativarProduto(oid, consulta.productId, consulta.ativarUrl);
                reativado = true;
            }
            return { productId: consulta.productId, categoriaCriada: criada, reativado, nomeReal: consulta.nomeEncontrado || nome };
        }
    };

    // =========================================================================
    // 4. PORTAL MICROMARKET API (ETAPAS 4, 5 E 6 — Estoques & Terminal Edit)
    // =========================================================================
    const MM_API = {
        async verificarSessao() {
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.MM_ORIGIN}/dd-operadores-clientes/getSelecionado/format/json/`,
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
                    if (oid) contextoAtivo.mm.oid = oid;
                    if (cid) contextoAtivo.mm.cid = cid;
                    if (j?.csrfToken) sincronizarCsrf('mm', j.csrfToken);
                } catch (_) {}
            }
            return { ok, login, error: res.error };
        },

        async garantirContexto(oidAlvo, cidAlvo = null) {
            const oidStr = String(oidAlvo || '').trim();
            if (!oidStr) throw new Error('Operador não selecionado.');

            const st = await this.verificarSessao();
            if (!st.ok) {
                const ssoOk = await renovarSsoMicroMarket(oidStr, cidAlvo || '1');
                if (!ssoOk) throw new SessionExpiredError('Portal MicroMarket');
            }

            if (contextoAtivo.mm.oid !== oidStr) {
                const resOp = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.MM_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 9000
                });
                if (respostaEhTelaLogin(resOp)) throw new SessionExpiredError('Portal MicroMarket');
                if (resOp.status === 200 && !resOp.error) {
                    contextoAtivo.mm.oid = oidStr;
                } else {
                    const ssoRetry = await renovarSsoMicroMarket(oidStr, cidAlvo || '1');
                    if (!ssoRetry) throw new SessionExpiredError('Portal MicroMarket');
                    await requestHttp({
                        method: 'GET',
                        url: `${CONFIG.MM_ORIGIN}/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                        headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                        timeout: 9000
                    });
                    contextoAtivo.mm.oid = oidStr;
                }
            }

            if (cidAlvo && contextoAtivo.mm.cid !== String(cidAlvo)) {
                const resCli = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.MM_ORIGIN}/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(String(cidAlvo))}`,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 8000
                });
                if (resCli.status === 200 && !resCli.error) contextoAtivo.mm.cid = String(cidAlvo);
            }

            setPortalDot('mm', 'ok');
            return true;
        },

        async garantirCsrfToken() {
            if (csrfTokens.mm) return csrfTokens.mm;
            await this.verificarSessao();
            if (csrfTokens.mm) return csrfTokens.mm;
            const res = await requestHttp({ method: 'GET', url: `${CONFIG.MM_ORIGIN}/mascaras`, timeout: 12000 });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal MicroMarket');
            const tok = extrairCsrfDeTexto(res.responseText);
            if (tok) sincronizarCsrf('mm', tok);
            return csrfTokens.mm;
        },

        // ETAPA 4 — Listar e Criar Estoques (/mascaras & /mascaras/add)
        async listarEstoques(oid) {
            await this.garantirContexto(oid);
            const res = await requestHttp({
                method: 'GET',
                url: `${CONFIG.MM_ORIGIN}/mascaras`,
                timeout: 14000
            });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal MicroMarket');
            if (res.error || res.status !== 200) throw new Error(`[MicroMarket] HTTP ${res.status || 0} em /mascaras`);

            const tok = extrairCsrfDeTexto(res.responseText);
            if (tok) sincronizarCsrf('mm', tok);

            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            const estoques = [];
            const seenMid = new Set();

            // 1. Procura linhas de tabela ou cards em /mascaras
            const rows = Array.from(doc.querySelectorAll('table tbody tr, .mascara-item, .card[data-mid], [data-mid]'));
            for (const row of rows) {
                const htmlRow = row.innerHTML || '';
                const mMid = row.getAttribute('data-mid') ||
                             (htmlRow.match(/\/mid\/(\d+)/i)?.[1]) ||
                             (htmlRow.match(/mid[="':\s]+(\d+)/i)?.[1]);
                if (!mMid || seenMid.has(String(mMid))) continue;

                const tds = row.querySelectorAll('td');
                let nome = row.querySelector('.vendpago-table-title, .mascara-nome, h4, h5, strong')?.textContent?.trim() ||
                           tds[0]?.textContent?.replace(/\s+/g, ' ').trim() || '';
                if (!nome && tds[1]) nome = tds[1].textContent.replace(/\s+/g, ' ').trim();
                const rowTxt = row.textContent.replace(/\s+/g, ' ').trim();
                const isInactive = /\binativ[oa]\b/i.test(rowTxt) || Boolean(row.querySelector('a[href*="ativar"], a[href*="reativar"]'));

                seenMid.add(String(mMid));
                estoques.push({
                    mid: String(mMid),
                    nome: nome || `Estoque #${mMid}`,
                    isActive: !isInactive,
                    rawText: rowTxt
                });
            }

            // 2. Fallback: links diretos /mascaras/.../mid/(\d+)
            if (estoques.length === 0) {
                doc.querySelectorAll('a[href*="/mid/"]').forEach(a => {
                    const m = a.getAttribute('href')?.match(/\/mid\/(\d+)/i);
                    if (!m || seenMid.has(m[1])) return;
                    const tr = a.closest('tr') || a.parentElement;
                    const nome = tr?.querySelector('td')?.textContent?.trim() || a.textContent.trim() || `Estoque #${m[1]}`;
                    seenMid.add(m[1]);
                    estoques.push({ mid: m[1], nome, isActive: true, rawText: tr?.textContent || nome });
                });
            }

            return { estoques, html: res.responseText, doc };
        },

        async criarEstoque(oid, nomeEstoque, descricao = '') {
            await this.garantirContexto(oid);
            const csrf = await this.garantirCsrfToken();

            const params = new URLSearchParams();
            params.append('nome', nomeEstoque);
            params.append('descricao', descricao);

            logDebug(() => `POST /mascaras/add | X-CSRF-Token=${csrf ? 'OK' : 'VAZIO'} | ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.MM_ORIGIN}/mascaras/add`,
                data: params.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-CSRF-Token': csrf,
                    'X-Requested-With': 'XMLHttpRequest'
                },
                timeout: 14000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal MicroMarket');
            if (postRes.error) throw new Error(`[MicroMarket POST Estoque] ${postRes.error}`);
            if (postRes.status >= 400) throw new Error(`[MicroMarket] HTTP ${postRes.status} ao criar estoque "${nomeEstoque}"`);

            // Recarrega /mascaras para capturar o mid numérico recém-criado
            const { estoques } = await this.listarEstoques(oid);
            const alvoNorm = normalizarTexto(nomeEstoque);
            const criado = estoques.find(e => normalizarTexto(e.nome) === alvoNorm && e.isActive) ||
                           estoques.find(e => normalizarTexto(e.nome).includes(alvoNorm) && e.isActive);
            if (!criado) throw new Error(`Estoque "${nomeEstoque}" enviado, mas mid não encontrado em /mascaras.`);
            return criado;
        },

        // ETAPA 5 — Checar e Adicionar Produto no Estoque (/mascaras/addProduto/mid/{mid})
        async verificarProdutoNoEstoque(oid, mid, codigoAlvo, nomeAlvo) {
            await this.garantirContexto(oid);
            const codLow = String(codigoAlvo || '').trim().toLowerCase();
            const nomeNorm = normalizarTexto(nomeAlvo || '');

            const rotas = [
                `${CONFIG.MM_ORIGIN}/mascaras/edit/mid/${encodeURIComponent(mid)}`,
                `${CONFIG.MM_ORIGIN}/mascaras/produtos/mid/${encodeURIComponent(mid)}`,
                `${CONFIG.MM_ORIGIN}/mascaras/listarProdutos/mid/${encodeURIComponent(mid)}`
            ];

            for (const url of rotas) {
                const res = await requestHttp({ method: 'GET', url, timeout: 10000 });
                if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal MicroMarket');
                if (res.status !== 200 || !res.responseText) continue;
                const txt = res.responseText;
                if ((codLow && txt.toLowerCase().includes(codLow)) || (nomeNorm && normalizarTexto(txt).includes(nomeNorm))) {
                    // Verifica se aparece em tabela/lista de produtos (e não apenas em um select oculto de produtos disponíveis)
                    const doc = sharedParser.parseFromString(txt, 'text/html');
                    const rows = Array.from(doc.querySelectorAll('table tbody tr'));
                    const naTabela = rows.some(tr => {
                        const t = tr.textContent.replace(/\s+/g, ' ').trim();
                        const ativo = !/\binativ/i.test(t);
                        return ativo && ((codLow && t.toLowerCase().includes(codLow)) || (nomeNorm && normalizarTexto(t).includes(nomeNorm)));
                    });
                    if (naTabela) return true;
                }
                if (res.status === 200 && /<table/i.test(txt)) break;
            }
            return false;
        },

        async adicionarProdutoNoEstoque(oid, mid, { productId, codigo, nome, preco, capacidade, qtdeDias }) {
            await this.garantirContexto(oid);
            const csrf = await this.garantirCsrfToken();

            // Payload exato validado em Cadastro_Produto_Estoque.har
            const params = new URLSearchParams();
            params.append('pid', nome);
            params.append('selecao', codigo);
            params.append('preco', preco);
            params.append('qtde_dias', String(qtdeDias || CONFIG.DEFAULTS.ESTOQUE_DIAS));
            params.append('capacidade', String(capacidade || CONFIG.DEFAULTS.ESTOQUE_CAPACIDADE));
            params.append('data_vencimento', '');
            params.append('qtde_estoque_alerta', '50');
            params.append('porcent_alerta', '0');
            params.append('porcent_alerta', '1');
            params.append('qtde_estoque_critico', '10');
            params.append('porcent_critico', '0');
            params.append('porcent_critico', '1');
            params.append('codigo', String(productId));
            params.append('mid', String(mid));
            params.append('molaBloqueada', '0');
            params.append('prodInativo', '0');
            params.append('dataVencimentoValida', '1');

            logDebug(() => `POST /mascaras/addProduto/mid/${mid} | X-CSRF-Token=${csrf ? 'OK' : 'VAZIO'} | ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: `${CONFIG.MM_ORIGIN}/mascaras/addProduto/mid/${encodeURIComponent(mid)}`,
                data: params.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-CSRF-Token': csrf,
                    'X-Requested-With': 'XMLHttpRequest'
                },
                timeout: 14000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal MicroMarket');
            if (postRes.error) throw new Error(`[MicroMarket POST Produto/Estoque] ${postRes.error}`);
            if (postRes.status >= 400) throw new Error(`[MicroMarket] HTTP ${postRes.status} ao vincular produto no estoque #${mid}`);

            // Se resposta for JSON com erro explícito
            if (postRes.responseText && postRes.responseText.trim().startsWith('{')) {
                try {
                    const j = JSON.parse(postRes.responseText);
                    if (j.success === false || j.error || j.erro) {
                        const msgErr = j.message || j.error || j.erro || 'Erro ao adicionar produto ao estoque';
                        if (ehErroDuplicidade(msgErr)) return { status: 'exists', detalhe: msgErr };
                        throw new Error(msgErr);
                    }
                } catch (e) {
                    if (e.message && !e.message.includes('JSON')) throw e;
                }
            }
            return { status: 'added' };
        },

        // ETAPA 6 — Localizar TID & Configurar Terminal MicroMarket (/terminal/edit/tid/{tid})
        async buscarTidTerminal(oid, macLower, { retrySeNovo = false } = {}) {
            await this.garantirContexto(oid);
            const macLow = formatarMac(macLower, false);

            const tentarLocalizar = async () => {
                // 1. Tenta endpoint JSON leve /resumo-terminais/listar
                const urlJson = `${CONFIG.MM_ORIGIN}/resumo-terminais/listar?format=json&status=operating,attention,critical,notOperating&search=${encodeURIComponent(macLow)}&page=1&pageSize=20`;
                const resJson = await requestHttp({
                    method: 'GET',
                    url: urlJson,
                    headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    timeout: 11000
                });
                if (respostaEhTelaLogin(resJson)) throw new SessionExpiredError('Portal MicroMarket');
                if (resJson.status === 200 && resJson.responseText.trim().startsWith('{')) {
                    try {
                        const j = JSON.parse(resJson.responseText);
                        const items = j?.data?.items || j?.items || [];
                        const match = items.find(it => extrairMacDeTexto(it.mac_address || it.mac) === macLow);
                        if (match?.tid) {
                            return {
                                tid: String(match.tid),
                                nome: String(match.nome || ''),
                                clienteNome: String(match.clienteNome || ''),
                                editUrl: `${CONFIG.MM_ORIGIN}/terminal/edit/tid/${encodeURIComponent(match.tid)}`
                            };
                        }
                    } catch (_) {}
                }

                // 2. Fallback automático: GET /terminal
                const resHtml = await requestHttp({
                    method: 'GET',
                    url: `${CONFIG.MM_ORIGIN}/terminal`,
                    timeout: 14000
                });
                if (respostaEhTelaLogin(resHtml)) throw new SessionExpiredError('Portal MicroMarket');
                if (resHtml.status === 200 && resHtml.responseText) {
                    const doc = sharedParser.parseFromString(resHtml.responseText, 'text/html');
                    const rows = Array.from(doc.querySelectorAll('table tbody tr'));
                    for (const tr of rows) {
                        if (!tr.textContent.toLowerCase().includes(macLow)) continue;
                        const link = tr.querySelector('a[href*="/terminal/edit/tid/"]');
                        const mTid = link?.getAttribute('href')?.match(/\/tid\/(\d+)/i);
                        if (mTid) {
                            const nome = tr.querySelector('.vendpago-table-title, td')?.textContent?.trim() || '';
                            return {
                                tid: mTid[1],
                                nome,
                                clienteNome: '',
                                editUrl: `${CONFIG.MM_ORIGIN}/terminal/edit/tid/${encodeURIComponent(mTid[1])}`
                            };
                        }
                    }
                }
                return null;
            };

            let achado = await tentarLocalizar();
            if (!achado && retrySeNovo) {
                log(`   ↳ Aguardando replicação do MicroMarket ${macLow} no portal (1,5s)...`, '#f59e0b');
                await sleep(CONFIG.TID_RETRY_MS);
                achado = await tentarLocalizar();
            }
            return achado;
        },

        async lerConfigAtualTerminal(oid, tid) {
            await this.garantirContexto(oid);
            const editUrl = `${CONFIG.MM_ORIGIN}/terminal/edit/tid/${encodeURIComponent(tid)}`;
            const res = await requestHttp({ method: 'GET', url: editUrl, timeout: 16000 });
            if (respostaEhTelaLogin(res)) throw new SessionExpiredError('Portal MicroMarket');
            if (res.error || res.status !== 200) throw new Error(`[MicroMarket] HTTP ${res.status || 0} ao ler terminal #${tid}`);

            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            const form = doc.querySelector('input[name="mac"], input[name="mac_address_trava"]')?.closest('form') || doc.querySelector('form');
            if (!form) throw new Error(`[MicroMarket] Formulário do terminal #${tid} não encontrado.`);

            const nome = form.querySelector('input[name="nome"]')?.value || '';
            const selMasc = form.querySelector('select[name="mascara"]');
            const mascaraVal = selMasc?.value || '';
            const mascaraNome = selMasc?.selectedOptions?.[0]?.text?.trim() || '';

            let travas = [];
            const rawTrava = form.querySelector('input[name="mac_address_trava"]')?.value || '[]';
            try {
                const parsed = JSON.parse(rawTrava);
                if (Array.isArray(parsed)) travas = parsed;
            } catch (_) {}

            return { doc, html: res.responseText, form, nome, mascaraVal, mascaraNome, travas, editUrl };
        },

        async configurarTerminal(oid, tid, cfg) {
            const info = await this.lerConfigAtualTerminal(oid, tid);
            const { form, html, editUrl } = info;

            // Nome: sobrescreve SOMENTE se usuário digitou Identificação customizada
            if (cfg.identificacao && cfg.identificacao.trim() !== '') {
                setCampoNoForm(form, 'nome', cfg.identificacao.trim());
            }

            // Cliente (se válido no select)
            if (cfg.cliente) {
                setCampoNoForm(form, 'cliente', String(cfg.cliente), { onlyIfOptionExists: true });
            }

            // Máscara / Estoque
            if (cfg.mascaraMid) {
                setCampoNoForm(form, 'mascara', String(cfg.mascaraMid), { onlyIfOptionExists: true });
            }

            // Travas (JSON em mac_address_trava)
            let travasFinais = Array.isArray(cfg.travasBase) ? cfg.travasBase.map(t => ({ ...t })) : [...info.travas];
            const macTravaLow = formatarMac(cfg.macTrava || '', false);
            if (macTravaLow && ehMacValido(macTravaLow)) {
                const jaExiste = travasFinais.some(t => extrairMacDeTexto(t?.mac) === macTravaLow);
                if (!jaExiste) {
                    travasFinais.push({
                        name: '',
                        mac: macTravaLow,
                        validateCpf: false,
                        password: '',
                        type: Number(cfg.tipoTrava || CONFIG.DEFAULTS.TIPO_TRAVA)
                    });
                }
            }
            if (macTravaLow || Array.isArray(cfg.travasBase)) {
                setCampoNoForm(form, 'mac_address_trava', JSON.stringify(travasFinais));
                setCampoNoForm(form, 'mac_trava', '');
                setCampoNoForm(form, 'tipo_trava', String(cfg.tipoTrava || CONFIG.DEFAULTS.TIPO_TRAVA));
            }

            // Defaults operacionais (configuráveis em Avançado)
            setCampoNoForm(form, 'monitorar', Boolean(cfg.monitorar));
            setCampoNoForm(form, 'mostrar_cancelar', String(cfg.mostrarCancelar ?? '1'));
            setCampoNoForm(form, 'credito', Boolean(cfg.credito));
            setCampoNoForm(form, 'debito', Boolean(cfg.debito));
            setCampoNoForm(form, 'voucher', Boolean(cfg.voucher));
            setCampoNoForm(form, 'compartilharestoque', Boolean(cfg.compartilharEstoque));

            const csrf = csrfTokens.mm || extrairCsrfDeTexto(html);
            const params = serializarFormFiel(form, csrf, { incluirSaveFallback: true, saveName: 'save', saveVal: 'Salvar' });

            logDebug(() => `POST ${editUrl} | payload: ${formatarPayloadParaLog(params)}`);

            const postRes = await requestHttp({
                method: 'POST',
                url: editUrl,
                data: params.toString(),
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeout: 18000
            });
            if (respostaEhTelaLogin(postRes)) throw new SessionExpiredError('Portal MicroMarket');
            if (postRes.error) {
                log(`[DIAGNÓSTICO POST /terminal/edit/tid/${tid}] Erro de rede: ${postRes.error}`, '#f59e0b');
                log(`[PAYLOAD] ${formatarPayloadParaLog(params)}`, '#94a3b8');
                throw new Error(`[MicroMarket POST Terminal] ${postRes.error}`);
            }

            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erros = extrairErrosDom(postDoc);
            const pathFinal = (() => { try { return new URL(postRes.finalUrl).pathname.toLowerCase(); } catch (_) { return ''; } })();
            const redirecionou = (pathFinal === '/terminal' || pathFinal === '/terminal/' || pathFinal.includes('/terminal/index') || pathFinal.includes('/resumo-terminais')) && !pathFinal.includes('/terminal/edit');
            const alertOk = Boolean(postDoc.querySelector('.alert-success')) && erros.length === 0;
            const semErrosOk = postRes.status === 200 && erros.length === 0 && !postDoc.querySelector('ul.errors li, .errors li');

            if (redirecionou || alertOk || semErrosOk) {
                return { tid: String(tid), travas: travasFinais, editUrl };
            }

            log(`[DIAGNÓSTICO POST /terminal/edit/tid/${tid}] HTTP ${postRes.status} · URL: ${postRes.finalUrl}`, '#f59e0b');
            if (erros.length > 0) log(`[ERROS DOM] ${erros.join(' | ')}`, '#ef4444');
            log(`[PAYLOAD] ${formatarPayloadParaLog(params)}`, '#94a3b8');
            throw new Error(erros.join(' | ') || `Portal MicroMarket recusou atualização do terminal #${tid} (HTTP ${postRes.status})`);
        }
    };

    // =========================================================================
    // 5. INTERFACE SHADOW DOM (DESIGN SYSTEM ULTRA-MINIMALISTA VENDPAGO)
    // =========================================================================
    const host = document.createElement('div');
    host.id = 'vp-central-micromarket-host';
    host.style.cssText = 'position:fixed; z-index:999987; pointer-events:none; inset:0;';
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

        /* BOTÃO FLUTUANTE DISCRETO (SEM SOBREPOR CENTRAL LOTE NEM CENTRAL VENDTEF) */
        #vp-mm-launcher {
            pointer-events: auto; position: fixed; bottom: 18px; right: 446px;
            background: linear-gradient(135deg, #003366 0%, #0056b5 100%);
            color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 12px; padding: 10px 14px; font-size: 13px; font-weight: 700;
            cursor: pointer; box-shadow: 0 8px 22px rgba(0, 51, 102, 0.28);
            display: inline-flex; align-items: center; gap: 7px; font-family: inherit;
            transition: transform 0.16s ease, box-shadow 0.16s ease;
        }
        #vp-mm-launcher:hover { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(0, 81, 156, 0.38); }
        #vp-mm-launcher kbd {
            background: rgba(255, 255, 255, 0.18); color: #fff; padding: 2px 6px;
            border-radius: 5px; font-size: 10px; font-weight: 700;
            border: 1px solid rgba(255, 255, 255, 0.3); font-family: inherit;
        }
        @media (max-width: 780px) { #vp-mm-launcher { right: auto; left: 18px; bottom: 66px; } }

        /* OVERLAY & MODAL */
        #vp-mm-overlay {
            pointer-events: auto; display: none; position: fixed; inset: 0;
            background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(5px);
            align-items: center; justify-content: center; padding: 14px;
        }
        #vp-mm-overlay.open { display: flex; animation: vpFadeIn 0.15s ease forwards; }

        #vp-mm-card {
            background: var(--vp-bg); backdrop-filter: blur(14px); color: var(--vp-text);
            width: 94vw; max-width: 1120px; height: 88vh; max-height: 760px;
            border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.85);
            border-top: 4px solid var(--vp-blue);
            box-shadow: 0 28px 64px rgba(0, 32, 66, 0.30), 0 0 0 1px rgba(0, 81, 156, 0.12);
            display: flex; flex-direction: column; overflow: hidden; position: relative;
        }
        #vp-mm-overlay.open #vp-mm-card { animation: vpSpringIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards; }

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

        /* WORKSPACE 2 COLUNAS */
        .vp-workspace {
            display: grid; grid-template-columns: 0.98fr 1.02fr; gap: 18px;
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
        .vp-mono { font-family: 'Consolas', 'Cascadia Code', monospace !important; }
        .vp-mac-input { font-family: 'Consolas', monospace !important; text-transform: lowercase; letter-spacing: 0.4px; font-weight: 700; }

        .vp-row-mac { display: flex; gap: 8px; align-items: center; }
        .vp-btn-verify {
            height: 38px; padding: 0 12px; border-radius: 9px; background: var(--vp-blue-soft);
            color: var(--vp-blue); border: 1px solid #bae6fd; font-size: 12px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
            white-space: nowrap; flex-shrink: 0; transition: all 0.14s;
        }
        .vp-btn-verify:hover:not(:disabled) { background: var(--vp-blue-mid); color: #fff; border-color: var(--vp-blue-mid); }
        .vp-btn-verify:disabled { opacity: 0.5; cursor: not-allowed; }

        .vp-status-banner {
            display: none; font-size: 11.5px; font-weight: 700; margin-top: 3px;
            flex-direction: column; gap: 3px; padding: 6px 9px; border-radius: 8px;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
        }
        .vp-status-banner.show { display: flex; }
        .vp-status-banner.ok { color: var(--vp-ok); background: #f0fdf4; border-color: var(--vp-ok-border); }
        .vp-status-banner.warn { color: #92400e; background: #fffbeb; border-color: var(--vp-warn-border); }
        .vp-status-banner.err { color: var(--vp-err); background: #fef2f2; border-color: var(--vp-err-border); }
        .vp-check-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-check-sub { font-size: 11px; font-weight: 600; color: var(--vp-text-2); }
        .vp-status-banner a { color: var(--vp-blue-mid); text-decoration: none; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .vp-status-banner a:hover { text-decoration: underline; }

        /* CHIPS DE TRAVAS VINCULADAS */
        .vp-trava-chips { display: none; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
        .vp-trava-chips.show { display: flex; }
        .vp-trava-chip {
            display: inline-flex; align-items: center; gap: 5px;
            padding: 3px 8px; border-radius: 99px; font-size: 11px; font-weight: 700;
            font-family: 'Consolas', monospace; background: #eff6ff; color: var(--vp-navy);
            border: 1px solid #bfdbfe;
        }
        .vp-trava-chip button {
            background: none; border: none; color: #64748b; cursor: pointer; padding: 0 2px;
            font-size: 13px; line-height: 1; font-weight: 800;
        }
        .vp-trava-chip button:hover { color: var(--vp-err); }

        /* CARD RAIO-X DO OPERADOR */
        .vp-raiox-card {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; padding: 10px 12px; display: flex; flex-direction: column; gap: 7px;
            margin-top: 4px;
        }
        .vp-raiox-head {
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
            font-size: 11.5px; font-weight: 800; color: var(--vp-navy);
        }
        .vp-raiox-refresh {
            background: none; border: none; color: var(--vp-blue-mid); cursor: pointer;
            font-size: 11px; font-weight: 700; padding: 0; font-family: inherit;
            display: inline-flex; align-items: center; gap: 4px;
        }
        .vp-raiox-refresh:hover { text-decoration: underline; }
        .vp-raiox-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--vp-text-2); }
        .vp-rx-pill { font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 99px; white-space: nowrap; }
        .vp-rx-pill.ok { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-rx-pill.new { background: #e0f2fe; color: var(--vp-blue); }
        .vp-rx-pill.warn { background: var(--vp-warn-bg); color: #92400e; }
        .vp-rx-pill.loading { background: #e2e8f0; color: #475569; }

        /* BLOCO KIT DE TESTE */
        .vp-divider-title {
            display: flex; align-items: center; gap: 8px; margin: 2px 0;
            font-size: 11px; font-weight: 800; color: var(--vp-muted); text-transform: uppercase; letter-spacing: 0.4px;
        }
        .vp-divider-title::after { content: ''; flex: 1; height: 1px; background: var(--vp-border); }

        .vp-kit-box {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px;
        }
        .vp-kit-summary { font-size: 11.5px; color: var(--vp-muted); font-weight: 600; }
        .vp-kit-summary strong { color: var(--vp-text-2); }

        .vp-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vp-grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }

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
        .vp-adv-box { background: var(--vp-surface-alt); border: 1px solid var(--vp-border); border-radius: 11px; overflow: hidden; }
        .vp-adv-head {
            width: 100%; background: transparent; border: none; padding: 10px 13px;
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            cursor: pointer; text-align: left; font-family: inherit;
        }
        .vp-adv-summary { font-size: 11.5px; color: var(--vp-muted); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .vp-adv-toggle-lbl { font-size: 12px; font-weight: 700; color: var(--vp-blue-mid); white-space: nowrap; flex-shrink: 0; }
        .vp-adv-body {
            display: none; padding: 12px 13px 14px; border-top: 1px solid var(--vp-border);
            background: var(--vp-surface); flex-direction: column; gap: 10px;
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

        /* TIMELINE 6 ETAPAS */
        .vp-timeline { display: flex; flex-direction: column; gap: 8px; }
        .vp-tl-card {
            border: 1px solid var(--vp-border); border-radius: 11px; padding: 10px 12px;
            background: var(--vp-surface-alt); display: flex; flex-direction: column; gap: 4px;
            transition: border-color 0.15s, background 0.15s;
        }
        .vp-tl-card.running { background: #eff6ff; border-color: #93c5fd; }
        .vp-tl-card.ok { background: #f0fdf4; border-color: var(--vp-ok-border); }
        .vp-tl-card.warn { background: #fffbeb; border-color: var(--vp-warn-border); border-left: 3px solid var(--vp-warn); }
        .vp-tl-card.err { background: #fef2f2; border-color: var(--vp-err-border); border-left: 3px solid var(--vp-err); }
        .vp-tl-card.skip { opacity: 0.55; }

        .vp-tl-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-tl-left { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 800; color: var(--vp-navy); }
        .vp-tl-ico {
            width: 21px; height: 21px; border-radius: 50%; background: #e2e8f0; color: #64748b;
            display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0;
        }
        .vp-tl-card.running .vp-tl-ico { background: var(--vp-blue-mid); color: #fff; animation: vpPulse 1.2s infinite; }
        .vp-tl-card.ok .vp-tl-ico { background: var(--vp-ok); color: #fff; }
        .vp-tl-card.warn .vp-tl-ico { background: var(--vp-warn); color: #fff; }
        .vp-tl-card.err .vp-tl-ico { background: var(--vp-err); color: #fff; }

        .vp-tl-badge { font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 99px; background: #e2e8f0; color: #475569; white-space: nowrap; }
        .vp-tl-card.running .vp-tl-badge { background: #dbeafe; color: var(--vp-blue); }
        .vp-tl-card.ok .vp-tl-badge { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-tl-card.warn .vp-tl-badge { background: var(--vp-warn-bg); color: var(--vp-warn); }
        .vp-tl-card.err .vp-tl-badge { background: var(--vp-err-bg); color: var(--vp-err); }

        .vp-tl-msg { font-size: 11.5px; color: var(--vp-text-2); padding-left: 29px; line-height: 1.4; word-break: break-word; }
        .vp-tl-card.err .vp-tl-msg { color: #b91c1c; font-weight: 600; }
        .vp-tl-card.warn .vp-tl-msg { color: #92400e; font-weight: 600; }
        .vp-tl-link { color: var(--vp-blue-mid); font-weight: 700; text-decoration: none; margin-left: 6px; }
        .vp-tl-link:hover { text-decoration: underline; }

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

        /* AÇÕES PÓS-EXECUÇÃO */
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
            #vp-mm-card { height: 93vh; max-height: 730px; }
            .vp-topbar { padding: 9px 18px; }
            .vp-workspace { padding: 12px 18px; gap: 14px; }
            .vp-panel { padding: 12px 14px; }
            .vp-footer { padding: 9px 18px; }
        }
    `;
    shadow.appendChild(style);

    const container = document.createElement('div');
    container.innerHTML = `
        <button id="vp-mm-launcher" type="button">
            ${svgIcon('cart', 15)} <span>MicroMarket</span> <kbd>Alt+M</kbd>
        </button>

        <div id="vp-mm-overlay">
            <div id="vp-mm-card">
                <!-- HEADER COMPACTO -->
                <div class="vp-topbar">
                    <div class="vp-brand">
                        <div class="vp-brand-icon">${svgIcon('cart', 16)}</div>
                        <h3>Central MicroMarket <span class="vp-badge">v${CONFIG.VERSION}</span></h3>
                    </div>

                    <div class="vp-topbar-right">
                        <button type="button" id="vp-status-pill" title="Clique para ressincronizar ERP e Portal MicroMarket">
                            <span class="vp-p-item"><span class="vp-dot" id="vp-dot-erp"></span>ERP</span>
                            <span class="vp-p-sep">·</span>
                            <span class="vp-p-item"><span class="vp-dot" id="vp-dot-mm"></span>MicroMarket</span>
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
                                <!-- MAC MICROMARKET + VERIFICAR -->
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-mac-mm"><span>MAC MicroMarket</span></label>
                                    <div class="vp-row-mac">
                                        <input type="text" id="vp-mac-mm" class="vp-mac-input" maxlength="17" autocomplete="off" placeholder="b9:c3:d0:e3:04:8e" />
                                        <button type="button" class="vp-btn-verify" id="vp-btn-verify">${svgIcon('search', 13)} Verificar</button>
                                    </div>
                                    <div class="vp-status-banner" id="vp-mm-check-line"></div>
                                </div>

                                <!-- MAC TRAVA (OPCIONAL) -->
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-mac-trava"><span>MAC Trava <span style="font-weight:500;color:#64748b;">(opcional)</span></span></label>
                                    <input type="text" id="vp-mac-trava" class="vp-mac-input" maxlength="17" autocomplete="off" placeholder="8c:aa:b5:30:0f:1e" />
                                    <div class="vp-status-banner" id="vp-trava-check-line"></div>
                                    <div class="vp-trava-chips" id="vp-trava-chips"></div>
                                </div>

                                <!-- IDENTIFICAÇÃO (OPCIONAL) -->
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-identificacao"><span>Identificação <span style="font-weight:500;color:#64748b;">(opcional)</span></span></label>
                                    <input type="text" id="vp-identificacao" placeholder="Padrão: micromarket {mac}" />
                                </div>

                                <!-- CARD RAIO-X DO OPERADOR -->
                                <div class="vp-raiox-card" id="vp-raiox-card">
                                    <div class="vp-raiox-head">
                                        <span id="vp-raiox-title">Raio-X do Operador</span>
                                        <button type="button" class="vp-raiox-refresh" id="vp-btn-raiox">${svgIcon('refresh', 11)} Atualizar</button>
                                    </div>
                                    <div class="vp-raiox-row">
                                        <span id="vp-rx-prod-lbl">Produto Cola (${CONFIG.DEFAULTS.PROD_CODIGO})</span>
                                        <span class="vp-rx-pill loading" id="vp-rx-prod-pill">Aguardando</span>
                                    </div>
                                    <div class="vp-raiox-row">
                                        <span id="vp-rx-est-lbl">Estoque "${CONFIG.DEFAULTS.ESTOQUE_NOME}"</span>
                                        <span class="vp-rx-pill loading" id="vp-rx-est-pill">Aguardando</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- COLUNA 2: OPERAÇÃO & KIT DE TESTE <-> ACOMPANHAMENTO -->
                    <div class="vp-panel">
                        <!-- MODO CONFIGURAÇÃO -->
                        <div id="vp-right-config" class="vp-right-view active">
                            <div class="vp-step-head">
                                <div class="vp-step-title">
                                    <span class="vp-step-num">2</span>
                                    <span>Operação &amp; Kit de Teste</span>
                                </div>
                                <button type="button" id="vp-btn-view-last">Ver último resultado ${svgIcon('arrowRight', 12)}</button>
                            </div>

                            <div class="vp-scroll">
                                <div class="vp-stack">
                                    <!-- OPERADOR -->
                                    <div class="vp-field vp-op-wrap">
                                        <label class="vp-lbl" for="vp-operador-input"><span>Operador (ID ou Nome)</span></label>
                                        <input type="text" id="vp-operador-input" value="999" autocomplete="off" placeholder="ID ou nome do operador" />
                                        <div id="vp-op-suggestions"></div>
                                        <div id="vp-op-status" class="vp-op-status info">Sincronizando...</div>
                                    </div>

                                    <!-- CLIENTE -->
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-cliente-select"><span>Cliente</span></label>
                                        <select id="vp-cliente-select"><option value="">Sincronizando...</option></select>
                                    </div>

                                    <!-- PLANO MICROMARKET -->
                                    <div class="vp-field">
                                        <label class="vp-lbl" for="vp-plano-select"><span>Plano MicroMarket (ERP)</span></label>
                                        <select id="vp-plano-select"><option value="">Sincronizando...</option></select>
                                    </div>

                                    <!-- BLOCO KIT DE TESTE -->
                                    <div class="vp-divider-title">Kit Teste Automático</div>
                                    <div class="vp-kit-box">
                                        <label class="vp-switch">
                                            <input type="checkbox" id="vp-chk-kit-teste" checked />
                                            <span>Garantir Cola Teste + Estoque</span>
                                        </label>
                                        <div class="vp-kit-summary" id="vp-kit-summary">
                                            Cód: <strong>${CONFIG.DEFAULTS.PROD_CODIGO}</strong> · R$ <strong>${CONFIG.DEFAULTS.PROD_PRECO}</strong> · Menu ON
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-estoque-select"><span>Estoque a vincular no terminal</span></label>
                                            <select id="vp-estoque-select">
                                                <option value="__auto__">Automático: "${CONFIG.DEFAULTS.ESTOQUE_NOME}" (cria se não existir)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <!-- ACORDEÃO AVANÇADO (RECOLHIDO POR PADRÃO) -->
                                    <div id="vp-adv-box" class="vp-adv-box">
                                        <button type="button" class="vp-adv-head" id="vp-adv-toggle" aria-expanded="false">
                                            <span class="vp-adv-summary" id="vp-adv-summary">VsPague 51 · Versão mm · Trava Tipo 2</span>
                                            <span class="vp-adv-toggle-lbl" id="vp-adv-toggle-lbl">Avançado ▾</span>
                                        </button>

                                        <div class="vp-adv-body">
                                            <div class="vp-adv-sec">Parâmetros ERP (Etapa 1)</div>
                                            <div class="vp-grid-3">
                                                <div class="vp-field"><label class="vp-lbl"><span>VsPague</span></label><select id="vp-erp-tef"><option value="51">MicroTefClient (51)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Versão</span></label><input type="text" id="vp-erp-versao" value="${CONFIG.DEFAULTS.VERSAO}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Cat. Form</span></label><select id="vp-erp-cat"><option value="1">Padrão (1)</option></select></div>
                                            </div>
                                            <div class="vp-grid-2">
                                                <div class="vp-field"><label class="vp-lbl"><span>Bridge Port</span></label><input type="text" id="vp-erp-bridge" value="" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Data Despache</span></label><input type="text" id="vp-erp-despache" placeholder="dd/mm/aaaa" /></div>
                                            </div>
                                            <label class="vp-switch sm"><input type="checkbox" id="vp-erp-adquirente" /><span>Escolher Adquirente</span></label>
                                            <div class="vp-field"><label class="vp-lbl"><span>Observações</span></label><input type="text" id="vp-erp-obs" placeholder="Opcional" /></div>

                                            <div class="vp-adv-sec" style="margin-top:4px;">Produto, Estoque &amp; Trava (Etapas 2–5)</div>
                                            <div class="vp-grid-2">
                                                <div class="vp-field"><label class="vp-lbl"><span>Nome Produto</span></label><input type="text" id="vp-prod-nome" value="${CONFIG.DEFAULTS.PROD_NOME}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Código</span></label><input type="text" id="vp-prod-cod" class="vp-mono" value="${CONFIG.DEFAULTS.PROD_CODIGO}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Valor Produto (R$)</span></label><input type="text" id="vp-prod-preco" value="${CONFIG.DEFAULTS.PROD_PRECO}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Valor no Estoque (R$)</span></label><input type="text" id="vp-est-preco" value="${CONFIG.DEFAULTS.ESTOQUE_PRECO}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Nome Estoque</span></label><input type="text" id="vp-est-nome" value="${CONFIG.DEFAULTS.ESTOQUE_NOME}" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Tipo Trava</span></label><select id="vp-tipo-trava"><option value="2">Tipo 2 (Padrão)</option></select></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Capacidade</span></label><input type="number" id="vp-est-cap" value="${CONFIG.DEFAULTS.ESTOQUE_CAPACIDADE}" min="1" /></div>
                                                <div class="vp-field"><label class="vp-lbl"><span>Qtd. Dias</span></label><input type="number" id="vp-est-dias" value="${CONFIG.DEFAULTS.ESTOQUE_DIAS}" min="1" /></div>
                                            </div>
                                            <label class="vp-switch sm"><input type="checkbox" id="vp-prod-menu" checked /><span>Mostrar Produto no Menu</span></label>

                                            <div class="vp-adv-sec" style="margin-top:4px;">Parâmetros Terminal (Etapa 6)</div>
                                            <div class="vp-grid-2">
                                                <div class="vp-field">
                                                    <label class="vp-lbl"><span>Mostrar Cancelar</span></label>
                                                    <select id="vp-term-cancelar"><option value="1" selected>Sim (1)</option><option value="0">Não (0)</option></select>
                                                </div>
                                            </div>
                                            <div class="vp-chk-grid">
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-term-monitorar" checked /><span>Monitorar</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-term-credito" checked /><span>Crédito</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-term-debito" /><span>Débito</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-term-voucher" /><span>Voucher</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-term-compartilhar" /><span>Compartilhar Estoque</span></label>
                                            </div>

                                            <div class="vp-adv-sec" style="margin-top:4px;">Controle Individual das 6 Etapas</div>
                                            <div class="vp-chk-grid">
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-1" checked /><span>1. MicroMarket (ERP)</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-2" checked /><span>2. Trava (ERP)</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-3" checked /><span>3. Produto/Categoria</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-4" checked /><span>4. Estoque (Máscara)</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-5" checked /><span>5. Produto no Estoque</span></label>
                                                <label class="vp-switch sm"><input type="checkbox" id="vp-step-6" checked /><span>6. Config Terminal</span></label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- MODO ACOMPANHAMENTO (TIMELINE 6 ETAPAS + LOG TÉCNICO) -->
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
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-1">1</span><span>MicroMarket · ERP</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-1">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-1">Aguardando execução...</div>
                                    </div>
                                    <div class="vp-tl-card" id="vp-tl-2">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-2">2</span><span>Trava · ERP Acessórios</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-2">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-2">Aguardando...</div>
                                    </div>
                                    <div class="vp-tl-card" id="vp-tl-3">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-3">3</span><span>Categoria &amp; Produto · ERP</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-3">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-3">Aguardando...</div>
                                    </div>
                                    <div class="vp-tl-card" id="vp-tl-4">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-4">4</span><span>Estoque (Máscara) · Portal</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-4">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-4">Aguardando...</div>
                                    </div>
                                    <div class="vp-tl-card" id="vp-tl-5">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-5">5</span><span>Produto no Estoque · Portal</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-5">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-5">Aguardando...</div>
                                    </div>
                                    <div class="vp-tl-card" id="vp-tl-6">
                                        <div class="vp-tl-head">
                                            <div class="vp-tl-left"><span class="vp-tl-ico" id="vp-tl-ico-6">6</span><span>Config Terminal · Portal</span></div>
                                            <span class="vp-tl-badge" id="vp-tl-badge-6">Pendente</span>
                                        </div>
                                        <div class="vp-tl-msg" id="vp-tl-msg-6">Aguardando...</div>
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
                                <button type="button" class="vp-btn-retry-stage" id="vp-btn-retry-stage">${svgIcon('refresh', 12)} Reprocessar com falha</button>
                                <button type="button" class="vp-btn-novo" id="vp-btn-novo">${svgIcon('plus', 13)} Novo MicroMarket</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- RODAPÉ FIXO -->
                <div class="vp-footer">
                    <div class="vp-readiness" id="vp-readiness">Informe o MAC do MicroMarket para começar</div>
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

    const launcherBtn = $('#vp-mm-launcher');
    const overlay = $('#vp-mm-overlay');
    const statusPill = $('#vp-status-pill');
    const dots = { erp: $('#vp-dot-erp'), mm: $('#vp-dot-mm') };

    const btnOpts = $('#vp-btn-opts');
    const optsMenu = $('#vp-opts-menu');
    const menuReload = $('#vp-menu-reload');
    const menuDebug = $('#vp-menu-debug');
    const debugPill = $('#vp-debug-pill');
    const menuSound = $('#vp-menu-sound');
    const soundPill = $('#vp-sound-pill');
    const soundIco = $('#vp-sound-ico');
    const btnClose = $('#vp-btn-close');

    // Coluna 1
    const inputMacMm = $('#vp-mac-mm');
    const btnVerify = $('#vp-btn-verify');
    const mmCheckLine = $('#vp-mm-check-line');
    const inputMacTrava = $('#vp-mac-trava');
    const travaCheckLine = $('#vp-trava-check-line');
    const travaChipsEl = $('#vp-trava-chips');
    const inputIdent = $('#vp-identificacao');

    const raioxTitleEl = $('#vp-raiox-title');
    const btnRaiox = $('#vp-btn-raiox');
    const rxProdLbl = $('#vp-rx-prod-lbl');
    const rxProdPill = $('#vp-rx-prod-pill');
    const rxEstLbl = $('#vp-rx-est-lbl');
    const rxEstPill = $('#vp-rx-est-pill');

    // Coluna 2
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

    const chkKitTeste = $('#vp-chk-kit-teste');
    const kitSummaryEl = $('#vp-kit-summary');
    const selEstoque = $('#vp-estoque-select');

    const advBox = $('#vp-adv-box');
    const advToggle = $('#vp-adv-toggle');
    const advToggleLbl = $('#vp-adv-toggle-lbl');
    const advSummaryEl = $('#vp-adv-summary');

    // Avançado
    const selErpTef = $('#vp-erp-tef');
    const inputErpVersao = $('#vp-erp-versao');
    const selErpCat = $('#vp-erp-cat');
    const inputErpBridge = $('#vp-erp-bridge');
    const inputErpDespache = $('#vp-erp-despache');
    const chkErpAdquirente = $('#vp-erp-adquirente');
    const inputErpObs = $('#vp-erp-obs');

    const inputProdNome = $('#vp-prod-nome');
    const inputProdCod = $('#vp-prod-cod');
    const inputProdPreco = $('#vp-prod-preco');
    const inputEstPreco = $('#vp-est-preco');
    const inputEstNome = $('#vp-est-nome');
    const selTipoTrava = $('#vp-tipo-trava');
    const inputEstCap = $('#vp-est-cap');
    const inputEstDias = $('#vp-est-dias');
    const chkProdMenu = $('#vp-prod-menu');

    const selTermCancelar = $('#vp-term-cancelar');
    const chkTermMonitorar = $('#vp-term-monitorar');
    const chkTermCredito = $('#vp-term-credito');
    const chkTermDebito = $('#vp-term-debito');
    const chkTermVoucher = $('#vp-term-voucher');
    const chkTermCompartilhar = $('#vp-term-compartilhar');

    const stepChecks = {
        1: $('#vp-step-1'), 2: $('#vp-step-2'), 3: $('#vp-step-3'),
        4: $('#vp-step-4'), 5: $('#vp-step-5'), 6: $('#vp-step-6')
    };

    const tlCards = { 1: $('#vp-tl-1'), 2: $('#vp-tl-2'), 3: $('#vp-tl-3'), 4: $('#vp-tl-4'), 5: $('#vp-tl-5'), 6: $('#vp-tl-6') };
    const tlIcos = { 1: $('#vp-tl-ico-1'), 2: $('#vp-tl-ico-2'), 3: $('#vp-tl-ico-3'), 4: $('#vp-tl-ico-4'), 5: $('#vp-tl-ico-5'), 6: $('#vp-tl-ico-6') };
    const tlBadges = { 1: $('#vp-tl-badge-1'), 2: $('#vp-tl-badge-2'), 3: $('#vp-tl-badge-3'), 4: $('#vp-tl-badge-4'), 5: $('#vp-tl-badge-5'), 6: $('#vp-tl-badge-6') };
    const tlMsgs = { 1: $('#vp-tl-msg-1'), 2: $('#vp-tl-msg-2'), 3: $('#vp-tl-msg-3'), 4: $('#vp-tl-msg-4'), 5: $('#vp-tl-msg-5'), 6: $('#vp-tl-msg-6') };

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
    let rightView = 'config';
    let monitorTab = 'summary';
    let temHistorico = false;
    let sincronizado = false;
    let listaOperadores = [];
    let operadorSel = { oid: '999', nome: 'VendPago' };
    let existingTerminal = null; // { tid, nome, mascaraVal, mascaraNome, travas, editUrl, macLow }
    let travasAtuaisChips = null; // Array de objetos trava editável quando verified
    let timerToast = null;

    const runnerState = {
        executando: false,
        cancelar: false,
        etapaComFalha: null,
        productIdUltimo: '',
        midUltimo: ''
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
    // PERSISTÊNCIA EM LOCALSTORAGE
    // =========================================================================
    function lerStorage() {
        try { return JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '{}'); } catch (_) { return {}; }
    }

    function salvarPreferencias() {
        try {
            const atual = lerStorage();
            atual.debugAtivo = debugAtivo;
            atual.somAtivado = somAtivado;
            atual.operador = operadorSel.oid;
            atual.plano = sincronizado ? selPlano.value : (selPlano.value || atual.plano || '');
            atual.kitTeste = chkKitTeste.checked;
            atual.erpTef = sincronizado ? selErpTef.value : (atual.erpTef || selErpTef.value);
            atual.erpVersao = inputErpVersao.value.trim() || CONFIG.DEFAULTS.VERSAO;
            atual.erpCat = sincronizado ? selErpCat.value : (atual.erpCat || selErpCat.value);
            atual.prodNome = inputProdNome.value.trim() || CONFIG.DEFAULTS.PROD_NOME;
            atual.prodCod = inputProdCod.value.trim() || CONFIG.DEFAULTS.PROD_CODIGO;
            atual.prodPreco = inputProdPreco.value.trim() || CONFIG.DEFAULTS.PROD_PRECO;
            atual.estPreco = inputEstPreco.value.trim() || CONFIG.DEFAULTS.ESTOQUE_PRECO;
            atual.estNome = inputEstNome.value.trim() || CONFIG.DEFAULTS.ESTOQUE_NOME;
            atual.tipoTrava = selTipoTrava.value || CONFIG.DEFAULTS.TIPO_TRAVA;
            atual.prodMenu = chkProdMenu.checked;
            localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(atual));
        } catch (_) {}
    }

    function aplicarPreferenciasSalvas() {
        const s = lerStorage();
        if (typeof s.debugAtivo === 'boolean') debugAtivo = s.debugAtivo;
        if (typeof s.somAtivado === 'boolean') somAtivado = s.somAtivado;
        if (typeof s.kitTeste === 'boolean') chkKitTeste.checked = s.kitTeste;
        if (s.erpVersao) inputErpVersao.value = s.erpVersao;
        if (s.prodNome) inputProdNome.value = s.prodNome;
        if (s.prodCod) inputProdCod.value = s.prodCod;
        if (s.prodPreco) inputProdPreco.value = s.prodPreco;
        if (s.estPreco) inputEstPreco.value = s.estPreco;
        if (s.estNome) inputEstNome.value = s.estNome;
        if (typeof s.prodMenu === 'boolean') chkProdMenu.checked = s.prodMenu;

        const setIfExists = (sel, val) => {
            if (val != null && Array.from(sel.options).some(o => o.value === String(val))) {
                sel.value = String(val);
                return true;
            }
            return false;
        };

        if (!setIfExists(selPlano, s.plano)) {
            if (!setIfExists(selPlano, CONFIG.DEFAULTS.PLANO_PREFERIDO_VALUE)) {
                const pref = Array.from(selPlano.options).find(o => normalizarTexto(o.text).includes('MICROMARKET SMART') && normalizarTexto(o.text).includes('COMODATO'));
                if (pref) selPlano.value = pref.value;
            }
        }
        setIfExists(selErpTef, s.erpTef || CONFIG.DEFAULTS.SERVIDOR_TEF);
        setIfExists(selErpCat, s.erpCat || CONFIG.DEFAULTS.FORM_CATEGORY);
        setIfExists(selTipoTrava, s.tipoTrava || CONFIG.DEFAULTS.TIPO_TRAVA);

        atualizarIndicadoresOpcoes();
        atualizarResumosUi();
    }

    function atualizarIndicadoresOpcoes() {
        debugPill.textContent = debugAtivo ? 'ON' : 'OFF';
        debugPill.classList.toggle('on', debugAtivo);
        soundPill.textContent = somAtivado ? 'ON' : 'OFF';
        soundPill.classList.toggle('on', somAtivado);
        soundIco.innerHTML = svgIcon(somAtivado ? 'volumeOn' : 'volumeOff', 14);
    }

    function atualizarResumosUi() {
        const cod = inputProdCod.value.trim() || CONFIG.DEFAULTS.PROD_CODIGO;
        const preco = inputProdPreco.value.trim() || CONFIG.DEFAULTS.PROD_PRECO;
        const estNome = inputEstNome.value.trim() || CONFIG.DEFAULTS.ESTOQUE_NOME;
        const menuTxt = chkProdMenu.checked ? 'Menu ON' : 'Menu OFF';
        kitSummaryEl.innerHTML = `Cód: <strong>${escHtml(cod)}</strong> · R$ <strong>${escHtml(preco)}</strong> · ${menuTxt}`;
        rxProdLbl.textContent = `Produto Cola (${cod})`;
        rxEstLbl.textContent = `Estoque "${estNome}"`;
        const optAuto = selEstoque.querySelector('option[value="__auto__"]');
        if (optAuto) optAuto.textContent = `Automático: "${estNome}" (cria se não existir)`;

        const tefVal = selErpTef.value || '51';
        const ver = inputErpVersao.value.trim() || 'mm';
        const trv = selTipoTrava.value || '2';
        advSummaryEl.textContent = `VsPague ${tefVal} · Versão ${ver} · Trava Tipo ${trv}`;
    }

    // =========================================================================
    // CHIPS DE TRAVAS & RAIO-X DO OPERADOR
    // =========================================================================
    function renderizarChipsTravas() {
        if (!Array.isArray(travasAtuaisChips) || travasAtuaisChips.length === 0) {
            travaChipsEl.classList.remove('show');
            travaChipsEl.innerHTML = '';
            return;
        }
        travaChipsEl.innerHTML = travasAtuaisChips.map((t, idx) => `
            <span class="vp-trava-chip" title="Tipo ${escHtml(t.type || 2)}">
                ${svgIcon('lock', 11)} ${escHtml(t.mac)}
                <button type="button" data-del-trava="${idx}" title="Remover esta trava ao salvar">&times;</button>
            </span>
        `).join('');
        travaChipsEl.classList.add('show');
    }

    travaChipsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-del-trava]');
        if (!btn || !Array.isArray(travasAtuaisChips)) return;
        const idx = Number(btn.getAttribute('data-del-trava'));
        travasAtuaisChips.splice(idx, 1);
        renderizarChipsTravas();
        atualizarProntidao();
    });

    function popularSelectEstoques(estoques, midSelecionado = null) {
        const estNome = inputEstNome.value.trim() || CONFIG.DEFAULTS.ESTOQUE_NOME;
        const valAtual = midSelecionado || selEstoque.value || '__auto__';
        selEstoque.innerHTML = `<option value="__auto__">Automático: "${escHtml(estNome)}" (cria se não existir)</option>`;
        for (const e of (estoques || []).filter(x => x.isActive)) {
            const opt = document.createElement('option');
            opt.value = e.mid;
            opt.textContent = `${e.nome} (mid #${e.mid})`;
            selEstoque.appendChild(opt);
        }
        if (Array.from(selEstoque.options).some(o => o.value === String(valAtual))) {
            selEstoque.value = String(valAtual);
        }
    }

    async function executarRaioXOperador(oid, { force = false } = {}) {
        const oidStr = String(oid || '').trim();
        if (!oidStr) return;

        raioxTitleEl.textContent = `Raio-X do Operador #${oidStr}`;
        if (!force && cacheRaioXPorOid.has(oidStr)) {
            const c = cacheRaioXPorOid.get(oidStr);
            renderizarRaioX(c);
            return c;
        }

        rxProdPill.className = 'vp-rx-pill loading';
        rxProdPill.textContent = 'Consultando...';
        rxEstPill.className = 'vp-rx-pill loading';
        rxEstPill.textContent = 'Consultando...';

        const cod = inputProdCod.value.trim() || CONFIG.DEFAULTS.PROD_CODIGO;
        const prodNome = inputProdNome.value.trim() || CONFIG.DEFAULTS.PROD_NOME;
        const estNome = inputEstNome.value.trim() || CONFIG.DEFAULTS.ESTOQUE_NOME;

        try {
            const prodRes = await ERP_API.consultarProdutoNoOperador(oidStr, cod, prodNome).catch(err => ({ erro: err.message }));
            const estRes = await MM_API.listarEstoques(oidStr).catch(err => ({ erro: err.message, estoques: [] }));

            const estoques = estRes?.estoques || [];
            const estAlvoNorm = normalizarTexto(estNome);
            const estoqueTeste = estoques.find(e => normalizarTexto(e.nome) === estAlvoNorm && e.isActive) ||
                                 estoques.find(e => normalizarTexto(e.nome) === estAlvoNorm) || null;

            const dados = { oid: oidStr, produto: prodRes, estoques, estoqueTeste, estErro: estRes?.erro || '' };
            cacheRaioXPorOid.set(oidStr, dados);
            renderizarRaioX(dados);
            return dados;
        } catch (err) {
            rxProdPill.className = 'vp-rx-pill warn';
            rxProdPill.textContent = 'Erro na consulta';
            rxEstPill.className = 'vp-rx-pill warn';
            rxEstPill.textContent = 'Erro na consulta';
            return null;
        }
    }

    function renderizarRaioX(dados) {
        if (!dados) return;
        const p = dados.produto;
        if (p?.erro) {
            rxProdPill.className = 'vp-rx-pill warn';
            rxProdPill.textContent = 'Falha ERP';
        } else if (p?.encontrado && p.isActive) {
            rxProdPill.className = 'vp-rx-pill ok';
            rxProdPill.textContent = p.productId ? `✓ Ativo (#${p.productId})` : '✓ Ativo';
        } else if (p?.encontrado && !p.isActive) {
            rxProdPill.className = 'vp-rx-pill warn';
            rxProdPill.textContent = '⚠ Inativo';
        } else {
            rxProdPill.className = 'vp-rx-pill new';
            rxProdPill.textContent = '+ Será criado';
        }

        if (dados.estErro) {
            rxEstPill.className = 'vp-rx-pill warn';
            rxEstPill.textContent = 'Falha Portal';
        } else if (dados.estoqueTeste && dados.estoqueTeste.isActive) {
            rxEstPill.className = 'vp-rx-pill ok';
            rxEstPill.textContent = `✓ Ativo (mid #${dados.estoqueTeste.mid})`;
        } else if (dados.estoqueTeste && !dados.estoqueTeste.isActive) {
            rxEstPill.className = 'vp-rx-pill warn';
            rxEstPill.textContent = '⚠ Inativo';
        } else {
            rxEstPill.className = 'vp-rx-pill new';
            rxEstPill.textContent = '+ Será criado';
        }

        popularSelectEstoques(dados.estoques);
        atualizarProntidao();
    }

    // =========================================================================
    // SINCRONIZAÇÃO INICIAL & CARREGAMENTO DE CLIENTES
    // =========================================================================
    function popularSelect(destino, origem) {
        if (origem && origem.options.length > 0) destino.innerHTML = origem.innerHTML;
    }

    async function carregarClientesDoOperador(oid) {
        selCliente.innerHTML = '<option value="">Carregando clientes...</option>';
        try {
            const { clientes, clienteAtivo } = await ERP_API.carregarClientesOperador(oid);
            if (clientes.length === 0) {
                selCliente.innerHTML = '<option value="1">1 — Padrão</option>';
            } else {
                selCliente.innerHTML = clientes.map(c => `<option value="${escHtml(c.cid)}">${escHtml(c.cid)} — ${escHtml(c.nome)}</option>`).join('');
                // Auto-seleciona se tiver apenas 1 cliente, ou 00Estoque no Op #999, ou clienteativo
                if (clientes.length === 1) {
                    selCliente.value = clientes[0].cid;
                } else if (String(oid) === '999') {
                    const est = clientes.find(c => normalizarTexto(c.nome).includes('ESTOQUE'));
                    if (est) selCliente.value = est.cid;
                } else if (clienteAtivo && clientes.some(c => c.cid === clienteAtivo)) {
                    selCliente.value = clienteAtivo;
                }
            }
        } catch (err) {
            selCliente.innerHTML = '<option value="1">1 — Padrão</option>';
            log(`⚠️ Clientes Op #${oid}: ${err.message}`, '#f59e0b');
        }
        atualizarProntidao();
    }

    async function sincronizarTodosPortais(forcar = false) {
        if (sincronizado && !forcar) return;
        if (forcar) {
            cacheClientesPorOid.clear();
            cacheRaioXPorOid.clear();
        }
        setPortalDot('erp', 'loading');
        setPortalDot('mm', 'loading');

        try {
            const erpForm = await ERP_API.carregarFormAddMicroMarket();
            const accForm = await ERP_API.carregarFormAddAccessory();
            const ctxErp = await ERP_API.obterContextoAtual();

            const doc = erpForm.doc;
            setPortalDot('erp', 'ok');

            popularSelect(selPlano, doc.querySelector('select[name="tipo"]'));
            popularSelect(selErpTef, doc.querySelector('select[name="servidor_tef"]'));
            popularSelect(selErpCat, doc.querySelector('select[name="form_category"]'));
            if (accForm?.doc) {
                popularSelect(selTipoTrava, accForm.doc.querySelector('select[name="type_accessory"]'));
            }

            // Operadores lidos exclusivamente do <select name="operador">
            const realOp = doc.querySelector('select[name="operador"], select#operador');
            if (realOp && realOp.options.length > 1) {
                listaOperadores = Array.from(realOp.options)
                    .filter(o => o.value && o.value.trim() !== '')
                    .map(o => ({ oid: o.value.trim(), nome: o.text.replace(/\s+/g, ' ').trim() }));
            }

            const saved = lerStorage();
            const oidIni = saved.operador || ctxErp.oid || inputOperador.value.trim() || '999';
            const opMatch = listaOperadores.find(o => o.oid === oidIni);
            operadorSel = opMatch || { oid: oidIni, nome: oidIni === '999' ? 'VendPago' : `Operador #${oidIni}` };
            inputOperador.value = operadorSel.oid;
            opStatusEl.className = 'vp-op-status ok';
            opStatusEl.textContent = `✓ #${operadorSel.oid} — ${operadorSel.nome}`;

            aplicarPreferenciasSalvas();

            // Clientes + Sessão MicroMarket estritamente sequenciais (evita corrida de PHPSESSID)
            await carregarClientesDoOperador(operadorSel.oid);
            const stMm = await MM_API.verificarSessao();
            if (stMm.ok) setPortalDot('mm', 'ok');
            else await renovarSsoMicroMarket(operadorSel.oid, '1');

            sincronizado = true;
            executarRaioXOperador(operadorSel.oid, { force: forcar });
            log(`✓ Portais sincronizados (${listaOperadores.length} operadores · Op #${operadorSel.oid})`, '#10b981');
        } catch (err) {
            setPortalDot('erp', 'err');
            if (err?.isSessionExpired) {
                log('⚠️ Sessão expirada no ERP. Faça login e clique nos status no topo.', '#f59e0b');
                readinessEl.className = 'vp-readiness err';
                readinessEl.innerHTML = `Sessão expirada no ERP · <a class="vp-tl-link" href="${CONFIG.ERP_ORIGIN}/auth/login" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                return;
            }
            log(`✗ Erro ao sincronizar: ${err.message}`, '#ef4444');
        }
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
        const mudou = operadorSel.oid !== String(oid);
        operadorSel = { oid: String(oid), nome: String(nome) };
        inputOperador.value = operadorSel.oid;
        opSuggestions.style.display = 'none';
        opStatusEl.className = 'vp-op-status ok';
        opStatusEl.textContent = `✓ #${operadorSel.oid} — ${operadorSel.nome}`;
        if (mudou) {
            existingTerminal = null;
            travasAtuaisChips = null;
            mmCheckLine.classList.remove('show');
            travaCheckLine.classList.remove('show');
            renderizarChipsTravas();
        }
        salvarPreferencias();
        await carregarClientesDoOperador(operadorSel.oid);
        executarRaioXOperador(operadorSel.oid, { force: false });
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
    // VISÕES, PRONTIDÃO & TIMELINE
    // =========================================================================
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

    function calcularResumoEtapas() {
        const temTrava = ehMacValido(formatarMac(inputMacTrava.value, false));
        const kitOn = chkKitTeste.checked;
        const usaAutoEstoque = selEstoque.value === '__auto__';
        const rx = cacheRaioXPorOid.get(operadorSel.oid);

        let ativas = 0, puladas = 0;
        const modoAtualizacao = Boolean(existingTerminal);

        // 1. MicroMarket ERP
        if (!modoAtualizacao && stepChecks[1].checked) ativas++; else puladas++;
        // 2. Trava ERP
        if (temTrava && stepChecks[2].checked) ativas++; else puladas++;
        // 3. Produto/Categoria
        if (kitOn && stepChecks[3].checked && !(rx?.produto?.encontrado && rx.produto.isActive)) ativas++; else puladas++;
        // 4. Estoque
        if (kitOn && usaAutoEstoque && stepChecks[4].checked && !(rx?.estoqueTeste?.isActive)) ativas++; else puladas++;
        // 5. Produto no Estoque
        if (kitOn && stepChecks[5].checked) ativas++; else puladas++;
        // 6. Config Terminal
        if (stepChecks[6].checked) ativas++; else puladas++;

        return { ativas, puladas, modoAtualizacao };
    }

    function atualizarProntidao() {
        if (runnerState.executando) {
            readinessEl.className = 'vp-readiness';
            readinessEl.textContent = 'Provisionamento MicroMarket em andamento...';
            btnRun.disabled = true;
            return false;
        }

        const macMm = formatarMac(inputMacMm.value, false);
        const macOk = ehMacValido(macMm);
        const rawTrava = inputMacTrava.value.trim();
        const travaFmt = formatarMac(rawTrava, false);
        const travaInvalida = rawTrava.length > 0 && !ehMacValido(travaFmt);
        const modoAtualizacao = Boolean(existingTerminal);
        const planoOk = modoAtualizacao || !stepChecks[1].checked || Boolean(selPlano.value);

        btnRun.innerHTML = modoAtualizacao
            ? `${svgIcon('refresh', 14)} Atualizar MicroMarket`
            : `${svgIcon('play', 14)} Executar`;

        const pronto = macOk && !travaInvalida && planoOk;
        btnRun.disabled = !pronto;

        readinessEl.className = 'vp-readiness';
        if (!macOk) {
            readinessEl.textContent = 'Informe um MAC MicroMarket válido (12 hex)';
        } else if (travaInvalida) {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'MAC da Trava incompleto (12 hex ou deixe vazio)';
        } else if (!planoOk) {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'Selecione o Plano MicroMarket (ERP)';
        } else {
            const { ativas, puladas } = calcularResumoEtapas();
            readinessEl.innerHTML = modoAtualizacao
                ? `Modo Atualização · <strong>Terminal #${escHtml(existingTerminal.tid)}</strong> · Op #${escHtml(operadorSel.oid)}`
                : `Pronto · <strong>${ativas} etapa(s) ativa(s)</strong> (${puladas} pulada(s)) · Op #${escHtml(operadorSel.oid)}`;
        }
        return pronto;
    }

    // =========================================================================
    // 6. RUNNER DE EXECUÇÃO (6 ETAPAS IDEMPOTENTES)
    // =========================================================================
    async function executarPipeline({ somenteEtapa = null } = {}) {
        if (runnerState.executando) return;
        if (!somenteEtapa && !atualizarProntidao()) return;

        salvarPreferencias();
        fecharMenuOpcoes();

        const macMm = formatarMac(inputMacMm.value, false);
        const macTrava = formatarMac(inputMacTrava.value, false);
        const temTravaNova = ehMacValido(macTrava);
        const oid = operadorSel.oid || inputOperador.value.trim() || '999';
        const cid = selCliente.value || '1';
        const kitOn = chkKitTeste.checked;
        const estSelecionadoVal = selEstoque.value;
        const usaAutoEstoque = estSelecionadoVal === '__auto__';

        const prodCfg = {
            codigo: inputProdCod.value.trim() || CONFIG.DEFAULTS.PROD_CODIGO,
            nome: inputProdNome.value.trim() || CONFIG.DEFAULTS.PROD_NOME,
            preco: inputProdPreco.value.trim() || CONFIG.DEFAULTS.PROD_PRECO,
            mostrarMenu: chkProdMenu.checked
        };
        const estCfg = {
            nome: inputEstNome.value.trim() || CONFIG.DEFAULTS.ESTOQUE_NOME,
            preco: inputEstPreco.value.trim() || CONFIG.DEFAULTS.ESTOQUE_PRECO,
            capacidade: inputEstCap.value.trim() || CONFIG.DEFAULTS.ESTOQUE_CAPACIDADE,
            qtdeDias: inputEstDias.value.trim() || CONFIG.DEFAULTS.ESTOQUE_DIAS
        };
        const tipoTrava = selTipoTrava.value || CONFIG.DEFAULTS.TIPO_TRAVA;

        const emAtualizacao = Boolean(existingTerminal);
        const rodar = (n) => {
            if (somenteEtapa && n < somenteEtapa) return false;
            if (!stepChecks[n].checked) return false;
            if (n === 1 && emAtualizacao) return false;
            if (n === 2 && !temTravaNova) return false;
            if ((n === 3 || n === 4 || n === 5) && !kitOn) return false;
            return true;
        };

        runnerState.executando = true;
        runnerState.cancelar = false;
        runnerState.etapaComFalha = null;

        btnBack.disabled = true;
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;
        postActions.classList.remove('show');
        btnRetryStage.classList.remove('show');
        definirRightView('monitor', 'summary');
        atualizarProntidao();

        if (!somenteEtapa) {
            logBox.innerHTML = '';
            runnerState.productIdUltimo = '';
            runnerState.midUltimo = '';
            setTimelineStep(1, rodar(1) ? '' : 'skip', rodar(1) ? 'Pendente' : 'Pulado', rodar(1) ? 'Aguardando...' : (emAtualizacao ? 'Terminal já existe no operador' : 'Etapa desmarcada'));
            setTimelineStep(2, rodar(2) ? '' : 'skip', rodar(2) ? 'Pendente' : 'Pulado', rodar(2) ? 'Aguardando Etapa 1...' : 'Sem MAC Trava informado');
            setTimelineStep(3, rodar(3) ? '' : 'skip', rodar(3) ? 'Pendente' : 'Pulado', rodar(3) ? 'Aguardando...' : 'Kit Teste desligado');
            setTimelineStep(4, rodar(4) ? '' : 'skip', rodar(4) ? 'Pendente' : 'Pulado', rodar(4) ? 'Aguardando...' : 'Kit Teste desligado');
            setTimelineStep(5, rodar(5) ? '' : 'skip', rodar(5) ? 'Pendente' : 'Pulado', rodar(5) ? 'Aguardando...' : 'Kit Teste desligado');
            setTimelineStep(6, rodar(6) ? '' : 'skip', rodar(6) ? 'Pendente' : 'Pulado', rodar(6) ? 'Aguardando...' : 'Etapa desmarcada');
        }

        log(`🚀 Iniciando Central MicroMarket v${CONFIG.VERSION} · MAC ${macMm} · Op #${oid} · Cli #${cid}`, '#38bdf8');

        let veioDeCadastroNovo = false;
        let teveAviso = false;
        let teveErro = false;
        let etapaAtual = 1;
        let productId = runnerState.productIdUltimo || '';
        let midEstoque = (!usaAutoEstoque && estSelecionadoVal) ? estSelecionadoVal : (runnerState.midUltimo || '');

        // Salva contexto anterior do ERP para registro no log
        const ctxErpAntes = await ERP_API.obterContextoAtual().catch(() => ({ oid: '' }));
        if (ctxErpAntes.oid && ctxErpAntes.oid !== oid) {
            logDebug(() => `Contexto ERP anterior: Op #${ctxErpAntes.oid} (será trocado para Op #${oid} nas etapas de produto).`);
        }

        try {
            // -----------------------------------------------------------------
            // ETAPA 1 — CADASTRO DO MICROMARKET NO ERP
            // -----------------------------------------------------------------
            if (rodar(1) && !runnerState.cancelar) {
                etapaAtual = 1;
                setTimelineStep(1, 'running', 'Verificando...', 'Consultando MAC no ERP...');
                const exist = await ERP_API.consultarTerminalPorMac(macMm);
                if (exist.encontrado) {
                    if (exist.oid && String(exist.oid) !== String(oid)) {
                        const link = exist.editUrl ? `<a class="vp-tl-link" href="${escHtml(exist.editUrl)}" target="_blank" rel="noopener">Abrir no ERP ↗</a>` : '';
                        setTimelineStep(1, 'warn', 'Outro operador', `MAC já cadastrado no Op #${escHtml(exist.oid)} (${escHtml(exist.operadorNome)}).${link}`);
                        log(`⚠ Etapa 1 bloqueada: ${macMm} pertence ao Op #${exist.oid}.`, '#f59e0b');
                        runnerState.etapaComFalha = 1;
                        teveAviso = true;
                        throw { __abortedSoft: true };
                    }
                    const link = exist.editUrl ? `<a class="vp-tl-link" href="${escHtml(exist.editUrl)}" target="_blank" rel="noopener">Abrir ↗</a>` : '';
                    setTimelineStep(1, 'warn', 'Já cadastrado', `⚠ Já cadastrado no Op #${escHtml(oid)} (pulado).${link}`);
                    log(`⚠ Etapa 1: ${macMm} já cadastrado no Op #${oid} — pulado.`, '#f59e0b');
                    teveAviso = true;
                } else {
                    setTimelineStep(1, 'running', 'Cadastrando...', 'Enviando /henger/add-terminal-micromarket...');
                    const resCad = await ERP_API.cadastrarMicroMarket(macMm, {
                        operador: oid,
                        cliente: cid,
                        plano: selPlano.value,
                        servidorTef: selErpTef.value || CONFIG.DEFAULTS.SERVIDOR_TEF,
                        versao: inputErpVersao.value.trim() || CONFIG.DEFAULTS.VERSAO,
                        bridgePort: inputErpBridge.value.trim(),
                        dataDespache: inputErpDespache.value.trim(),
                        formCategory: selErpCat.value || CONFIG.DEFAULTS.FORM_CATEGORY,
                        escolherAdquirente: chkErpAdquirente.checked,
                        observacoes: inputErpObs.value.trim()
                    });
                    if (resCad.status === 'exists') {
                        setTimelineStep(1, 'warn', 'Já cadastrado', escHtml(resCad.detalhe || 'Já existia no ERP (pulado).'));
                        teveAviso = true;
                    } else {
                        veioDeCadastroNovo = true;
                        setTimelineStep(1, 'ok', 'Cadastrado', `Cadastrado no Op #${escHtml(oid)} · ${escHtml(obterTextoSelect(selPlano))}`);
                        log(`✓ Etapa 1 concluída: MicroMarket ${macMm} cadastrado no ERP.`, '#10b981');
                    }
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 2 — CADASTRO DA TRAVA NO ERP (OPCIONAL)
            // -----------------------------------------------------------------
            if (rodar(2) && !runnerState.cancelar) {
                etapaAtual = 2;
                setTimelineStep(2, 'running', 'Verificando...', `Consultando trava ${macTrava} em /accessory...`);
                const travaExist = await ERP_API.consultarTravaPorMac(macTrava);
                if (travaExist.encontrado) {
                    if (travaExist.oid && String(travaExist.oid) !== String(oid)) {
                        const link = `<a class="vp-tl-link" href="${CONFIG.ERP_ORIGIN}/accessory" target="_blank" rel="noopener">Abrir Acessórios ↗</a>`;
                        setTimelineStep(2, 'warn', 'Outro operador', `Trava já cadastrada no Op #${escHtml(travaExist.oid)} (${escHtml(travaExist.operadorNome)}) — transfira antes de vincular.${link}`);
                        log(`⚠ Etapa 2 bloqueada: Trava ${macTrava} pertence ao Op #${travaExist.oid}.`, '#f59e0b');
                        runnerState.etapaComFalha = 2;
                        teveAviso = true;
                        throw { __abortedSoft: true };
                    }
                    setTimelineStep(2, 'warn', 'Já cadastrada', `⚠ Trava já cadastrada no Op #${escHtml(oid)} (pulado).`);
                    log(`⚠ Etapa 2: Trava ${macTrava} já cadastrada no Op #${oid} — pulado.`, '#f59e0b');
                    teveAviso = true;
                } else {
                    setTimelineStep(2, 'running', 'Cadastrando...', `Enviando trava ${macTrava} (Tipo ${tipoTrava})...`);
                    const resTrava = await ERP_API.cadastrarTrava(macTrava, oid, tipoTrava);
                    if (resTrava.status === 'duplicate') {
                        // Fallback de segurança: revalida em /accessory
                        const checkPos = await ERP_API.consultarTravaPorMac(macTrava);
                        if (checkPos.encontrado && (!checkPos.oid || String(checkPos.oid) === String(oid))) {
                            setTimelineStep(2, 'warn', 'Já existia', `⚠ Já existia no operador #${escHtml(oid)} (pulado).`);
                            log(`⚠ Etapa 2: Trava ${macTrava} já existia no Op #${oid} — pulado.`, '#f59e0b');
                            teveAviso = true;
                        } else {
                            runnerState.etapaComFalha = 2;
                            throw new Error(resTrava.detalhe || 'Trava já cadastrada em outro operador.');
                        }
                    } else {
                        setTimelineStep(2, 'ok', 'Cadastrada', `Trava ${escHtml(macTrava)} cadastrada (Tipo ${escHtml(tipoTrava)}).`);
                        log(`✓ Etapa 2 concluída: Trava ${macTrava} cadastrada no Op #${oid}.`, '#10b981');
                    }
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 3 — CATEGORIA & PRODUTO DE TESTE NO ERP (CONTEXTO DO OPERADOR)
            // -----------------------------------------------------------------
            if (rodar(3) && !runnerState.cancelar) {
                etapaAtual = 3;
                setTimelineStep(3, 'running', 'Verificando...', `Trocando contexto ERP para Op #${oid} e checando produto...`);
                const prodExist = await ERP_API.consultarProdutoNoOperador(oid, prodCfg.codigo, prodCfg.nome);
                if (prodExist.encontrado) {
                    productId = prodExist.productId;
                    runnerState.productIdUltimo = productId;
                    if (prodExist.nomeEncontrado) prodCfg.nome = prodExist.nomeEncontrado;
                    if (!prodExist.isActive) {
                        setTimelineStep(3, 'running', 'Reativando...', `Produto #${escHtml(productId)} encontrado INATIVO — reativando automaticamente...`);
                        log(`↻ Etapa 3: Produto "${prodCfg.nome}" (ID #${productId}) está INATIVO no Op #${oid}. Reativando via /produtos/ativar...`, '#38bdf8');
                        const resReat = await ERP_API.reativarProduto(oid, productId, prodExist.ativarUrl);
                        if (resReat?.nomeReal) prodCfg.nome = resReat.nomeReal;
                        setTimelineStep(3, 'ok', 'Reativado', `✓ Produto #${escHtml(productId)} ("${escHtml(prodCfg.nome)}") reativado automaticamente.`);
                        log(`✓ Etapa 3 concluída: Produto #${productId} reativado no Op #${oid}!`, '#10b981');
                    } else {
                        setTimelineStep(3, 'ok', 'Já ativo', `✓ Produto já ativo (ID #${escHtml(productId)} · pulado).`);
                        log(`✓ Etapa 3: Produto "${prodCfg.nome}" já ativo (ID #${productId}) — pulado.`, '#10b981');
                    }
                } else {
                    setTimelineStep(3, 'running', 'Cadastrando...', `Criando produto "${escHtml(prodCfg.nome)}" (multipart)...`);
                    const resProd = await ERP_API.cadastrarProdutoTeste(oid, prodCfg);
                    productId = resProd.productId;
                    runnerState.productIdUltimo = productId;
                    if (resProd.nomeReal) prodCfg.nome = resProd.nomeReal;
                    const catNota = resProd.categoriaCriada ? ' (+ categoria "teste" criada)' : '';
                    const reatNota = resProd.reativado ? ' (reativado)' : '';
                    setTimelineStep(3, 'ok', resProd.reativado ? 'Reativado' : 'Cadastrado', `Produto pronto (ID #${escHtml(productId)} · R$ ${escHtml(prodCfg.preco)})${catNota}${reatNota}.`);
                    log(`✓ Etapa 3 concluída: Produto #${productId} pronto no Op #${oid}${catNota}${reatNota}.`, '#10b981');
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 4 — ESTOQUE DE TESTE (MÁSCARA) NO PORTAL MICROMARKET
            // -----------------------------------------------------------------
            if (rodar(4) && !runnerState.cancelar) {
                etapaAtual = 4;
                if (!usaAutoEstoque && midEstoque) {
                    setTimelineStep(4, 'ok', 'Selecionado', `✓ Estoque escolhido manualmente (mid #${escHtml(midEstoque)}).`);
                    log(`✓ Etapa 4: Usando estoque selecionado manualmente (mid #${midEstoque}).`, '#10b981');
                } else {
                    setTimelineStep(4, 'running', 'Verificando...', `Checando estoque "${escHtml(estCfg.nome)}" no Portal MicroMarket...`);
                    const { estoques } = await MM_API.listarEstoques(oid);
                    const alvoNorm = normalizarTexto(estCfg.nome);
                    const estExist = estoques.find(e => normalizarTexto(e.nome) === alvoNorm && e.isActive);
                    if (estExist) {
                        midEstoque = estExist.mid;
                        runnerState.midUltimo = midEstoque;
                        setTimelineStep(4, 'ok', 'Já ativo', `✓ Estoque "${escHtml(estCfg.nome)}" já ativo (mid #${escHtml(midEstoque)} · pulado).`);
                        log(`✓ Etapa 4: Estoque "${estCfg.nome}" já ativo (mid #${midEstoque}) — pulado.`, '#10b981');
                    } else {
                        setTimelineStep(4, 'running', 'Criando...', `Criando estoque "${escHtml(estCfg.nome)}" via POST /mascaras/add...`);
                        const criado = await MM_API.criarEstoque(oid, estCfg.nome, '');
                        midEstoque = criado.mid;
                        runnerState.midUltimo = midEstoque;
                        setTimelineStep(4, 'ok', 'Criado', `Estoque "${escHtml(estCfg.nome)}" criado (mid #${escHtml(midEstoque)}).`);
                        log(`✓ Etapa 4 concluída: Estoque "${estCfg.nome}" criado (mid #${midEstoque}).`, '#10b981');
                    }
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 5 — PRODUTO NO ESTOQUE (/mascaras/addProduto/mid/{mid})
            // -----------------------------------------------------------------
            if (rodar(5) && !runnerState.cancelar) {
                etapaAtual = 5;
                if (!midEstoque) {
                    runnerState.etapaComFalha = 5;
                    throw new Error('ID do estoque (mid) não definido para vincular o produto.');
                }
                if (!productId) {
                    // Busca productId caso Etapa 3 tenha sido desmarcada/pulada em retry
                    const p = await ERP_API.consultarProdutoNoOperador(oid, prodCfg.codigo, prodCfg.nome);
                    if (p.encontrado && p.productId) productId = p.productId;
                }
                if (!productId) {
                    runnerState.etapaComFalha = 5;
                    throw new Error(`ID do produto (${prodCfg.codigo}) não encontrado no Op #${oid}.`);
                }

                setTimelineStep(5, 'running', 'Verificando...', `Verificando se produto #${escHtml(productId)} já está no estoque #${escHtml(midEstoque)}...`);
                const jaNoEstoque = await MM_API.verificarProdutoNoEstoque(oid, midEstoque, prodCfg.codigo, prodCfg.nome);
                if (jaNoEstoque) {
                    setTimelineStep(5, 'ok', 'Já vinculado', `✓ Cola Teste já está no estoque #${escHtml(midEstoque)} (pulado).`);
                    log(`✓ Etapa 5: Produto ${prodCfg.codigo} já presente no estoque #${midEstoque} — pulado.`, '#10b981');
                } else {
                    setTimelineStep(5, 'running', 'Vinculando...', `Adicionando produto #${escHtml(productId)} ao estoque #${escHtml(midEstoque)}...`);
                    const resAddP = await MM_API.adicionarProdutoNoEstoque(oid, midEstoque, {
                        productId,
                        codigo: prodCfg.codigo,
                        nome: prodCfg.nome,
                        preco: estCfg.preco,
                        capacidade: estCfg.capacidade,
                        qtdeDias: estCfg.qtdeDias
                    });
                    if (resAddP.status === 'exists') {
                        setTimelineStep(5, 'ok', 'Já vinculado', `✓ Produto já constava no estoque #${escHtml(midEstoque)}.`);
                    } else {
                        setTimelineStep(5, 'ok', 'Vinculado', `Produto #${escHtml(productId)} adicionado ao estoque #${escHtml(midEstoque)} (R$ ${escHtml(estCfg.preco)}).`);
                        log(`✓ Etapa 5 concluída: Produto #${productId} vinculado ao estoque #${midEstoque}.`, '#10b981');
                    }
                }
            }

            // -----------------------------------------------------------------
            // ETAPA 6 — CONFIGURAR TERMINAL MICROMARKET (/terminal/edit/tid/{tid})
            // -----------------------------------------------------------------
            if (rodar(6) && !runnerState.cancelar) {
                etapaAtual = 6;
                setTimelineStep(6, 'running', 'Localizando...', `Localizando terminal ${macMm} no Portal MicroMarket...`);
                let tidAlvo = existingTerminal?.tid || '';
                if (!tidAlvo) {
                    const ach = await MM_API.buscarTidTerminal(oid, macMm, { retrySeNovo: veioDeCadastroNovo });
                    if (!ach?.tid) {
                        runnerState.etapaComFalha = 6;
                        throw new Error(`Terminal MicroMarket ${macMm} não localizado no Op #${oid} no Portal MicroMarket.`);
                    }
                    tidAlvo = ach.tid;
                }

                setTimelineStep(6, 'running', 'Configurando...', `Salvando estoque, trava e parâmetros no terminal #${escHtml(tidAlvo)}...`);
                const resTerm = await MM_API.configurarTerminal(oid, tidAlvo, {
                    identificacao: inputIdent.value.trim(),
                    cliente: cid,
                    mascaraMid: kitOn ? midEstoque : (usaAutoEstoque ? '' : midEstoque),
                    macTrava: temTravaNova ? macTrava : '',
                    travasBase: Array.isArray(travasAtuaisChips) ? travasAtuaisChips : null,
                    tipoTrava,
                    monitorar: chkTermMonitorar.checked,
                    mostrarCancelar: selTermCancelar.value,
                    credito: chkTermCredito.checked,
                    debito: chkTermDebito.checked,
                    voucher: chkTermVoucher.checked,
                    compartilharEstoque: chkTermCompartilhar.checked
                });

                const linkConf = `<a class="vp-tl-link" href="${escHtml(resTerm.editUrl)}" target="_blank" rel="noopener">Conferir ↗</a>`;
                const travasTxt = resTerm.travas.length > 0 ? ` · ${resTerm.travas.length} trava(s)` : '';
                const estTxt = midEstoque ? ` · Estoque #${midEstoque}` : '';
                setTimelineStep(6, 'ok', 'Configurado', `Terminal #${escHtml(resTerm.tid)} configurado${estTxt}${travasTxt}.${linkConf}`);
                log(`✓ Etapa 6 concluída: Terminal #${resTerm.tid} salvo no Portal MicroMarket!`, '#10b981');

                // Atualiza cache de Raio-X do operador após provisionamento
                cacheRaioXPorOid.delete(oid);
                executarRaioXOperador(oid, { force: true });
            }
        } catch (err) {
            if (!err?.__abortedSoft) {
                teveErro = true;
                const stErr = runnerState.etapaComFalha || etapaAtual || 1;
                runnerState.etapaComFalha = stErr;
                let msgErr = escHtml(err?.message || 'Erro inesperado');
                if (err?.isSessionExpired) {
                    const isMm = String(err.portal || '').includes('MicroMarket');
                    setPortalDot(isMm ? 'mm' : 'erp', 'err');
                    const loginUrl = isMm ? `${CONFIG.MM_ORIGIN}/auth/login` : `${CONFIG.ERP_ORIGIN}/auth/login`;
                    msgErr += ` <a class="vp-tl-link" href="${loginUrl}" target="_blank" rel="noopener">Abrir Login ↗</a>`;
                }
                setTimelineStep(stErr, 'err', 'Erro', msgErr);
                log(`✗ Erro na Etapa ${stErr}: ${err?.message || err}`, '#ef4444');
            }
        }

        runnerState.executando = false;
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
                mostrarToast('MicroMarket provisionado com avisos.');
            } else {
                tocarSom('success');
                mostrarToast('MicroMarket provisionado com sucesso!');
            }
        }
    }

    // =========================================================================
    // EVENTOS DE UI, VERIFICAR & ATALHOS (ALT+M / ESC)
    // =========================================================================
    function vincularAutoFormatMac(inputEl) {
        inputEl.addEventListener('input', () => {
            const posAntes = inputEl.selectionStart;
            const antes = inputEl.value;
            const hexAntes = limparInvisiveis(antes.slice(0, posAntes)).replace(/[^0-9a-fA-F]/g, '').length;
            const fmt = formatarMac(antes, false);
            if (fmt !== antes) {
                inputEl.value = fmt;
                let novaPos = 0, cont = 0;
                while (novaPos < fmt.length && cont < hexAntes) {
                    if (/[0-9a-f]/i.test(fmt[novaPos])) cont++;
                    novaPos++;
                }
                inputEl.setSelectionRange(novaPos, novaPos);
            }
            if (inputEl === inputMacMm) {
                if (existingTerminal && fmt !== existingTerminal.macLow) {
                    existingTerminal = null;
                    travasAtuaisChips = null;
                    renderizarChipsTravas();
                }
                mmCheckLine.classList.remove('show');
            } else if (inputEl === inputMacTrava) {
                travaCheckLine.classList.remove('show');
            }
            atualizarProntidao();
        });
    }

    vincularAutoFormatMac(inputMacMm);
    vincularAutoFormatMac(inputMacTrava);

    btnVerify.addEventListener('click', async () => {
        const macMm = formatarMac(inputMacMm.value, false);
        if (!ehMacValido(macMm)) {
            mostrarToast('Digite um MAC MicroMarket válido primeiro.');
            inputMacMm.focus();
            return;
        }
        const oid = operadorSel.oid || inputOperador.value.trim() || '999';
        btnVerify.disabled = true;
        mmCheckLine.className = 'vp-status-banner show';
        mmCheckLine.innerHTML = '<div class="vp-check-row"><span>Consultando ERP e Portal MicroMarket...</span></div>';

        try {
            const erpRes = await ERP_API.consultarTerminalPorMac(macMm);
            const mmAch = await MM_API.buscarTidTerminal(oid, macMm).catch(() => null);
            await executarRaioXOperador(oid, { force: true });

            // Também verifica trava se preenchida
            const macTrava = formatarMac(inputMacTrava.value, false);
            if (ehMacValido(macTrava)) {
                const trv = await ERP_API.consultarTravaPorMac(macTrava).catch(() => ({ encontrado: false }));
                if (trv.encontrado && trv.oid && String(trv.oid) !== String(oid)) {
                    travaCheckLine.className = 'vp-status-banner show warn';
                    travaCheckLine.innerHTML = `<div class="vp-check-row"><span>⚠ Trava em outro Op #${escHtml(trv.oid)} (${escHtml(trv.operadorNome)})</span><a href="${CONFIG.ERP_ORIGIN}/accessory" target="_blank" rel="noopener">Acessórios ↗</a></div>`;
                } else if (trv.encontrado) {
                    travaCheckLine.className = 'vp-status-banner show ok';
                    travaCheckLine.innerHTML = `<div class="vp-check-row"><span>✓ Trava já cadastrada no Op #${escHtml(oid)} · Será vinculada (Tipo ${escHtml(selTipoTrava.value)})</span></div>`;
                } else {
                    travaCheckLine.className = 'vp-status-banner show ok';
                    travaCheckLine.innerHTML = `<div class="vp-check-row"><span>✓ Nova trava · Será cadastrada e vinculada (Tipo ${escHtml(selTipoTrava.value)})</span></div>`;
                }
            }

            if (erpRes.encontrado && erpRes.oid && String(erpRes.oid) !== String(oid)) {
                existingTerminal = null;
                travasAtuaisChips = null;
                renderizarChipsTravas();
                const link = erpRes.editUrl ? `<a href="${escHtml(erpRes.editUrl)}" target="_blank" rel="noopener">Abrir no ERP ↗</a>` : '';
                mmCheckLine.className = 'vp-status-banner show warn';
                mmCheckLine.innerHTML = `<div class="vp-check-row"><span>⚠ No ERP em outro Op #${escHtml(erpRes.oid)} (${escHtml(erpRes.operadorNome)})</span>${link}</div>`;
                tocarSom('warn');
            } else if (mmAch?.tid) {
                const det = await MM_API.lerConfigAtualTerminal(oid, mmAch.tid).catch(() => null);
                existingTerminal = {
                    tid: mmAch.tid,
                    nome: det?.nome || mmAch.nome || `micromarket ${macMm}`,
                    mascaraVal: det?.mascaraVal || '',
                    mascaraNome: det?.mascaraNome || 'Nenhum',
                    travas: det?.travas || [],
                    editUrl: mmAch.editUrl,
                    macLow: macMm
                };
                travasAtuaisChips = existingTerminal.travas.map(t => ({ ...t }));
                renderizarChipsTravas();
                if (!inputIdent.value.trim() && existingTerminal.nome) inputIdent.value = existingTerminal.nome;

                mmCheckLine.className = 'vp-status-banner show warn';
                mmCheckLine.innerHTML = `
                    <div class="vp-check-row">
                        <span>🔄 Já existe: ${escHtml(existingTerminal.nome)} (#${escHtml(existingTerminal.tid)}) · Estoque: ${escHtml(existingTerminal.mascaraNome || 'Nenhum')}</span>
                        <a href="${escHtml(existingTerminal.editUrl)}" target="_blank" rel="noopener">Editar ↗</a>
                    </div>
                    <div class="vp-check-sub">Modo Atualização Rápida ativo · Etapa 1 (ERP) será pulada.</div>`;
                tocarSom('scan');
            } else if (erpRes.encontrado) {
                existingTerminal = null;
                travasAtuaisChips = null;
                renderizarChipsTravas();
                mmCheckLine.className = 'vp-status-banner show ok';
                mmCheckLine.innerHTML = `<div class="vp-check-row"><span>✓ Já no ERP (Op #${escHtml(oid)}) · Pronto para configurar no Portal</span></div>`;
                tocarSom('scan');
            } else {
                existingTerminal = null;
                travasAtuaisChips = null;
                renderizarChipsTravas();
                mmCheckLine.className = 'vp-status-banner show ok';
                mmCheckLine.innerHTML = `<div class="vp-check-row"><span>✓ Novo no ERP · Pronto p/ cadastrar e configurar</span></div>`;
                tocarSom('scan');
            }
        } catch (err) {
            mmCheckLine.className = 'vp-status-banner show err';
            mmCheckLine.innerHTML = `<div class="vp-check-row"><span>✗ ${escHtml(err.message)}</span></div>`;
        } finally {
            btnVerify.disabled = false;
            atualizarProntidao();
        }
    });

    btnRaiox.addEventListener('click', () => executarRaioXOperador(operadorSel.oid, { force: true }));

    advToggle.addEventListener('click', () => {
        const open = advBox.classList.toggle('open');
        advToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        advToggleLbl.textContent = open ? 'Recolher ▴' : 'Avançado ▾';
    });

    [selCliente, selPlano, chkKitTeste, selEstoque, selErpTef, inputErpVersao, selErpCat,
     inputProdNome, inputProdCod, inputProdPreco, inputEstPreco, inputEstNome, selTipoTrava, chkProdMenu,
     stepChecks[1], stepChecks[2], stepChecks[3], stepChecks[4], stepChecks[5], stepChecks[6]].forEach(el => {
        el.addEventListener('change', () => { salvarPreferencias(); atualizarResumosUi(); atualizarProntidao(); });
        el.addEventListener('input', () => { atualizarResumosUi(); atualizarProntidao(); });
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
    btnRun.addEventListener('click', () => executarPipeline());
    btnRetryStage.addEventListener('click', () => {
        if (runnerState.etapaComFalha) executarPipeline({ somenteEtapa: runnerState.etapaComFalha });
    });
    btnStop.addEventListener('click', () => {
        runnerState.cancelar = true;
        btnStop.disabled = true;
        log('⏹️ Parada solicitada...', '#f59e0b');
    });

    btnNovo.addEventListener('click', () => {
        existingTerminal = null;
        travasAtuaisChips = null;
        inputMacMm.value = '';
        inputMacTrava.value = '';
        inputIdent.value = '';
        mmCheckLine.classList.remove('show');
        travaCheckLine.classList.remove('show');
        renderizarChipsTravas();
        definirRightView('config');
        atualizarProntidao();
        inputMacMm.focus();
        mostrarToast('Pronto para o próximo MicroMarket!');
    });

    function abrirModal() {
        host.style.zIndex = '1000012';
        overlay.classList.add('open');
        atualizarIndicadoresOpcoes();
        atualizarResumosUi();
        if (!sincronizado) sincronizarTodosPortais(false);
        else atualizarProntidao();
        inputMacMm.focus();
    }

    function fecharModal() {
        fecharMenuOpcoes();
        opSuggestions.style.display = 'none';
        overlay.classList.remove('open');
        host.style.zIndex = '999987';
    }

    launcherBtn.addEventListener('click', abrirModal);
    btnClose.addEventListener('click', fecharModal);

    document.addEventListener('click', (e) => {
        const path = e.composedPath ? e.composedPath() : [];
        if (!path.some(el => el?.classList?.contains('vp-opts-wrap'))) fecharMenuOpcoes();
        if (!path.some(el => el?.classList?.contains('vp-op-wrap'))) opSuggestions.style.display = 'none';
    });

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'm') {
            e.preventDefault();
            if (overlay.classList.contains('open')) fecharModal();
            else abrirModal();
        } else if (e.key === 'Escape' && overlay.classList.contains('open')) {
            if (optsMenu.classList.contains('open')) fecharMenuOpcoes();
            else fecharModal();
        }
    });

    function conectarStatusGuardiao() {
        const g = getGuard();
        if (!g || typeof g.onStatusChange !== 'function') return false;
        const aplicar = (st) => {
            if (!st) return;
            if (st.erp === 'ok' || st.erp === 'err' || st.erp === 'loading') setPortalDot('erp', st.erp);
            if (st.micromarket === 'ok' || st.micromarket === 'err' || st.micromarket === 'loading') setPortalDot('mm', st.micromarket);
        };
        try {
            if (typeof g.getStatus === 'function') aplicar(g.getStatus());
            g.onStatusChange(aplicar);
            return true;
        } catch (_) {
            return false;
        }
    }
    if (!conectarStatusGuardiao()) {
        setTimeout(conectarStatusGuardiao, 1200);
    }

    aplicarPreferenciasSalvas();
})();
