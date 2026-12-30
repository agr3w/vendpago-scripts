// ==UserScript==
// @name         VendPago & PayBlu - Central de Automação em Lote (All-in-One)
// @namespace    https://portalpayblu.com.br/
// @version      10.4
// @description  Central VendPago & PayBlu v10.4: Perfil pessoal por usuário (modal refinado de 1ª configuração para e-mail Private Label, saldo e pulsos) + Guardião de Sessão + escritas ERP serializadas.
// @author       Weslley Kampa
// @match        https://www.portalpayblu.com.br/*
// @match        https://www.erpvending.com.br/*
// @match        https://agr3w.github.io/vendpago-scripts/*
// @updateURL    https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-lote.user.js
// @downloadURL  https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-lote.user.js
// @connect      www.erpvending.com.br
// @connect      erpvending.com.br
// @connect      www.portalpayblu.com.br
// @connect      portalpayblu.com.br
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==

(function () {
    'use strict';

    (function registerVpInstalled() {
        try {
            const w = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            w.__VP_INSTALLED__ = w.__VP_INSTALLED__ || {};
            w.__VP_INSTALLED__['central-lote'] = { id: 'central-lote', name: 'VendPago & PayBlu - Central de Automação em Lote', version: '10.4' };
            try { w.dispatchEvent(new w.CustomEvent('vp-script-registered', { detail: { id: 'central-lote', version: '10.4' } })); } catch (_) {}
        } catch (_) {}
    })();
    if (window.location.hostname === 'agr3w.github.io') return;

    const STORAGE_KEY = 'vp_automacao_state_v100';
    const PROFILE_STORAGE_KEY = 'vp_lote_user_profile_v1';
    const FALLBACK_STORAGE_KEYS = ['vp_automacao_state_v90'];
    const OP_CACHE_KEY = 'vp_operadores_cache_v81';
    const OP_CACHE_TTL_MS = 30 * 60 * 1000;
    const sharedParser = new DOMParser();
    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

    // =========================================================================
    // ESCUDO ANTI-TRAVA (ERP & PAYBLU — MUTATIONOBSERVER ZERO-CPU)
    // =========================================================================
    function destravarTelaNativa() {
        try {
            const loadingOverlay = document.getElementById('carregando');
            if (loadingOverlay) {
                if (loadingOverlay.classList.contains('show-carregando')) {
                    loadingOverlay.classList.remove('show-carregando');
                }
                if (loadingOverlay.getAttribute('aria-hidden') !== 'true') {
                    loadingOverlay.setAttribute('aria-hidden', 'true');
                }
                if (loadingOverlay.style.display !== 'none') {
                    loadingOverlay.style.display = 'none';
                }
            }
            if (typeof pageWin.desabilitarEventoCarregando === 'function') {
                pageWin.desabilitarEventoCarregando();
            }
        } catch (_) {}
    }

    function observarOverlayCarregando() {
        const anexar = (el) => {
            destravarTelaNativa();
            const obs = new MutationObserver(() => destravarTelaNativa());
            obs.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
        };
        const existente = document.getElementById('carregando');
        if (existente) {
            anexar(existente);
        } else if (document.body) {
            const bodyObs = new MutationObserver(() => {
                const alvo = document.getElementById('carregando');
                if (alvo) {
                    bodyObs.disconnect();
                    anexar(alvo);
                }
            });
            bodyObs.observe(document.body, { childList: true, subtree: true });
        }
    }

    if (window.location.pathname === '/' || window.location.pathname === '/index') {
        try {
            const origOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function (method, url) {
                if (typeof url === 'string' && (
                    url.includes('?tipo=') ||
                    url.includes('ranking') ||
                    url.includes('dashboard') ||
                    url.includes('faturamento') ||
                    url.includes('ultimas-atividades') ||
                    url.includes('clarity.ms')
                )) {
                    this._vpBlocked = true;
                }
                return origOpen.apply(this, arguments);
            };
            const origSend = XMLHttpRequest.prototype.send;
            XMLHttpRequest.prototype.send = function () {
                if (this._vpBlocked) {
                    destravarTelaNativa();
                    return;
                }
                return origSend.apply(this, arguments);
            };
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', observarOverlayCarregando, { once: true });
            } else {
                observarOverlayCarregando();
            }
        } catch (_) {}
    }

    // =========================================================================
    // ÍCONES VETORIAIS (LUCIDE SVG INLINE)
    // =========================================================================
    const ICONS = {
        zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
        search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        unlock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
        bug: '<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
        volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
        volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
        minimize: '<line x1="5" x2="19" y1="12" y2="12"/>',
        maximize: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
        close: '<line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>',
        play: '<polygon points="6 3 20 12 6 21 6 3"/>',
        stop: '<rect width="14" height="14" x="5" y="5" rx="2"/>',
        copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
        refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
        save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
        extLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
        layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
        wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
        activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        flask: '<path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
        chevronDown: '<path d="m6 9 6 6 6-6"/>',
        arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
        arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
    };

    function svgIcon(name, size = 14, cls = '') {
        return `<svg class="vp-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
    }

    // =========================================================================
    // MOTOR DE ÁUDIO SINTETIZADO & CONFETE NATIVO (SEM CDN EXTERNA)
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
            const tocarNota = (freq, inicio, duracao, ganho = 0.06, onda = 'sine') => {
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
                tocarNota(980, agora, 0.07, 0.045, 'sine');
            } else if (tipo === 'success') {
                tocarNota(523.25, agora, 0.14, 0.06, 'triangle');
                tocarNota(659.25, agora + 0.08, 0.16, 0.06, 'triangle');
                tocarNota(783.99, agora + 0.16, 0.24, 0.07, 'triangle');
            } else if (tipo === 'error') {
                tocarNota(240, agora, 0.12, 0.06, 'sawtooth');
                tocarNota(190, agora + 0.13, 0.18, 0.055, 'sawtooth');
            }
        } catch (_) {}
    }

    function dispararConfete() {
        try {
            if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
            const cv = document.createElement('canvas');
            cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1000050;';
            cv.width = window.innerWidth;
            cv.height = window.innerHeight;
            document.body.appendChild(cv);
            const ctx = cv.getContext('2d');
            const cores = ['#00519c', '#0056b5', '#1483c1', '#26b158', '#38bdf8', '#f59e0b'];
            const ps = Array.from({ length: 68 }, () => {
                const ang = (-Math.PI / 2) + (Math.random() - 0.5) * 1.25;
                const spd = 7 + Math.random() * 11;
                return {
                    x: cv.width * 0.5, y: cv.height * 0.72,
                    vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                    w: 6 + Math.random() * 5, h: 4 + Math.random() * 4,
                    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.25,
                    cor: cores[(Math.random() * cores.length) | 0], alpha: 1
                };
            });
            let frame = 0;
            const step = () => {
                ctx.clearRect(0, 0, cv.width, cv.height);
                let vivos = 0;
                for (const p of ps) {
                    p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.vx *= 0.99; p.rot += p.vr;
                    if (frame > 55) p.alpha = Math.max(0, p.alpha - 0.028);
                    if (p.alpha > 0 && p.y < cv.height + 20) {
                        vivos++;
                        ctx.save(); ctx.globalAlpha = p.alpha; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
                        ctx.fillStyle = p.cor; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
                    }
                }
                if (vivos > 0 && ++frame < 130) requestAnimationFrame(step);
                else cv.remove();
            };
            requestAnimationFrame(step);
        } catch (_) {}
    }

    // =========================================================================
    // SHADOW DOM HOST & DESIGN SYSTEM v10.1-B (VARIANTE B)
    // =========================================================================
    const host = document.createElement('div');
    host.id = 'vp-command-center-host';
    host.style.cssText = 'position:fixed; z-index:999999; pointer-events:none; inset:0;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
        :host {
            --vp-navy: #003366;
            --vp-blue: #00519c;
            --vp-blue-mid: #0056b5;
            --vp-blue-soft: #eef6fc;
            --vp-bg: #f4f7fa;
            --vp-surface: #ffffff;
            --vp-surface-alt: #f8fafc;
            --vp-border: #dbe4ee;
            --vp-border-strong: #cbd5e1;
            --vp-text: #0f172a;
            --vp-text-2: #334155;
            --vp-muted: #64748b;
            --vp-ok: #15803d;
            --vp-ok-bg: #dcfce7;
            --vp-ok-border: #86efac;
            --vp-err: #dc2626;
            --vp-err-bg: #fee2e2;
            --vp-err-border: #fca5a5;
            --vp-warn: #b45309;
            --vp-warn-bg: #fef3c7;
            --vp-radius: 12px;
            --vp-radius-input: 9px;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color-scheme: light;
        }
        * { box-sizing: border-box; }
        .vp-ico { display: inline-block; vertical-align: middle; flex-shrink: 0; }

        :where(button, input, select, textarea):focus-visible {
            outline: 2px solid var(--vp-blue-mid);
            outline-offset: 2px;
        }

        @keyframes vpSpringIn {
            0% { opacity: 0; transform: scale(0.95) translateY(14px); }
            100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes vpFadeOverlay { 0% { opacity: 0; } 100% { opacity: 1; } }
        @keyframes vpPopIn {
            0% { opacity: 0; transform: scale(0.94) translateY(-4px); }
            100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes vpSlideViewIn {
            0% { opacity: 0; transform: translateX(8px); }
            100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes vpShimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
        }
        @keyframes vpPulseRing {
            0% { box-shadow: 0 0 0 0 rgba(0, 86, 181, 0.45); }
            70% { box-shadow: 0 0 0 7px rgba(0, 86, 181, 0); }
            100% { box-shadow: 0 0 0 0 rgba(0, 86, 181, 0); }
        }
        @keyframes vpFlashField {
            0% { background-color: #dbeafe; border-color: #0056b5; }
            100% { background-color: #ffffff; border-color: #cbd5e1; }
        }
        @keyframes vpSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .vp-spin { animation: vpSpin 1.1s linear infinite; }
        .vp-flash { animation: vpFlashField 0.7s ease; }

        /* BOTÃO FLUTUANTE & MINI-DOCK */
        #vp-allinone-btn {
            pointer-events: auto; position: fixed; bottom: 18px; right: 18px;
            background: linear-gradient(135deg, #003366 0%, #0056b5 100%);
            color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 12px; padding: 10px 16px; font-size: 13px; font-weight: 700;
            cursor: pointer; box-shadow: 0 8px 24px rgba(0, 51, 102, 0.32);
            display: flex; align-items: center; gap: 8px;
            transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        #vp-allinone-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0, 81, 156, 0.42); }
        #vp-allinone-btn:active { transform: scale(0.97); }
        #vp-allinone-btn kbd {
            background: rgba(255, 255, 255, 0.18); color: #fff; padding: 2px 6px;
            border-radius: 5px; font-size: 10px; font-weight: 700;
            border: 1px solid rgba(255, 255, 255, 0.3); font-family: inherit;
        }

        #vp-minidock {
            pointer-events: auto; display: none; position: fixed; bottom: 18px; right: 18px;
            background: rgba(255, 255, 255, 0.96); backdrop-filter: blur(12px);
            border: 1px solid #93c5fd; border-left: 4px solid #0056b5;
            border-radius: 12px; padding: 10px 14px; min-width: 280px; max-width: 350px;
            box-shadow: 0 12px 32px rgba(0, 51, 102, 0.22);
            animation: vpSpringIn 0.22s ease-out;
        }
        #vp-minidock.visible { display: flex; flex-direction: column; gap: 6px; }
        .vp-dock-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .vp-dock-title { font-size: 12px; font-weight: 800; color: #003366; display: flex; align-items: center; gap: 6px; }
        .vp-dock-sub { font-size: 11px; color: #475569; font-family: 'Consolas', monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .vp-dock-btn {
            background: #eef6fc; color: #00519c; border: 1px solid #bae6fd;
            border-radius: 7px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 4px; transition: all 0.15s;
        }
        .vp-dock-btn:hover { background: #0056b5; color: #fff; }
        .vp-dock-bar { height: 5px; width: 100%; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
        .vp-dock-fill {
            height: 100%; width: 0%; border-radius: 99px; transition: width 0.25s ease;
            background: linear-gradient(90deg, #0056b5, #38bdf8, #16a34a);
            background-size: 200% 100%; animation: vpShimmer 2s linear infinite;
        }

        /* OVERLAY & MODAL SHELL */
        #vp-modal-overlay {
            pointer-events: auto; display: none; position: fixed; inset: 0;
            background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(5px);
            align-items: center; justify-content: center; padding: 14px;
        }
        #vp-modal-overlay.open { display: flex; animation: vpFadeOverlay 0.16s ease forwards; }

        #vp-modal-card {
            background: var(--vp-bg); color: var(--vp-text);
            width: 96vw; max-width: 1140px; height: 88vh; max-height: 760px;
            border-radius: 16px; border: 1px solid rgba(255, 255, 255, 0.8);
            border-top: 4px solid var(--vp-blue);
            box-shadow: 0 28px 64px rgba(0, 32, 66, 0.30), 0 0 0 1px rgba(0, 81, 156, 0.12);
            display: flex; flex-direction: column; overflow: hidden; position: relative;
        }
        #vp-modal-overlay.open #vp-modal-card {
            animation: vpSpringIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 99px; }
        ::-webkit-scrollbar-thumb:hover { background: var(--vp-blue-mid); }

        /* HEADER MINIMALISTA */
        .vp-topbar {
            display: flex; align-items: center; justify-content: space-between; gap: 12px;
            padding: 11px 20px; background: var(--vp-surface);
            border-bottom: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .vp-brand-icon {
            width: 34px; height: 34px; border-radius: 10px;
            background: linear-gradient(135deg, #003366, #0056b5); color: #ffffff;
            display: flex; align-items: center; justify-content: center; flex-shrink: 0;
            box-shadow: 0 4px 10px rgba(0, 81, 156, 0.25);
        }
        .vp-brand h3 {
            margin: 0; font-size: 16px; font-weight: 800; color: var(--vp-navy);
            letter-spacing: -0.3px; display: flex; align-items: center; gap: 8px; white-space: nowrap;
        }
        .vp-badge {
            background: #e0f2fe; color: var(--vp-blue); border: 1px solid #bae6fd;
            font-size: 10.5px; padding: 2px 8px; border-radius: 99px; font-weight: 800;
        }

        .vp-topbar-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

        #vp-session-pill {
            display: inline-flex; align-items: center; gap: 7px; padding: 6px 11px;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border-strong); border-radius: 99px;
            font-size: 11.5px; font-weight: 700; color: var(--vp-text-2); cursor: pointer;
            transition: all 0.15s ease;
        }
        #vp-session-pill:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-navy); }
        .vp-sess-item { display: inline-flex; align-items: center; gap: 5px; }
        .vp-sess-sep { color: #cbd5e1; font-weight: 900; }
        .vp-sess-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; transition: background 0.2s; }
        .vp-sess-dot.ok { background: #16a34a; box-shadow: 0 0 6px rgba(22, 163, 74, 0.5); }
        .vp-sess-dot.err { background: #dc2626; box-shadow: 0 0 6px rgba(220, 38, 38, 0.5); }
        .vp-sess-dot.warn { background: #d97706; }

        /* DROPDOWN FERRAMENTAS */
        .vp-tools-wrap { position: relative; }
        .vp-icon-btn {
            background: var(--vp-surface); color: var(--vp-text-2); border: 1px solid var(--vp-border-strong);
            border-radius: 9px; padding: 6px 11px; font-size: 12px; font-weight: 600; cursor: pointer;
            display: inline-flex; align-items: center; gap: 6px; font-family: inherit;
            transition: background 0.14s, border-color 0.14s, color 0.14s, transform 0.12s;
        }
        .vp-icon-btn:hover { background: var(--vp-blue-soft); color: var(--vp-blue); border-color: #93c5fd; }
        .vp-icon-btn:active { transform: scale(0.97); }
        .vp-icon-btn.active { background: #e0f2fe; color: var(--vp-blue); border-color: #38bdf8; }
        .vp-icon-btn.vp-close-btn:hover { background: #fef2f2; color: var(--vp-err); border-color: #fca5a5; }
        .vp-icon-btn.icon-only { padding: 6px 8px; }
        .vp-icon-btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

        #vp-tools-menu {
            display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 60;
            width: 248px; background: var(--vp-surface); border: 1px solid var(--vp-border-strong);
            border-radius: 12px; padding: 6px;
            box-shadow: 0 16px 36px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.06);
            transform-origin: top right;
        }
        #vp-tools-menu.open { display: flex; flex-direction: column; gap: 2px; animation: vpPopIn 0.16s ease-out; }
        .vp-menu-item {
            width: 100%; background: transparent; border: none; border-radius: 8px;
            padding: 8px 10px; font-size: 12.5px; font-weight: 600; color: var(--vp-text);
            cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px;
            text-align: left; font-family: inherit; transition: background 0.12s, color 0.12s;
        }
        .vp-menu-item:hover { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-menu-left { display: inline-flex; align-items: center; gap: 8px; }
        .vp-menu-sep { height: 1px; background: #e2e8f0; margin: 4px 6px; }
        .vp-menu-pill {
            font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px;
            background: #e2e8f0; color: #475569;
        }
        .vp-menu-pill.on { background: #dcfce7; color: #15803d; }

        /* BARRA DE INTENÇÃO (4 ABAS GRANDES) */
        .vp-intent-bar {
            display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
            padding: 10px 20px; background: #edf2f7;
            border-bottom: 1px solid var(--vp-border); flex-shrink: 0;
            transition: opacity 0.18s ease;
        }
        .vp-intent-bar.locked { opacity: 0.55; pointer-events: none; }
        .vp-intent-tab {
            background: rgba(255, 255, 255, 0.72); color: var(--vp-text-2);
            border: 1.5px solid transparent; border-radius: 11px;
            padding: 10px 12px; font-size: 13px; font-weight: 700; cursor: pointer;
            display: flex; align-items: center; justify-content: center; gap: 8px;
            font-family: inherit; transition: all 0.16s ease;
        }
        .vp-intent-tab:hover { background: var(--vp-surface); color: var(--vp-navy); border-color: #cbd5e1; }
        .vp-intent-tab:active { transform: scale(0.985); }
        .vp-intent-tab.active {
            background: var(--vp-surface); color: var(--vp-blue);
            border-color: var(--vp-blue-mid);
            box-shadow: 0 4px 12px rgba(0, 81, 156, 0.12);
        }
        .vp-intent-tab.active .vp-ico { color: var(--vp-blue-mid); }

        /* WORKSPACE 2 COLUNAS (0.90fr / 1.10fr) */
        .vp-workspace {
            display: grid; grid-template-columns: 0.90fr 1.10fr; gap: 18px;
            padding: 18px 22px; flex: 1; min-height: 0; overflow: hidden;
        }
        @media (max-width: 900px) {
            .vp-workspace { grid-template-columns: 1fr; overflow-y: auto; }
        }

        .vp-panel {
            background: var(--vp-surface); border: 1px solid var(--vp-border);
            border-radius: 14px; padding: 16px 18px;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
            display: flex; flex-direction: column; min-height: 0; overflow: hidden;
        }
        .vp-panel-scroll {
            flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px;
        }

        .vp-step-head {
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            margin-bottom: 12px; flex-shrink: 0;
        }
        .vp-step-title {
            display: flex; align-items: center; gap: 9px;
            font-size: 15px; font-weight: 800; color: var(--vp-navy); letter-spacing: -0.2px;
        }
        .vp-step-num {
            width: 24px; height: 24px; border-radius: 7px;
            background: var(--vp-blue); color: #ffffff;
            display: inline-flex; align-items: center; justify-content: center;
            font-size: 12.5px; font-weight: 800; flex-shrink: 0;
        }

        /* PÍLULA DE RETORNO INTELIGENTE */
        #vp-btn-view-last {
            display: none; align-items: center; gap: 5px;
            background: var(--vp-blue-soft); color: var(--vp-blue);
            border: 1px solid #bae6fd; border-radius: 99px;
            padding: 4px 11px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; font-family: inherit; transition: all 0.14s ease;
        }
        #vp-btn-view-last:hover { background: var(--vp-blue-mid); color: #ffffff; border-color: var(--vp-blue-mid); }

        /* COLUNA ESQUERDA: MACs */
        .vp-mac-meta { display: flex; align-items: center; gap: 8px; }
        .vp-mac-counter {
            font-size: 11.5px; font-weight: 700; padding: 3px 10px; border-radius: 99px;
            background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0;
        }
        .vp-mac-counter.ok { background: var(--vp-ok-bg); color: #166534; border-color: var(--vp-ok-border); }
        .vp-mac-counter.warn { background: var(--vp-warn-bg); color: #92400e; border-color: #fde68a; }
        .vp-link-clear {
            background: none; border: none; color: var(--vp-muted); font-size: 12px;
            font-weight: 600; cursor: pointer; padding: 2px 4px; font-family: inherit;
        }
        .vp-link-clear:hover { color: var(--vp-err); text-decoration: underline; }
        .vp-link-clear:disabled { opacity: 0.45; cursor: not-allowed; text-decoration: none; }

        #vp-macs-list {
            width: 100%; min-height: 150px; flex: 1; resize: none;
            font-family: 'Consolas', 'Cascadia Code', monospace; font-size: 13px; line-height: 1.55;
            background: var(--vp-surface-alt); border: 1.5px solid var(--vp-border-strong);
            border-radius: 10px; padding: 11px 13px; color: var(--vp-text); outline: none;
            transition: border-color 0.15s, box-shadow 0.15s, background 0.15s, opacity 0.15s;
        }
        #vp-macs-list:focus { background: var(--vp-surface); border-color: var(--vp-blue-mid); box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.13); }
        #vp-macs-list[readonly] { background: #f1f5f9; color: #475569; border-color: #dbe4ee; cursor: default; }

        #vp-chips-wrap { display: none; flex-direction: column; gap: 7px; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #dbe4ee; flex-shrink: 0; }
        #vp-chips-wrap.has-items { display: flex; }
        .vp-chips-hint { font-size: 11.5px; color: var(--vp-muted); font-weight: 500; }
        #vp-mac-chips { display: flex; flex-wrap: wrap; gap: 6px; max-height: 118px; overflow-y: auto; }
        .vp-chip {
            display: inline-flex; align-items: center; gap: 6px;
            padding: 4px 10px; border-radius: 99px; font-family: 'Consolas', monospace;
            font-size: 11.5px; font-weight: 700; cursor: pointer;
            border: 1px solid #cbd5e1; background: #f1f5f9; color: var(--vp-text-2);
            transition: all 0.15s ease;
        }
        .vp-chip-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; }
        .vp-chip-edit { font-size: 10px; opacity: 0.55; font-family: inherit; }
        .vp-chip:hover { border-color: var(--vp-blue-mid); background: var(--vp-blue-soft); color: var(--vp-navy); transform: translateY(-1px); }
        .vp-chip:hover .vp-chip-edit { opacity: 1; color: var(--vp-blue-mid); }
        .vp-chip.running {
            background: linear-gradient(90deg, #e0f2fe, #bae6fd, #e0f2fe);
            background-size: 200% 100%; animation: vpShimmer 1.4s linear infinite;
            border-color: var(--vp-blue-mid); color: var(--vp-navy);
        }
        .vp-chip.running .vp-chip-dot { background: var(--vp-blue-mid); animation: vpPulseRing 1.2s infinite; }
        .vp-chip.ok { background: var(--vp-ok-bg); border-color: var(--vp-ok-border); color: #166534; }
        .vp-chip.ok .vp-chip-dot { background: #16a34a; }
        .vp-chip.err { background: var(--vp-err-bg); border-color: var(--vp-err-border); color: #991b1b; }
        .vp-chip.err .vp-chip-dot { background: var(--vp-err); }

        /* COLUNA DIREITA: ALTERNÂNCIA DE VISÃO (CONFIG <-> MONITOR) */
        .vp-right-view {
            display: none; flex-direction: column; flex: 1; min-height: 0; overflow: hidden;
        }
        .vp-right-view.active {
            display: flex; animation: vpSlideViewIn 200ms ease-out;
        }

        /* MODO 1: CONFIGURAÇÃO */
        .vp-form-stack { display: flex; flex-direction: column; gap: 14px; }
        .vp-field { display: flex; flex-direction: column; gap: 5px; }
        .vp-lbl {
            display: flex; align-items: center; justify-content: space-between;
            font-size: 12px; font-weight: 700; color: var(--vp-text-2);
        }
        .vp-lbl-note { font-weight: 500; color: var(--vp-muted); font-size: 11px; }
        .vp-lbl-btn {
            background: none; border: none; color: var(--vp-blue-mid); font-size: 11.5px; font-weight: 700;
            cursor: pointer; padding: 0 2px; display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
        }
        .vp-lbl-btn:hover { text-decoration: underline; }

        input[type="text"], input[type="email"], input[type="number"], select, textarea {
            width: 100%; background: var(--vp-surface); border: 1.5px solid var(--vp-border-strong);
            border-radius: var(--vp-radius-input); color: var(--vp-text);
            padding: 8px 12px; font-size: 13.5px; font-family: inherit; outline: none;
            transition: border-color 0.15s, box-shadow 0.15s;
        }
        input[type="text"], input[type="email"], input[type="number"], select { height: 40px; }
        input[type="text"]:focus, input[type="email"]:focus, input[type="number"]:focus, select:focus, textarea:focus {
            border-color: var(--vp-blue-mid); box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.13);
        }

        .vp-compact-inputs input[type="text"],
        .vp-compact-inputs input[type="email"],
        .vp-compact-inputs input[type="number"],
        .vp-compact-inputs select { height: 37px; font-size: 13px; padding: 7px 11px; }

        .vp-op-wrap { position: relative; }
        .vp-op-status {
            margin-top: 2px; font-size: 12px; font-weight: 600; min-height: 18px;
            display: flex; align-items: center; gap: 5px; line-height: 1.3;
        }
        .vp-op-status.ok { color: var(--vp-ok); }
        .vp-op-status.warn { color: var(--vp-warn); }
        .vp-op-status.err { color: var(--vp-err); }
        .vp-op-status.info { color: var(--vp-muted); }
        .vp-op-status.loading { color: var(--vp-blue-mid); }

        #vp-op-suggestions {
            display: none; position: absolute; left: 0; right: 0; top: 64px; z-index: 50;
            background: var(--vp-surface); border: 1.5px solid var(--vp-blue-mid); border-radius: 10px;
            box-shadow: 0 14px 30px rgba(0, 51, 102, 0.18); max-height: 200px; overflow-y: auto;
        }
        .vp-op-item {
            padding: 9px 12px; font-size: 12.5px; color: #1e293b; cursor: pointer; display: flex;
            justify-content: space-between; align-items: center; gap: 8px;
            border-bottom: 1px solid #f1f5f9; transition: background 0.12s;
        }
        .vp-op-item:last-child { border-bottom: none; }
        .vp-op-item:hover { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-op-item-id { font-family: 'Consolas', monospace; font-size: 11.5px; color: var(--vp-blue-mid); font-weight: 700; flex-shrink: 0; }

        /* SWITCHES */
        .vp-switch {
            display: inline-flex; align-items: center; gap: 9px; cursor: pointer;
            font-size: 13px; font-weight: 700; color: var(--vp-text); user-select: none;
        }
        .vp-switch input[type="checkbox"] {
            appearance: none; -webkit-appearance: none; width: 34px; height: 20px;
            background: #cbd5e1; border-radius: 99px; position: relative; cursor: pointer;
            transition: background 0.18s ease; flex-shrink: 0; outline: none; margin: 0; border: none; padding: 0;
        }
        .vp-switch input[type="checkbox"]::after {
            content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px;
            border-radius: 50%; background: #ffffff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
            transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .vp-switch input[type="checkbox"]:checked { background: var(--vp-blue-mid); }
        .vp-switch input[type="checkbox"]:checked::after { transform: translateX(14px); }
        .vp-switch.sm { font-size: 12px; color: var(--vp-text-2); font-weight: 600; }

        /* CARTÃO COLAPSÁVEL: PADRÃO DE BANCADA & OPÇÕES AVANÇADAS */
        .vp-collapse-card {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 12px; overflow: hidden; transition: border-color 0.15s;
        }
        .vp-collapse-card:hover { border-color: #93c5fd; }
        .vp-collapse-head {
            width: 100%; background: transparent; border: none; padding: 12px 14px;
            display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
            cursor: pointer; text-align: left; font-family: inherit;
        }
        .vp-collapse-title { font-size: 13px; font-weight: 800; color: var(--vp-navy); }
        .vp-collapse-summary { font-size: 12px; color: var(--vp-muted); margin-top: 3px; line-height: 1.4; font-weight: 500; }
        .vp-collapse-toggle { font-size: 12px; font-weight: 700; color: var(--vp-blue-mid); white-space: nowrap; flex-shrink: 0; padding-top: 1px; }
        .vp-collapse-body {
            display: none; padding: 12px 14px 14px; border-top: 1px solid var(--vp-border);
            background: var(--vp-surface); flex-direction: column; gap: 12px;
        }
        .vp-collapse-card.open .vp-collapse-body { display: flex; }

        .vp-pb-blocks { display: flex; flex-direction: column; gap: 10px; }
        .vp-sub-block {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; padding: 11px 13px; display: flex; flex-direction: column; gap: 10px;
        }
        .vp-grid-3 { display: grid; grid-template-columns: 1.35fr 0.95fr 0.7fr; gap: 9px; }
        .vp-adv-row { display: flex; flex-wrap: wrap; gap: 12px 18px; align-items: center; padding-top: 4px; }

        /* CARDS DE RÁDIO VISUAL: MODO TESTE */
        .vp-radio-cards { display: grid; grid-template-columns: 1fr; gap: 12px; }
        .vp-radio-card {
            background: var(--vp-surface-alt); border: 2px solid var(--vp-border);
            border-radius: 13px; padding: 15px 16px; cursor: pointer;
            display: flex; align-items: flex-start; gap: 13px; text-align: left;
            font-family: inherit; transition: all 0.16s ease; width: 100%;
        }
        .vp-radio-card:hover { border-color: #93c5fd; background: var(--vp-blue-soft); }
        .vp-radio-card.selected {
            background: #eef6fc; border-color: var(--vp-blue-mid);
            box-shadow: 0 4px 14px rgba(0, 86, 181, 0.12);
        }
        .vp-radio-dot {
            width: 20px; height: 20px; border-radius: 50%; border: 2px solid #94a3b8;
            display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px;
        }
        .vp-radio-card.selected .vp-radio-dot { border-color: var(--vp-blue-mid); }
        .vp-radio-card.selected .vp-radio-dot::after {
            content: ''; width: 10px; height: 10px; border-radius: 50%; background: var(--vp-blue-mid);
        }
        .vp-radio-title { font-size: 14px; font-weight: 800; color: var(--vp-navy); }
        .vp-radio-desc { font-size: 12.5px; color: var(--vp-muted); margin-top: 3px; line-height: 1.4; }

        /* =====================================================================
           MODO 2: PAINEL FOCADO DE ACOMPANHAMENTO (COLUNA DIREITA 100% ALTURA)
           ===================================================================== */
        .vp-mon-top {
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            margin-bottom: 12px; flex-shrink: 0;
        }
        .vp-back-btn {
            background: var(--vp-surface-alt); color: var(--vp-navy);
            border: 1px solid var(--vp-border-strong); border-radius: 9px;
            padding: 6px 12px; font-size: 12.5px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 6px; font-family: inherit;
            transition: all 0.14s ease;
        }
        .vp-back-btn:hover:not(:disabled) { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-blue); }
        .vp-back-btn:disabled { opacity: 0.6; cursor: not-allowed; color: var(--vp-muted); }

        .vp-seg { display: inline-flex; background: #e2e8f0; padding: 3px; border-radius: 9px; gap: 2px; }
        .vp-seg-btn {
            background: transparent; border: none; border-radius: 7px;
            padding: 5px 12px; font-size: 12px; font-weight: 700; color: #475569;
            cursor: pointer; font-family: inherit; transition: all 0.14s;
        }
        .vp-seg-btn.active { background: var(--vp-surface); color: var(--vp-navy); box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12); }

        /* HERO COMPACTO DE PROGRESSO AO VIVO */
        .vp-mon-hero {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 12px; padding: 12px 14px; margin-bottom: 12px;
            display: flex; flex-direction: column; gap: 9px; flex-shrink: 0;
        }
        .vp-mon-hero-row1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
        .vp-mon-status { font-size: 14px; font-weight: 800; color: var(--vp-navy); }
        .vp-mon-status.ok { color: var(--vp-ok); }
        .vp-mon-status.err { color: var(--vp-err); }
        .vp-mon-status.warn { color: var(--vp-warn); }

        .vp-mon-pills { display: flex; align-items: center; gap: 6px; }
        .vp-cnt-pill {
            font-size: 11px; font-weight: 800; padding: 2px 9px; border-radius: 99px;
            display: none; align-items: center; gap: 4px;
        }
        .vp-cnt-pill.show { display: inline-flex; }
        .vp-cnt-pill.ok { background: var(--vp-ok-bg); color: var(--vp-ok); border: 1px solid var(--vp-ok-border); }
        .vp-cnt-pill.err { background: var(--vp-err-bg); color: var(--vp-err); border: 1px solid var(--vp-err-border); }

        .vp-progress-wrap { height: 6px; width: 100%; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
        .vp-progress-bar {
            height: 100%; width: 0%; border-radius: 99px; transition: width 0.25s ease;
            background: linear-gradient(90deg, #0056b5, #38bdf8, #16a34a);
            background-size: 200% 100%;
        }
        .vp-progress-bar.running { animation: vpShimmer 1.8s linear infinite; }

        #vp-mini-stepper { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11.5px; font-weight: 700; }
        .vp-mstep {
            display: inline-flex; align-items: center; gap: 4px;
            padding: 3px 9px; border-radius: 99px; background: #e2e8f0; color: #64748b;
            transition: all 0.18s ease;
        }
        .vp-mstep.active { background: #dbeafe; color: var(--vp-blue); box-shadow: 0 0 0 1px #93c5fd; }
        .vp-mstep.ok { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-mstep.err { background: var(--vp-err-bg); color: var(--vp-err); }
        .vp-mstep-arrow { color: #94a3b8; font-size: 11px; }

        #vp-mon-current-mac {
            display: none; font-family: 'Consolas', monospace; font-size: 11.5px;
            color: var(--vp-blue); font-weight: 700;
        }
        #vp-mon-current-mac.show { display: block; }

        /* ÁREA PRINCIPAL DO MONITOR (RESUMO OU LOG) */
        #vp-summary-view { flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px; }
        #vp-result-list { display: flex; flex-direction: column; gap: 7px; }
        .vp-res-row {
            display: flex; align-items: flex-start; gap: 11px;
            padding: 10px 12px; border-radius: 10px; border: 1px solid #e2e8f0;
            background: var(--vp-surface-alt); transition: background 0.14s, border-color 0.14s;
        }
        .vp-res-row.clickable { cursor: pointer; }
        .vp-res-row.clickable:hover { border-color: #93c5fd; background: var(--vp-blue-soft); }
        .vp-res-row.running { background: #eff6ff; border-color: #93c5fd; }
        .vp-res-row.ok { background: #f0fdf4; border-color: #bbf7d0; }
        .vp-res-row.err { background: #fef2f2; border-color: #fecaca; }

        .vp-res-icon {
            width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; margin-top: 1px;
            display: flex; align-items: center; justify-content: center;
            background: #e2e8f0; color: #64748b; font-size: 11px; font-weight: 800;
        }
        .vp-res-row.running .vp-res-icon { background: var(--vp-blue-mid); color: #ffffff; animation: vpPulseRing 1.2s infinite; }
        .vp-res-row.ok .vp-res-icon { background: #16a34a; color: #ffffff; }
        .vp-res-row.err .vp-res-icon { background: var(--vp-err); color: #ffffff; }

        .vp-res-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .vp-res-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-res-mac { font-family: 'Consolas', monospace; font-weight: 800; color: var(--vp-navy); font-size: 12.5px; }
        .vp-res-badge {
            font-size: 10.5px; font-weight: 800; padding: 1px 8px; border-radius: 99px;
            background: #e2e8f0; color: #475569; white-space: nowrap;
        }
        .vp-res-row.running .vp-res-badge { background: #dbeafe; color: var(--vp-blue); }
        .vp-res-row.ok .vp-res-badge { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-res-row.err .vp-res-badge { background: var(--vp-err-bg); color: var(--vp-err); }

        .vp-res-msg { font-size: 12px; color: var(--vp-text-2); line-height: 1.38; word-break: break-word; }
        .vp-res-row.err .vp-res-msg { color: #b91c1c; font-weight: 600; }

        /* LOG TÉCNICO EM ALTURA TOTAL */
        #vp-log-view {
            display: none; flex: 1; min-height: 0; flex-direction: column;
            background: #0f172a; border-radius: 11px; overflow: hidden; border: 1px solid #1e293b;
        }
        .vp-log-toolbar {
            display: flex; align-items: center; justify-content: space-between;
            padding: 7px 12px; background: #1e293b; border-bottom: 1px solid #334155;
            font-size: 11.5px; font-weight: 600; color: #cbd5e1; flex-shrink: 0;
        }
        .vp-mini-btn {
            background: #334155; color: #f1f5f9; border: 1px solid #475569;
            border-radius: 7px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 4px; font-family: inherit; transition: all 0.14s;
        }
        .vp-mini-btn:hover { background: #475569; color: #fff; }
        #vp-log-terminal {
            flex: 1; min-height: 0; padding: 10px 13px; overflow-y: auto; font-family: 'Consolas', monospace;
            font-size: 11.5px; color: #10b981; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
        }

        /* FAIXA CONTEXTUAL DE PAUSA POR SESSÃO EXPIRADA NO ERP */
        #vp-pause-banner {
            display: none; align-items: center; justify-content: space-between; gap: 10px;
            margin-top: 10px; padding: 10px 13px; border-radius: 10px; flex-shrink: 0;
            background: #fffbeb; border: 1px solid #fcd34d; color: #92400e;
            font-size: 12px; font-weight: 700; flex-wrap: wrap;
        }
        #vp-pause-banner.show { display: flex; }
        .vp-pause-actions { display: flex; align-items: center; gap: 7px; flex-shrink: 0; }
        #vp-btn-open-login {
            background: #ffffff; color: #92400e; border: 1px solid #f59e0b;
            border-radius: 8px; padding: 5px 11px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-open-login:hover { background: #fef3c7; }
        #vp-btn-resume-batch {
            background: #0056b5; color: #ffffff; border: 1px solid #00519c;
            border-radius: 8px; padding: 5px 12px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-resume-batch:hover { background: #003d7a; }

        /* FAIXA CONTEXTUAL DE FALHAS NO RODAPÉ DO MONITOR */
        #vp-fail-banner {
            display: none; align-items: center; justify-content: space-between; gap: 10px;
            margin-top: 10px; padding: 10px 13px; border-radius: 10px; flex-shrink: 0;
            background: #fef2f2; border: 1px solid #fecaca; color: #991b1b;
            font-size: 12.5px; font-weight: 700;
        }
        #vp-fail-banner.show { display: flex; }
        #vp-btn-retry {
            background: #d97706; color: #ffffff; border: 1px solid #b45309;
            border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
            white-space: nowrap; transition: background 0.14s;
        }
        #vp-btn-retry:hover { background: #b45309; }

        /* RODAPÉ FIXO DO MODAL */
        .vp-footer {
            display: flex; align-items: center; justify-content: space-between; gap: 14px;
            padding: 12px 22px; background: var(--vp-surface);
            border-top: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-readiness { font-size: 13px; color: var(--vp-text-2); font-weight: 600; line-height: 1.35; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .vp-readiness strong { color: var(--vp-navy); }
        .vp-readiness.warn { color: var(--vp-warn); }
        .vp-readiness.err { color: var(--vp-err); }

        .vp-footer-actions { display: flex; align-items: center; gap: 9px; flex-shrink: 0; }
        .vp-btn-run {
            background: linear-gradient(135deg, #00519c, #0056b5); color: #ffffff;
            border: none; padding: 10px 20px; border-radius: 10px; cursor: pointer;
            font-size: 13.5px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px;
            font-family: inherit; white-space: nowrap;
            box-shadow: 0 4px 14px rgba(0, 81, 156, 0.28);
            transition: transform 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease, background 0.14s ease;
        }
        .vp-btn-run:hover { background: linear-gradient(135deg, #003d7a, #1483c1); transform: translateY(-1px); box-shadow: 0 6px 18px rgba(0, 81, 156, 0.34); }
        .vp-btn-run:active { transform: scale(0.98); }
        .vp-btn-run.is-empty { background: #94a3b8; box-shadow: none; opacity: 0.78; }
        .vp-btn-run.is-empty:hover { background: #64748b; transform: none; box-shadow: none; }
        .vp-btn-run:disabled { background: #94a3b8; color: #f8fafc; cursor: not-allowed; box-shadow: none; transform: none; }
        .vp-btn-run.emerald { background: linear-gradient(135deg, #15803d, #16a34a); box-shadow: 0 4px 12px rgba(22, 163, 74, 0.28); }
        .vp-btn-run.emerald:hover { background: linear-gradient(135deg, #166534, #15803d); }

        .vp-btn-stop {
            background: var(--vp-err); color: #ffffff; border: none; padding: 10px 15px; border-radius: 10px;
            cursor: pointer; font-size: 13px; font-weight: 700; display: none; align-items: center; gap: 6px;
            font-family: inherit; white-space: nowrap;
        }
        .vp-btn-stop:hover { background: #b91c1c; }

        /* GAVETA QUICK-EDIT (ALINHADA AO DESIGN SYSTEM v10.0-B) */
        #vp-drawer-backdrop {
            position: absolute; inset: 0; background: rgba(15, 23, 42, 0.32);
            backdrop-filter: blur(2px); z-index: 70; opacity: 0; pointer-events: none;
            transition: opacity 0.2s ease;
        }
        #vp-drawer-backdrop.open { opacity: 1; pointer-events: auto; }

        #vp-quick-drawer {
            position: absolute; top: 0; right: 0; bottom: 0; width: 510px; max-width: 94%;
            background: var(--vp-surface); border-left: 1px solid var(--vp-border-strong);
            box-shadow: -14px 0 40px rgba(0, 38, 77, 0.22);
            z-index: 80; display: flex; flex-direction: column;
            transform: translateX(102%); transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
        }
        #vp-quick-drawer.open { transform: translateX(0); }

        .vp-drawer-head {
            padding: 14px 18px 12px; background: linear-gradient(135deg, #f8fafc, #eef6fc);
            border-bottom: 1px solid var(--vp-border); display: flex; align-items: flex-start;
            justify-content: space-between; gap: 10px;
        }
        .vp-drawer-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 800; color: var(--vp-navy); }
        .vp-drawer-mac { font-family: 'Consolas', monospace; font-size: 12px; color: var(--vp-blue-mid); background: #e0f2fe; padding: 2px 8px; border-radius: 6px; }
        .vp-drawer-meta { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
        .vp-meta-pill {
            font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 99px;
            background: var(--vp-surface); border: 1px solid var(--vp-border-strong); color: var(--vp-text-2);
        }
        .vp-meta-pill.blue { background: #e0f2fe; border-color: #bae6fd; color: var(--vp-blue); }
        .vp-meta-pill.emerald { background: var(--vp-ok-bg); border-color: var(--vp-ok-border); color: var(--vp-ok); }
        .vp-meta-pill.amber { background: var(--vp-warn-bg); border-color: #fde68a; color: var(--vp-warn); }

        .vp-drawer-tabs {
            display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
            padding: 9px 18px; background: var(--vp-surface-alt); border-bottom: 1px solid var(--vp-border);
        }
        .vp-tab-btn {
            background: var(--vp-surface); color: #475569; border: 1px solid var(--vp-border-strong);
            border-radius: 9px; padding: 7px 10px; font-size: 12px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
            font-family: inherit; transition: all 0.15s ease;
        }
        .vp-tab-btn:hover { border-color: #93c5fd; color: var(--vp-blue); }
        .vp-tab-btn.active {
            background: var(--vp-blue-mid); color: #ffffff; border-color: var(--vp-blue);
            box-shadow: 0 3px 10px rgba(0, 86, 181, 0.22);
        }
        .vp-tab-btn.active.pb {
            background: var(--vp-ok); border-color: #166534;
            box-shadow: 0 3px 10px rgba(21, 128, 61, 0.22);
        }

        .vp-drawer-body { flex: 1; overflow-y: auto; padding: 14px 18px; display: flex; flex-direction: column; gap: 13px; }
        .vp-drawer-body input[type="text"],
        .vp-drawer-body input[type="number"],
        .vp-drawer-body select { height: 38px; font-size: 13px; }
        .vp-drawer-loading {
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            gap: 10px; padding: 48px 16px; color: #475569; font-size: 13px; font-weight: 600;
        }

        .vp-tpl-bar { background: var(--vp-surface-alt); border: 1px solid var(--vp-border); border-radius: 10px; padding: 9px 11px; }
        .vp-tpl-title { font-size: 10.5px; font-weight: 800; color: var(--vp-muted); text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 7px; }
        .vp-tpl-row { display: flex; gap: 7px; flex-wrap: wrap; }
        .vp-tpl-btn {
            background: var(--vp-surface); color: var(--vp-navy); border: 1px solid var(--vp-border-strong); border-radius: 8px;
            padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; font-family: inherit;
            transition: all 0.14s ease; display: inline-flex; align-items: center; gap: 5px;
        }
        .vp-tpl-btn:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-blue); }

        .vp-drawer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vp-drawer-field.full { grid-column: 1 / -1; }
        .vp-drawer-error {
            background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c;
            padding: 10px 12px; border-radius: 9px; font-size: 12.5px; font-weight: 600;
        }

        .vp-clone-box {
            background: linear-gradient(135deg, #f0f9ff, #f8fafc);
            border: 1px solid #bae6fd; border-radius: 11px; padding: 11px 13px;
            display: flex; flex-direction: column; gap: 9px;
        }
        .vp-clone-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 800; color: var(--vp-navy); }
        .vp-clone-opts { display: flex; flex-direction: column; gap: 7px; }
        .vp-seq-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-seq-input { width: 92px !important; height: 34px !important; padding: 4px 8px !important; font-family: 'Consolas', monospace; font-weight: 700; text-align: center; }

        .vp-pb-box {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border); border-radius: 11px; padding: 12px 13px;
            display: flex; flex-direction: column; gap: 11px;
        }
        .vp-pb-switches { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }

        .vp-drawer-foot {
            padding: 11px 18px; background: var(--vp-surface-alt); border-top: 1px solid var(--vp-border);
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
        }
        .vp-drawer-links { display: flex; gap: 6px; }

        #vp-toast {
            position: absolute; bottom: 68px; left: 50%; transform: translateX(-50%) translateY(14px);
            background: var(--vp-navy); color: #ffffff; border: 1px solid #38bdf8;
            padding: 9px 18px; border-radius: 10px; font-size: 12.5px; font-weight: 600;
            box-shadow: 0 12px 28px rgba(0, 51, 102, 0.35); opacity: 0; pointer-events: none;
            transition: all 0.2s ease; z-index: 100;
        }
        #vp-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        /* RESPONSIVIDADE 1366x768 */
        @media (max-height: 800px) {
            #vp-modal-card { height: 93vh; max-height: 730px; }
            .vp-topbar { padding: 9px 18px; }
            .vp-intent-bar { padding: 8px 18px; }
            .vp-intent-tab { padding: 8px 10px; font-size: 12.5px; }
            .vp-workspace { padding: 14px 18px; gap: 14px; }
            .vp-panel { padding: 13px 15px; }
            .vp-footer { padding: 10px 18px; }
        }
        @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
        /* MODAL MEU PERFIL (1ª CONFIGURAÇÃO / PREFERÊNCIAS POR USUÁRIO) */
        #vp-profile-overlay {
            position: absolute; inset: 0; background: rgba(15, 23, 42, 0.48);
            backdrop-filter: blur(5px); z-index: 40; display: none;
            align-items: center; justify-content: center; padding: 20px;
        }
        #vp-profile-overlay.open { display: flex; animation: vpFadeOverlay 0.18s ease forwards; }
        .vp-profile-card {
            width: 100%; max-width: 488px; background: #ffffff; border-radius: 16px;
            border: 1px solid rgba(15, 23, 42, 0.08);
            box-shadow: 0 28px 64px rgba(0, 32, 66, 0.28), 0 2px 8px rgba(15, 23, 42, 0.06);
            overflow: hidden; display: flex; flex-direction: column; animation: vpSpringIn 0.22s ease;
        }
        .vp-profile-head {
            padding: 18px 20px 14px; background: #ffffff; border-bottom: 1px solid #eef2f7;
            display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
        }
        .vp-profile-head-left { display: flex; align-items: flex-start; gap: 11px; }
        .vp-profile-ico {
            width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0;
            background: var(--vp-blue-soft); color: var(--vp-blue);
            display: inline-flex; align-items: center; justify-content: center;
        }
        .vp-profile-head h4 { margin: 0; font-size: 15px; font-weight: 800; color: var(--vp-navy); letter-spacing: -0.2px; }
        .vp-profile-head p { margin: 3px 0 0; font-size: 12.5px; color: var(--vp-muted); line-height: 1.4; }
        .vp-profile-body { padding: 18px 20px 16px; display: flex; flex-direction: column; gap: 14px; }
        .vp-profile-sec-lbl {
            font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.55px;
            color: var(--vp-muted); margin-bottom: -4px;
        }
        .vp-profile-sep { height: 1px; background: #eef2f7; margin: 2px 0; }
        .vp-profile-grid-2 { display: grid; grid-template-columns: 1.45fr 1fr; gap: 10px; }
        .vp-profile-grid-3 { display: grid; grid-template-columns: 1.45fr 0.85fr 0.7fr; gap: 10px; }
        .vp-profile-err {
            display: none; padding: 9px 12px; border-radius: 9px; font-size: 12px; font-weight: 600;
            background: var(--vp-err-bg); border: 1px solid var(--vp-err-border); color: var(--vp-err);
        }
        .vp-profile-err.show { display: block; }
        .vp-profile-foot {
            padding: 13px 20px; background: #f8fafc; border-top: 1px solid #eef2f7;
            display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        }
        .vp-profile-foot-hint { font-size: 11.5px; color: var(--vp-muted); font-weight: 500; }
        .vp-profile-foot-btns { display: inline-flex; align-items: center; gap: 8px; }
        .vp-collapse-summary.warn { color: var(--vp-warn); font-weight: 700; }
    `;
    shadow.appendChild(style);

    // =========================================================================
    // HTML DO COMMAND CENTER v10.4
    // =========================================================================
    const container = document.createElement('div');
    container.innerHTML = `
        <button id="vp-allinone-btn" type="button">
            ${svgIcon('zap', 15)} <span>Central Lote v10.4</span> <kbd>Alt+M</kbd>
        </button>

        <div id="vp-minidock">
            <div class="vp-dock-row">
                <div class="vp-dock-title">
                    <span id="vp-dock-ico">${svgIcon('zap', 14)}</span>
                    <span id="vp-dock-status">Pronto</span>
                </div>
                <button type="button" class="vp-dock-btn" id="vp-dock-expand">
                    ${svgIcon('maximize', 12)} Expandir
                </button>
            </div>
            <div class="vp-dock-sub" id="vp-dock-mac">Aguardando lote...</div>
            <div class="vp-dock-bar"><div class="vp-dock-fill" id="vp-dock-fill"></div></div>
        </div>

        <div id="vp-modal-overlay">
            <div id="vp-modal-card">
                <!-- HEADER MINIMALISTA -->
                <div class="vp-topbar">
                    <div class="vp-brand">
                        <div class="vp-brand-icon">${svgIcon('zap', 17)}</div>
                        <h3>Central VendPago <span class="vp-badge">v10.4</span></h3>
                    </div>

                    <div class="vp-topbar-right">
                        <button type="button" id="vp-session-pill" title="Keep-Alive automático a cada 2,5 min. Clique para renovar sessões agora!">
                            <span class="vp-sess-item"><span class="vp-sess-dot" id="vp-dot-erp"></span>ERP</span>
                            <span class="vp-sess-sep">·</span>
                            <span class="vp-sess-item"><span class="vp-sess-dot" id="vp-dot-pb"></span>PayBlu</span>
                        </button>

                        <div class="vp-tools-wrap">
                            <button type="button" class="vp-icon-btn" id="vp-btn-tools" aria-haspopup="menu" aria-expanded="false">
                                ${svgIcon('settings', 14)} Ferramentas ${svgIcon('chevronDown', 12)}
                            </button>
                            <div id="vp-tools-menu" role="menu">
                                <button type="button" class="vp-menu-item" id="vp-btn-profile" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('users', 14)} Meu Perfil (E-mail e Pulsos)</span>
                                </button>
                                <div class="vp-menu-sep"></div>
                                <button type="button" class="vp-menu-item" id="vp-btn-raiox" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('search', 14)} Diagnóstico do 1º MAC</span>
                                </button>
                                <button type="button" class="vp-menu-item" id="vp-btn-unlock" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('unlock', 14)} Destravar tela do sistema</span>
                                </button>
                                <div class="vp-menu-sep"></div>
                                <button type="button" class="vp-menu-item" id="vp-btn-debug" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('bug', 14)} Modo Debug (HTTP/Payloads)</span>
                                    <span class="vp-menu-pill" id="vp-debug-pill">OFF</span>
                                </button>
                                <button type="button" class="vp-menu-item" id="vp-btn-sound" role="menuitem">
                                    <span class="vp-menu-left"><span id="vp-sound-ico">${svgIcon('volumeOn', 14)}</span> Sons de feedback</span>
                                    <span class="vp-menu-pill on" id="vp-sound-pill">ON</span>
                                </button>
                            </div>
                        </div>

                        <button type="button" class="vp-icon-btn icon-only" id="vp-btn-minimize" title="Minimizar para Mini-Dock (continua rodando)">${svgIcon('minimize', 14)}</button>
                        <button type="button" class="vp-icon-btn icon-only vp-close-btn" id="vp-btn-close" title="Fechar (Esc)">${svgIcon('close', 14)}</button>
                    </div>
                </div>

                <!-- BARRA DE INTENÇÃO (4 ABAS GRANDES) -->
                <div class="vp-intent-bar" id="vp-intent-bar" role="tablist">
                    <button type="button" class="vp-intent-tab active" data-mode="all" role="tab" aria-selected="true">
                        ${svgIcon('layers', 16)} <span>Bancada Completa</span>
                    </button>
                    <button type="button" class="vp-intent-tab" data-mode="erp" role="tab" aria-selected="false">
                        ${svgIcon('users', 16)} <span>Trocar Operador</span>
                    </button>
                    <button type="button" class="vp-intent-tab" data-mode="payblu" role="tab" aria-selected="false">
                        ${svgIcon('wallet', 16)} <span>PayBlu &amp; Saldo</span>
                    </button>
                    <button type="button" class="vp-intent-tab" data-mode="teste" role="tab" aria-selected="false">
                        ${svgIcon('flask', 16)} <span>Modo Teste</span>
                    </button>
                </div>

                <!-- WORKSPACE 2 COLUNAS -->
                <div class="vp-workspace">
                    <!-- COLUNA ESQUERDA FIXA: EQUIPAMENTOS (MACs) -->
                    <div class="vp-panel">
                        <div class="vp-step-head">
                            <div class="vp-step-title">
                                <span class="vp-step-num">1</span>
                                <span>Equipamentos (MACs)</span>
                            </div>
                            <div class="vp-mac-meta">
                                <span class="vp-mac-counter" id="vp-mac-counter">0 válidos</span>
                                <button type="button" class="vp-link-clear" id="vp-btn-clear-macs">Limpar</button>
                            </div>
                        </div>

                        <textarea id="vp-macs-list" placeholder="Bipe ou cole os MACs aqui (1 por linha ou separados por espaço)..."></textarea>

                        <div id="vp-chips-wrap">
                            <span class="vp-chips-hint">Clique em um MAC para editar hardware ou clonar</span>
                            <div id="vp-mac-chips"></div>
                        </div>
                    </div>

                    <!-- COLUNA DIREITA: ALTERNA ENTRE CONFIGURAÇÃO E ACOMPANHAMENTO -->
                    <div class="vp-panel">
                        <!-- MODO 1: CONFIGURAÇÃO -->
                        <div id="vp-right-config" class="vp-right-view active">
                            <div class="vp-step-head">
                                <div class="vp-step-title">
                                    <span class="vp-step-num">2</span>
                                    <span id="vp-step2-title">Para onde vão?</span>
                                </div>
                                <button type="button" id="vp-btn-view-last">Ver último resultado ${svgIcon('arrowRight', 12)}</button>
                            </div>

                            <div class="vp-panel-scroll">
                                <div class="vp-form-stack">
                                    <!-- BLOCO ERP PRINCIPAL -->
                                    <div id="vp-block-erp-main" class="vp-form-stack">
                                        <div class="vp-field vp-op-wrap">
                                            <label class="vp-lbl" for="vp-operador-input">
                                                <span>Operador (ID ou Nome)</span>
                                                <button type="button" class="vp-lbl-btn" id="vp-btn-reload-ops" title="Recarregar lista oficial de operadores do ERP">${svgIcon('refresh', 11)} Atualizar</button>
                                            </label>
                                            <input type="text" id="vp-operador-input" autocomplete="off" placeholder="Digite o ID ou nome do operador (vazio = manter atual)" />
                                            <div id="vp-op-suggestions"></div>
                                            <div id="vp-op-status" class="vp-op-status info">Vazio = manter operador atual</div>
                                        </div>

                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-plano-input"><span>Plano</span></label>
                                            <select id="vp-plano-input">
                                                <option value="">Manter plano atual</option>
                                                <optgroup label="Planos PayBlu">
                                                    <option value="Locação">Locação</option>
                                                    <option value="Dispositivo PayBlu Comodato">Dispositivo PayBlu Comodato</option>
                                                    <option value="PayBlu Fixo - Comodato">PayBlu Fixo - Comodato</option>
                                                </optgroup>
                                                <optgroup label="Planos VendTEF">
                                                    <option value="VendTEF Mono Comodato">VendTEF Mono Comodato</option>
                                                    <option value="VendTEF Multi - Comodato">VendTEF Multi - Comodato</option>
                                                    <option value="VendTEF PayBlu Smart - Comodato">VendTEF PayBlu Smart - Comodato</option>
                                                    <option value="Terminal Locação VendTEF Mono">Terminal Locação VendTEF Mono</option>
                                                    <option value="Terminal Locação VendTEF Multi">Terminal Locação VendTEF Multi</option>
                                                </optgroup>
                                                <option value="__custom__">Digitar outro plano...</option>
                                            </select>
                                            <input type="text" id="vp-plano-custom" style="display:none; margin-top:6px;" placeholder="Digite o nome ou código do plano..." />
                                        </div>
                                    </div>

                                    <!-- CARTÃO COLAPSÁVEL: PADRÃO DE BANCADA -->
                                    <div id="vp-bancada-card" class="vp-collapse-card vp-compact-inputs">
                                        <button type="button" class="vp-collapse-head" id="vp-bancada-toggle" aria-expanded="false">
                                            <div style="min-width:0;">
                                                <div class="vp-collapse-title">Padrão de Bancada</div>
                                                <div class="vp-collapse-summary" id="vp-bancada-summary"></div>
                                            </div>
                                            <span class="vp-collapse-toggle" id="vp-bancada-toggle-lbl">Editar padrão ▾</span>
                                        </button>
                                        <div class="vp-collapse-body" id="vp-bancada-body">
                                            <div id="vp-bancada-payblu-slot"></div>
                                            <div class="vp-sub-block" id="vp-bancada-teste-block">
                                                <label class="vp-switch">
                                                    <input type="checkbox" id="vp-chk-teste" checked />
                                                    <span>Ativar Modo Teste no fim</span>
                                                </label>
                                            </div>
                                            <div id="vp-bancada-adv-slot"></div>
                                        </div>
                                    </div>

                                    <!-- ACORDEÃO OPÇÕES AVANÇADAS (Trocar Operador) -->
                                    <div id="vp-erp-adv-card" class="vp-collapse-card vp-compact-inputs" style="display:none;">
                                        <button type="button" class="vp-collapse-head" id="vp-erp-adv-toggle" aria-expanded="false">
                                            <div class="vp-collapse-title" style="font-size:12.5px; color:#475569;">Opções avançadas</div>
                                            <span class="vp-collapse-toggle" id="vp-erp-adv-toggle-lbl">Mostrar ▾</span>
                                        </button>
                                        <div class="vp-collapse-body" id="vp-erp-adv-body"></div>
                                    </div>

                                    <!-- HOST PAYBLU -->
                                    <div id="vp-payblu-host" style="display:none;"></div>

                                    <!-- MODO TESTE -->
                                    <div id="vp-block-teste-mode" class="vp-radio-cards" style="display:none;">
                                        <button type="button" class="vp-radio-card selected" data-teste-acao="ativar">
                                            <span class="vp-radio-dot"></span>
                                            <div>
                                                <div class="vp-radio-title">Ativar Modo Teste</div>
                                                <div class="vp-radio-desc">Coloca os terminais listados em teste na bancada.</div>
                                            </div>
                                        </button>
                                        <button type="button" class="vp-radio-card" data-teste-acao="retirar">
                                            <span class="vp-radio-dot"></span>
                                            <div>
                                                <div class="vp-radio-title">Retirar do Modo Teste</div>
                                                <div class="vp-radio-desc">Remove os terminais da lista de testes do ERP.</div>
                                            </div>
                                        </button>
                                    </div>

                                    <!-- SUB-BLOCOS COMPARTILHADOS -->
                                    <div id="vp-shared-payblu-blocks" class="vp-pb-blocks">
                                        <div class="vp-sub-block">
                                            <label class="vp-switch">
                                                <input type="checkbox" id="vp-chk-only-pl" checked />
                                                <span>Ativar Private Label no terminal</span>
                                            </label>
                                        </div>

                                        <div class="vp-sub-block">
                                            <label class="vp-switch">
                                                <input type="checkbox" id="vp-chk-user" checked />
                                                <span>Garantir usuário e saldo</span>
                                            </label>
                                            <div class="vp-grid-3" id="vp-user-body">
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-user-email"><span>E-mail</span></label>
                                                    <input type="email" id="vp-user-email" value="" placeholder="seu.email@empresa.com" />
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-user-nome"><span>Nome</span></label>
                                                    <input type="text" id="vp-user-nome" value="" placeholder="Seu nome / bancada" />
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-user-saldo"><span>Saldo (R$)</span></label>
                                                    <input type="text" id="vp-user-saldo" value="5,00" placeholder="5,00" />
                                                </div>
                                            </div>
                                        </div>

                                        <div class="vp-sub-block">
                                            <label class="vp-switch">
                                                <input type="checkbox" id="vp-chk-pulso" checked />
                                                <span>Configurar botão de pulso</span>
                                            </label>
                                            <div class="vp-grid-3" id="vp-pulso-body">
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-pulso-desc"><span>Descrição</span></label>
                                                    <input type="text" id="vp-pulso-desc" value="Teste Bancada" />
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-pulso-val"><span>Valor (R$)</span></label>
                                                    <input type="text" id="vp-pulso-val" value="0,01" />
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-pulso-qtd"><span>Qtd. Pulsos</span></label>
                                                    <input type="text" id="vp-pulso-qtd" value="5" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div id="vp-shared-erp-adv" class="vp-sub-block">
                                        <div class="vp-adv-row">
                                            <label class="vp-switch sm">
                                                <input type="checkbox" id="vp-chk-pre-rmteste" checked />
                                                <span>Retirar do Modo Teste antes</span>
                                            </label>
                                            <label class="vp-switch sm" title="Desativa temporariamente se o terminal estiver bloqueando troca de operador">
                                                <input type="checkbox" id="vp-chk-autounlock" checked />
                                                <span>Auto-destravar se bloqueado</span>
                                            </label>
                                        </div>
                                        <div class="vp-field" style="max-width:260px;">
                                            <label class="vp-lbl" for="vp-cliente-id">
                                                <span>ID Cliente <span class="vp-lbl-note">(automático se deixar 1)</span></span>
                                            </label>
                                            <input type="text" id="vp-cliente-id" value="1" placeholder="1" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- MODO 2: PAINEL FOCADO DE ACOMPANHAMENTO -->
                        <div id="vp-right-monitor" class="vp-right-view">
                            <div class="vp-mon-top">
                                <button type="button" class="vp-back-btn" id="vp-btn-back-config">
                                    ${svgIcon('arrowLeft', 13)} <span>Voltar p/ editar</span>
                                </button>
                                <div class="vp-seg" role="tablist">
                                    <button type="button" class="vp-seg-btn active" id="vp-view-summary-btn" role="tab">Resumo</button>
                                    <button type="button" class="vp-seg-btn" id="vp-view-log-btn" role="tab">Log técnico</button>
                                </div>
                            </div>

                            <!-- CARTÃO DE PROGRESSO AO VIVO -->
                            <div class="vp-mon-hero">
                                <div class="vp-mon-hero-row1">
                                    <span class="vp-mon-status" id="vp-mon-status">Pronto</span>
                                    <div class="vp-mon-pills">
                                        <span class="vp-cnt-pill ok" id="vp-mon-ok-pill">✓ 0 OK</span>
                                        <span class="vp-cnt-pill err" id="vp-mon-err-pill">✗ 0 Falha</span>
                                    </div>
                                </div>
                                <div class="vp-progress-wrap" id="vp-progress-wrap">
                                    <div class="vp-progress-bar" id="vp-progress-bar"></div>
                                </div>
                                <div id="vp-mini-stepper"></div>
                                <div id="vp-mon-current-mac"></div>
                            </div>

                            <!-- ÁREA EXPANSÍVEL: RESUMO -->
                            <div id="vp-summary-view">
                                <div id="vp-result-list"></div>
                            </div>

                            <!-- ÁREA EXPANSÍVEL: LOG TÉCNICO -->
                            <div id="vp-log-view">
                                <div class="vp-log-toolbar">
                                    <span>Console técnico</span>
                                    <div style="display:flex; gap:6px;">
                                        <button type="button" class="vp-mini-btn" id="vp-btn-copy">${svgIcon('copy', 11)} Copiar</button>
                                        <button type="button" class="vp-mini-btn" id="vp-btn-clear-log">${svgIcon('trash', 11)} Limpar</button>
                                    </div>
                                </div>
                                <div id="vp-log-terminal"></div>
                            </div>

                            <!-- FAIXA CONTEXTUAL DE PAUSA (SESSÃO ERP EXPIRADA) -->
                            <div id="vp-pause-banner">
                                <span id="vp-pause-banner-txt">Sessão do ERP expirou. Faça login para continuar de onde parou.</span>
                                <div class="vp-pause-actions">
                                    <button type="button" id="vp-btn-open-login">${svgIcon('extLink', 12)} Abrir Login do ERP</button>
                                    <button type="button" id="vp-btn-resume-batch">${svgIcon('play', 12)} Continuar Lote</button>
                                </div>
                            </div>

                            <!-- FAIXA CONTEXTUAL DE FALHAS -->
                            <div id="vp-fail-banner">
                                <span id="vp-fail-banner-txt">0 equipamento(s) falharam</span>
                                <button type="button" id="vp-btn-retry">${svgIcon('refresh', 12)} Reprocessar Falhas</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- RODAPÉ FIXO DE AÇÃO -->
                <div class="vp-footer">
                    <div class="vp-readiness" id="vp-readiness">Adicione ao menos 1 MAC à esquerda para começar.</div>
                    <div class="vp-footer-actions">
                        <button type="button" class="vp-icon-btn" id="vp-btn-toggle-log" title="Abrir/alternar log técnico">${svgIcon('terminal', 13)} Log</button>
                        <button type="button" class="vp-btn-stop" id="vp-btn-stop">${svgIcon('stop', 13)} Parar</button>
                        <button type="button" class="vp-btn-run is-empty" id="vp-btn-execute">${svgIcon('play', 14)} Preparar Bancada</button>
                    </div>
                </div>

                <!-- GAVETA QUICK-EDIT (ERP + PAYBLU) -->
                <div id="vp-drawer-backdrop"></div>
                <div id="vp-quick-drawer">
                    <div class="vp-drawer-head">
                        <div style="min-width:0;">
                            <div class="vp-drawer-title">
                                ${svgIcon('cpu', 15)} <span>Configuração Rápida</span>
                                <span class="vp-drawer-mac" id="vp-drw-mac">--</span>
                            </div>
                            <div class="vp-drawer-meta" id="vp-drw-meta"></div>
                        </div>
                        <button type="button" class="vp-icon-btn icon-only vp-close-btn" id="vp-drw-close" title="Fechar gaveta (Esc)">${svgIcon('close', 14)}</button>
                    </div>

                    <div class="vp-drawer-tabs">
                        <button type="button" class="vp-tab-btn active" id="vp-tab-erp">${svgIcon('cpu', 13)} ERP (Hardware &amp; Plano)</button>
                        <button type="button" class="vp-tab-btn" id="vp-tab-pb">${svgIcon('wallet', 13)} PayBlu (PL &amp; Pulso)</button>
                    </div>

                    <div class="vp-drawer-body" id="vp-drw-body"></div>

                    <div class="vp-drawer-foot">
                        <div class="vp-drawer-links">
                            <button type="button" class="vp-icon-btn" id="vp-drw-copy-mac" title="Copiar MAC">${svgIcon('copy', 12)} MAC</button>
                            <button type="button" class="vp-icon-btn" id="vp-drw-open-ext" title="Abrir tela completa no navegador">${svgIcon('extLink', 12)} Abrir</button>
                        </div>
                        <button type="button" class="vp-btn-run" id="vp-drw-save" disabled>${svgIcon('save', 13)} Salvar no ERP</button>
                    </div>
                </div>

                <!-- MODAL DE PERFIL PESSOAL (1ª CONFIGURAÇÃO / FERRAMENTAS -> MEU PERFIL) -->
                <div id="vp-profile-overlay" role="dialog" aria-modal="true" aria-labelledby="vp-prof-title">
                    <div class="vp-profile-card">
                        <div class="vp-profile-head">
                            <div class="vp-profile-head-left">
                                <span class="vp-profile-ico">${svgIcon('users', 16)}</span>
                                <div>
                                    <h4 id="vp-prof-title">Meu Perfil de Bancada</h4>
                                    <p id="vp-prof-subtitle">Configure seu e-mail Private Label e os valores padrão de teste.</p>
                                </div>
                            </div>
                            <button type="button" class="vp-icon-btn icon-only" id="vp-prof-close" title="Fechar">${svgIcon('close', 14)}</button>
                        </div>
                        <div class="vp-profile-body vp-compact-inputs">
                            <div class="vp-profile-sec-lbl">Private Label (PayBlu)</div>
                            <div class="vp-field">
                                <label class="vp-lbl" for="vp-prof-email"><span>Seu e-mail</span></label>
                                <input type="email" id="vp-prof-email" placeholder="seu.email@empresa.com" autocomplete="email" />
                            </div>
                            <div class="vp-profile-grid-2">
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-prof-nome"><span>Nome exibido</span></label>
                                    <input type="text" id="vp-prof-nome" placeholder="Ex: João · Bancada" />
                                </div>
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-prof-saldo"><span>Saldo padrão (R$)</span></label>
                                    <input type="text" id="vp-prof-saldo" value="5,00" placeholder="5,00" />
                                </div>
                            </div>

                            <div class="vp-profile-sep"></div>

                            <div class="vp-profile-sec-lbl">Padrão de Pulso</div>
                            <div class="vp-profile-grid-3">
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-prof-pulso-desc"><span>Descrição</span></label>
                                    <input type="text" id="vp-prof-pulso-desc" value="Teste Bancada" placeholder="Teste Bancada" />
                                </div>
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-prof-pulso-val"><span>Valor (R$)</span></label>
                                    <input type="text" id="vp-prof-pulso-val" value="0,01" placeholder="0,01" />
                                </div>
                                <div class="vp-field">
                                    <label class="vp-lbl" for="vp-prof-pulso-qtd"><span>Pulsos</span></label>
                                    <input type="text" id="vp-prof-pulso-qtd" value="5" placeholder="5" />
                                </div>
                            </div>

                            <div class="vp-profile-err" id="vp-prof-err"></div>
                        </div>
                        <div class="vp-profile-foot">
                            <span class="vp-profile-foot-hint">Salvo localmente · ERP e PayBlu</span>
                            <div class="vp-profile-foot-btns">
                                <button type="button" class="vp-icon-btn" id="vp-prof-skip">Depois</button>
                                <button type="button" class="vp-btn-run" id="vp-prof-save">${svgIcon('save', 13)} Salvar perfil</button>
                            </div>
                        </div>
                    </div>
                </div>

                <div id="vp-toast"></div>
            </div>
        </div>
    `;
    shadow.appendChild(container);

    // =========================================================================
    // REFERÊNCIAS DOM & ESTADO
    // =========================================================================
    const $ = (sel) => shadow.querySelector(sel);
    const $$ = (sel) => shadow.querySelectorAll(sel);

    const launcher = $('#vp-allinone-btn');
    const overlay = $('#vp-modal-overlay');
    const miniDock = $('#vp-minidock');
    const dockStatus = $('#vp-dock-status');
    const dockMac = $('#vp-dock-mac');
    const dockFill = $('#vp-dock-fill');
    const dockIco = $('#vp-dock-ico');

    const sessionPill = $('#vp-session-pill');
    const dotErp = $('#vp-dot-erp');
    const dotPb = $('#vp-dot-pb');

    const btnTools = $('#vp-btn-tools');
    const toolsMenu = $('#vp-tools-menu');
    const btnProfile = $('#vp-btn-profile');
    const btnRaioX = $('#vp-btn-raiox');
    const profileOverlay = $('#vp-profile-overlay');
    const profTitle = $('#vp-prof-title');
    const profSubtitle = $('#vp-prof-subtitle');
    const profEmail = $('#vp-prof-email');
    const profNome = $('#vp-prof-nome');
    const profSaldo = $('#vp-prof-saldo');
    const profPulsoDesc = $('#vp-prof-pulso-desc');
    const profPulsoVal = $('#vp-prof-pulso-val');
    const profPulsoQtd = $('#vp-prof-pulso-qtd');
    const profErr = $('#vp-prof-err');
    const btnProfClose = $('#vp-prof-close');
    const btnProfSkip = $('#vp-prof-skip');
    const btnProfSave = $('#vp-prof-save');
    const btnUnlock = $('#vp-btn-unlock');
    const btnDebug = $('#vp-btn-debug');
    const debugPill = $('#vp-debug-pill');
    const btnSound = $('#vp-btn-sound');
    const soundPill = $('#vp-sound-pill');
    const soundIco = $('#vp-sound-ico');
    const btnMinimize = $('#vp-btn-minimize');
    const btnClose = $('#vp-btn-close');

    const intentBar = $('#vp-intent-bar');
    const intentTabs = Array.from($$('.vp-intent-tab'));
    const rightConfigEl = $('#vp-right-config');
    const rightMonitorEl = $('#vp-right-monitor');
    const btnViewLast = $('#vp-btn-view-last');
    const btnBackConfig = $('#vp-btn-back-config');

    const step2Title = $('#vp-step2-title');
    const blockErpMain = $('#vp-block-erp-main');
    const bancadaCard = $('#vp-bancada-card');
    const bancadaToggle = $('#vp-bancada-toggle');
    const bancadaToggleLbl = $('#vp-bancada-toggle-lbl');
    const bancadaSummaryEl = $('#vp-bancada-summary');
    const bancadaPayBluSlot = $('#vp-bancada-payblu-slot');
    const bancadaAdvSlot = $('#vp-bancada-adv-slot');
    const erpAdvCard = $('#vp-erp-adv-card');
    const erpAdvToggle = $('#vp-erp-adv-toggle');
    const erpAdvToggleLbl = $('#vp-erp-adv-toggle-lbl');
    const erpAdvBody = $('#vp-erp-adv-body');
    const paybluHost = $('#vp-payblu-host');
    const blockTesteMode = $('#vp-block-teste-mode');
    const testeRadioCards = Array.from($$('.vp-radio-card'));
    const sharedPayBluBlocks = $('#vp-shared-payblu-blocks');
    const sharedErpAdv = $('#vp-shared-erp-adv');

    const drawerBackdrop = $('#vp-drawer-backdrop');
    const quickDrawer = $('#vp-quick-drawer');
    const drwMacEl = $('#vp-drw-mac');
    const drwMetaEl = $('#vp-drw-meta');
    const drwBodyEl = $('#vp-drw-body');
    const drwSaveBtn = $('#vp-drw-save');
    const drwCopyMacBtn = $('#vp-drw-copy-mac');
    const drwOpenExtBtn = $('#vp-drw-open-ext');
    const drwCloseBtn = $('#vp-drw-close');
    const tabErpBtn = $('#vp-tab-erp');
    const tabPbBtn = $('#vp-tab-pb');

    const monStatusEl = $('#vp-mon-status');
    const monOkPill = $('#vp-mon-ok-pill');
    const monErrPill = $('#vp-mon-err-pill');
    const monCurrentMacEl = $('#vp-mon-current-mac');
    const miniStepperEl = $('#vp-mini-stepper');
    const viewSummaryBtn = $('#vp-view-summary-btn');
    const viewLogBtn = $('#vp-view-log-btn');
    const summaryView = $('#vp-summary-view');
    const logView = $('#vp-log-view');
    const resultListEl = $('#vp-result-list');
    const failBanner = $('#vp-fail-banner');
    const failBannerTxt = $('#vp-fail-banner-txt');
    const pauseBanner = $('#vp-pause-banner');
    const pauseBannerTxt = $('#vp-pause-banner-txt');
    const btnOpenLogin = $('#vp-btn-open-login');
    const btnResumeBatch = $('#vp-btn-resume-batch');
    const btnToggleLog = $('#vp-btn-toggle-log');

    const logBox = $('#vp-log-terminal');
    const btnExecute = $('#vp-btn-execute');
    const btnStop = $('#vp-btn-stop');
    const btnCopy = $('#vp-btn-copy');
    const btnClearLog = $('#vp-btn-clear-log');
    const btnClearMacs = $('#vp-btn-clear-macs');
    const btnRetry = $('#vp-btn-retry');
    const btnReloadOps = $('#vp-btn-reload-ops');
    const progressBar = $('#vp-progress-bar');
    const macCounter = $('#vp-mac-counter');
    const chipsWrap = $('#vp-chips-wrap');
    const macChipsBox = $('#vp-mac-chips');
    const readinessEl = $('#vp-readiness');
    const toastEl = $('#vp-toast');

    const chkPreRmTeste = $('#vp-chk-pre-rmteste');
    const chkAutoUnlock = $('#vp-chk-autounlock');
    const chkUser = $('#vp-chk-user');
    const chkOnlyPl = $('#vp-chk-only-pl');
    const chkPulso = $('#vp-chk-pulso');
    const chkTeste = $('#vp-chk-teste');

    const userBody = $('#vp-user-body');
    const pulsoBody = $('#vp-pulso-body');

    const inputOperador = $('#vp-operador-input');
    const opSuggestions = $('#vp-op-suggestions');
    const opStatusEl = $('#vp-op-status');
    const cidHintEl = null;
    const selectPlano = $('#vp-plano-input');
    const inputPlanoCustom = $('#vp-plano-custom');
    const inputCliente = $('#vp-cliente-id');

    const inputEmail = $('#vp-user-email');
    const inputNome = $('#vp-user-nome');
    const inputSaldo = $('#vp-user-saldo');

    const inputPulsoDesc = $('#vp-pulso-desc');
    const inputPulsoVal = $('#vp-pulso-val');
    const inputPulsoQtd = $('#vp-pulso-qtd');
    const textareaMacs = $('#vp-macs-list');

    let modoAtivo = 'all'; // 'all' | 'erp' | 'payblu' | 'teste'
    let testeAcao = 'ativar'; // 'ativar' | 'retirar'
    let rightView = 'config'; // 'config' | 'monitor'
    let monitorTabAtiva = 'summary'; // 'summary' | 'log'
    let temHistoricoMonitor = false;
    let debugAtivo = false;
    let cancelarLote = false;
    let executandoLote = false;
    let macsFalhosUltimoLote = [];
    let qtdMacsValidosAnterior = 0;
    let operadorValidadoRT = null;
    let estadoValidacaoOp = 'empty';
    let fonteOperadores = '';
    let timerToast = null;
    let drawerTabAtiva = 'erp';
    let drawerContextoAtual = null;

    const statusChipsPorMac = new Map();
    const macNodesMap = new Map(); // Map<mac, { chipEl, rowEl, iconEl, badgeEl, msgEl }>
    const miniStepNodes = new Map();

    function mostrarToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(timerToast);
        timerToast = setTimeout(() => toastEl.classList.remove('show'), 2800);
    }

    const log = (msg, cor = '#10b981') => {
        const time = new Date().toLocaleTimeString();
        const div = document.createElement('div');
        div.style.color = cor;
        div.textContent = `[${time}] ${msg}`;
        logBox.appendChild(div);
        logBox.scrollTop = logBox.scrollHeight;
        if (cor === '#ef4444') console.error(`[VP-Lote] ${msg}`);
        else if (cor === '#f59e0b') console.warn(`[VP-Lote] ${msg}`);
        else console.log(`[VP-Lote] ${msg}`);
    };

    const logDebug = (msgOrFn, objOrFn = null) => {
        if (!debugAtivo) return;
        const msg = typeof msgOrFn === 'function' ? msgOrFn() : msgOrFn;
        const objetoExtra = typeof objOrFn === 'function' ? objOrFn() : objOrFn;
        const time = new Date().toLocaleTimeString();
        const div = document.createElement('div');
        div.style.color = '#94a3b8';
        div.textContent = `[${time}] [DEBUG] ${msg}`;
        logBox.appendChild(div);
        logBox.scrollTop = logBox.scrollHeight;
        if (objetoExtra !== null) console.debug(`[VP-Lote][DEBUG] ${msg}`, objetoExtra);
        else console.debug(`[VP-Lote][DEBUG] ${msg}`);
    };

    const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

    // =========================================================================
    // CONTROLE VISUAL: COLUNA DIREITA (CONFIG <-> MONITOR), STEPPER & CHIPS O(1)
    // =========================================================================
    function definirMonitorTab(tab) {
        monitorTabAtiva = tab === 'log' ? 'log' : 'summary';
        summaryView.style.display = monitorTabAtiva === 'summary' ? 'block' : 'none';
        logView.style.display = monitorTabAtiva === 'log' ? 'flex' : 'none';
        viewSummaryBtn.classList.toggle('active', monitorTabAtiva === 'summary');
        viewLogBtn.classList.toggle('active', monitorTabAtiva === 'log');
        if (monitorTabAtiva === 'log') logBox.scrollTop = logBox.scrollHeight;
    }

    function definirRightView(view, subTab = null) {
        if (view === 'config' && executandoLote) return;
        rightView = view === 'monitor' ? 'monitor' : 'config';
        rightConfigEl.classList.toggle('active', rightView === 'config');
        rightMonitorEl.classList.toggle('active', rightView === 'monitor');
        if (rightView === 'monitor') {
            temHistoricoMonitor = true;
            if (subTab) definirMonitorTab(subTab);
        }
        btnViewLast.style.display = (rightView === 'config' && temHistoricoMonitor) ? 'inline-flex' : 'none';
        btnToggleLog.classList.toggle('active', rightView === 'monitor' && monitorTabAtiva === 'log');
    }

    function atualizarEstadoExecucaoUI(rodando) {
        intentBar.classList.toggle('locked', rodando);
        textareaMacs.readOnly = rodando;
        btnClearMacs.disabled = rodando;
        btnBackConfig.disabled = rodando;
        btnBackConfig.innerHTML = rodando
            ? `${svgIcon('refresh', 13, 'vp-spin')} <span>Rodando...</span>`
            : `${svgIcon('arrowLeft', 13)} <span>Voltar p/ editar</span>`;
        progressBar.classList.toggle('running', rodando);
        if (!rodando) {
            monCurrentMacEl.classList.remove('show');
            monCurrentMacEl.textContent = '';
        }
        atualizarResumoProntidao();
    }

    function atualizarContadoresMonitor(okCount, failCount) {
        monOkPill.textContent = `✓ ${okCount} OK`;
        monOkPill.classList.toggle('show', okCount > 0);
        monErrPill.textContent = failCount === 1 ? '✗ 1 Falha' : `✗ ${failCount} Falhas`;
        monErrPill.classList.toggle('show', failCount > 0);
    }

    function setMonitorStatus(texto, classe = '') {
        monStatusEl.className = `vp-mon-status ${classe}`;
        monStatusEl.textContent = texto;
    }

    function setMonitorCurrentMac(mac) {
        if (mac) {
            monCurrentMacEl.textContent = `Atual: ${mac}`;
            monCurrentMacEl.classList.add('show');
        } else {
            monCurrentMacEl.classList.remove('show');
            monCurrentMacEl.textContent = '';
        }
    }

    function atualizarFaixaFalhas(qtdFalhas) {
        if (qtdFalhas > 0) {
            failBannerTxt.textContent = qtdFalhas === 1
                ? '1 equipamento falhou'
                : `${qtdFalhas} equipamentos falharam`;
            failBanner.classList.add('show');
        } else {
            failBanner.classList.remove('show');
        }
    }

    function configurarMiniStepper(etapas) {
        miniStepperEl.innerHTML = '';
        miniStepNodes.clear();
        const frag = document.createDocumentFragment();
        etapas.forEach((et, idx) => {
            if (idx > 0) {
                const arr = document.createElement('span');
                arr.className = 'vp-mstep-arrow';
                arr.textContent = '→';
                frag.appendChild(arr);
            }
            const span = document.createElement('span');
            span.className = 'vp-mstep';
            span.textContent = et.label;
            frag.appendChild(span);
            miniStepNodes.set(et.key, span);
        });
        miniStepperEl.appendChild(frag);
    }

    function resetarStepper() {
        for (const node of miniStepNodes.values()) {
            node.className = 'vp-mstep';
        }
    }

    function setStepState(etapa, estado) {
        const node = miniStepNodes.get(etapa);
        if (!node) return;
        node.className = estado === 'skip' ? 'vp-mstep' : `vp-mstep ${estado}`;
    }

    function renderizarChipsMacs(listaValidos) {
        macChipsBox.innerHTML = '';
        for (const ref of macNodesMap.values()) ref.chipEl = null;
        if (listaValidos.length === 0) {
            chipsWrap.classList.remove('has-items');
            return;
        }
        chipsWrap.classList.add('has-items');
        const frag = document.createDocumentFragment();
        for (const mac of listaValidos) {
            const st = statusChipsPorMac.get(mac) || { status: 'queued', msg: 'Clique para editar hardware ou clonar' };
            const el = document.createElement('span');
            el.className = `vp-chip ${st.status}`;
            el.setAttribute('data-mac', mac);
            el.title = st.msg || 'Clique para editar hardware ou clonar';
            el.innerHTML = `<span class="vp-chip-dot"></span>${mac}<span class="vp-chip-edit">⚙</span>`;
            const entry = macNodesMap.get(mac) || {};
            entry.chipEl = el;
            macNodesMap.set(mac, entry);
            frag.appendChild(el);
        }
        macChipsBox.appendChild(frag);
    }

    function prepararListaResultados(macList) {
        resultListEl.innerHTML = '';
        const frag = document.createDocumentFragment();
        for (const mac of macList) {
            const rowEl = document.createElement('div');
            rowEl.className = 'vp-res-row clickable';
            rowEl.setAttribute('data-mac', mac);

            const iconEl = document.createElement('span');
            iconEl.className = 'vp-res-icon';
            iconEl.textContent = '•';

            const content = document.createElement('div');
            content.className = 'vp-res-content';

            const top = document.createElement('div');
            top.className = 'vp-res-top';

            const macEl = document.createElement('span');
            macEl.className = 'vp-res-mac';
            macEl.textContent = mac;

            const badgeEl = document.createElement('span');
            badgeEl.className = 'vp-res-badge';
            badgeEl.textContent = 'Na fila';

            const msgEl = document.createElement('div');
            msgEl.className = 'vp-res-msg';
            msgEl.textContent = 'Aguardando...';

            top.appendChild(macEl);
            top.appendChild(badgeEl);
            content.appendChild(top);
            content.appendChild(msgEl);
            rowEl.appendChild(iconEl);
            rowEl.appendChild(content);

            const entry = macNodesMap.get(mac) || {};
            entry.rowEl = rowEl;
            entry.iconEl = iconEl;
            entry.badgeEl = badgeEl;
            entry.msgEl = msgEl;
            macNodesMap.set(mac, entry);
            frag.appendChild(rowEl);
        }
        resultListEl.appendChild(frag);
    }

    function atualizarChipMac(mac, status, msg = '') {
        statusChipsPorMac.set(mac, { status, msg });
        const ref = macNodesMap.get(mac);
        if (ref?.chipEl) {
            ref.chipEl.className = `vp-chip ${status}`;
            ref.chipEl.title = msg;
            if (status === 'running') ref.chipEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    function atualizarLinhaResultado(mac, status, texto) {
        const ref = macNodesMap.get(mac);
        if (!ref?.rowEl) return;
        const labels = { queued: 'Na fila', running: 'Rodando', ok: 'Concluído', err: 'Falhou' };
        ref.rowEl.className = `vp-res-row clickable ${status}`;
        ref.badgeEl.textContent = labels[status] || status;
        ref.msgEl.textContent = texto;
        if (status === 'ok') ref.iconEl.innerHTML = svgIcon('check', 12);
        else if (status === 'err') ref.iconEl.innerHTML = svgIcon('close', 12);
        else if (status === 'running') ref.iconEl.innerHTML = svgIcon('refresh', 11, 'vp-spin');
        else ref.iconEl.textContent = '•';

        if (status === 'running') {
            ref.rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    resultListEl.addEventListener('click', (e) => {
        if (executandoLote) return;
        const row = e.target.closest('.vp-res-row');
        if (!row) return;
        const mac = row.getAttribute('data-mac');
        if (mac) abrirQuickDrawerMac(mac);
    });

    btnBackConfig.addEventListener('click', () => definirRightView('config'));
    btnViewLast.addEventListener('click', () => definirRightView('monitor'));
    viewSummaryBtn.addEventListener('click', () => {
        definirMonitorTab('summary');
        btnToggleLog.classList.remove('active');
    });
    viewLogBtn.addEventListener('click', () => {
        definirMonitorTab('log');
        btnToggleLog.classList.add('active');
    });
    btnToggleLog.addEventListener('click', () => {
        if (rightView === 'monitor' && monitorTabAtiva === 'log') {
            if (!executandoLote) definirRightView('config');
            else definirMonitorTab('summary');
        } else {
            definirRightView('monitor', 'log');
        }
    });

    function atualizarMiniDock(atual, total, macAtual = '', rodando = false) {
        const pct = total > 0 ? Math.round((atual / total) * 100) : 0;
        dockStatus.textContent = rodando ? `Rodando ${atual}/${total} (${pct}%)` : (total > 0 ? `Concluído (${atual}/${total})` : 'Pronto');
        dockMac.textContent = macAtual || (rodando ? 'Iniciando...' : 'Aguardando lote...');
        dockFill.style.width = `${pct}%`;
        dockIco.innerHTML = rodando ? svgIcon('refresh', 14, 'vp-spin') : svgIcon('zap', 14);
    }

    // =========================================================================
    // GAVETA QUICK-EDIT v9.0 (ERP + PAYBLU + TEMPLATES + CLONE + SEQUENCIAL)
    // =========================================================================
    const HARDWARE_TEMPLATES = {
        pulso: {
            nome: 'Pulso',
            regras: [
                { match: /tipo_maquina|tipo da maquina/, valor: 'PULSO', exact: true },
                { match: /tipo_protocolo|tipo de protocolo/, valor: 'POLTRONA' }
            ]
        },
        mdb: {
            nome: 'MDB',
            regras: [
                { match: /tipo_maquina|tipo da maquina/, valor: 'MDB', exact: true },
                { match: /tipo_protocolo|tipo de protocolo/, valor: 'MDB', exact: true }
            ]
        }
    };

    function fecharQuickDrawer() {
        drawerBackdrop.classList.remove('open');
        quickDrawer.classList.remove('open');
        drawerContextoAtual = null;
    }

    function atualizarEstadoAbasDrawer() {
        tabErpBtn.className = `vp-tab-btn${drawerTabAtiva === 'erp' ? ' active' : ''}`;
        tabPbBtn.className = `vp-tab-btn${drawerTabAtiva === 'payblu' ? ' active pb' : ''}`;

        if (drawerTabAtiva === 'erp') {
            drwSaveBtn.className = 'vp-btn-run';
            drwSaveBtn.innerHTML = `${svgIcon('save', 13)} Salvar no ERP`;
            drwSaveBtn.disabled = !drawerContextoAtual?.erp;
        } else {
            drwSaveBtn.className = 'vp-btn-run emerald';
            drwSaveBtn.innerHTML = `${svgIcon('save', 13)} Salvar no PayBlu`;
            drwSaveBtn.disabled = !drawerContextoAtual?.payblu;
        }
    }

    function extrairCamposEditaveisTerminal(form) {
        const ignorarNames = new Set([
            'nserial', 'serial', 'mac_address', 'operador', 'operador_ant',
            'cliente', 'id_cliente', 'cliente_ant', 'csrfToken', 'save', 'submit',
            'data_despacho', 'tipo_ant'
        ]);

        const prioridade = [
            'identificador', 'tipo_maquina', 'tipo', 'plano', 'configuracao',
            'protocolo_evadts', 'tipo_protocolo', 'credito_mdb', 'timeout_confirmacao', 'categoria'
        ];

        const campos = [];
        const nomesVistos = new Set();

        form.querySelectorAll('.form-group').forEach(grp => {
            const ctrl = grp.querySelector('select, input[type="text"], input[type="number"]');
            if (!ctrl) return;
            const name = ctrl.getAttribute('name') || '';
            if (!name || ignorarNames.has(name) || nomesVistos.has(name)) return;
            if (ctrl.readOnly || ctrl.hasAttribute('readonly')) return;

            const lblEl = grp.querySelector('label');
            const labelTxt = (lblEl ? lblEl.textContent : name).replace(/\*/g, '').replace(/\s+/g, ' ').trim();
            const labelNorm = normalizarTexto(labelTxt);
            if (labelNorm.includes('VERSAO') || labelNorm.includes('DESPACHO') || labelNorm.includes('SERIAL')) return;

            nomesVistos.add(name);
            campos.push({
                name,
                label: labelTxt || name,
                tag: ctrl.tagName,
                value: ctrl.value,
                maxlength: ctrl.getAttribute('maxlength') || '',
                options: ctrl.tagName === 'SELECT'
                    ? Array.from(ctrl.options).map(o => ({ value: o.value, text: o.text.trim(), selected: o.selected }))
                    : []
            });
        });

        campos.sort((a, b) => {
            const ia = prioridade.findIndex(p => a.name.toLowerCase().includes(p));
            const ib = prioridade.findIndex(p => b.name.toLowerCase().includes(p));
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });

        return campos;
    }

    function aplicarTemplateNoDrawer(templateKey) {
        const tpl = HARDWARE_TEMPLATES[templateKey];
        if (!tpl) return;
        let aplicados = 0;

        drwBodyEl.querySelectorAll('.vp-drw-input').forEach(el => {
            const nameNorm = normalizarTexto(el.getAttribute('data-field') || '');
            const lblNorm = normalizarTexto(el.getAttribute('data-label') || '');

            for (const regra of tpl.regras) {
                if (!regra.match.test(nameNorm.toLowerCase()) && !regra.match.test(lblNorm.toLowerCase())) continue;

                const alvoNorm = normalizarTexto(regra.valor);
                let mudou = false;

                if (el.tagName === 'SELECT') {
                    const opts = Array.from(el.options);
                    let matchOpt = opts.find(o => normalizarTexto(o.text) === alvoNorm || normalizarTexto(o.value) === alvoNorm);
                    if (!matchOpt && !regra.exact) {
                        matchOpt = opts.find(o => normalizarTexto(o.text).includes(alvoNorm));
                    }
                    if (matchOpt) {
                        el.value = matchOpt.value;
                        mudou = true;
                    }
                } else {
                    el.value = regra.valor;
                    mudou = true;
                }

                if (mudou) {
                    aplicados++;
                    el.classList.remove('vp-flash');
                    void el.offsetWidth;
                    el.classList.add('vp-flash');
                }
            }
        });

        tocarSom('scan');
        mostrarToast(`Perfil "${tpl.nome}" aplicado (${aplicados} campo(s) preenchido(s))`);
    }

    function coletarValoresAtuaisErpDrawer(incluirIdentificador = true) {
        const overrides = {};
        drwBodyEl.querySelectorAll('.vp-drw-input').forEach(el => {
            const name = el.getAttribute('data-field');
            if (!name) return;
            if (!incluirIdentificador) {
                // No clone em lote, preserva identificador e plano individuais de cada terminal
                if (name === 'identificador' || name === 'tipo' || name === 'plano') return;
                if (el.value === '' || el.value == null) return;
            }
            overrides[name] = el.value;
        });
        return overrides;
    }

    function renderizarAbaErpDrawer() {
        atualizarEstadoAbasDrawer();
        if (!drawerContextoAtual?.erp) {
            drwBodyEl.innerHTML = `<div class="vp-drawer-error">Dados do ERP indisponíveis para este terminal.</div>`;
            return;
        }

        const { campos } = drawerContextoAtual.erp;
        if (campos.length === 0) {
            drwBodyEl.innerHTML = `<div class="vp-drawer-error">Nenhum campo editável detectado no formulário deste terminal.</div>`;
            return;
        }

        const { validos: listaMacs } = extrairMacsValidos(textareaMacs.value);
        const numAtual = campos.find(c => c.name === 'identificador')?.value || '101';
        const numInicialSugerido = /^\d+$/.test(numAtual) ? numAtual : '101';

        const htmlGrid = campos.map(c => {
            const isFull = c.name === 'tipo' || c.name === 'plano' || normalizarTexto(c.label).includes('PLANO');
            let ctrlHtml = '';
            if (c.tag === 'SELECT') {
                const opts = c.options.map(o =>
                    `<option value="${escHtml(o.value)}"${o.selected ? ' selected' : ''}>${escHtml(o.text)}</option>`
                ).join('');
                ctrlHtml = `<select class="vp-drw-input" data-field="${escHtml(c.name)}" data-label="${escHtml(c.label)}">${opts}</select>`;
            } else {
                ctrlHtml = `<input type="text" class="vp-drw-input" data-field="${escHtml(c.name)}" data-label="${escHtml(c.label)}" value="${escHtml(c.value)}" ${c.maxlength ? `maxlength="${escHtml(c.maxlength)}"` : ''} />`;
            }
            return `
                <div class="vp-drawer-field ${isFull ? 'full' : ''}">
                    <label class="vp-lbl"><span>${escHtml(c.label)}</span></label>
                    ${ctrlHtml}
                </div>
            `;
        }).join('');

        drwBodyEl.innerHTML = `
            <!-- TEMPLATES DE HARDWARE (1 CLIQUE) -->
            <div class="vp-tpl-bar">
                <div class="vp-tpl-title">Perfis Rápidos de Bancada (1 clique)</div>
                <div class="vp-tpl-row">
                    <button type="button" class="vp-tpl-btn" data-tpl="pulso">${svgIcon('activity', 13)} Pulso</button>
                    <button type="button" class="vp-tpl-btn" data-tpl="mdb">${svgIcon('cpu', 13)} MDB</button>
                </div>
            </div>

            <!-- CAMPOS DO TERMINAL -->
            <div class="vp-drawer-grid">${htmlGrid}</div>

            <!-- CLONAR P/ TODOS + NUMERAÇÃO SEQUENCIAL (SEMPRE DESMARCADO POR PADRÃO) -->
            <div class="vp-clone-box">
                <div class="vp-clone-head">
                    <span style="display:inline-flex; align-items:center; gap:6px;">${svgIcon('layers', 13)} Replicar para o Lote (${listaMacs.length} MACs)</span>
                </div>
                <div class="vp-clone-opts">
                    <label class="vp-switch sm">
                        <input type="checkbox" id="vp-drw-chk-clone" />
                        <span>Clonar protocolos, tipo e plano acima para todos</span>
                    </label>
                    <div class="vp-seq-row">
                        <label class="vp-switch sm">
                            <input type="checkbox" id="vp-drw-chk-seq" />
                            <span>Numeração sequencial (Nº Máquina)</span>
                        </label>
                        <input type="number" id="vp-drw-seq-start" class="vp-seq-input" value="${escHtml(numInicialSugerido)}" min="1" max="99999" title="Número inicial da sequência" />
                    </div>
                </div>
                <button type="button" class="vp-btn-run" id="vp-drw-apply-all" style="justify-content:center; width:100%;" ${listaMacs.length === 0 ? 'disabled' : ''}>
                    ${svgIcon('layers', 13)} Aplicar em Todos os ${listaMacs.length} MAC(s)
                </button>
            </div>
        `;

        // Eventos dos Templates
        drwBodyEl.querySelectorAll('.vp-tpl-btn').forEach(btn => {
            btn.addEventListener('click', () => aplicarTemplateNoDrawer(btn.getAttribute('data-tpl')));
        });

        // Evento de Clonar / Numerar em Lote
        const btnApplyAll = drwBodyEl.querySelector('#vp-drw-apply-all');
        btnApplyAll?.addEventListener('click', executarCloneENumeracaoLote);
    }

    async function resolverClienteSeguroTerminal(doc, form, mac = '', oidAlvo = '') {
        const selectCli = form.querySelector('select[name="cliente"], select[name="id_cliente"]');
        const cidAnt = doc.querySelector('#cliente_ant, [name="cliente_ant"]')?.value?.trim() || '';
        const cidSelect = selectCli?.value?.trim() || '';

        let cidFinal = (cidAnt && cidAnt !== '0') ? cidAnt : ((cidSelect && cidSelect !== '0') ? cidSelect : '');

        if (!cidFinal && mac) {
            try {
                const infoTab = await consultarDadosTerminalNaTabelaErp(mac);
                if (infoTab?.cid && infoTab.cid !== '0') cidFinal = String(infoTab.cid).trim();
            } catch (_) {}
        }

        if (!cidFinal && oidAlvo) {
            const infoOp = await obterInfoClientesOperador(oidAlvo, inputCliente.value.trim() || '1', 'www.erpvending.com.br');
            if (infoOp?.cidEscolhido && infoOp.cidEscolhido !== '0') {
                cidFinal = String(infoOp.cidEscolhido).trim();
            }
        }

        if (!cidFinal) {
            cidFinal = inputCliente.value.trim() || '1';
        }

        if (selectCli) {
            let opt = Array.from(selectCli.options).find(o => o.value === cidFinal);
            if (!opt) {
                opt = doc.createElement('option');
                opt.value = cidFinal;
                opt.text = `Cliente #${cidFinal}`;
                selectCli.appendChild(opt);
            }
            opt.selected = true;
            selectCli.value = cidFinal;
        }

        return cidFinal;
    }

    async function prepararOverridesSegurosTerminal(doc, form, overridesBrutos = {}, mac = '') {
        const overrides = {};

        for (const [key, val] of Object.entries(overridesBrutos)) {
            if (val === '' || val == null) continue;
            const ctrl = form.querySelector(`[name="${key}"]`);
            if (!ctrl) continue;

            if (ctrl.tagName === 'SELECT') {
                const opts = Array.from(ctrl.options);
                const valNorm = normalizarTexto(val);
                const match = opts.find(o => o.value === String(val) || normalizarTexto(o.text) === valNorm);
                if (match && match.value !== '') overrides[key] = match.value;
            } else {
                overrides[key] = String(val);
            }
        }

        const selectOp = form.querySelector('select[name="operador"], select#operador');
        const oidAtual = overrides.operador || selectOp?.value || doc.querySelector('[name="operador_ant"]')?.value || '';

        const cidSeguro = await resolverClienteSeguroTerminal(doc, form, mac, oidAtual);
        overrides.cliente = cidSeguro;
        if (form.querySelector('[name="id_cliente"]')) overrides.id_cliente = cidSeguro;

        form.querySelectorAll('.form-group').forEach(grp => {
            if (!grp.querySelector('label.required')) return;
            const ctrl = grp.querySelector('select, input[type="text"], input[type="number"]');
            if (!ctrl) return;
            const name = ctrl.getAttribute('name');
            if (!name) return;

            const valorFinal = overrides[name] !== undefined ? overrides[name] : ctrl.value;
            if (valorFinal !== '' && valorFinal != null) return;

            if (ctrl.tagName === 'SELECT') {
                const primeiraValida = Array.from(ctrl.options).find(o => o.value !== '');
                if (primeiraValida) overrides[name] = primeiraValida.value;
            } else if (name === 'identificador') {
                const serial = form.querySelector('[name="nserial"]')?.value || '';
                overrides[name] = serial ? serial.slice(-4) : '1';
            } else if (name.toLowerCase().includes('timeout')) {
                overrides[name] = '90';
            }
        });

        return overrides;
    }



    async function executarCloneENumeracaoLote() {
        const { validos: macList } = extrairMacsValidos(textareaMacs.value);
        if (macList.length === 0) {
            mostrarToast('Nenhum MAC válido na lista.');
            return;
        }

        const fazerClone = drwBodyEl.querySelector('#vp-drw-chk-clone')?.checked;
        const fazerSeq = drwBodyEl.querySelector('#vp-drw-chk-seq')?.checked;
        const inicioSeq = parseInt(drwBodyEl.querySelector('#vp-drw-seq-start')?.value || '1', 10);

        if (!fazerClone && !fazerSeq) {
            mostrarToast('Marque "Clonar protocolos" e/ou "Numeração sequencial".');
            return;
        }
        if (fazerSeq && (isNaN(inicioSeq) || inicioSeq < 0)) {
            mostrarToast('Informe um número inicial válido para a sequência.');
            return;
        }

        const overridesBase = fazerClone ? coletarValoresAtuaisErpDrawer(false) : {};

        fecharQuickDrawer();
        cancelarLote = false;
        executandoLote = true;
        macsFalhosUltimoLote = [];
        ocultarPausaSessaoErp();
        atualizarFaixaFalhas(0);
        btnExecute.disabled = true;
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;
        progressBar.style.width = '0%';

        macNodesMap.clear();
        statusChipsPorMac.clear();
        macList.forEach(m => statusChipsPorMac.set(m, { status: 'queued', msg: 'Na fila (Clone/Seq)' }));
        renderizarChipsMacs(macList);
        prepararListaResultados(macList);

        definirRightView('monitor', 'summary');
        atualizarEstadoExecucaoUI(true);
        atualizarContadoresMonitor(0, 0);
        configurarMiniStepper([{ key: 'erp', label: 'ERP (serial seguro)' }]);
        setMonitorStatus(`Replicando 0 de ${macList.length}...`);
        atualizarMiniDock(0, macList.length, 'Replicando configuração...', true);

        logBox.innerHTML = '';
        const tagsAcao = [];
        if (fazerClone) tagsAcao.push('Clone de Hardware/Protocolos');
        if (fazerSeq) tagsAcao.push(`Numeração ${inicioSeq} → ${inicioSeq + macList.length - 1}`);
        log(`📋 Iniciando Replicação em Lote v10.2 (${macList.length} MACs, serial anti-lock): ${tagsAcao.join(' + ')}...`, '#38bdf8');

        let ok = 0;
        let fail = 0;
        let concluidos = 0;
        setStepState('erp', 'active');

        const tarefas = macList.map((mac, idx) => ({ mac, numMaq: fazerSeq ? String(inicioSeq + idx) : null, idx }));

        await runPool(tarefas, 1, async ({ mac, numMaq, idx }) => {
            if (cancelarLote) return;
            await aguardarSePausado();
            if (cancelarLote) return;

            const msgRun = numMaq ? `Aplicando Nº ${numMaq}...` : 'Clonando perfil...';
            setMonitorCurrentMac(mac);
            atualizarChipMac(mac, 'running', msgRun);
            atualizarLinhaResultado(mac, 'running', msgRun);

            while (!cancelarLote) {
                try {
                    const { doc, form, editUrl, parser } = await obterFormularioTerminalErp(mac);
                    const brutos = { ...overridesBase };
                    if (numMaq !== null) brutos.identificador = numMaq;

                    const overrides = await prepararOverridesSegurosTerminal(doc, form, brutos);
                    const params = construirPayloadFormErp(doc, form, overrides);
                    const res = await submeterFormErp(editUrl, params, parser, `Clone ${mac}`);
                    if (!res.ok) {
                        throw new Error(res.erroExtraido || `ERP recusou (HTTP ${res.postRes.status})`);
                    }

                    const msgOk = [fazerClone ? 'Perfil clonado' : '', numMaq !== null ? `Nº Máquina ${numMaq}` : ''].filter(Boolean).join(' · ');
                    log(`✓ (${idx + 1}/${macList.length}) ${mac} -> ${msgOk}`, '#10b981');
                    atualizarChipMac(mac, 'ok', msgOk);
                    atualizarLinhaResultado(mac, 'ok', msgOk);
                    ok++;
                    break;
                } catch (err) {
                    if (err?.isErpSessionExpired) {
                        atualizarChipMac(mac, 'queued', 'Pausado (sessão ERP expirada)');
                        atualizarLinhaResultado(mac, 'queued', 'Pausado — aguardando relogin no ERP...');
                        const continuar = await pausarPorSessaoErpExpirada();
                        if (!continuar || cancelarLote) return;
                        atualizarChipMac(mac, 'running', msgRun);
                        atualizarLinhaResultado(mac, 'running', msgRun);
                        continue;
                    }
                    log(`✗ (${idx + 1}/${macList.length}) ${mac}: ${err.message}`, '#ef4444');
                    atualizarChipMac(mac, 'err', err.message);
                    atualizarLinhaResultado(mac, 'err', err.message);
                    macsFalhosUltimoLote.push(mac);
                    fail++;
                    break;
                }
            }

            concluidos++;
            atualizarContadoresMonitor(ok, fail);
            setMonitorStatus(`Replicando ${concluidos} de ${macList.length}...`);
            progressBar.style.width = `${Math.round((concluidos / macList.length) * 100)}%`;
            atualizarMiniDock(concluidos, macList.length, `Último: ${mac}`, true);
        });

        setStepState('erp', fail === 0 && !cancelarLote ? 'ok' : 'err');
        atualizarFaixaFalhas(macsFalhosUltimoLote.length);
        setMonitorStatus(
            cancelarLote ? 'Interrompido' : (fail === 0 ? 'Replicação concluída!' : 'Finalizado com falhas'),
            cancelarLote ? 'warn' : (fail === 0 ? 'ok' : (ok > 0 ? 'warn' : 'err'))
        );
        log(`🏁 Replicação finalizada! Sucessos: ${ok} | Falhas: ${fail}`, ok > 0 && fail === 0 ? '#10b981' : '#f59e0b');
        atualizarMiniDock(ok + fail, macList.length, `${ok} OK · ${fail} falha(s)`, false);

        if (ok > 0 && fail === 0 && !cancelarLote) {
            tocarSom('success');
            dispararConfete();
            mostrarToast(`100% replicado em ${ok} equipamento(s)!`);
        } else {
            tocarSom('error');
            mostrarToast(`Replicação: ${ok} OK · ${fail} falha(s)`);
        }

        executandoLote = false;
        btnExecute.disabled = false;
        btnStop.style.display = 'none';
        atualizarEstadoExecucaoUI(false);
    }

    async function carregarERenderizarAbaPayBluDrawer() {
        atualizarEstadoAbasDrawer();
        if (!drawerContextoAtual) return;

        const { mac, infoTabela } = drawerContextoAtual;

        if (!infoTabela.sistema.toLowerCase().includes('payblu')) {
            drwBodyEl.innerHTML = `<div class="vp-drawer-error">Este terminal pertence ao sistema <strong>${escHtml(infoTabela.sistema)}</strong> (sem tela de edição PayBlu).</div>`;
            return;
        }

        if (!drawerContextoAtual.payblu) {
            drwBodyEl.innerHTML = `
                <div class="vp-drawer-loading">
                    ${svgIcon('refresh', 22, 'vp-spin')}
                    <span>Localizando TID e carregando PayBlu de ${mac}...</span>
                </div>
            `;

            try {
                const cidValido = await obterCidValidoParaOperador(infoTabela.oid, infoTabela.cid || '1');
                const cidAtivo = await garantirContextoPayBlu(infoTabela.oid, cidValido);
                const achado = await buscarTidRealNoPayBlu(mac, infoTabela.numeroPayBlu, infoTabela.oid, cidAtivo);

                if (!achado || !achado.tid) {
                    throw new Error(`TID interno não encontrado no PayBlu (Op #${infoTabela.oid}).`);
                }

                const oidPb = achado.oidEncontrado || infoTabela.oid;
                const cidPb = achado.cidTerminal || cidAtivo;
                await garantirContextoPayBlu(oidPb, cidPb);

                const editUrl = `https://www.portalpayblu.com.br/terminal/edit/tid/${achado.tid}`;
                const getRes = await requestHttpSerial({ method: 'GET', url: editUrl, timeout: 14000 });
                if (getRes.error || getRes.status !== 200) {
                    throw new Error(`Falha ao abrir TID ${achado.tid} (HTTP ${getRes.status}).`);
                }

                const parser = sharedParser;
                const doc = parser.parseFromString(getRes.responseText, 'text/html');
                const form = doc.querySelector('form');
                if (!form) throw new Error(`Formulário do TID ${achado.tid} não encontrado.`);

                const getVal = (sel, def = '') => {
                    const el = form.querySelector(sel);
                    if (!el) return def;
                    if (el.type === 'checkbox') return el.checked ? '1' : '0';
                    return el.value ?? def;
                };

                const plEl = form.querySelector('[name="private_label"]');
                const plAtivo = plEl ? (plEl.type === 'checkbox' ? plEl.checked : plEl.value === '1') : false;
                const travaVal = getVal('[name="trava_1"]', '0');

                drawerContextoAtual.payblu = {
                    tid: achado.tid,
                    oidPb,
                    cidPb,
                    editUrl,
                    doc,
                    form,
                    parser,
                    rawHtml: getRes.responseText,
                    plAtivo,
                    travaLivre: travaVal === '0' || travaVal === '',
                    label1: getVal('[name="label_1"]', ''),
                    valor1: getVal('[name="valor_1"]', ''),
                    pulso1: getVal('[name="pulso_1"]', ''),
                    dados1: getVal('[name="dados_1"]', '')
                };
            } catch (err) {
                if (drawerTabAtiva === 'payblu') {
                    drwBodyEl.innerHTML = `<div class="vp-drawer-error">✗ ${escHtml(err.message)}</div>`;
                    atualizarEstadoAbasDrawer();
                }
                return;
            }
        }

        if (drawerTabAtiva !== 'payblu') return;

        const pb = drawerContextoAtual.payblu;
        drwBodyEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;">
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <span class="vp-meta-pill emerald">TID #${escHtml(pb.tid)}</span>
                    <span class="vp-meta-pill blue">Op #${escHtml(pb.oidPb)} · CID ${escHtml(pb.cidPb)}</span>
                </div>
                <button type="button" class="vp-tpl-btn" id="vp-pb-preset-bancada">${svgIcon('zap', 12)} Padrão Bancada (PL · R$ 0,01 · 5p)</button>
            </div>

            <div class="vp-pb-box">
                <div class="vp-pb-switches">
                    <label class="vp-switch">
                        <input type="checkbox" id="vp-pb-pl" ${pb.plAtivo ? 'checked' : ''} />
                        <span>Flag Private Label (PL)</span>
                    </label>
                    <label class="vp-switch sm">
                        <input type="checkbox" id="vp-pb-trava" ${pb.travaLivre ? 'checked' : ''} />
                        <span>Botão 1 destravado (trava_1=0)</span>
                    </label>
                </div>

                <div class="vp-drawer-grid">
                    <div class="vp-drawer-field full">
                        <label class="vp-lbl"><span>Descrição do Botão 1 (label_1)</span></label>
                        <input type="text" id="vp-pb-label1" value="${escHtml(pb.label1)}" placeholder="Ex: Teste Bancada" />
                    </div>
                    <div class="vp-drawer-field">
                        <label class="vp-lbl"><span>Valor R$ (valor_1)</span></label>
                        <input type="text" id="vp-pb-valor1" value="${escHtml(pb.valor1)}" placeholder="Ex: 0,01" />
                    </div>
                    <div class="vp-drawer-field">
                        <label class="vp-lbl"><span>Qtd. Pulsos (pulso_1)</span></label>
                        <input type="text" id="vp-pb-pulso1" value="${escHtml(pb.pulso1)}" placeholder="Ex: 5" />
                    </div>
                    <div class="vp-drawer-field full">
                        <label class="vp-lbl"><span>Dados Extras (dados_1)</span></label>
                        <input type="text" id="vp-pb-dados1" value="${escHtml(pb.dados1)}" placeholder="Opcional" />
                    </div>
                </div>
            </div>
        `;

        drwBodyEl.querySelector('#vp-pb-preset-bancada')?.addEventListener('click', () => {
            drwBodyEl.querySelector('#vp-pb-pl').checked = true;
            drwBodyEl.querySelector('#vp-pb-trava').checked = true;
            const l1 = drwBodyEl.querySelector('#vp-pb-label1');
            const v1 = drwBodyEl.querySelector('#vp-pb-valor1');
            const p1 = drwBodyEl.querySelector('#vp-pb-pulso1');
            l1.value = inputPulsoDesc.value.trim() || 'Teste Bancada';
            v1.value = inputPulsoVal.value.trim() || '0,01';
            p1.value = inputPulsoQtd.value.trim() || '5';
            [l1, v1, p1].forEach(el => { el.classList.remove('vp-flash'); void el.offsetWidth; el.classList.add('vp-flash'); });
            tocarSom('scan');
            mostrarToast('Padrão de bancada preenchido!');
        });

        atualizarEstadoAbasDrawer();
    }

    async function abrirQuickDrawerMac(mac) {
        if (executandoLote) {
            const info = statusChipsPorMac.get(mac);
            mostrarToast(`${mac}: ${info?.msg || 'Lote em andamento...'}`);
            return;
        }

        drawerTabAtiva = 'erp';
        drawerContextoAtual = null;
        drwMacEl.textContent = mac;
        drwMetaEl.innerHTML = `<span class="vp-meta-pill blue">Carregando dados do ERP...</span>`;
        drwBodyEl.innerHTML = `
            <div class="vp-drawer-loading">
                ${svgIcon('refresh', 22, 'vp-spin')}
                <span>Buscando configurações reais de ${mac}...</span>
            </div>
        `;
        atualizarEstadoAbasDrawer();
        drawerBackdrop.classList.add('open');
        quickDrawer.classList.add('open');

        try {
            const infoTabela = await consultarDadosTerminalNaTabelaErp(mac);
            if (!infoTabela.encontrado) {
                throw new Error(`Terminal ${mac} não encontrado em /henger/terminais.`);
            }

            const { doc, form, editUrl, sistema, parser } = await obterFormularioTerminalErp(mac, infoTabela.editUrl);
            const nserial = form.querySelector('[name="nserial"], #nserial')?.value || '-';
            const versao = form.querySelector('[name="versao"], #versao')?.value || '';
            const statusTxt = infoTabela.statusTexto || '-';

            drwMetaEl.innerHTML = `
                <span class="vp-meta-pill blue">${escHtml(infoTabela.sistema || sistema)}</span>
                <span class="vp-meta-pill">Serial: ${escHtml(nserial)}</span>
                ${versao ? `<span class="vp-meta-pill">FW: ${escHtml(versao)}</span>` : ''}
                <span class="vp-meta-pill ${normalizarTexto(statusTxt).includes('TESTE') ? 'amber' : ''}">${escHtml(statusTxt)}</span>
                <span class="vp-meta-pill">Op #${escHtml(infoTabela.oid)} (${escHtml(infoTabela.operadorNome)})</span>
            `;

            const campos = extrairCamposEditaveisTerminal(form);
            drawerContextoAtual = {
                mac,
                infoTabela,
                erp: { doc, form, editUrl, parser, campos },
                payblu: null
            };

            renderizarAbaErpDrawer();
        } catch (err) {
            drwMetaEl.innerHTML = `<span class="vp-meta-pill amber">Falha ao carregar</span>`;
            drwBodyEl.innerHTML = `<div class="vp-drawer-error">✗ ${escHtml(err.message)}</div>`;
        }
    }

    tabErpBtn.addEventListener('click', () => {
        if (!drawerContextoAtual || drawerTabAtiva === 'erp') return;
        drawerTabAtiva = 'erp';
        renderizarAbaErpDrawer();
    });

    tabPbBtn.addEventListener('click', () => {
        if (!drawerContextoAtual || drawerTabAtiva === 'payblu') return;
        drawerTabAtiva = 'payblu';
        carregarERenderizarAbaPayBluDrawer();
    });

    drwSaveBtn.addEventListener('click', async () => {
        if (!drawerContextoAtual) return;
        const { mac } = drawerContextoAtual;

        drwSaveBtn.disabled = true;
        drwSaveBtn.innerHTML = `${svgIcon('refresh', 13, 'vp-spin')} Salvando...`;

        try {
            if (drawerTabAtiva === 'erp') {
                const { doc, form, editUrl, parser } = drawerContextoAtual.erp;
                const overrides = await prepararOverridesSegurosTerminal(doc, form, coletarValoresAtuaisErpDrawer(true), mac);
                const params = construirPayloadFormErp(doc, form, overrides);
                const res = await submeterFormErp(editUrl, params, parser, `Quick-Edit ERP ${mac}`);
                if (!res.ok) throw new Error(res.erroExtraido || `ERP recusou edição (HTTP ${res.postRes.status})`);

                tocarSom('success');
                log(`⚡ Quick-Edit ERP ${mac} salvo! (Nº Maq: ${overrides.identificador || '-'})`, '#10b981');
                atualizarChipMac(mac, 'ok', `ERP salvo (Nº ${overrides.identificador || '-'})`);
                mostrarToast(`✓ ${mac} atualizado no ERP!`);
                fecharQuickDrawer();
            } else {
                const pb = drawerContextoAtual.payblu;
                if (!pb) throw new Error('Dados do PayBlu não carregados.');

                const plOn = drwBodyEl.querySelector('#vp-pb-pl')?.checked;
                const travaLivre = drwBodyEl.querySelector('#vp-pb-trava')?.checked;
                const label1 = drwBodyEl.querySelector('#vp-pb-label1')?.value ?? '';
                const valor1 = drwBodyEl.querySelector('#vp-pb-valor1')?.value ?? '';
                const pulso1 = drwBodyEl.querySelector('#vp-pb-pulso1')?.value ?? '';
                const dados1 = drwBodyEl.querySelector('#vp-pb-dados1')?.value ?? '';

                await garantirContextoPayBlu(pb.oidPb, pb.cidPb);

                pb.form.querySelectorAll('input, select, textarea').forEach(el => {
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
                for (const [k, v] of new FormData(pb.form).entries()) {
                    if (k.endsWith('_0')) continue;
                    params.append(k, v);
                }

                params.set('private_label', plOn ? '1' : '0');
                params.set('label_1', label1);
                params.set('valor_1', valor1);
                params.set('pulso_1', pulso1);
                params.set('dados_1', dados1);
                params.set('trava_1', travaLivre ? '0' : '1');
                const csrfLocal = csrfPayBlu || extrairCsrfDeHtml(pb.rawHtml);
                if (csrfLocal) params.set('csrfToken', csrfLocal);
                params.set('save', 'Salvar');

                const postRes = await requestHttpSerial({
                    method: 'POST', url: pb.editUrl, data: params.toString(),
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 14000
                });
                if (postRes.error) throw new Error(postRes.error);

                const salvou = postRes.status === 302 ||
                               postRes.finalUrl.includes('/resumo-terminais') ||
                               postRes.responseText.includes('alert-success') ||
                               postRes.responseText.includes('id="rt-table"') ||
                               postRes.responseText.includes('name="private_label"');

                if (!salvou) {
                    const postDoc = pb.parser.parseFromString(postRes.responseText, 'text/html');
                    const erro = extrairMensagemErroErp(postDoc, postRes.responseText) || `HTTP ${postRes.status}`;
                    throw new Error(`PayBlu recusou TID ${pb.tid}: ${erro}`);
                }

                tocarSom('success');
                const resumoPb = `TID ${pb.tid}: PL=${plOn ? 'ON' : 'OFF'} · ${valor1}/${pulso1}p`;
                log(`⚡ Quick-Edit PayBlu ${mac} salvo! (${resumoPb})`, '#10b981');
                atualizarChipMac(mac, 'ok', resumoPb);
                mostrarToast(`✓ ${mac} atualizado no PayBlu!`);
                fecharQuickDrawer();
            }
        } catch (err) {
            tocarSom('error');
            log(`✗ Quick-Edit ${mac}: ${err.message}`, '#ef4444');
            mostrarToast(`✗ Erro: ${err.message}`);
            atualizarEstadoAbasDrawer();
        }
    });

    drwCopyMacBtn.addEventListener('click', () => {
        const mac = drwMacEl.textContent;
        if (mac && mac !== '--') navigator.clipboard.writeText(mac).then(() => mostrarToast(`MAC ${mac} copiado!`));
    });

    drwOpenExtBtn.addEventListener('click', () => {
        const url = drawerTabAtiva === 'payblu' && drawerContextoAtual?.payblu?.editUrl
            ? drawerContextoAtual.payblu.editUrl
            : (drawerContextoAtual?.erp?.editUrl || `https://www.erpvending.com.br/henger/edit-terminal-payblu/mac_address/${drwMacEl.textContent}/edicao/1`);
        window.open(url, '_blank');
    });

    drwCloseBtn.addEventListener('click', fecharQuickDrawer);
    drawerBackdrop.addEventListener('click', fecharQuickDrawer);

    macChipsBox.addEventListener('click', (e) => {
        const chip = e.target.closest('.vp-chip');
        if (!chip) return;
        const mac = chip.getAttribute('data-mac');
        if (mac) abrirQuickDrawerMac(mac);
    });


    // =========================================================================
    // PERFIL PESSOAL POR USUÁRIO (CROSS-PORTAL GM_getValue + VALIDAÇÃO)
    // =========================================================================
    let perfilUsuarioConfigurado = false;
    let adiouPerfilNestaSessao = false;

    function ehEmailValido(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
    }

    function lerPerfilUsuario() {
        try {
            let raw = null;
            if (typeof GM_getValue === 'function') {
                raw = GM_getValue(PROFILE_STORAGE_KEY, null);
            }
            if (!raw) raw = localStorage.getItem(PROFILE_STORAGE_KEY);
            if (!raw) return null;
            return typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (_) {
            return null;
        }
    }

    function gravarPerfilUsuario(perfil) {
        try {
            const payload = JSON.stringify(perfil);
            if (typeof GM_setValue === 'function') GM_setValue(PROFILE_STORAGE_KEY, payload);
            try { localStorage.setItem(PROFILE_STORAGE_KEY, payload); } catch (_) {}
        } catch (_) {}
    }

    function abrirModalPerfil({ primeiraVez = false, motivo = '' } = {}) {
        fecharMenuFerramentas();
        profTitle.textContent = primeiraVez ? 'Bem-vindo! Configure seu Perfil de Bancada' : 'Meu Perfil de Bancada';
        profSubtitle.textContent = motivo || 'Defina o seu e-mail Private Label e os valores padrão usados nos seus testes.';
        profEmail.value = inputEmail.value.trim();
        profNome.value = inputNome.value.trim();
        profSaldo.value = inputSaldo.value.trim() || '5,00';
        profPulsoDesc.value = inputPulsoDesc.value.trim() || 'Teste Bancada';
        profPulsoVal.value = inputPulsoVal.value.trim() || '0,01';
        profPulsoQtd.value = inputPulsoQtd.value.trim() || '5';
        profErr.classList.remove('show');
        profErr.textContent = '';
        btnProfSkip.textContent = primeiraVez ? 'Configurar depois' : 'Cancelar';
        profileOverlay.classList.add('open');
        setTimeout(() => profEmail.focus(), 40);
    }

    function fecharModalPerfil(marcarAdiado = false) {
        if (marcarAdiado) adiouPerfilNestaSessao = true;
        profileOverlay.classList.remove('open');
    }

    btnProfile.addEventListener('click', () => abrirModalPerfil({ primeiraVez: false }));
    btnProfClose.addEventListener('click', () => fecharModalPerfil(true));
    btnProfSkip.addEventListener('click', () => fecharModalPerfil(true));
    profileOverlay.addEventListener('click', (e) => { if (e.target === profileOverlay) fecharModalPerfil(true); });

    btnProfSave.addEventListener('click', () => {
        const email = profEmail.value.trim();
        const nome = profNome.value.trim();
        const saldo = profSaldo.value.trim() || '5,00';
        const pulsoDesc = profPulsoDesc.value.trim() || 'Teste Bancada';
        const pulsoVal = profPulsoVal.value.trim() || '0,01';
        const pulsoQtd = profPulsoQtd.value.trim() || '5';

        if (!ehEmailValido(email)) {
            profErr.textContent = 'Informe um e-mail Private Label válido (ex: voce@empresa.com).';
            profErr.classList.add('show');
            profEmail.focus();
            tocarSom('error');
            return;
        }
        const saldoNum = parseFloat(saldo.replace(',', '.'));
        if (Number.isNaN(saldoNum) || saldoNum < 0) {
            profErr.textContent = 'Informe um valor de saldo válido (ex: 5,00).';
            profErr.classList.add('show');
            profSaldo.focus();
            return;
        }
        const valNum = parseFloat(pulsoVal.replace(',', '.'));
        if (Number.isNaN(valNum) || valNum <= 0) {
            profErr.textContent = 'Informe um valor de pulso válido maior que zero (ex: 0,01).';
            profErr.classList.add('show');
            profPulsoVal.focus();
            return;
        }
        const qtdNum = parseInt(pulsoQtd, 10);
        if (Number.isNaN(qtdNum) || qtdNum < 1) {
            profErr.textContent = 'Informe uma quantidade de pulsos válida (mínimo 1).';
            profErr.classList.add('show');
            profPulsoQtd.focus();
            return;
        }

        const nomeFinal = nome || email.split('@')[0] || 'Bancada';
        inputEmail.value = email;
        inputNome.value = nomeFinal;
        inputSaldo.value = saldo;
        inputPulsoDesc.value = pulsoDesc;
        inputPulsoVal.value = pulsoVal;
        inputPulsoQtd.value = String(qtdNum);

        perfilUsuarioConfigurado = true;
        gravarPerfilUsuario({
            configured: true,
            email,
            nome: nomeFinal,
            saldo,
            pulsoDesc,
            pulsoVal,
            pulsoQtd: String(qtdNum),
            updatedAt: Date.now()
        });
        salvarEstadoModal();
        atualizarResumoBancada();
        atualizarResumoProntidao();
        fecharModalPerfil(false);
        tocarSom('scan');
        mostrarToast(`Perfil salvo (${email})!`);
    });

    // =========================================================================
    // ABAS DE INTENÇÃO, PADRÃO DE BANCADA & PERSISTÊNCIA v10.3
    // =========================================================================
    function atualizarResumoBancada() {
        const partes = [];
        let faltaEmail = false;
        if (chkUser.checked) {
            const em = inputEmail.value.trim();
            const sd = inputSaldo.value.trim() || '5,00';
            if (!ehEmailValido(em)) {
                faltaEmail = true;
                partes.push('⚠ Configure seu e-mail Private Label');
            } else {
                partes.push(`PayBlu: ${em} (R$ ${sd})`);
            }
        } else if (chkOnlyPl.checked) {
            partes.push('PayBlu: Private Label');
        }
        if (chkPulso.checked) {
            const vl = inputPulsoVal.value.trim() || '0,01';
            const qt = inputPulsoQtd.value.trim() || '5';
            partes.push(`Pulso: R$ ${vl} (${qt}x)`);
        }
        if (chkPreRmTeste.checked && chkTeste.checked) {
            partes.push('Teste: Retira antes e ativa no fim');
        } else if (chkTeste.checked) {
            partes.push('Teste: Ativa no fim');
        } else if (chkPreRmTeste.checked) {
            partes.push('Teste: Só retira antes');
        } else {
            partes.push('Teste: Não alterar');
        }
        bancadaSummaryEl.textContent = partes.join(' · ');
        bancadaSummaryEl.classList.toggle('warn', faltaEmail);
    }

    function atualizarVisibilidadeInterna() {
        userBody.style.display = chkUser.checked ? 'grid' : 'none';
        pulsoBody.style.display = chkPulso.checked ? 'grid' : 'none';
        inputPlanoCustom.style.display = selectPlano.value === '__custom__' ? 'block' : 'none';
        atualizarResumoBancada();
        atualizarResumoProntidao();
    }

    function aplicarModoAtivo(novoModo, salvar = true) {
        if (executandoLote) return;
        modoAtivo = ['all', 'erp', 'payblu', 'teste'].includes(novoModo) ? novoModo : 'all';

        // Se estiver no Acompanhamento (parado) e clicar em outra aba de intenção, volta para Configuração
        if (rightView === 'monitor' && !executandoLote) {
            definirRightView('config');
        }

        intentTabs.forEach(tab => {
            const ativo = tab.getAttribute('data-mode') === modoAtivo;
            tab.classList.toggle('active', ativo);
            tab.setAttribute('aria-selected', ativo ? 'true' : 'false');
        });

        const titulos = {
            all: 'Para onde vão?',
            erp: 'Novo Operador e Plano',
            payblu: 'O que configurar no PayBlu?',
            teste: 'Ação na Bancada'
        };
        step2Title.textContent = titulos[modoAtivo];

        blockErpMain.style.display = (modoAtivo === 'all' || modoAtivo === 'erp') ? 'flex' : 'none';
        bancadaCard.style.display = modoAtivo === 'all' ? 'block' : 'none';
        erpAdvCard.style.display = modoAtivo === 'erp' ? 'block' : 'none';
        paybluHost.style.display = modoAtivo === 'payblu' ? 'block' : 'none';
        blockTesteMode.style.display = modoAtivo === 'teste' ? 'grid' : 'none';

        if (modoAtivo === 'all') {
            bancadaPayBluSlot.appendChild(sharedPayBluBlocks);
            bancadaAdvSlot.appendChild(sharedErpAdv);
            sharedPayBluBlocks.style.display = 'flex';
            sharedErpAdv.style.display = 'flex';
        } else if (modoAtivo === 'erp') {
            erpAdvBody.appendChild(sharedErpAdv);
            sharedPayBluBlocks.style.display = 'none';
            sharedErpAdv.style.display = 'flex';
        } else if (modoAtivo === 'payblu') {
            paybluHost.appendChild(sharedPayBluBlocks);
            sharedPayBluBlocks.style.display = 'flex';
            sharedErpAdv.style.display = 'none';
        } else {
            sharedPayBluBlocks.style.display = 'none';
            sharedErpAdv.style.display = 'none';
        }

        atualizarVisibilidadeInterna();
        if (salvar) salvarEstadoModal();
    }

    function aplicarTesteAcao(acao, salvar = true) {
        testeAcao = acao === 'retirar' ? 'retirar' : 'ativar';
        testeRadioCards.forEach(card => {
            card.classList.toggle('selected', card.getAttribute('data-teste-acao') === testeAcao);
        });
        atualizarResumoProntidao();
        if (salvar) salvarEstadoModal();
    }

    intentTabs.forEach(tab => {
        tab.addEventListener('click', () => aplicarModoAtivo(tab.getAttribute('data-mode'), true));
    });

    testeRadioCards.forEach(card => {
        card.addEventListener('click', () => aplicarTesteAcao(card.getAttribute('data-teste-acao'), true));
    });

    bancadaToggle.addEventListener('click', () => {
        const aberto = bancadaCard.classList.toggle('open');
        bancadaToggle.setAttribute('aria-expanded', aberto ? 'true' : 'false');
        bancadaToggleLbl.textContent = aberto ? 'Recolher ▴' : 'Editar padrão ▾';
    });

    erpAdvToggle.addEventListener('click', () => {
        const aberto = erpAdvCard.classList.toggle('open');
        erpAdvToggle.setAttribute('aria-expanded', aberto ? 'true' : 'false');
        erpAdvToggleLbl.textContent = aberto ? 'Recolher ▴' : 'Mostrar ▾';
    });

    function fecharMenuFerramentas() {
        toolsMenu.classList.remove('open');
        btnTools.setAttribute('aria-expanded', 'false');
    }

    btnTools.addEventListener('click', (e) => {
        e.stopPropagation();
        const aberto = toolsMenu.classList.toggle('open');
        btnTools.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });

    function atualizarIndicadoresFerramentas() {
        debugPill.textContent = debugAtivo ? 'ON' : 'OFF';
        debugPill.classList.toggle('on', debugAtivo);
        soundPill.textContent = somAtivado ? 'ON' : 'OFF';
        soundPill.classList.toggle('on', somAtivado);
        soundIco.innerHTML = svgIcon(somAtivado ? 'volumeOn' : 'volumeOff', 14);
    }

    function salvarEstadoModal() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                modoAtivo, testeAcao, debugAtivo, somAtivado,
                chkPreRmTeste: chkPreRmTeste.checked, chkAutoUnlock: chkAutoUnlock.checked,
                chkUser: chkUser.checked, chkOnlyPl: chkOnlyPl.checked, chkPulso: chkPulso.checked, chkTeste: chkTeste.checked,
                operador: inputOperador.value, plano: selectPlano.value, planoCustom: inputPlanoCustom.value,
                cliente: inputCliente.value, email: inputEmail.value, nome: inputNome.value, saldo: inputSaldo.value,
                pulsoDesc: inputPulsoDesc.value, pulsoVal: inputPulsoVal.value, pulsoQtd: inputPulsoQtd.value
            }));
            if (perfilUsuarioConfigurado && ehEmailValido(inputEmail.value)) {
                gravarPerfilUsuario({
                    configured: true,
                    email: inputEmail.value.trim(),
                    nome: inputNome.value.trim() || inputEmail.value.trim().split('@')[0] || 'Bancada',
                    saldo: inputSaldo.value.trim() || '5,00',
                    pulsoDesc: inputPulsoDesc.value.trim() || 'Teste Bancada',
                    pulsoVal: inputPulsoVal.value.trim() || '0,01',
                    pulsoQtd: inputPulsoQtd.value.trim() || '5',
                    updatedAt: Date.now()
                });
            }
        } catch (_) {}
    }

    function carregarEstadoModal() {
        try {
            let raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                for (const k of FALLBACK_STORAGE_KEYS) {
                    raw = localStorage.getItem(k);
                    if (raw) break;
                }
            }
            if (raw) {
                const s = JSON.parse(raw);
                if (typeof s.debugAtivo === 'boolean') debugAtivo = s.debugAtivo;
                else if (typeof s.chkDebug === 'boolean') debugAtivo = s.chkDebug;
                if (typeof s.somAtivado === 'boolean') somAtivado = s.somAtivado;
                if (typeof s.chkPreRmTeste === 'boolean') chkPreRmTeste.checked = s.chkPreRmTeste;
                if (typeof s.chkAutoUnlock === 'boolean') chkAutoUnlock.checked = s.chkAutoUnlock;
                if (typeof s.chkUser === 'boolean') chkUser.checked = s.chkUser;
                if (typeof s.chkOnlyPl === 'boolean') chkOnlyPl.checked = s.chkOnlyPl;
                if (typeof s.chkPulso === 'boolean') chkPulso.checked = s.chkPulso;
                if (typeof s.chkTeste === 'boolean') chkTeste.checked = s.chkTeste;
                if (s.operador != null) inputOperador.value = s.operador;
                if (s.plano != null) selectPlano.value = s.plano;
                if (s.planoCustom != null) inputPlanoCustom.value = s.planoCustom;
                if (s.cliente != null) inputCliente.value = s.cliente;
                if (s.email != null) inputEmail.value = s.email;
                if (s.nome != null) inputNome.value = s.nome;
                if (s.saldo != null) inputSaldo.value = s.saldo;
                if (s.pulsoDesc != null) inputPulsoDesc.value = s.pulsoDesc;
                if (s.pulsoVal != null) inputPulsoVal.value = s.pulsoVal;
                if (s.pulsoQtd != null) inputPulsoQtd.value = s.pulsoQtd;

                if (s.modoAtivo) {
                    modoAtivo = s.modoAtivo;
                    if (s.testeAcao) testeAcao = s.testeAcao;
                } else {
                    const e = !!s.chkErp, u = !!s.chkUser, pl = !!s.chkOnlyPl, pu = !!s.chkPulso, t = !!s.chkTeste, p = !!s.chkPreRmTeste;
                    if (e && !u && !pl && !pu && !t) modoAtivo = 'erp';
                    else if (!e && (u || pl || pu) && !t) modoAtivo = 'payblu';
                    else if (!e && !u && !pl && !pu && (t || p)) {
                        modoAtivo = 'teste';
                        testeAcao = t ? 'ativar' : 'retirar';
                    } else {
                        modoAtivo = 'all';
                    }
                }
            }

            // Aplica perfil pessoal cross-portal (GM_getValue) se já configurado pelo usuário
            const perfil = lerPerfilUsuario();
            if (perfil && perfil.configured) {
                perfilUsuarioConfigurado = true;
                if (perfil.email) inputEmail.value = perfil.email;
                if (perfil.nome) inputNome.value = perfil.nome;
                if (perfil.saldo) inputSaldo.value = perfil.saldo;
                if (perfil.pulsoDesc) inputPulsoDesc.value = perfil.pulsoDesc;
                if (perfil.pulsoVal) inputPulsoVal.value = perfil.pulsoVal;
                if (perfil.pulsoQtd) inputPulsoQtd.value = perfil.pulsoQtd;
            }
        } catch (_) {}

        atualizarIndicadoresFerramentas();
        aplicarTesteAcao(testeAcao, false);
        aplicarModoAtivo(modoAtivo, false);
    }

    btnDebug.addEventListener('click', () => {
        debugAtivo = !debugAtivo;
        atualizarIndicadoresFerramentas();
        salvarEstadoModal();
        mostrarToast(debugAtivo ? 'Modo Debug ATIVADO' : 'Modo Debug desativado');
    });

    btnSound.addEventListener('click', () => {
        somAtivado = !somAtivado;
        atualizarIndicadoresFerramentas();
        salvarEstadoModal();
        if (somAtivado) tocarSom('scan');
        mostrarToast(somAtivado ? 'Sons de feedback ativados' : 'Modo silencioso ativado');
    });

    [chkPreRmTeste, chkAutoUnlock, chkUser, chkOnlyPl, chkPulso, chkTeste, selectPlano].forEach(el => {
        el.addEventListener('change', () => {
            atualizarVisibilidadeInterna();
            salvarEstadoModal();
        });
    });
    [inputPlanoCustom, inputCliente, inputEmail, inputNome, inputSaldo, inputPulsoDesc, inputPulsoVal, inputPulsoQtd].forEach(el => {
        el.addEventListener('input', () => {
            atualizarResumoBancada();
            atualizarResumoProntidao();
            salvarEstadoModal();
        });
    });

    // =========================================================================
    // AUTO-FORMATAÇÃO DE MACS, CONTADOR, PRONTIDÃO & BOTÃO PRINCIPAL DINÂMICO
    // =========================================================================
    function formatarTextoMacs(valor) {
        const partes = valor.split(/(\s+-\s+|[\s,;]+)/);
        return partes.map((parte, idx) => {
            if (idx % 2 === 1) return parte;
            if (!parte) return '';
            const hex = parte.replace(/[^0-9a-fA-F]/g, '').toLowerCase().slice(0, 12);
            if (!hex) return '';
            const pares = hex.match(/.{1,2}/g);
            return pares ? pares.join(':') : '';
        }).join('');
    }

    function extrairMacsValidos(texto) {
        const formatado = formatarTextoMacs(texto);
        const tokens = formatado.split(/\s+-\s+|[\s,;]+/).map(m => m.trim().toLowerCase()).filter(Boolean);
        const validos = [];
        const vistos = new Set();
        let incompletos = 0;
        let duplicados = 0;

        for (const t of tokens) {
            if (/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(t)) {
                if (vistos.has(t)) duplicados++;
                else { vistos.add(t); validos.push(t); }
            } else {
                incompletos++;
            }
        }
        return { validos, incompletos, duplicados };
    }

    function atualizarBotaoPrincipal(qtd) {
        const textos = {
            all: 'Preparar Bancada',
            erp: 'Trocar Operador',
            payblu: 'Configurar PayBlu',
            teste: testeAcao === 'ativar' ? 'Ativar Modo Teste' : 'Retirar do Teste'
        };
        const base = textos[modoAtivo] || 'Executar';
        const sufixo = qtd > 0 ? ` (${qtd})` : '';
        btnExecute.innerHTML = `${svgIcon('play', 14)} ${base}${sufixo}`;
        btnExecute.classList.toggle('is-empty', qtd === 0);
    }

    function atualizarResumoProntidao() {
        const { validos, incompletos } = extrairMacsValidos(textareaMacs.value);
        const qtd = validos.length;
        atualizarBotaoPrincipal(qtd);
        readinessEl.className = 'vp-readiness';

        if (executandoLote) {
            readinessEl.textContent = 'Executando lote em andamento...';
            return;
        }

        if (qtd === 0) {
            readinessEl.textContent = incompletos > 0
                ? `${incompletos} MAC(s) incompleto(s) — termine de digitar.`
                : 'Adicione ao menos 1 MAC à esquerda para começar.';
            if (incompletos > 0) readinessEl.classList.add('warn');
            return;
        }

        const eqLabel = qtd === 1 ? '1 equipamento' : `${qtd} equipamentos`;

        if ((modoAtivo === 'all' || modoAtivo === 'payblu') && chkUser.checked && !ehEmailValido(inputEmail.value)) {
            readinessEl.classList.add('warn');
            readinessEl.innerHTML = `⚠️ Configure seu <strong>e-mail Private Label</strong> em Ferramentas → Meu Perfil (ou clique no botão ao lado).`;
            return;
        }

        if (modoAtivo === 'all' || modoAtivo === 'erp') {
            if (estadoValidacaoOp === 'invalid') {
                readinessEl.classList.add('warn');
                readinessEl.innerHTML = `⚠️ <strong>${eqLabel}</strong> · Operador não confirmado no cache (checará no ERP)`;
                return;
            }
            if (operadorValidadoRT) {
                const nomeCurto = operadorValidadoRT.text.length > 28
                    ? operadorValidadoRT.text.slice(0, 28) + '…'
                    : operadorValidadoRT.text;
                readinessEl.innerHTML = `Pronto: <strong>${eqLabel}</strong> → <strong>#${operadorValidadoRT.value} ${escHtml(nomeCurto)}</strong>`;
                return;
            }
            const planoSel = selectPlano.value === '__custom__' ? inputPlanoCustom.value.trim() : selectPlano.value;
            readinessEl.innerHTML = planoSel
                ? `Pronto: <strong>${eqLabel}</strong> → Plano <strong>${escHtml(planoSel)}</strong>`
                : `Pronto: <strong>${eqLabel}</strong> → Manter operador atual`;
            return;
        }

        if (modoAtivo === 'payblu') {
            const acoes = [];
            if (chkOnlyPl.checked) acoes.push('Private Label');
            if (chkUser.checked) acoes.push(`Saldo R$ ${inputSaldo.value.trim() || '5,00'}`);
            if (chkPulso.checked) acoes.push(`Pulso R$ ${inputPulsoVal.value.trim() || '0,01'}`);
            if (acoes.length === 0) {
                readinessEl.classList.add('warn');
                readinessEl.textContent = 'Ative pelo menos uma opção do PayBlu à direita.';
            } else {
                readinessEl.innerHTML = `Pronto: <strong>${eqLabel}</strong> → ${escHtml(acoes.join(' · '))}`;
            }
            return;
        }

        readinessEl.innerHTML = `Pronto: <strong>${eqLabel}</strong> → <strong>${testeAcao === 'ativar' ? 'Ativar Modo Teste' : 'Retirar do Modo Teste'}</strong>`;
    }

    function atualizarContadorMacs(tocarBipeSeNovo = false) {
        const { validos, incompletos, duplicados } = extrairMacsValidos(textareaMacs.value);
        if (tocarBipeSeNovo && validos.length > qtdMacsValidosAnterior) tocarSom('scan');
        qtdMacsValidosAnterior = validos.length;

        macCounter.className = 'vp-mac-counter';
        if (validos.length === 0 && incompletos === 0) {
            macCounter.textContent = '0 válidos';
        } else {
            const partes = [validos.length === 1 ? '1 válido' : `${validos.length} válidos`];
            if (duplicados > 0) partes.push(`${duplicados} dup.`);
            if (incompletos > 0) partes.push(`${incompletos} inc.`);
            macCounter.textContent = partes.join(' · ');
            macCounter.classList.add(incompletos > 0 ? 'warn' : 'ok');
        }
        if (!executandoLote) {
            statusChipsPorMac.clear();
            renderizarChipsMacs(validos);
        }
        atualizarResumoProntidao();
    }

    textareaMacs.addEventListener('input', () => {
        if (executandoLote) return;
        const posAntes = textareaMacs.selectionStart;
        const valorAntes = textareaMacs.value;
        const semPontosAntes = valorAntes.slice(0, posAntes).replace(/:/g, '').length;

        const valorFormatado = formatarTextoMacs(valorAntes);
        if (valorFormatado !== valorAntes) {
            textareaMacs.value = valorFormatado;
            let novaPos = 0;
            let cont = 0;
            while (novaPos < valorFormatado.length && cont < semPontosAntes) {
                if (valorFormatado[novaPos] !== ':') cont++;
                novaPos++;
            }
            textareaMacs.setSelectionRange(novaPos, novaPos);
        }
        atualizarContadorMacs(true);
    });

    btnClearMacs.addEventListener('click', () => {
        if (executandoLote) return;
        textareaMacs.value = '';
        statusChipsPorMac.clear();
        atualizarContadorMacs(false);
        textareaMacs.focus();
    });

    // =========================================================================
    // CONTROLE MODAL, MINI-DOCK & ATALHOS (ALT+M / ESC)
    // =========================================================================
    function abrirModal() {
        destravarTelaNativa();
        miniDock.classList.remove('visible');
        launcher.style.display = 'none';
        overlay.classList.add('open');
        garantirListaOperadoresCarregada(false).then(() => validarOperadorTempoReal(false));
        executarKeepAliveSessoes(false);
        if (!perfilUsuarioConfigurado && !adiouPerfilNestaSessao) {
            abrirModalPerfil({ primeiraVez: true });
        } else if (!executandoLote) {
            textareaMacs.focus();
        }
    }

    function minimizarParaDock() {
        fecharMenuFerramentas();
        fecharQuickDrawer();
        overlay.classList.remove('open');
        opSuggestions.style.display = 'none';
        launcher.style.display = 'none';
        miniDock.classList.add('visible');
    }

    function fecharModal() {
        fecharMenuFerramentas();
        fecharQuickDrawer();
        overlay.classList.remove('open');
        opSuggestions.style.display = 'none';
        if (executandoLote) {
            miniDock.classList.add('visible');
            launcher.style.display = 'none';
        } else {
            miniDock.classList.remove('visible');
            launcher.style.display = 'flex';
        }
    }

    launcher.addEventListener('click', abrirModal);
    btnMinimize.addEventListener('click', minimizarParaDock);
    $('#vp-dock-expand').addEventListener('click', abrirModal);
    btnClose.addEventListener('click', fecharModal);

    // Atalho Esc: Gaveta Quick-Edit -> Popover Ferramentas -> Modal
    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'm') {
            e.preventDefault();
            if (overlay.classList.contains('open')) fecharModal();
            else abrirModal();
        } else if (e.key === 'Escape' && overlay.classList.contains('open')) {
            if (profileOverlay.classList.contains('open')) fecharModalPerfil(true);
            else if (quickDrawer.classList.contains('open')) fecharQuickDrawer();
            else if (toolsMenu.classList.contains('open')) fecharMenuFerramentas();
            else fecharModal();
        }
    });

    btnUnlock.addEventListener('click', () => {
        fecharMenuFerramentas();
        destravarTelaNativa();
        try { window.stop(); } catch (_) {}
        log('🔓 Overlay #carregando removido!', '#38bdf8');
        mostrarToast('Tela do sistema destravada!');
    });

    btnCopy.addEventListener('click', () => {
        navigator.clipboard.writeText(logBox.innerText).then(() => mostrarToast('Log técnico copiado!'));
    });

    btnClearLog.addEventListener('click', () => {
        logBox.innerHTML = '';
        atualizarFaixaFalhas(0);
        resetarStepper();
    });

    btnRetry.addEventListener('click', () => {
        if (macsFalhosUltimoLote.length === 0) return;
        const qtd = macsFalhosUltimoLote.length;
        textareaMacs.value = macsFalhosUltimoLote.join('\n');
        statusChipsPorMac.clear();
        atualizarContadorMacs(false);
        atualizarFaixaFalhas(0);
        mostrarToast(`${qtd} MAC(s) carregado(s) para reprocessamento. Clique no botão azul para executar.`);
    });

    btnStop.addEventListener('click', () => {
        cancelarLote = true;
        btnStop.disabled = true;
        liberarPausaSessaoErp(false);
        log('⏹️ Parada solicitada! Interrompendo workers ativos...', '#f59e0b');
    });

    const sleep = (ms) => new Promise(res => setTimeout(res, ms));


    // =========================================================================
    // TRANSPORTE HÍBRIDO, SINCRONIZAÇÃO CSRF, LEADER KEEP-ALIVE & AUTO-SSO v10.1-B
    // =========================================================================
    class ErpSessionExpiredError extends Error {
        constructor() {
            super('Sessão expirada no ERP — faça login novamente.');
            this.name = 'ErpSessionExpiredError';
            this.isErpSessionExpired = true;
        }
    }

    const TAB_ID = `vp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const KEEPALIVE_LEADER_KEY = 'vp_keepalive_leader_v10';
    const KEEPALIVE_INTERVAL_MS = 110000;
    const SESSION_SYNC_STORAGE_KEY = 'vp_session_sync_ev';

    const operacoesComUsuarioGarantido = new Set();
    const cacheClientesPorOid = new Map();
    const promessasClientesPorOid = new Map();
    let cacheOperadoresApi = null;
    let promessaOperadores = null;
    let cacheTerminaisEmTeste = null;
    let oidAtivoPayBlu = null;
    let cidAtivoPayBlu = null;

    let promessaSsoPayBlu = null;
    let promessaRenovarCsrfErp = null;
    let keepAliveEmAndamento = false;
    let ultimaOcultacaoAba = 0;

    // Controle de pausa limpa caso ERP expire no meio do lote
    let pausaSessaoPromise = null;
    let resolverPausaSessao = null;

    function ocultarPausaSessaoErp() {
        pauseBanner.classList.remove('show');
    }

    function liberarPausaSessaoErp(continuar) {
        ocultarPausaSessaoErp();
        if (resolverPausaSessao) {
            const fn = resolverPausaSessao;
            resolverPausaSessao = null;
            pausaSessaoPromise = null;
            fn(continuar);
        }
    }

    async function aguardarSePausado() {
        if (pausaSessaoPromise) await pausaSessaoPromise;
    }

    function pausarPorSessaoErpExpirada() {
        if (pausaSessaoPromise) return pausaSessaoPromise;
        dotErp.className = 'vp-sess-dot err';
        setMonitorStatus('Pausado · Sessão do ERP expirou', 'warn');
        pauseBannerTxt.textContent = 'Sessão do ERP expirou. Faça login e clique em Continuar Lote.';
        pauseBanner.classList.add('show');
        tocarSom('error');
        log('⏸️ Sessão do ERP expirou! Lote pausado preservando a fila restante.', '#f59e0b');
        pausaSessaoPromise = new Promise(resolve => {
            resolverPausaSessao = resolve;
        });
        return pausaSessaoPromise;
    }

    btnOpenLogin.addEventListener('click', () => {
        window.open('https://www.erpvending.com.br/auth/login', '_blank', 'noopener');
    });

    btnResumeBatch.addEventListener('click', async () => {
        btnResumeBatch.disabled = true;
        btnResumeBatch.textContent = 'Verificando...';
        try {
            const ok = await renovarCsrfErpUnico();
            if (ok) {
                dotErp.className = 'vp-sess-dot ok';
                log('▶️ Sessão do ERP confirmada! Retomando lote...', '#10b981');
                liberarPausaSessaoErp(true);
            } else {
                mostrarToast('ERP ainda sem login ativo. Faça login na aba aberta e tente novamente.');
            }
        } finally {
            btnResumeBatch.disabled = false;
            btnResumeBatch.innerHTML = `${svgIcon('play', 12)} Continuar Lote`;
        }
    });

    function limparCachesLote() {
        operacoesComUsuarioGarantido.clear();
        cacheClientesPorOid.clear();
        promessasClientesPorOid.clear();
        cacheTerminaisEmTeste = null;
    }

    function extrairCsrfDeHtml(texto) {
        if (!texto) return '';
        const mCsrf = texto.match(/csrfToken["']?\s*[:=]\s*["']([a-f0-9]{32,128})["']/i) ||
                      texto.match(/name=["']csrfToken["']\s+value=["']([a-f0-9]{32,128})["']/i) ||
                      texto.match(/value=["']([a-f0-9]{32,128})["']\s+name=["']csrfToken["']/i);
        return mCsrf && mCsrf[1] ? mCsrf[1] : '';
    }

    function respostaEhTelaLogin(res) {
        if (!res) return false;
        const url = String(res.finalUrl || '').toLowerCase();
        if (url.includes('/auth/login') || url.includes('/login')) return true;
        const txt = String(res.responseText || '');
        if (txt.includes('id="login"') && txt.includes('type="password"')) return true;
        return false;
    }

    function resumirResposta(texto, max = 180) {
        if (!texto) return '(vazio)';
        const limpo = texto.replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        return limpo.length > max ? limpo.slice(0, max) + '...' : limpo;
    }

    let csrfErp = window.location.hostname.includes('erpvending') ? extrairCsrfDeHtml(document.documentElement.innerHTML) : '';
    let csrfPayBlu = window.location.hostname.includes('portalpayblu') ? extrairCsrfDeHtml(document.documentElement.innerHTML) : '';

    // Canal de sincronização entre abas (BroadcastChannel + fallback localStorage)
    let sessionChannel = null;
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            sessionChannel = new BroadcastChannel('vp_session_sync');
        }
    } catch (_) {}

    function emitirEventoSessao(payload) {
        const msg = { ...payload, tabId: TAB_ID, ts: Date.now() };
        try { sessionChannel?.postMessage(msg); } catch (_) {}
        try { localStorage.setItem(SESSION_SYNC_STORAGE_KEY, JSON.stringify(msg)); } catch (_) {}
    }

    function aplicarStatusSessaoUI(erpLogado, pbLogado, hora) {
        dotErp.className = `vp-sess-dot ${erpLogado ? 'ok' : 'err'}`;
        dotPb.className = `vp-sess-dot ${pbLogado ? 'ok' : 'err'}`;
        sessionPill.title = `Último Keep-Alive: ${hora} | ERP: ${erpLogado ? 'Ativo' : 'Expirado'} | PayBlu: ${pbLogado ? 'Ativo' : 'Expirado'}. Clique para renovar agora.`;
    }

    function processarMensagemSessaoExterna(msg) {
        if (!msg || msg.tabId === TAB_ID) return;
        if (msg.type === 'csrf' && msg.token) {
            sincronizarCsrfGlobal(msg.dominio, msg.token, false);
        } else if (msg.type === 'session_status') {
            aplicarStatusSessaoUI(Boolean(msg.erpLogado), Boolean(msg.pbLogado), msg.hora || new Date().toLocaleTimeString());
        }
    }

    if (sessionChannel) {
        sessionChannel.onmessage = (e) => processarMensagemSessaoExterna(e.data);
    }
    window.addEventListener('storage', (e) => {
        if (e.key === SESSION_SYNC_STORAGE_KEY && e.newValue) {
            try { processarMensagemSessaoExterna(JSON.parse(e.newValue)); } catch (_) {}
        }
    });

    function getGuard() {
        try {
            return (pageWin && pageWin.__VP_SESSION__ && typeof pageWin.__VP_SESSION__.isActive === 'function' && pageWin.__VP_SESSION__.isActive())
                ? pageWin.__VP_SESSION__
                : null;
        } catch (_) {
            return null;
        }
    }

    function lerCsrfDaPaginaAtual() {
        try {
            const g = getGuard();
            if (g) {
                const gErp = g.getCsrf('erp');
                const gPb = g.getCsrf('payblu');
                if (gErp) csrfErp = gErp;
                if (gPb) csrfPayBlu = gPb;
            }
            const tok = String(pageWin?.csrfToken || window?.csrfToken || '').trim();
            if (tok && /^[a-f0-9]{32,128}$/i.test(tok)) {
                if (window.location.hostname.includes('erpvending')) csrfErp = tok;
                else if (window.location.hostname.includes('portalpayblu')) csrfPayBlu = tok;
            }
        } catch (_) {}
    }

    function sincronizarCsrfGlobal(dominio, novoToken, propagar = true) {
        const tok = String(novoToken || '').trim();
        if (!tok || !/^[a-f0-9]{32,128}$/i.test(tok)) return;

        const isErp = dominio === 'erp' || String(dominio).includes('erpvending');
        const isPb = dominio === 'payblu' || String(dominio).includes('portalpayblu');
        if (!isErp && !isPb) return;

        if (isErp) {
            if (csrfErp === tok) return;
            csrfErp = tok;
            if (window.location.hostname.includes('erpvending')) {
                try { pageWin.csrfToken = tok; } catch (_) {}
                try { window.csrfToken = tok; } catch (_) {}
            }
        } else if (isPb) {
            if (csrfPayBlu === tok) return;
            csrfPayBlu = tok;
            if (window.location.hostname.includes('portalpayblu')) {
                try { pageWin.csrfToken = tok; } catch (_) {}
                try { window.csrfToken = tok; } catch (_) {}
            }
        }

        if (propagar) {
            const g = getGuard();
            if (g) {
                g.syncCsrf(isErp ? 'erp' : 'payblu', tok);
            } else {
                emitirEventoSessao({ type: 'csrf', dominio: isErp ? 'erp' : 'payblu', token: tok });
            }
        }
    }

    function extrairESincronizarCsrf(url, responseText) {
        if (!responseText) return;
        const dominio = String(url).includes('erpvending') ? 'erp' : (String(url).includes('portalpayblu') ? 'payblu' : '');
        if (!dominio) return;
        let tok = '';
        if (responseText.trim().startsWith('{')) {
            try {
                const j = JSON.parse(responseText);
                if (j?.csrfToken) tok = String(j.csrfToken);
            } catch (_) {}
        }
        if (!tok) tok = extrairCsrfDeHtml(responseText);
        if (tok) sincronizarCsrfGlobal(dominio, tok, true);
    }

    // Transporte bruto híbrido: fetch nativo na mesma origem, GM_xmlhttpRequest cross-origin
    async function executarTransporteBruto({ method = 'GET', url, data = null, headers = {}, timeout = 15000 }) {
        let sameOrigin = false;
        try {
            sameOrigin = new URL(url, window.location.origin).origin === window.location.origin;
        } catch (_) {}

        if (sameOrigin) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), timeout);
            try {
                const fetchOpts = {
                    method,
                    headers,
                    credentials: 'include',
                    redirect: 'follow',
                    signal: ctrl.signal
                };
                if (data !== null && method !== 'GET' && method !== 'HEAD') {
                    fetchOpts.body = data;
                }
                const res = await fetch(url, fetchOpts);
                const text = await res.text();
                const finalUrl = res.url || url;
                extrairESincronizarCsrf(finalUrl, text);
                return { status: res.status, finalUrl, responseText: text };
            } catch (err) {
                const msg = err?.name === 'AbortError' ? `Timeout (${timeout}ms) em ${url}` : (err?.message || 'Falha de rede');
                return { status: 0, finalUrl: url, responseText: '', error: msg };
            } finally {
                clearTimeout(timer);
            }
        }

        const gmReq = typeof GM_xmlhttpRequest !== 'undefined'
            ? GM_xmlhttpRequest
            : (typeof GM !== 'undefined' && GM.xmlHttpRequest ? GM.xmlHttpRequest : null);

        if (!gmReq) {
            return { status: 0, finalUrl: url, responseText: '', error: 'GM_xmlhttpRequest indisponível para cross-origin' };
        }

        return new Promise((resolve) => {
            gmReq({
                method, url, data, headers, timeout, anonymous: false,
                onload: (res) => {
                    const finalUrl = res.finalUrl || url;
                    const text = res.responseText || '';
                    extrairESincronizarCsrf(finalUrl, text);
                    resolve({ status: res.status, finalUrl, responseText: text });
                },
                onerror: (err) => resolve({ status: 0, finalUrl: url, responseText: '', error: err?.statusText || 'Falha de rede' }),
                ontimeout: () => resolve({ status: 0, finalUrl: url, responseText: '', error: `Timeout (${timeout}ms) em ${url}` })
            });
        });
    }

    // Renovação single-flight de CSRF do ERP (delega ao Guardião quando ativo)
    async function renovarCsrfErpUnico() {
        const g = getGuard();
        if (g) {
            const ok = await g.ensureErp();
            const tok = g.getCsrf('erp');
            if (tok) csrfErp = tok;
            return ok;
        }
        if (promessaRenovarCsrfErp) return promessaRenovarCsrfErp;
        promessaRenovarCsrfErp = (async () => {
            const res = await executarTransporteBruto({
                method: 'GET',
                url: 'https://www.erpvending.com.br/dd-operadores-clientes/getSelecionado/format/json/',
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            return res.status === 200 && !respostaEhTelaLogin(res) && !res.error;
        })();
        try {
            return await promessaRenovarCsrfErp;
        } finally {
            promessaRenovarCsrfErp = null;
        }
    }

    // Renovação single-flight de Auto-SSO PayBlu (delega ao Guardião quando ativo; SEM #navbarPayblu!)
    async function renovarSsoPayBluUnico(oidPreferido = null, cidPreferido = null) {
        const oidAlvo = oidPreferido || oidAtivoPayBlu || '999';
        const cidAlvo = cidPreferido || cidAtivoPayBlu || '1016';
        const g = getGuard();
        if (g) {
            dotPb.className = 'vp-sess-dot warn';
            const ok = await g.recoverPortal('payblu', oidAlvo, cidAlvo);
            const tok = g.getCsrf('payblu');
            if (tok) csrfPayBlu = tok;
            dotPb.className = `vp-sess-dot ${ok ? 'ok' : 'err'}`;
            return ok;
        }

        if (promessaSsoPayBlu) return promessaSsoPayBlu;
        promessaSsoPayBlu = (async () => {
            dotPb.className = 'vp-sess-dot warn';

            const resRedir = await executarTransporteBruto({
                method: 'GET',
                url: `https://www.erpvending.com.br/henger/redirectResumoTerminaisSystem/format/json?oid=${encodeURIComponent(oidAlvo)}&cid=${encodeURIComponent(cidAlvo)}&sistema=payblu`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 10000
            });

            if (respostaEhTelaLogin(resRedir)) {
                dotErp.className = 'vp-sess-dot err';
                return false;
            }

            let ssoUrl = '';
            try {
                const jRedir = JSON.parse(resRedir.responseText);
                if (jRedir?.url) ssoUrl = jRedir.url;
            } catch (_) {}

            if (!ssoUrl) return false;

            await executarTransporteBruto({ method: 'GET', url: ssoUrl, timeout: 14000 });
            const resCheck = await executarTransporteBruto({
                method: 'GET',
                url: 'https://www.portalpayblu.com.br/dd-operadores-clientes/getSelecionado/format/json/',
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            const ok = resCheck.status === 200 && !respostaEhTelaLogin(resCheck) && !resCheck.error && resCheck.responseText.trim().startsWith('{');
            dotPb.className = `vp-sess-dot ${ok ? 'ok' : 'err'}`;
            if (ok) logDebug('Auto-SSO renovou sessão do PayBlu com token fresco.');
            return ok;
        })();

        try {
            return await promessaSsoPayBlu;
        } finally {
            promessaSsoPayBlu = null;
        }
    }

    function aplicarCsrfAtualizadoNaRequisicao(headers, data, novoToken) {
        const h = { ...headers };
        if ('X-CSRF-Token' in h) h['X-CSRF-Token'] = novoToken;
        let d = data;
        if (typeof d === 'string' && d.includes('csrfToken=')) {
            d = d.replace(/csrfToken=[^&]*/i, `csrfToken=${encodeURIComponent(novoToken)}`);
        }
        return { headers: h, data: d };
    }

    function erroEhCsrfInvalido(res) {
        if (!res) return false;
        if (res.status === 403) return true;
        const txt = String(res.responseText || '').toLowerCase();
        return txt.includes('csrf') || txt.includes('token inválido') || txt.includes('token invalido') || txt.includes('token expirado');
    }

    // Roteador inteligente com middleware de auto-recuperação (1x retry transparente)
    async function requestHttp({ method = 'GET', url, data = null, headers = {}, timeout = 15000, autoRetry = true }) {
        lerCsrfDaPaginaAtual();
        const isErp = url.includes('erpvending.com.br');
        const isPb = url.includes('portalpayblu.com.br');

        let res = await executarTransporteBruto({ method, url, data, headers, timeout });
        if (!autoRetry) return res;

        // 1. Retry transparente para PayBlu se caiu em tela de login / 401 / 403
        if (isPb && (respostaEhTelaLogin(res) || res.status === 401 || res.status === 403)) {
            logDebug(`PayBlu solicitou login em ${url} (HTTP ${res.status}). Acionando Auto-SSO...`);
            const ssoOk = await renovarSsoPayBluUnico();
            if (ssoOk) {
                const atual = aplicarCsrfAtualizadoNaRequisicao(headers, data, csrfPayBlu);
                res = await executarTransporteBruto({ method, url, data: atual.data, headers: atual.headers, timeout });
            }
            return res;
        }

        // 1b. Recuperação automática transparente do ERP via Guardião de Sessão (sem pausar o lote!)
        if (isErp && respostaEhTelaLogin(res)) {
            const g = getGuard();
            if (g) {
                logDebug(`ERP retornou login em ${url}. Acionando Guardião.recoverErp()...`);
                const recovered = await g.recoverErp();
                if (recovered) {
                    const novoTok = g.getCsrf('erp') || csrfErp;
                    if (novoTok) csrfErp = novoTok;
                    const atual = novoTok ? aplicarCsrfAtualizadoNaRequisicao(headers, data, novoTok) : { headers, data };
                    res = await executarTransporteBruto({ method, url, data: atual.data, headers: atual.headers, timeout });
                    return res;
                }
            }
        }

        // 2. Retry transparente para POST no ERP com erro de CSRF/token
        if (isErp && method === 'POST' && !respostaEhTelaLogin(res) && erroEhCsrfInvalido(res)) {
            logDebug(`Erro de CSRF detectado em POST ${url}. Renovando csrfErp e tentando 1x...`);
            const okCsrf = await renovarCsrfErpUnico();
            if (okCsrf && csrfErp) {
                const atual = aplicarCsrfAtualizadoNaRequisicao(headers, data, csrfErp);
                res = await executarTransporteBruto({ method, url, data: atual.data, headers: atual.headers, timeout });
            }
            return res;
        }

        // 3. Backoff curto (400ms) para falha de rede / HTTP 5xx
        if ((res.error || res.status >= 500) && !cancelarLote) {
            logDebug(`Falha transitória (${res.error || 'HTTP ' + res.status}) em ${url}. Retry em 400ms...`);
            await sleep(400);
            res = await executarTransporteBruto({ method, url, data, headers, timeout });
        }

        return res;
    }

    // Alias de compatibilidade para chamadas internas da gaveta Quick-Edit
    const requestHttpSerial = requestHttp;

    // Pool paralelo/serial controlado com suporte a Parar, Pausa e espaçamento anti-lock PHP
    async function runPool(items, concurrency = 1, workerFn, spacingMs = 150) {
        let cursor = 0;
        const limite = Math.max(1, Math.min(concurrency, items.length));
        const workers = Array.from({ length: limite }, async () => {
            while (!cancelarLote) {
                await aguardarSePausado();
                if (cancelarLote) return;
                const idx = cursor++;
                if (idx >= items.length) return;
                await workerFn(items[idx], idx);
                if (spacingMs > 0 && idx + 1 < items.length && !cancelarLote) {
                    await sleep(spacingMs);
                }
            }
        });
        await Promise.all(workers);
    }

    // =========================================================================
    // GUARDIÃO DE SESSÃO (LEADER ELECTION + VISIBILITYCHANGE + AUTO-SSO SEGURO)
    // =========================================================================
    function tentarAssumirLiderancaKeepAlive() {
        try {
            const agora = Date.now();
            const raw = localStorage.getItem(KEEPALIVE_LEADER_KEY);
            if (raw) {
                const info = JSON.parse(raw);
                if (info?.tabId && info.tabId !== TAB_ID && (agora - Number(info.ts || 0)) < KEEPALIVE_INTERVAL_MS) {
                    return false;
                }
            }
            localStorage.setItem(KEEPALIVE_LEADER_KEY, JSON.stringify({ tabId: TAB_ID, ts: agora }));
            return true;
        } catch (_) {
            return true;
        }
    }

    async function executarKeepAliveSessoes(manual = false) {
        const g = getGuard();
        if (g) {
            if (!manual) return;
            if (keepAliveEmAndamento || executandoLote) return;
            keepAliveEmAndamento = true;
            try {
                const erpLogado = await g.ensureErp();
                const pbLogado = erpLogado ? await g.recoverPortal('payblu', oidAtivoPayBlu || '999', cidAtivoPayBlu || '1016') : false;
                const hora = new Date().toLocaleTimeString();
                aplicarStatusSessaoUI(erpLogado, pbLogado, hora);
                mostrarToast(`Guardião renovou · ERP: ${erpLogado ? 'OK' : 'Expirado'} | PayBlu: ${pbLogado ? 'OK' : 'Expirado'}`);
            } catch (_) {}
            keepAliveEmAndamento = false;
            return;
        }

        if (keepAliveEmAndamento || executandoLote) return;
        if (!manual && !tentarAssumirLiderancaKeepAlive()) {
            logDebug('Keep-Alive delegado à aba líder ativa.');
            return;
        }

        keepAliveEmAndamento = true;
        try {
            if (manual) {
                try { localStorage.setItem(KEEPALIVE_LEADER_KEY, JSON.stringify({ tabId: TAB_ID, ts: Date.now() })); } catch (_) {}
            }

            const resErp = await requestHttp({
                method: 'GET',
                url: 'https://www.erpvending.com.br/dd-operadores-clientes/getSelecionado/format/json/',
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000,
                autoRetry: false
            });

            const erpLogado = resErp.status === 200 && !respostaEhTelaLogin(resErp) && !resErp.error;
            try { if (typeof pageWin.getDateNow === 'function') pageWin.getDateNow(); } catch (_) {}

            const resPb = await requestHttp({
                method: 'GET',
                url: 'https://www.portalpayblu.com.br/dd-operadores-clientes/getSelecionado/format/json/',
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000,
                autoRetry: false
            });

            const pbRetornouLogin = respostaEhTelaLogin(resPb) || resPb.status === 401 || resPb.status === 403;
            let pbLogado = resPb.status === 200 && !pbRetornouLogin && !resPb.error && resPb.responseText.trim().startsWith('{');

            if (pbLogado) {
                try {
                    const jPb = JSON.parse(resPb.responseText);
                    const oidAtual = String(jPb?.oid_operador_selecionado || jPb?.clienteView?.oid || '');
                    const cidAtual = String(jPb?.cid_cliente_selecionado || jPb?.clienteView?.idcliente || '');
                    if (oidAtual) oidAtivoPayBlu = oidAtual;
                    if (cidAtual) cidAtivoPayBlu = cidAtual;
                } catch (_) {}
            } else if (erpLogado && pbRetornouLogin) {
                // Só aciona Auto-SSO quando ERP está logado E PayBlu retornou explicitamente tela de login/401/403
                pbLogado = await renovarSsoPayBluUnico(oidAtivoPayBlu, cidAtivoPayBlu);
            }

            const hora = new Date().toLocaleTimeString();
            aplicarStatusSessaoUI(erpLogado, pbLogado, hora);
            emitirEventoSessao({ type: 'session_status', erpLogado, pbLogado, hora });

            if (manual) {
                mostrarToast(`Sessão renovada · ERP: ${erpLogado ? 'OK' : 'Expirado'} | PayBlu: ${pbLogado ? 'OK' : 'Expirado'}`);
            }
        } catch (_) {}

        keepAliveEmAndamento = false;
    }

    sessionPill.addEventListener('click', () => executarKeepAliveSessoes(true));

    if (getGuard()) {
        getGuard().onStatusChange((st) => {
            if (st && (st.erp !== null || st.payblu !== null)) {
                aplicarStatusSessaoUI(st.erp !== false, st.payblu === true, st.hora || new Date().toLocaleTimeString());
            }
        });
    } else {
        setTimeout(() => executarKeepAliveSessoes(false), 3500);
        setInterval(() => executarKeepAliveSessoes(false), KEEPALIVE_INTERVAL_MS);

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                ultimaOcultacaoAba = Date.now();
            } else if (ultimaOcultacaoAba > 0 && (Date.now() - ultimaOcultacaoAba) > 90000) {
                ultimaOcultacaoAba = 0;
                executarKeepAliveSessoes(true);
            }
        });
    }

    // NORMALIZAÇÃO & CARREGAMENTO MULTI-FONTE DE OPERADORES
    // =========================================================================
    function normalizarTexto(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[\u2013\u2014]/g, '-')
            .replace(/\s+/g, ' ')
            .trim()
            .toUpperCase();
    }

    function extrairNomeFlexivelOperador(op, oidFallback) {
        if (typeof op === 'string') return op.trim();
        if (!op || typeof op !== 'object') return '';
        const chavesPreferidas = [
            'nome', 'operador', 'nome_operador', 'razao_social', 'razao',
            'fantasia', 'nome_fantasia', 'descricao', 'label', 'text', 'title', 'name'
        ];
        for (const k of chavesPreferidas) {
            if (op[k] && String(op[k]).trim()) return String(op[k]).trim();
        }
        for (const v of Object.values(op)) {
            if (typeof v === 'string') {
                const s = v.trim();
                if (s.length >= 2 && !/^\d+$/.test(s) && s !== String(oidFallback)) return s;
            }
        }
        return '';
    }

    function mesclarOperadores(mapa, lista) {
        for (const item of lista) {
            if (!item || !item.oid) continue;
            const oid = String(item.oid).trim();
            const nome = String(item.nome || '').trim();
            if (!oid || !nome || nome === `Operador #${oid}`) continue;
            if (!mapa.has(oid)) mapa.set(oid, { oid, nome });
        }
    }

    async function garantirListaOperadoresCarregada(forcar = false) {
        if (!forcar && cacheOperadoresApi && cacheOperadoresApi.length > 0) return cacheOperadoresApi;

        if (!forcar) {
            try {
                const saved = JSON.parse(sessionStorage.getItem(OP_CACHE_KEY) || 'null');
                if (saved && Array.isArray(saved.lista) && saved.lista.length > 0 && (Date.now() - saved.ts) < OP_CACHE_TTL_MS) {
                    cacheOperadoresApi = saved.lista;
                    fonteOperadores = saved.fonte || 'Cache';
                    return cacheOperadoresApi;
                }
            } catch (_) {}
        }

        if (promessaOperadores) return promessaOperadores;

        promessaOperadores = (async () => {
            const mapa = new Map();
            let fonteUsada = '';

            try {
                const resAdd = await requestHttp({
                    method: 'GET',
                    url: 'https://www.erpvending.com.br/henger/add-terminal-payblu',
                    timeout: 12000
                });
                if (resAdd.status === 200 && !respostaEhTelaLogin(resAdd)) {
                    const doc = sharedParser.parseFromString(resAdd.responseText, 'text/html');
                    const sel = doc.querySelector('select[name="operador"], select#operador');
                    if (sel && sel.options.length > 1) {
                        const ops = Array.from(sel.options)
                            .filter(o => o.value && o.value.trim() !== '')
                            .map(o => ({ oid: o.value.trim(), nome: o.text.replace(/\s+/g, ' ').trim() }));
                        mesclarOperadores(mapa, ops);
                        if (mapa.size > 0) fonteUsada = 'Form Oficial ERP';
                    }
                }
            } catch (e) {
                logDebug(`Falha na Fonte 1 (add-terminal-payblu): ${e.message}`);
            }

            if (mapa.size === 0) {
                const urls = [
                    'https://www.erpvending.com.br/dd-operadores-clientes/carregarOperadores/format/json',
                    'https://www.portalpayblu.com.br/dd-operadores-clientes/carregarOperadores/format/json'
                ];
                for (const url of urls) {
                    try {
                        const res = await requestHttp({
                            method: 'GET', url,
                            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                            timeout: 8000
                        });
                        if (res.status === 200 && res.responseText) {
                            const json = JSON.parse(res.responseText);
                            const bruto = json?.operadores || json?.data || json;
                            const lista = [];

                            if (Array.isArray(bruto)) {
                                for (const op of bruto) {
                                    const oid = String(op?.oid ?? op?.id ?? op?.id_operador ?? op?.value ?? '').trim();
                                    const nome = extrairNomeFlexivelOperador(op, oid);
                                    if (oid && nome) lista.push({ oid, nome });
                                }
                            } else if (bruto && typeof bruto === 'object') {
                                for (const [k, v] of Object.entries(bruto)) {
                                    if (k === 'csrfToken' || k === 'status' || k === 'ok') continue;
                                    if (typeof v === 'string') lista.push({ oid: k, nome: v.trim() });
                                    else if (v && typeof v === 'object') {
                                        const oid = String(v.oid ?? v.id ?? k).trim();
                                        const nome = extrairNomeFlexivelOperador(v, oid);
                                        if (oid && nome) lista.push({ oid, nome });
                                    }
                                }
                            }
                            mesclarOperadores(mapa, lista);
                            if (mapa.size > 0) { fonteUsada = 'API ERP'; break; }
                        }
                    } catch (_) {}
                }
            }

            if (mapa.size === 0) {
                const selDom = document.querySelector('select[name="operador"], select#operador, select#ddl_operadores');
                if (selDom && selDom.options.length > 1) {
                    const ops = Array.from(selDom.options)
                        .filter(o => o.value && o.value.trim() !== '')
                        .map(o => ({ oid: o.value.trim(), nome: o.text.replace(/\s+/g, ' ').trim() }));
                    mesclarOperadores(mapa, ops);
                    if (mapa.size > 0) fonteUsada = 'DOM Página';
                }
            }

            const listaFinal = Array.from(mapa.values());
            if (listaFinal.length > 0) {
                cacheOperadoresApi = listaFinal;
                fonteOperadores = fonteUsada;
                try {
                    sessionStorage.setItem(OP_CACHE_KEY, JSON.stringify({ ts: Date.now(), fonte: fonteUsada, lista: listaFinal }));
                } catch (_) {}
                logDebug(`Operadores carregados (${listaFinal.length}) via [${fonteUsada}].`);
            }
            return listaFinal;
        })();

        const result = await promessaOperadores;
        promessaOperadores = null;
        return result;
    }

    btnReloadOps.addEventListener('click', async () => {
        cacheOperadoresApi = null;
        try { sessionStorage.removeItem(OP_CACHE_KEY); } catch (_) {}
        opStatusEl.className = 'vp-op-status loading';
        opStatusEl.textContent = 'Recarregando operadores do ERP...';
        const lista = await garantirListaOperadoresCarregada(true);
        mostrarToast(`${lista.length} operador(es) carregado(s) (${fonteOperadores || 'ERP'})`);
        validarOperadorTempoReal(true);
    });

    function buscarOperadoresNoCache(termo) {
        if (!cacheOperadoresApi || cacheOperadoresApi.length === 0) return [];
        const termoTrim = String(termo || '').trim();
        if (!termoTrim) return [];

        const termoNorm = normalizarTexto(termoTrim);
        const apenasDigitos = termoTrim.replace(/^#/, '').trim();
        const palavras = termoNorm.split(/[\s-]+/).filter(Boolean);

        const exatoId = cacheOperadoresApi.find(o => o.oid === apenasDigitos);
        if (exatoId) return [exatoId];

        const matches = cacheOperadoresApi.filter(o => {
            const nomeNorm = normalizarTexto(o.nome);
            if (/^\d+$/.test(apenasDigitos) && o.oid.startsWith(apenasDigitos)) return true;
            return nomeNorm.includes(termoNorm) || (palavras.length > 0 && palavras.every(p => nomeNorm.includes(p)));
        });

        matches.sort((a, b) => {
            const aStarts = normalizarTexto(a.nome).startsWith(termoNorm) ? 0 : 1;
            const bStarts = normalizarTexto(b.nome).startsWith(termoNorm) ? 0 : 1;
            return aStarts - bStarts;
        });

        return matches;
    }

    let timerValidacaoOp = null;
    async function validarOperadorTempoReal(mostrarDropdown = true) {
        const termo = inputOperador.value.trim();
        if (cidHintEl) cidHintEl.textContent = '';

        if (!termo) {
            operadorValidadoRT = null;
            estadoValidacaoOp = 'empty';
            opStatusEl.className = 'vp-op-status info';
            opStatusEl.textContent = cacheOperadoresApi?.length
                ? `Vazio = manter atual (${cacheOperadoresApi.length} ops em cache)`
                : 'Vazio = manter operador atual';
            opSuggestions.style.display = 'none';
            atualizarResumoProntidao();
            return;
        }

        if (!cacheOperadoresApi) {
            estadoValidacaoOp = 'loading';
            opStatusEl.className = 'vp-op-status loading';
            opStatusEl.textContent = 'Carregando operadores do ERP...';
            await garantirListaOperadoresCarregada(false);
        }

        if (!cacheOperadoresApi || cacheOperadoresApi.length === 0) {
            operadorValidadoRT = null;
            estadoValidacaoOp = 'empty';
            opStatusEl.className = 'vp-op-status info';
            opStatusEl.textContent = 'Validação offline (será checado no form ERP)';
            opSuggestions.style.display = 'none';
            atualizarResumoProntidao();
            return;
        }

        const encontrados = buscarOperadoresNoCache(termo);
        if (encontrados.length === 0) {
            operadorValidadoRT = null;
            estadoValidacaoOp = 'invalid';
            opStatusEl.className = 'vp-op-status warn';
            opStatusEl.textContent = `⚠️ "${termo}" não achado no cache (${cacheOperadoresApi.length} ops) — clique em Atualizar`;
            opSuggestions.style.display = 'none';
            atualizarResumoProntidao();
            return;
        }

        const melhor = encontrados[0];
        operadorValidadoRT = { value: melhor.oid, text: melhor.nome };
        estadoValidacaoOp = 'valid';
        opStatusEl.className = 'vp-op-status ok';
        opStatusEl.textContent = encontrados.length === 1
            ? `✓ #${melhor.oid} — ${melhor.nome}`
            : `✓ #${melhor.oid} — ${melhor.nome} (+${encontrados.length - 1} op.)`;

        if (mostrarDropdown && (encontrados.length > 1 || termo !== melhor.oid)) {
            opSuggestions.innerHTML = encontrados.slice(0, 8).map(o => `
                <div class="vp-op-item" data-oid="${o.oid}" data-nome="${escHtml(o.nome)}">
                    <span>${escHtml(o.nome)}</span>
                    <span class="vp-op-item-id">#${o.oid}</span>
                </div>
            `).join('');
            opSuggestions.style.display = 'block';
        } else {
            opSuggestions.style.display = 'none';
        }

        atualizarResumoProntidao();

        if (!executandoLote) {
            obterInfoClientesOperador(melhor.oid, inputCliente.value.trim() || '1', 'www.erpvending.com.br')
                .then(info => {
                    if (cidHintEl && operadorValidadoRT?.value === melhor.oid && info.listaCids.length > 0) {
                        cidHintEl.textContent = `CIDs: ${info.listaCids.slice(0, 4).join(', ')}`;
                    }
                })
                .catch(() => {});
        }
    }

    inputOperador.addEventListener('input', () => {
        salvarEstadoModal();
        clearTimeout(timerValidacaoOp);
        timerValidacaoOp = setTimeout(() => validarOperadorTempoReal(true), 160);
    });

    inputOperador.addEventListener('focus', () => {
        if (inputOperador.value.trim()) validarOperadorTempoReal(true);
    });

    opSuggestions.addEventListener('mousedown', (e) => {
        const item = e.target.closest('.vp-op-item');
        if (!item) return;
        e.preventDefault();
        const oid = item.getAttribute('data-oid');
        const nome = item.getAttribute('data-nome');
        inputOperador.value = oid;
        operadorValidadoRT = { value: oid, text: nome };
        opSuggestions.style.display = 'none';
        salvarEstadoModal();
        validarOperadorTempoReal(false);
    });

    document.addEventListener('click', (e) => {
        const path = e.composedPath ? e.composedPath() : [];
        const clicouDentroOp = path.some(el => el && el.classList && el.classList.contains('vp-op-wrap'));
        if (!clicouDentroOp) opSuggestions.style.display = 'none';
        const clicouDentroTools = path.some(el => el && el.classList && el.classList.contains('vp-tools-wrap'));
        if (!clicouDentroTools) fecharMenuFerramentas();
    });

    function resolverSelect(doc, selectNames, termo) {
        if (!termo) return null;
        let select = null;
        let targetName = null;

        for (const name of selectNames) {
            select = doc.querySelector(`select[name="${name}"], select#${name}`);
            if (select) { targetName = select.getAttribute('name') || name; break; }
        }
        if (!select) return null;

        const termoTrim = String(termo).trim();
        const termoNorm = normalizarTexto(termoTrim);
        const apenasDigitos = termoTrim.replace(/^#/, '').trim();
        const opcoes = Array.from(select.options).filter(o => o.value !== '');

        for (const opt of opcoes) {
            const val = opt.value.trim();
            if (val === termoTrim || val === apenasDigitos || val.split('_')[0] === apenasDigitos) {
                return { name: targetName, value: opt.value, text: opt.text.trim() };
            }
        }
        for (const opt of opcoes) {
            if (normalizarTexto(opt.text) === termoNorm) {
                return { name: targetName, value: opt.value, text: opt.text.trim() };
            }
        }

        const palavras = termoNorm.split(/[\s-]+/).filter(Boolean);
        const candidatos = [];
        for (const opt of opcoes) {
            const txtNorm = normalizarTexto(opt.text);
            if (txtNorm.includes(termoNorm) || (palavras.length > 0 && palavras.every(p => txtNorm.includes(p)))) {
                candidatos.push({ name: targetName, value: opt.value, text: opt.text.trim() });
            }
        }
        if (candidatos.length > 0) {
            const comecaCom = candidatos.find(c => normalizarTexto(c.text).startsWith(termoNorm));
            return comecaCom || candidatos[candidatos.length - 1];
        }
        return null;
    }

    async function buscarOperadorViaApiErp(termo) {
        await garantirListaOperadoresCarregada(false);
        const achados = buscarOperadoresNoCache(termo);
        if (achados.length > 0) return { name: 'operador', value: achados[0].oid, text: achados[0].nome };
        return null;
    }


    // =========================================================================
    // CLIENTES (CIDs), MODO TESTE, ERP & PAYBLU (CORE ENGINE OTIMIZADO v10.1-B)
    // =========================================================================
    async function obterInfoClientesOperador(oid, cidPreferido = '1', dominio = 'www.erpvending.com.br') {
        const chave = String(oid);
        let cached = cacheClientesPorOid.get(chave);

        if (!cached) {
            let prom = promessasClientesPorOid.get(chave);
            if (!prom) {
                prom = (async () => {
                    const listaCids = [];
                    let clienteAtivo = '';
                    try {
                        const res = await requestHttp({
                            method: 'GET',
                            url: `https://${dominio}/dd-operadores-clientes/carregarClientes/format/json/oid/${encodeURIComponent(chave)}`,
                            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                            timeout: 8000
                        });
                        const json = JSON.parse(res.responseText);
                        const clientes = json?.clientes || [];
                        for (const c of clientes) {
                            const idCli = c?.cid ?? c?.idcliente ?? c?.id_cliente ?? c?.id;
                            if (idCli != null && String(idCli).trim() !== '') {
                                listaCids.push(String(idCli).trim());
                            }
                        }
                        if (json?.clienteativo != null) clienteAtivo = String(json.clienteativo);
                    } catch (e) {
                        logDebug(() => `Erro ao carregar clientes de OID ${chave}: ${e.message}`);
                    }
                    const resCache = { listaCids, clienteAtivo };
                    cacheClientesPorOid.set(chave, resCache);
                    return resCache;
                })();
                promessasClientesPorOid.set(chave, prom);
            }
            cached = await prom;
            promessasClientesPorOid.delete(chave);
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
    }

    async function obterCidValidoParaOperador(oid, cidPreferido = '1') {
        const info = await obterInfoClientesOperador(oid, cidPreferido, 'www.erpvending.com.br');
        return info.cidEscolhido;
    }

    async function consultarMacEmTesteErp(mac) {
        const macLower = mac.toLowerCase();
        const searchParams = new URLSearchParams({
            pagina: '1', limit: '50', operador: '', mac_address: macLower,
            numero_payblu: '', estado: '', pesquisa: 'Pesquisar'
        });

        const res = await requestHttp({
            method: 'POST',
            url: 'https://www.erpvending.com.br/terminal/status-terminal',
            data: searchParams.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 10000
        });

        if (respostaEhTelaLogin(res)) throw new ErpSessionExpiredError();
        if (res.error || res.status !== 200) return { emTeste: false, detalhe: `HTTP ${res.status}` };

        const doc = sharedParser.parseFromString(res.responseText, 'text/html');
        const rows = Array.from(doc.querySelectorAll('table tbody tr'));
        for (const tr of rows) {
            if (tr.textContent.toLowerCase().includes(macLower)) {
                return { emTeste: true, detalhe: tr.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) };
            }
        }
        return { emTeste: false, detalhe: 'Não listado em /terminal/status-terminal' };
    }

    // Fluxo exato do ERP (validado via HAR): POST /terminal/remove-teste com mac_address=<mac> + X-CSRF-Token
    // Fallback em /terminal/modal-remove caso o backend exija o valor de #hdn_mac_address
    async function garantirRemocaoDeTesteErp(mac, forcar = false) {
        const macLower = mac.toLowerCase();
        if (!csrfErp) await renovarCsrfErpUnico();

        const enviarRemoveTeste = async (valorMac) => {
            const p = new URLSearchParams();
            p.append('mac_address', valorMac);

            const res = await requestHttp({
                method: 'POST',
                url: 'https://www.erpvending.com.br/terminal/remove-teste',
                data: p.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfErp
                },
                timeout: 8000
            });

            if (respostaEhTelaLogin(res)) throw new ErpSessionExpiredError();
            logDebug(() => `POST /terminal/remove-teste (${valorMac}) -> HTTP ${res.status} | Resp: ${resumirResposta(res.responseText, 140)}`);

            let json = null;
            if (res.responseText && res.responseText.trim().startsWith('{')) {
                try { json = JSON.parse(res.responseText); } catch (_) {}
            }
            return { res, json };
        };

        let tentativa = await enviarRemoveTeste(macLower);

        if (tentativa.json?.ok === true || tentativa.json?.success === true || tentativa.json?.status === 'ok') {
            return { estavaEmTeste: true, removido: true, detalhe: 'Retirado do Modo Teste' };
        }

        // Fallback via /terminal/modal-remove (fluxo nativo da tela status-terminal)
        const erroInicial = Array.isArray(tentativa.json?.erros) ? tentativa.json.erros.join(', ') : (tentativa.json?.msg || tentativa.json?.erro || '');
        const jaNaoEstava = /não está|nao esta|não encontrad|nao encontrad|inexist/i.test(erroInicial);

        if (!jaNaoEstava && (tentativa.res.status !== 200 || !tentativa.json || tentativa.json.ok === false)) {
            const modalParams = new URLSearchParams();
            modalParams.append('mac_address', macLower);

            const resModal = await requestHttp({
                method: 'POST',
                url: 'https://www.erpvending.com.br/terminal/modal-remove',
                data: modalParams.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'text/html, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfErp
                },
                timeout: 8000
            });
            if (respostaEhTelaLogin(resModal)) throw new ErpSessionExpiredError();

            let valorHdn = macLower;
            if (!resModal.error && resModal.responseText) {
                const docModal = sharedParser.parseFromString(resModal.responseText, 'text/html');
                const inputHdn = docModal.querySelector('#hdn_mac_address');
                if (inputHdn && inputHdn.value) valorHdn = inputHdn.value.trim();
            }

            tentativa = await enviarRemoveTeste(valorHdn);
            if (tentativa.json?.ok === true || tentativa.json?.success === true || tentativa.json?.status === 'ok') {
                return { estavaEmTeste: true, removido: true, detalhe: 'Retirado do Modo Teste (via modal)' };
            }
        }

        const erroFinal = Array.isArray(tentativa.json?.erros)
            ? tentativa.json.erros.join(', ')
            : (tentativa.json?.msg || tentativa.json?.erro || '');

        if (/não está|nao esta|não encontrad|nao encontrad|inexist/i.test(erroFinal)) {
            return { estavaEmTeste: false, removido: false, detalhe: 'Não estava em Modo Teste' };
        }

        return {
            estavaEmTeste: true,
            removido: false,
            detalhe: erroFinal || `/terminal/remove-teste retornou HTTP ${tentativa.res.status}`
        };
    }

    async function consultarDadosTerminalNaTabelaErp(mac) {
        const searchParams = new URLSearchParams({
            pagina: '1', limit: '50', mac_address: mac, serial: '', numero_payblu: '',
            nome_operador: '', sistema: '', form_category: '5', status: '',
            plano: '', plano_ativo: '', pesquisa: 'Pesquisar'
        });

        const res = await requestHttp({
            method: 'POST',
            url: 'https://www.erpvending.com.br/henger/terminais',
            data: searchParams.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 12000
        });

        if (respostaEhTelaLogin(res)) throw new ErpSessionExpiredError();
        if (res.error) throw new Error(`[Tabela ERP] ${res.error}`);
        if (res.status !== 200) throw new Error(`[Tabela ERP] HTTP ${res.status} em /henger/terminais`);

        const doc = sharedParser.parseFromString(res.responseText, 'text/html');
        const rows = Array.from(doc.querySelectorAll('table.vendpago-table tbody tr, table tbody tr'));
        const macLower = mac.toLowerCase();

        for (const tr of rows) {
            if (!tr.textContent.toLowerCase().includes(macLower)) continue;

            const tds = tr.querySelectorAll('td');
            const numeroPayBlu = tds[2] ? tds[2].textContent.trim() : '';
            const planoAtual = tds[3] ? tds[3].textContent.trim() : '';
            const opTitle = tr.querySelector('.vendpago-table-title')?.textContent?.trim() || '';
            const opSub = tr.querySelector('.vendpago-table-subtitle')?.textContent?.trim() || '';
            const mOidSub = opSub.match(/#(\d+)/);
            const sistemaTexto = tds[5] ? tds[5].textContent.trim() : 'PayBlu';
            const statusTexto = tds[6] ? tds[6].textContent.replace(/\s+/g, ' ').trim() : '';

            const btnVisualiza = tr.querySelector('.visualiza-terminal');
            const oid = btnVisualiza?.getAttribute('data-oid') || (mOidSub ? mOidSub[1] : '');
            const cidBruto = btnVisualiza?.getAttribute('data-cid') || '';

            const linkEdit = tr.querySelector('a[href*="/henger/edit-terminal-"]');
            const editHref = linkEdit ? linkEdit.getAttribute('href') : '';

            return {
                encontrado: true,
                numeroPayBlu,
                oid: String(oid),
                cid: cidBruto ? String(cidBruto) : '',
                operadorNome: opTitle || `Operador #${oid}`,
                planoNome: planoAtual,
                sistema: sistemaTexto || 'PayBlu',
                statusTexto,
                editUrl: editHref ? (editHref.startsWith('http') ? editHref : `https://www.erpvending.com.br${editHref}`) : ''
            };
        }
        return { encontrado: false };
    }

    async function obterFormularioTerminalErp(mac, urlConhecida = '') {
        const rotas = [];
        if (urlConhecida) rotas.push({ sistema: 'PayBlu', url: urlConhecida });
        rotas.push(
            { sistema: 'PayBlu', url: `https://www.erpvending.com.br/henger/edit-terminal-payblu/mac_address/${mac}/edicao/1` },
            { sistema: 'VendTEF', url: `https://www.erpvending.com.br/henger/edit-terminal-vendtef/mac_address/${mac}/edicao/1` },
            { sistema: 'MicroMarket', url: `https://www.erpvending.com.br/henger/edit-terminal-micromarket/mac_address/${mac}/edicao/1` }
        );

        const falhas = [];
        for (const rota of rotas) {
            const res = await requestHttp({ method: 'GET', url: rota.url, timeout: 12000 });
            if (respostaEhTelaLogin(res)) throw new ErpSessionExpiredError();
            if (res.error) { falhas.push(`${rota.sistema}: ${res.error}`); continue; }
            if (res.status !== 200 || res.finalUrl.includes('/henger/terminais')) {
                falhas.push(`${rota.sistema}: HTTP ${res.status}`); continue;
            }
            const doc = sharedParser.parseFromString(res.responseText, 'text/html');
            if (doc.querySelector('#pesquisaTerminais')) { falhas.push(`${rota.sistema}: redirecionou`); continue; }
            const form = doc.querySelector('form');
            if (form && doc.querySelector('select[name="operador"], select#operador')) {
                return { doc, form, editUrl: rota.url, sistema: rota.sistema, parser: sharedParser };
            }
            falhas.push(`${rota.sistema}: form sem select[name="operador"]`);
        }
        throw new Error(`Formulário do terminal não encontrado no ERP (${falhas.join(' | ')}).`);
    }

    function inspecionarCamposStatusForm(form) {
        const campos = [];
        form.querySelectorAll('input, select').forEach(el => {
            const nome = el.getAttribute('name') || el.id || '';
            if (!nome) return;
            if (/(status|ativo|teste|operador|cliente|tipo|plano)/i.test(nome)) {
                let val = el.type === 'checkbox' || el.type === 'radio' ? `${el.value} (checked=${el.checked})` : el.value;
                if (el.tagName === 'SELECT') {
                    const selTxt = el.selectedOptions?.[0]?.text?.trim() || '';
                    val = `${el.value} ("${selTxt}")`;
                }
                campos.push(`${nome}=${val}${el.disabled ? ' [DISABLED]' : ''}`);
            }
        });
        return campos;
    }

    function extrairMensagemErroErp(doc, rawHtml = '') {
        const seletores = [
            '.alert-danger', '.alert-warning', '.msgErro', '.errors li', '.errors',
            '.has-error .help-block', '.vendpago-alert-danger', '.vendpago-alert--danger',
            '.vendpago-alert--warning', '.invalid-feedback', '.text-danger'
        ];
        const msgs = [];
        for (const sel of seletores) {
            doc.querySelectorAll(sel).forEach(el => {
                const txt = el.textContent.replace(/\s+/g, ' ').trim();
                if (!txt || txt.includes('Ocorreu um erro durante a requisição')) return;

                const grp = el.closest('.form-group, dd, td');
                const lbl = grp?.querySelector('label')?.textContent?.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
                const msgFormatada = (lbl && !txt.toLowerCase().includes(lbl.toLowerCase()))
                    ? `${lbl}: ${txt}`
                    : txt;

                if (!msgs.includes(msgFormatada)) msgs.push(msgFormatada);
            });
        }
        if (msgs.length > 0) return msgs.join(' | ');
        const mToast = rawHtml.match(/(?:swal|toastr|alert|showAlert|notify)\s*\(\s*['"]([^'"]{6,180})['"]/i);
        return mToast && mToast[1] ? mToast[1] : '';
    }

    function construirPayloadFormErp(doc, form, overrides = {}) {
        form.querySelectorAll('input, select, textarea').forEach(el => {
            el.removeAttribute('disabled');
            el.disabled = false;
        });

        const params = new URLSearchParams();
        for (const [key, value] of new FormData(form).entries()) params.append(key, value);

        lerCsrfDaPaginaAtual();
        const csrfAtual = csrfErp || extrairCsrfDeHtml(doc.documentElement.innerHTML);
        if (csrfAtual) params.set('csrfToken', csrfAtual);
        params.set('save', 'Salvar');
        params.set('submit', 'Salvar');

        for (const [k, v] of Object.entries(overrides)) {
            if (v === null) params.delete(k);
            else params.set(k, String(v));
        }
        return params;
    }

    async function submeterFormErp(editUrl, params, parser = sharedParser, rotulo = 'POST ERP') {
        logDebug(() => `${rotulo} -> ${editUrl}`, () => Object.fromEntries(params.entries()));
        const postRes = await requestHttp({
            method: 'POST', url: editUrl, data: params.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 12000
        });
        if (respostaEhTelaLogin(postRes)) throw new ErpSessionExpiredError();
        if (postRes.error) throw new Error(`[${rotulo}] ${postRes.error}`);

        const postDoc = parser.parseFromString(postRes.responseText, 'text/html');
        const redirecionou = postRes.finalUrl.includes('/henger/terminais') ||
                             postRes.status === 302 ||
                             Boolean(postDoc.querySelector('#pesquisaTerminais'));

        const erroExtraido = redirecionou ? '' : extrairMensagemErroErp(postDoc, postRes.responseText);
        logDebug(() => `${rotulo} <- HTTP ${postRes.status} | ok=${redirecionou}${erroExtraido ? ` | erro="${erroExtraido}"` : ''}`);
        return { ok: redirecionou, postDoc, postRes, erroExtraido };
    }

    async function executarEtapaErp(mac, operadorTermo, planoTermo, clienteId, salvarNoErp, autoUnlock = true, destinoPreResolvido = null) {
        const infoTabela = await consultarDadosTerminalNaTabelaErp(mac);
        if (infoTabela.encontrado) {
            logDebug(() => `Tabela ERP: Status="${infoTabela.statusTexto}" | Op=#${infoTabela.oid} | Plano="${infoTabela.planoNome}"`);
        }

        if (!salvarNoErp && infoTabela.encontrado && infoTabela.oid) {
            const cidValido = await obterCidValidoParaOperador(infoTabela.oid, infoTabela.cid || clienteId);
            return {
                sistema: infoTabela.sistema, alterouErp: false, numeroPayBlu: infoTabela.numeroPayBlu,
                oidFinal: infoTabela.oid, cidFinal: cidValido, operadorNome: infoTabela.operadorNome,
                planoNome: infoTabela.planoNome, statusTexto: infoTabela.statusTexto
            };
        }

        let { doc, form, editUrl, sistema, parser } = await obterFormularioTerminalErp(mac, infoTabela.editUrl);
        logDebug(() => `Campos do Form: ${inspecionarCamposStatusForm(form).join(', ')}`);

        const selectOp = doc.querySelector('select[name="operador"], select#operador');
        const selectCli = doc.querySelector('select[name="cliente"], select[name="id_cliente"]');
        const selectStatus = form.querySelector('select[name="status"], select#status, select[name="id_status"], select[name="status_terminal"]');

        const oidAtualForm = selectOp?.value || doc.querySelector('[name="operador_ant"]')?.value || infoTabela.oid || '';
        const nomeOpAtualForm = selectOp?.selectedOptions?.[0]?.text?.trim() || infoTabela.operadorNome || '';
        const cidAtualForm = selectCli?.value || doc.querySelector('#cliente_ant')?.value || infoTabela.cid || clienteId || '1';

        if (!salvarNoErp || (!operadorTermo && !planoTermo)) {
            const cidValido = await obterCidValidoParaOperador(oidAtualForm, cidAtualForm);
            return {
                sistema: infoTabela.sistema || sistema, alterouErp: false,
                numeroPayBlu: infoTabela.numeroPayBlu || doc.querySelector('#identificador')?.value || '',
                oidFinal: String(oidAtualForm), cidFinal: cidValido,
                operadorNome: nomeOpAtualForm, planoNome: infoTabela.planoNome || null, statusTexto: infoTabela.statusTexto
            };
        }

        let operadorResolvido = destinoPreResolvido?.operador || null;
        if (operadorTermo && !operadorResolvido) {
            operadorResolvido = resolverSelect(doc, ['operador'], operadorTermo) || await buscarOperadorViaApiErp(operadorTermo);
            if (!operadorResolvido) throw new Error(`Operador "${operadorTermo}" não localizado na lista do ERP.`);
        }

        let planoResolvido = null;
        if (planoTermo) {
            planoResolvido = resolverSelect(doc, ['tipo', 'plano', 'id_plano'], planoTermo);
            if (!planoResolvido) throw new Error(`Plano "${planoTermo}" não localizado no select deste terminal.`);
        }

        const oidAlvo = operadorResolvido ? operadorResolvido.value : oidAtualForm;
        const vaiTrocarOperador = Boolean(operadorResolvido && String(oidAlvo) !== String(oidAtualForm));

        const chkAtivoEl = form.querySelector('input[name="ativo"], input[name="plano_ativo"], input#ativo');
        const estavaAtivoNoForm = chkAtivoEl ? (chkAtivoEl.checked || chkAtivoEl.value === '1') : false;
        const selectOpEstavaDisabled = selectOp ? (selectOp.disabled || selectOp.hasAttribute('disabled')) : false;
        const estavaEmTesteNaTabela = normalizarTexto(infoTabela.statusTexto).includes('TESTE');

        const gerarOverridesDesativar = (formAtual) => {
            const ov = { operador: oidAtualForm, cliente: cidAtualForm, ativo: '0', plano_ativo: '0' };
            const selSt = formAtual.querySelector('select[name="status"], select#status, select[name="id_status"], select[name="status_terminal"]');
            if (selSt) {
                const optDesativado = Array.from(selSt.options).find(o => o.value === '5' || normalizarTexto(o.text).includes('DESATIVADO'));
                if (optDesativado) ov[selSt.getAttribute('name')] = optDesativado.value;
            }
            return ov;
        };

        if (vaiTrocarOperador && autoUnlock && (selectOpEstavaDisabled || estavaEmTesteNaTabela)) {
            log(`   ↳ 🔓 Bloqueio detectado (${mac}). Destravando...`, '#f59e0b');
            const rm = await garantirRemocaoDeTesteErp(mac, true);
            if (!rm.removido) log(`   ↳ ⚠️ Aviso remoção teste: ${rm.detalhe}`, '#f59e0b');

            const paramsDesativar = construirPayloadFormErp(doc, form, gerarOverridesDesativar(form));
            await submeterFormErp(editUrl, paramsDesativar, parser, 'Auto-Unlock Desativar');

            const recarregado = await obterFormularioTerminalErp(mac, editUrl);
            doc = recarregado.doc;
            form = recarregado.form;
        }

        const cidFinal = (vaiTrocarOperador && destinoPreResolvido?.cidFinal && String(destinoPreResolvido.operador?.value) === String(oidAlvo))
            ? destinoPreResolvido.cidFinal
            : await obterCidValidoParaOperador(oidAlvo, vaiTrocarOperador ? (clienteId || '1') : cidAtualForm);

        const overrides = { operador: oidAlvo, cliente: cidFinal };
        if (form.querySelector('[name="id_cliente"]')) overrides.id_cliente = cidFinal;

        if (planoResolvido) {
            overrides[planoResolvido.name] = planoResolvido.value;
        } else {
            const planoAtualVal = doc.querySelector('select[name="tipo"]')?.value ||
                                  doc.querySelector('select[name="plano"]')?.value ||
                                  doc.querySelector('[name="tipo_ant"]')?.value;
            if (planoAtualVal) {
                const nomeCampoPlano = doc.querySelector('select[name="plano"]') ? 'plano' : 'tipo';
                overrides[nomeCampoPlano] = planoAtualVal;
            }
        }

        const paramsFinal = construirPayloadFormErp(doc, form, overrides);
        let tentativa = await submeterFormErp(editUrl, paramsFinal, parser, 'Salvar ERP');

        if (!tentativa.ok && autoUnlock && vaiTrocarOperador) {
            log(`   ↳ ⚠️ ERP recusou troca direta (${mac}): "${tentativa.erroExtraido || `HTTP ${tentativa.postRes.status}`}". Executando Fallback...`, '#f59e0b');
            await garantirRemocaoDeTesteErp(mac, true);

            const paramsStep1 = construirPayloadFormErp(doc, form, gerarOverridesDesativar(form));
            await submeterFormErp(editUrl, paramsStep1, parser, 'Fallback Step1 (Desativar)');

            const recarregado = await obterFormularioTerminalErp(mac, editUrl);
            doc = recarregado.doc;
            form = recarregado.form;

            const overridesStep2 = { ...overrides, ativo: '0', plano_ativo: '0' };
            if (selectStatus) {
                const selSt2 = form.querySelector('select[name="status"], select#status, select[name="id_status"], select[name="status_terminal"]');
                const optDes = selSt2 && Array.from(selSt2.options).find(o => o.value === '5' || normalizarTexto(o.text).includes('DESATIVADO'));
                if (optDes) overridesStep2[selSt2.getAttribute('name')] = optDes.value;
            }

            tentativa = await submeterFormErp(editUrl, construirPayloadFormErp(doc, form, overridesStep2), parser, 'Fallback Step2 (Mover)');

            if (tentativa.ok && (estavaAtivoNoForm || planoResolvido)) {
                const recarregado2 = await obterFormularioTerminalErp(mac, editUrl);
                await submeterFormErp(editUrl, construirPayloadFormErp(recarregado2.doc, recarregado2.form, { ...overrides, ativo: '1', plano_ativo: '1' }), parser, 'Fallback Step3 (Reativar)');
            }
        }

        if (!tentativa.ok) {
            const detalhe = tentativa.erroExtraido || `HTTP ${tentativa.postRes.status} | Trecho: ${resumirResposta(tentativa.postRes.responseText, 140)}`;
            throw new Error(`ERP recusou edição -> ${detalhe}`);
        }

        return {
            sistema: infoTabela.sistema || sistema,
            alterouErp: true,
            numeroPayBlu: infoTabela.numeroPayBlu || doc.querySelector('#identificador')?.value || '',
            oidFinal: String(oidAlvo),
            cidFinal: String(cidFinal),
            operadorNome: operadorResolvido ? operadorResolvido.text : nomeOpAtualForm,
            planoNome: planoResolvido ? planoResolvido.text : 'Mantido',
            statusTexto: infoTabela.statusTexto
        };
    }

    // Otimizado: elimina getSelecionado redundante quando setOperador/setCliente retornam HTTP 200 OK
    async function garantirContextoPayBlu(oid, cid) {
        const oidStr = String(oid);
        let cidStr = String(cid || '1');
        if (oidAtivoPayBlu === oidStr && cidAtivoPayBlu === cidStr) return cidStr;

        const resOp = await requestHttp({
            method: 'GET',
            url: `https://www.portalpayblu.com.br/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            timeout: 8000
        });

        const infoCliPayBlu = await obterInfoClientesOperador(oidStr, cidStr, 'www.portalpayblu.com.br');
        cidStr = infoCliPayBlu.cidEscolhido;

        const resCli = await requestHttp({
            method: 'GET',
            url: `https://www.portalpayblu.com.br/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidStr)}`,
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            timeout: 8000
        });

        if (resOp.status === 200 && !resOp.error && resCli.status === 200 && !resCli.error) {
            oidAtivoPayBlu = oidStr;
            cidAtivoPayBlu = cidStr;
            return cidStr;
        }

        // Fallback via Auto-SSO se falhou troca de contexto
        const ssoOk = await renovarSsoPayBluUnico(oidStr, cidStr);
        if (ssoOk) {
            await requestHttp({
                method: 'GET',
                url: `https://www.portalpayblu.com.br/dd-operadores-clientes/setOperador/format/json/oid/${encodeURIComponent(oidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            await requestHttp({
                method: 'GET',
                url: `https://www.portalpayblu.com.br/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidStr)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 8000
            });
            oidAtivoPayBlu = oidStr;
            cidAtivoPayBlu = cidStr;
        }
        return cidStr;
    }

    // Otimizado: 1 request JSON principal com cid='' e search=mac; SEM loop força bruta tid 1..6
    async function pesquisarTidNaSessaoAtualPayBlu(mac, numeroPayBlu, cidsParaTestar = []) {
        const macLower = mac.toLowerCase();
        const macSemPontos = macLower.replace(/[^a-f0-9]/g, '');
        const numStr = String(numeroPayBlu || '').trim();

        const consultarListar = async (cidFiltro, termo) => {
            const url = `https://www.portalpayblu.com.br/resumo-terminais/listar?format=json&cid=${encodeURIComponent(cidFiltro)}&status=operating%2Cattention%2Ccritical%2CnotOperating&search=${encodeURIComponent(termo)}&page=1&pageSize=50`;
            const res = await requestHttp({
                method: 'GET', url,
                headers: { 'Accept': 'application/json, text/javascript, */*; q=0.01', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 12000
            });
            if (res.error || !res.responseText) return null;
            try {
                const json = JSON.parse(res.responseText);
                const items = json?.data?.items || json?.items || json?.terminais || (Array.isArray(json?.data) ? json.data : []);
                if (!Array.isArray(items) || items.length === 0) return null;

                const match = items.find(it => {
                    const dump = JSON.stringify(it).toLowerCase();
                    return dump.includes(macLower) || dump.includes(macSemPontos) || (numStr && dump.includes(`"${numStr}"`));
                }) || (items.length === 1 ? items[0] : null);

                const tidEncontrado = match?.tid || match?.id_terminal || match?.id;
                if (tidEncontrado) {
                    return {
                        tid: String(tidEncontrado),
                        cidTerminal: String(match.cid || match.id_cliente || cidFiltro || cidAtivoPayBlu || '1')
                    };
                }
            } catch (_) {}
            return null;
        };

        // 1. Caminho rápido (resolve ~99% em 1 único request!)
        const direto = await consultarListar('', mac);
        if (direto) return direto;

        // 2. Fallback por número PayBlu com cid vazio
        if (numStr) {
            const porNum = await consultarListar('', numStr);
            if (porNum) return porNum;
        }

        // 3. Fallback por CID específico somente se busca global veio vazia
        const listaCids = Array.from(new Set(cidsParaTestar.map(String).filter(Boolean)));
        for (const cidFiltro of listaCids) {
            await requestHttp({
                method: 'GET',
                url: `https://www.portalpayblu.com.br/dd-operadores-clientes/setCliente/format/json/cid/${encodeURIComponent(cidFiltro)}`,
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 7000
            });
            const ach = await consultarListar(cidFiltro, mac) || (numStr ? await consultarListar(cidFiltro, numStr) : null);
            if (ach) return ach;
        }
        return null;
    }

    async function buscarTidRealNoPayBlu(mac, numeroPayBlu, oidAlvo, cidAlvo) {
        const infoCli = await obterInfoClientesOperador(oidAlvo, cidAlvo, 'www.portalpayblu.com.br');
        const achadoOp = await pesquisarTidNaSessaoAtualPayBlu(mac, numeroPayBlu, infoCli.listaCids);
        if (achadoOp && achadoOp.tid) return { ...achadoOp, oidEncontrado: String(oidAlvo) };

        if (String(oidAlvo) !== '999') {
            log(`   ↳ Não listado na Op #${oidAlvo}. Verificando Estoque VendPago (OID 999)...`, '#f59e0b');
            await garantirContextoPayBlu('999', '1016');
            const achadoEstoque = await pesquisarTidNaSessaoAtualPayBlu(mac, numeroPayBlu, ['1016', '1']);
            if (achadoEstoque && achadoEstoque.tid) {
                return { ...achadoEstoque, oidEncontrado: '999', cidTerminal: achadoEstoque.cidTerminal || '1016' };
            }
            await garantirContextoPayBlu(oidAlvo, cidAlvo);
        }
        return null;
    }

    async function garantirUsuarioESaldoPayBlu(email, nome, saldo, clienteId) {
        const getUrl = 'https://www.portalpayblu.com.br/private-label/add-usuario';
        const getRes = await requestHttp({ method: 'GET', url: getUrl, timeout: 10000 });
        if (getRes.error) throw new Error(`GET add-usuario: ${getRes.error}`);

        const doc = sharedParser.parseFromString(getRes.responseText, 'text/html');
        const form = doc.querySelector('form');

        const params = new URLSearchParams();
        if (form) {
            for (const [key, value] of new FormData(form).entries()) params.append(key, value);
        }

        const selectCli = doc.querySelector('select[name="cliente"]');
        let cliFinal = String(clienteId || '1');
        if (selectCli && selectCli.options.length > 0) {
            const opcoes = Array.from(selectCli.options).map(o => o.value).filter(Boolean);
            if (opcoes.length > 0 && !opcoes.includes(cliFinal)) cliFinal = opcoes[0];
        }

        const csrfLocal = csrfPayBlu || extrairCsrfDeHtml(getRes.responseText);

        params.set('email', email);
        params.set('nome', nome);
        params.set('nome_tipo_credito', 'Crédito(s)');
        params.set('quota_diaria', saldo);
        params.set('cliente', cliFinal);
        params.set('credito', saldo);
        params.set('agendamento', '');
        if (csrfLocal) params.set('csrfToken', csrfLocal);
        params.set('save', 'Salvar');

        const res = await requestHttp({
            method: 'POST', url: getUrl, data: params.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000
        });

        if (res.responseText.includes('Já existe um usuário') || res.responseText.includes('já cadastrado')) {
            const listRes = await requestHttp({
                method: 'GET', url: 'https://www.portalpayblu.com.br/private-label/usuario', timeout: 10000
            });
            const listDoc = sharedParser.parseFromString(listRes.responseText, 'text/html');
            const emailLower = email.toLowerCase();
            const tr = Array.from(listDoc.querySelectorAll('table tbody tr')).find(r => r.textContent.toLowerCase().includes(emailLower));
            const editLink = tr?.querySelector('a[href*="/private-label/edit-usuario"]')?.getAttribute('href');

            if (editLink) {
                const editUrl = editLink.startsWith('http') ? editLink : `https://www.portalpayblu.com.br${editLink}`;
                const editGet = await requestHttp({ method: 'GET', url: editUrl, timeout: 10000 });
                const editDoc = sharedParser.parseFromString(editGet.responseText, 'text/html');
                const editForm = editDoc.querySelector('form');
                if (editForm) {
                    const editParams = new URLSearchParams();
                    for (const [k, v] of new FormData(editForm).entries()) editParams.append(k, v);
                    editParams.set('quota_diaria', saldo);
                    editParams.set('credito', saldo);
                    const csrfEdit = csrfPayBlu || extrairCsrfDeHtml(editGet.responseText);
                    if (csrfEdit) editParams.set('csrfToken', csrfEdit);
                    editParams.set('save', 'Salvar');
                    await requestHttp({
                        method: 'POST', url: editUrl, data: editParams.toString(),
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000
                    });
                    return `Saldo atualizado (R$ ${saldo})`;
                }
            }
            return `Utilizador OK`;
        }
        return `Utilizador + Saldo (R$ ${saldo}) criados`;
    }

    async function editarTerminalPayBlu(tidReal, { ativarPl = true, configurarPulso = true, pulsoConfig }) {
        const editUrl = `https://www.portalpayblu.com.br/terminal/edit/tid/${tidReal}`;
        const getRes = await requestHttp({ method: 'GET', url: editUrl, timeout: 14000 });

        if (getRes.error) throw new Error(`Erro ao abrir TID ${tidReal}: ${getRes.error}`);
        if (getRes.status !== 200 && getRes.status !== 302) {
            throw new Error(`Falha ao abrir TID ${tidReal} no PayBlu (HTTP ${getRes.status})`);
        }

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
        for (const [key, value] of new FormData(form).entries()) {
            if (key.endsWith('_0')) continue;
            params.append(key, value);
        }

        const csrfLocal = csrfPayBlu || extrairCsrfDeHtml(getRes.responseText);
        if (ativarPl) params.set('private_label', '1');
        if (configurarPulso && pulsoConfig) {
            params.set('label_1', pulsoConfig.desc);
            params.set('valor_1', pulsoConfig.valor);
            params.set('pulso_1', pulsoConfig.pulso);
            params.set('dados_1', params.get('dados_1') || '');
            params.set('trava_1', '0');
        }
        if (csrfLocal) params.set('csrfToken', csrfLocal);
        params.set('save', 'Salvar');

        const postRes = await requestHttp({
            method: 'POST', url: editUrl, data: params.toString(),
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 14000
        });
        if (postRes.error) throw new Error(postRes.error);

        const salvou = postRes.status === 302 ||
                       postRes.finalUrl.includes('/resumo-terminais') ||
                       postRes.responseText.includes('alert-success') ||
                       postRes.responseText.includes('id="rt-table"') ||
                       (configurarPulso && postRes.responseText.includes(`value="${pulsoConfig.desc}"`)) ||
                       postRes.responseText.includes('name="private_label"');

        if (!salvou) {
            const postDoc = sharedParser.parseFromString(postRes.responseText, 'text/html');
            const erro = extrairMensagemErroErp(postDoc, postRes.responseText) || `HTTP ${postRes.status}`;
            throw new Error(`PayBlu recusou form TID ${tidReal}: ${erro}`);
        }
        return tidReal;
    }

    // Otimizado: POST /terminal/add-teste direto (1 request); modal-add somente como fallback
    async function ativarTerminalParaTesteNativoErp(mac) {
        if (!csrfErp) await renovarCsrfErpUnico();

        const enviarAddTeste = async (valorMac) => {
            const addParams = new URLSearchParams();
            addParams.append('mac_address', valorMac);
            addParams.append('ambiente_teste', 'prod');
            if (csrfErp) addParams.append('csrfToken', csrfErp);

            const resAdd = await requestHttp({
                method: 'POST',
                url: 'https://www.erpvending.com.br/terminal/add-teste',
                data: addParams.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfErp
                },
                timeout: 10000
            });
            if (respostaEhTelaLogin(resAdd)) throw new ErpSessionExpiredError();
            if (resAdd.error) throw new Error(resAdd.error);
            logDebug(() => `POST /terminal/add-teste -> HTTP ${resAdd.status} | Resp: ${resumirResposta(resAdd.responseText, 140)}`);
            return JSON.parse(resAdd.responseText);
        };

        let data = null;
        try {
            data = await enviarAddTeste(mac);
        } catch (err) {
            if (err?.isErpSessionExpired) throw err;
            data = null;
        }

        const precisaFallbackModal = !data || (Array.isArray(data.erros) && data.erros.some(e => /mac|inválid|formato|obrigat/i.test(String(e))));
        if (precisaFallbackModal) {
            const modalParams = new URLSearchParams();
            modalParams.append('mac_address[]', mac);
            const resModal = await requestHttp({
                method: 'POST',
                url: 'https://www.erpvending.com.br/terminal/modal-add',
                data: modalParams.toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-Token': csrfErp
                },
                timeout: 8000
            });
            if (respostaEhTelaLogin(resModal)) throw new ErpSessionExpiredError();
            let valorHdnMac = mac;
            if (!resModal.error && resModal.responseText) {
                const docModal = sharedParser.parseFromString(resModal.responseText, 'text/html');
                const inputHdn = docModal.querySelector('#hdn_mac_address');
                if (inputHdn && inputHdn.value) valorHdnMac = inputHdn.value;
            }
            data = await enviarAddTeste(valorHdnMac);
        }

        if (data?.ok === true) return 'Teste Ativado';
        if (Array.isArray(data?.erros) && data.erros.length > 0) {
            const msg = data.erros.join(', ');
            if (msg.toLowerCase().includes('já')) return 'Já em teste';
            throw new Error(msg);
        }
        return 'Teste Ativado';
    }

    // =========================================================================
    // DIAGNÓSTICO COMPLETO
    // =========================================================================
    btnRaioX.addEventListener('click', async () => {
        fecharMenuFerramentas();
        destravarTelaNativa();
        const { validos } = extrairMacsValidos(textareaMacs.value);
        const primeiroMac = validos[0];

        if (!primeiroMac) {
            mostrarToast('Adicione pelo menos um MAC válido antes de rodar o Diagnóstico.');
            textareaMacs.focus();
            return;
        }

        definirRightView('monitor', 'log');
        ocultarPausaSessaoErp();
        atualizarFaixaFalhas(0);
        atualizarContadoresMonitor(0, 0);
        configurarMiniStepper([{ key: 'diag', label: 'Diagnóstico' }]);
        setStepState('diag', 'active');
        setMonitorStatus(`Diagnosticando ${primeiroMac}...`);
        setMonitorCurrentMac(primeiroMac);
        progressBar.classList.add('running');
        progressBar.style.width = '30%';
        logBox.innerHTML = '';

        log(`🔍 Auditoria completa do MAC ${primeiroMac}...`, '#38bdf8');
        try {
            const infoTeste = await consultarMacEmTesteErp(primeiroMac);
            if (infoTeste.emTeste) {
                log(`🧪 /terminal/status-terminal: ENCONTRADO EM TESTE! (${infoTeste.detalhe})`, '#f59e0b');
            } else {
                log(`🧪 /terminal/status-terminal: NÃO está em Modo Teste.`, '#10b981');
            }

            const info = await consultarDadosTerminalNaTabelaErp(primeiroMac);
            if (!info.encontrado) {
                log(`✗ MAC ${primeiroMac} não encontrado em /henger/terminais.`, '#ef4444');
                setStepState('diag', 'err');
                setMonitorStatus('MAC não encontrado', 'err');
                setMonitorCurrentMac('');
                progressBar.classList.remove('running');
                progressBar.style.width = '100%';
                return;
            }
            const cidValido = await obterCidValidoParaOperador(info.oid, info.cid);
            log(`✓ ERP Tabela: Op #${info.oid} (${info.operadorNome}) | Nº: ${info.numeroPayBlu} | Plano: ${info.planoNome} | Status: [${info.statusTexto}]`, '#10b981');

            const { doc, form, editUrl } = await obterFormularioTerminalErp(primeiroMac, info.editUrl);
            log(`✓ Form ERP (${editUrl}):`, '#38bdf8');
            log(`   ↳ Campos chave: ${inspecionarCamposStatusForm(form).join(' | ')}`, '#94a3b8');

            const opTermo = operadorValidadoRT ? operadorValidadoRT.value : inputOperador.value.trim();
            if (opTermo) {
                const testeOp = resolverSelect(doc, ['operador'], opTermo) || await buscarOperadorViaApiErp(opTermo);
                if (testeOp) log(`✓ Operador "${opTermo}" -> ID=${testeOp.value} (${testeOp.text})`, '#10b981');
                else log(`✗ Operador "${opTermo}" não encontrado.`, '#ef4444');
            }

            await garantirContextoPayBlu(info.oid, cidValido);
            const achado = await buscarTidRealNoPayBlu(primeiroMac, info.numeroPayBlu, info.oid, cidValido);
            if (achado && achado.tid) {
                log(`✓ PayBlu: TID Real = ${achado.tid} (Op #${achado.oidEncontrado} / CID ${achado.cidTerminal})`, '#10b981');
            } else {
                log(`⚠️ PayBlu: TID não localizado para ${primeiroMac}.`, '#f59e0b');
            }
            setStepState('diag', 'ok');
            setMonitorStatus('Diagnóstico concluído!', 'ok');
            setMonitorCurrentMac('');
            progressBar.classList.remove('running');
            progressBar.style.width = '100%';
        } catch (e) {
            log(`✗ Erro no Diagnóstico: ${e.message}`, '#ef4444');
            setStepState('diag', 'err');
            setMonitorStatus('Erro no diagnóstico', 'err');
            setMonitorCurrentMac('');
            progressBar.classList.remove('running');
            progressBar.style.width = '100%';
        }
    });

    // =========================================================================
    // EXECUÇÃO EM LOTE v10.1-B (2 FASES: ERP 3x PARALELO + PAYBLU AGRUPADO + TESTE 3x)
    // =========================================================================
    function derivarFlagsPorModo() {
        if (modoAtivo === 'all') {
            return {
                fazerPreRmTeste: chkPreRmTeste.checked,
                fazerErp: true,
                autoUnlock: chkAutoUnlock.checked,
                fazerUser: chkUser.checked,
                fazerOnlyPl: chkOnlyPl.checked,
                fazerPulso: chkPulso.checked,
                fazerTeste: chkTeste.checked
            };
        }
        if (modoAtivo === 'erp') {
            return {
                fazerPreRmTeste: chkPreRmTeste.checked,
                fazerErp: true,
                autoUnlock: chkAutoUnlock.checked,
                fazerUser: false,
                fazerOnlyPl: false,
                fazerPulso: false,
                fazerTeste: false
            };
        }
        if (modoAtivo === 'payblu') {
            return {
                fazerPreRmTeste: false,
                fazerErp: false,
                autoUnlock: false,
                fazerUser: chkUser.checked,
                fazerOnlyPl: chkOnlyPl.checked,
                fazerPulso: chkPulso.checked,
                fazerTeste: false
            };
        }
        return {
            fazerPreRmTeste: testeAcao === 'retirar',
            fazerErp: false,
            autoUnlock: false,
            fazerUser: false,
            fazerOnlyPl: false,
            fazerPulso: false,
            fazerTeste: testeAcao === 'ativar'
        };
    }

    btnExecute.addEventListener('click', async () => {
        destravarTelaNativa();
        salvarEstadoModal();
        fecharMenuFerramentas();
        fecharQuickDrawer();

        const { validos: macList, duplicados } = extrairMacsValidos(textareaMacs.value);
        if (macList.length === 0) {
            mostrarToast('Adicione pelo menos um endereço MAC válido.');
            tocarSom('error');
            textareaMacs.focus();
            return;
        }

        const {
            fazerPreRmTeste, fazerErp, autoUnlock,
            fazerUser, fazerOnlyPl, fazerPulso, fazerTeste
        } = derivarFlagsPorModo();

        if (modoAtivo === 'payblu' && !fazerUser && !fazerOnlyPl && !fazerPulso) {
            mostrarToast('Ative pelo menos uma opção do PayBlu antes de executar.');
            tocarSom('error');
            return;
        }

        if (fazerUser && !ehEmailValido(inputEmail.value)) {
            tocarSom('error');
            mostrarToast('Configure seu e-mail Private Label antes de adicionar saldo!');
            abrirModalPerfil({
                primeiraVez: !perfilUsuarioConfigurado,
                motivo: 'Para garantir usuário e saldo no PayBlu, informe o seu e-mail Private Label abaixo.'
            });
            return;
        }

        if (fazerUser && !inputNome.value.trim()) {
            inputNome.value = inputEmail.value.trim().split('@')[0] || 'Bancada';
        }

        const operadorTermo = fazerErp ? (operadorValidadoRT ? operadorValidadoRT.value : inputOperador.value.trim()) : '';
        const planoTermo = fazerErp ? (selectPlano.value === '__custom__' ? inputPlanoCustom.value.trim() : selectPlano.value.trim()) : '';
        const clienteIdInput = inputCliente.value.trim() || '1';

        const pulsoConfig = {
            desc: inputPulsoDesc.value.trim() || 'Teste Bancada',
            valor: inputPulsoVal.value.trim() || '0,01',
            pulso: inputPulsoQtd.value.trim() || '5'
        };

        const precisaSalvarErp = fazerErp && (operadorTermo !== '' || planoTermo !== '');
        const precisaPayBlu = fazerUser || fazerOnlyPl || fazerPulso;
        const soRemoverTeste = fazerPreRmTeste && !precisaSalvarErp && !precisaPayBlu && !fazerTeste;
        const soAtivarTeste = !fazerPreRmTeste && !precisaSalvarErp && !precisaPayBlu && fazerTeste;

        const etapasStepper = [];
        if (fazerPreRmTeste) etapasStepper.push({ key: 'pre', label: soRemoverTeste ? 'Retirar Teste' : 'Pré-Teste' });
        if (!soRemoverTeste && !soAtivarTeste) etapasStepper.push({ key: 'erp', label: 'ERP' });
        if (precisaPayBlu) etapasStepper.push({ key: 'pb', label: 'PayBlu' });
        if (fazerTeste) etapasStepper.push({ key: 'tst', label: 'Bancada' });

        cancelarLote = false;
        executandoLote = true;
        macsFalhosUltimoLote = [];
        ocultarPausaSessaoErp();
        atualizarFaixaFalhas(0);
        btnExecute.disabled = true;
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;
        progressBar.style.width = '0%';

        macNodesMap.clear();
        statusChipsPorMac.clear();
        macList.forEach(m => statusChipsPorMac.set(m, { status: 'queued', msg: 'Na fila' }));
        renderizarChipsMacs(macList);
        prepararListaResultados(macList);

        definirRightView('monitor', 'summary');
        atualizarEstadoExecucaoUI(true);
        atualizarContadoresMonitor(0, 0);
        configurarMiniStepper(etapasStepper);
        setMonitorStatus(`Preparando ${macList.length} equipamento(s)...`);
        atualizarMiniDock(0, macList.length, 'Preparando lote...', true);

        limparCachesLote();
        logBox.innerHTML = '';
        log(`🚀 Iniciando lote v10.2 [modo=${modoAtivo}] (${macList.length} equipamento(s)${duplicados ? `, ${duplicados} dup. ignorado(s)` : ''})...`, '#38bdf8');

        // Garante csrfErp carregado uma única vez antes de iniciar o pool paralelo
        if ((fazerPreRmTeste || fazerTeste) && !csrfErp) {
            const okSess = await renovarCsrfErpUnico();
            if (!okSess) {
                const continuar = await pausarPorSessaoErpExpirada();
                if (!continuar || cancelarLote) {
                    executandoLote = false;
                    btnExecute.disabled = false;
                    btnStop.style.display = 'none';
                    atualizarEstadoExecucaoUI(false);
                    return;
                }
            }
        }

        // Pré-resolve Operador + CID destino uma única vez antes do pool paralelo
        let destinoPreResolvido = null;
        if (precisaSalvarErp && operadorTermo) {
            const opApi = operadorValidadoRT
                ? { name: 'operador', value: operadorValidadoRT.value, text: operadorValidadoRT.text }
                : await buscarOperadorViaApiErp(operadorTermo);
            if (opApi) {
                const cidResolvido = await obterCidValidoParaOperador(opApi.value, clienteIdInput);
                destinoPreResolvido = { operador: opApi, cidFinal: cidResolvido };
                logDebug(() => `Destino pré-resolvido: Op #${opApi.value} (${opApi.text}) | CID ${cidResolvido}`);
            }
        }

        let ok = 0;
        let fail = 0;
        const totalFases = (soRemoverTeste || soAtivarTeste)
            ? 1
            : (1 + (precisaPayBlu ? 1 : 0) + (fazerTeste ? 1 : 0));
        const totalPassos = macList.length * totalFases;
        let passosConcluidos = 0;

        const avancarProgresso = (macRef) => {
            passosConcluidos++;
            const pct = Math.min(100, Math.round((passosConcluidos / Math.max(1, totalPassos)) * 100));
            progressBar.style.width = `${pct}%`;
            atualizarMiniDock(ok + fail, macList.length, `Último: ${macRef}`, true);
        };

        const marcarFalha = (mac, err) => {
            log(`✗ ${mac}: ${err.message}`, '#ef4444');
            atualizarChipMac(mac, 'err', err.message);
            atualizarLinhaResultado(mac, 'err', err.message);
            macsFalhosUltimoLote.push(mac);
            fail++;
            atualizarContadoresMonitor(ok, fail);
        };

        const finalizarMacComSucesso = (mac, resumoLog, resumoHumano) => {
            const txtLog = resumoLog.join(' | ');
            const txtHumano = resumoHumano.join(' · ') || 'Concluído';
            log(`✓ ${mac} -> ${txtLog || txtHumano}`, '#10b981');
            atualizarChipMac(mac, 'ok', txtHumano);
            atualizarLinhaResultado(mac, 'ok', txtHumano);
            ok++;
            atualizarContadoresMonitor(ok, fail);
        };

        // =====================================================================
        // CAMINHO RÁPIDO 1: SÓ REMOVER TESTE (SERIAL ANTI-LOCK PHP)
        // =====================================================================
        if (soRemoverTeste) {
            setStepState('pre', 'active');
            let proc = 0;
            await runPool(macList, 1, async (mac) => {
                setMonitorCurrentMac(mac);
                atualizarChipMac(mac, 'running', 'Verificando Modo Teste...');
                atualizarLinhaResultado(mac, 'running', 'Verificando Modo Teste...');
                while (!cancelarLote) {
                    try {
                        const rm = await garantirRemocaoDeTesteErp(mac, false);
                        if (rm.estavaEmTeste && !rm.removido) {
                            throw new Error(rm.detalhe || 'Falha ao retirar do Modo Teste');
                        }
                        const msg = rm.removido ? 'Retirado do Modo Teste' : 'Não estava em Modo Teste';
                        finalizarMacComSucesso(mac, [msg], [msg]);
                        break;
                    } catch (err) {
                        if (err?.isErpSessionExpired) {
                            atualizarChipMac(mac, 'queued', 'Pausado (sessão ERP)');
                            atualizarLinhaResultado(mac, 'queued', 'Pausado — aguardando relogin no ERP...');
                            const cont = await pausarPorSessaoErpExpirada();
                            if (!cont || cancelarLote) return;
                            continue;
                        }
                        marcarFalha(mac, err);
                        break;
                    }
                }
                proc++;
                setMonitorStatus(`Retirando do teste ${proc} de ${macList.length}...`);
                avancarProgresso(mac);
            });
            setStepState('pre', fail === 0 && !cancelarLote ? 'ok' : 'err');
        }
        // =====================================================================
        // CAMINHO RÁPIDO 2: SÓ ATIVAR MODO TESTE (SERIAL ANTI-LOCK PHP)
        // =====================================================================
        else if (soAtivarTeste) {
            setStepState('tst', 'active');
            let proc = 0;
            await runPool(macList, 1, async (mac) => {
                setMonitorCurrentMac(mac);
                atualizarChipMac(mac, 'running', 'Ativando Modo Teste...');
                atualizarLinhaResultado(mac, 'running', 'Ativando Modo Teste na bancada...');
                while (!cancelarLote) {
                    try {
                        const msgTeste = await ativarTerminalParaTesteNativoErp(mac);
                        finalizarMacComSucesso(mac, [msgTeste], ['Em Teste']);
                        break;
                    } catch (err) {
                        if (err?.isErpSessionExpired) {
                            atualizarChipMac(mac, 'queued', 'Pausado (sessão ERP)');
                            atualizarLinhaResultado(mac, 'queued', 'Pausado — aguardando relogin no ERP...');
                            const cont = await pausarPorSessaoErpExpirada();
                            if (!cont || cancelarLote) return;
                            continue;
                        }
                        marcarFalha(mac, err);
                        break;
                    }
                }
                proc++;
                setMonitorStatus(`Ativando teste ${proc} de ${macList.length}...`);
                avancarProgresso(mac);
            });
            setStepState('tst', fail === 0 && !cancelarLote ? 'ok' : 'err');
        }
        // =====================================================================
        // FLUXO 2-FASES: FASE 1 ERP (3x PARALELO) -> FASE 2 PAYBLU (AGRUPADO) -> FASE 3 TESTE (3x)
        // =====================================================================
        else {
            const aprovadosFase1 = [];
            let procFase1 = 0;
            if (fazerPreRmTeste) setStepState('pre', 'active');
            setStepState('erp', 'active');

            // Escritas/mutações ERP rodam em concorrência 1 (com 150ms de espaçamento); leituras puras em 2
            const concFase1 = (precisaSalvarErp || fazerPreRmTeste) ? 1 : 2;
            await runPool(macList, concFase1, async (mac) => {
                setMonitorCurrentMac(mac);
                atualizarChipMac(mac, 'running', 'ERP...');
                atualizarLinhaResultado(mac, 'running', precisaSalvarErp ? 'Atualizando Operador/Plano no ERP...' : 'Consultando terminal no ERP...');

                while (!cancelarLote) {
                    try {
                        const resumoLog = [];
                        const resumoHumano = [];

                        if (fazerPreRmTeste) {
                            const rm = await garantirRemocaoDeTesteErp(mac, false);
                            if (rm.estavaEmTeste && rm.removido) {
                                log(`   ↳ 🧹 ${mac}: ${rm.detalhe}`, '#f59e0b');
                                resumoLog.push('Removido do Teste');
                            } else if (rm.estavaEmTeste && !rm.removido) {
                                log(`   ↳ ⚠️ ${mac}: Em teste, remoção falhou (${rm.detalhe})`, '#f59e0b');
                            }
                        }

                        const infoErp = await executarEtapaErp(mac, operadorTermo, planoTermo, clienteIdInput, precisaSalvarErp, autoUnlock, destinoPreResolvido);
                        if (infoErp.alterouErp) {
                            resumoLog.push(`ERP: ${infoErp.operadorNome} (#${infoErp.oidFinal}) | ${infoErp.planoNome}`);
                            resumoHumano.push(`Movido p/ #${infoErp.oidFinal} ${infoErp.operadorNome}`);
                        } else if (modoAtivo === 'erp') {
                            resumoHumano.push(`Mantido em #${infoErp.oidFinal} ${infoErp.operadorNome}`);
                        }
                        log(`   ↳ ${mac} | Op #${infoErp.oidFinal} (${infoErp.operadorNome}) | Nº: ${infoErp.numeroPayBlu} | CID: ${infoErp.cidFinal}`, '#38bdf8');

                        if (!precisaPayBlu && !fazerTeste) {
                            finalizarMacComSucesso(mac, resumoLog, resumoHumano);
                        } else {
                            atualizarLinhaResultado(mac, 'running', precisaPayBlu ? 'ERP OK · Aguardando PayBlu...' : 'ERP OK · Aguardando Bancada...');
                            aprovadosFase1.push({ mac, infoErp, resumoLog, resumoHumano });
                        }
                        break;
                    } catch (err) {
                        if (err?.isErpSessionExpired) {
                            atualizarChipMac(mac, 'queued', 'Pausado (sessão ERP)');
                            atualizarLinhaResultado(mac, 'queued', 'Pausado — aguardando relogin no ERP...');
                            const cont = await pausarPorSessaoErpExpirada();
                            if (!cont || cancelarLote) return;
                            atualizarChipMac(mac, 'running', 'ERP...');
                            atualizarLinhaResultado(mac, 'running', 'Retomando ERP...');
                            continue;
                        }
                        marcarFalha(mac, err);
                        // Compensa passos pulados das fases seguintes na barra de progresso
                        for (let s = 1; s < totalFases; s++) passosConcluidos++;
                        break;
                    }
                }
                procFase1++;
                setMonitorStatus(`Fase ERP: ${procFase1} de ${macList.length}...`);
                avancarProgresso(mac);
            });

            if (fazerPreRmTeste) setStepState('pre', 'ok');
            setStepState('erp', aprovadosFase1.length > 0 || fail === 0 ? 'ok' : 'err');

            // FASE 2: PAYBLU SERIAL AGRUPADA POR OPERADOR + CID
            const aprovadosFase2 = [];
            if (precisaPayBlu && aprovadosFase1.length > 0 && !cancelarLote) {
                setStepState('pb', 'active');
                const grupos = new Map();
                for (const item of aprovadosFase1) {
                    const chaveGrupo = `${item.infoErp.oidFinal}_${item.infoErp.cidFinal}`;
                    if (!grupos.has(chaveGrupo)) grupos.set(chaveGrupo, []);
                    grupos.get(chaveGrupo).push(item);
                }

                let procPb = 0;
                for (const [chaveGrupo, itensGrupo] of grupos.entries()) {
                    if (cancelarLote) break;
                    const primeiro = itensGrupo[0];
                    const temPayBluNoGrupo = itensGrupo.some(it => it.infoErp.sistema.toLowerCase().includes('payblu'));

                    let cidAtivoGrupo = primeiro.infoErp.cidFinal;
                    if (temPayBluNoGrupo) {
                        log(`🔄 Grupo PayBlu Op #${primeiro.infoErp.oidFinal} / CID ${cidAtivoGrupo} (${itensGrupo.length} terminal(is))...`, '#38bdf8');
                        cidAtivoGrupo = await garantirContextoPayBlu(primeiro.infoErp.oidFinal, cidAtivoGrupo);

                        if (fazerUser && !operacoesComUsuarioGarantido.has(chaveGrupo)) {
                            try {
                                const msgUser = await garantirUsuarioESaldoPayBlu(
                                    inputEmail.value.trim(),
                                    inputNome.value.trim(),
                                    inputSaldo.value.trim() || '5,00',
                                    cidAtivoGrupo
                                );
                                operacoesComUsuarioGarantido.add(chaveGrupo);
                                log(`   ↳ 👤 ${msgUser} (aplicado 1x p/ todo o grupo)`, '#10b981');
                            } catch (uErr) {
                                log(`   ↳ ⚠️ Aviso User PayBlu: ${uErr.message}`, '#f59e0b');
                            }
                        }
                    }

                    for (const item of itensGrupo) {
                        if (cancelarLote) break;
                        const { mac, infoErp, resumoLog, resumoHumano } = item;
                        setMonitorCurrentMac(mac);
                        atualizarChipMac(mac, 'running', 'PayBlu...');
                        atualizarLinhaResultado(mac, 'running', 'Configurando PayBlu...');

                        try {
                            if (infoErp.sistema.toLowerCase().includes('payblu')) {
                                if (fazerOnlyPl || fazerPulso) {
                                    const achado = await buscarTidRealNoPayBlu(mac, infoErp.numeroPayBlu, infoErp.oidFinal, cidAtivoGrupo);
                                    if (!achado || !achado.tid) {
                                        throw new Error(`TID interno não localizado no PayBlu para ${mac} (Op #${infoErp.oidFinal}).`);
                                    }
                                    const oidTerm = achado.oidEncontrado || infoErp.oidFinal;
                                    const cidTerm = achado.cidTerminal || cidAtivoGrupo;
                                    if (oidTerm !== oidAtivoPayBlu || cidTerm !== cidAtivoPayBlu) {
                                        await garantirContextoPayBlu(oidTerm, cidTerm);
                                    }
                                    await editarTerminalPayBlu(achado.tid, {
                                        ativarPl: fazerOnlyPl,
                                        configurarPulso: fazerPulso,
                                        pulsoConfig
                                    });
                                    const tags = [];
                                    if (fazerOnlyPl) tags.push('PL=ON');
                                    if (fazerPulso) tags.push(`Pulso(${pulsoConfig.valor}/${pulsoConfig.pulso}p)`);
                                    resumoLog.push(`TID ${achado.tid}: ${tags.join(' + ')}`);
                                }
                                resumoHumano.push('PayBlu OK');
                            } else {
                                resumoLog.push(`PayBlu ignorado (${infoErp.sistema})`);
                                resumoHumano.push(`PayBlu ignorado (${infoErp.sistema})`);
                            }

                            if (!fazerTeste) {
                                finalizarMacComSucesso(mac, resumoLog, resumoHumano);
                            } else {
                                atualizarLinhaResultado(mac, 'running', 'PayBlu OK · Aguardando Bancada...');
                                aprovadosFase2.push(item);
                            }
                        } catch (err) {
                            marcarFalha(mac, err);
                            if (fazerTeste) passosConcluidos++;
                        }

                        procPb++;
                        setMonitorStatus(`Fase PayBlu: ${procPb} de ${aprovadosFase1.length}...`);
                        avancarProgresso(mac);
                    }
                }
                setStepState('pb', 'ok');
            } else {
                aprovadosFase2.push(...aprovadosFase1);
            }

            // FASE 3: ATIVAR MODO TESTE NA BANCADA (SERIAL ANTI-LOCK PHP)
            if (fazerTeste && aprovadosFase2.length > 0 && !cancelarLote) {
                setStepState('tst', 'active');
                let procTst = 0;
                await runPool(aprovadosFase2, 1, async (item) => {
                    const { mac, resumoLog, resumoHumano } = item;
                    setMonitorCurrentMac(mac);
                    atualizarChipMac(mac, 'running', 'Ativando Teste...');
                    atualizarLinhaResultado(mac, 'running', 'Ativando Modo Teste na bancada...');
                    while (!cancelarLote) {
                        try {
                            const msgTeste = await ativarTerminalParaTesteNativoErp(mac);
                            resumoLog.push(msgTeste);
                            resumoHumano.push('Em Teste');
                            finalizarMacComSucesso(mac, resumoLog, resumoHumano);
                            break;
                        } catch (tErr) {
                            if (tErr?.isErpSessionExpired) {
                                atualizarChipMac(mac, 'queued', 'Pausado (sessão ERP)');
                                atualizarLinhaResultado(mac, 'queued', 'Pausado — aguardando relogin no ERP...');
                                const cont = await pausarPorSessaoErpExpirada();
                                if (!cont || cancelarLote) return;
                                continue;
                            }
                            log(`   ↳ ❌ Erro Modo Teste (${mac}): ${tErr.message}`, '#ef4444');
                            resumoLog.push(`❌ Teste: ${tErr.message}`);
                            resumoHumano.push(`Erro Teste: ${tErr.message}`);
                            marcarFalha(mac, tErr);
                            break;
                        }
                    }
                    procTst++;
                    setMonitorStatus(`Ativando Bancada: ${procTst} de ${aprovadosFase2.length}...`);
                    avancarProgresso(mac);
                });
                setStepState('tst', 'ok');
            }
        }

        ocultarPausaSessaoErp();
        atualizarFaixaFalhas(macsFalhosUltimoLote.length);
        setMonitorStatus(
            cancelarLote ? 'Interrompido' : (fail === 0 ? 'Lote concluído!' : 'Finalizado com falhas'),
            cancelarLote ? 'warn' : (fail === 0 ? 'ok' : (ok > 0 ? 'warn' : 'err'))
        );

        log(`🏁 Finalizado! Sucessos: ${ok} | Falhas: ${fail}`, ok > 0 && fail === 0 ? '#10b981' : '#f59e0b');
        atualizarMiniDock(ok + fail, macList.length, `${ok} OK · ${fail} falha(s)`, false);

        if (ok > 0 && fail === 0 && !cancelarLote) {
            tocarSom('success');
            dispararConfete();
            mostrarToast(`100% concluído! ${ok} equipamento(s) pronto(s).`);
        } else {
            tocarSom('error');
            mostrarToast(`Lote finalizado: ${ok} OK · ${fail} falha(s)`);
        }

        executandoLote = false;
        btnExecute.disabled = false;
        btnStop.style.display = 'none';
        atualizarEstadoExecucaoUI(false);
    });

    carregarEstadoModal();
    atualizarContadorMacs(false);
})();
