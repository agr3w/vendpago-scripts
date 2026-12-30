// ==UserScript==
// @name         VendPago - Cadastro de PayBlu em Lote
// @namespace    https://erpvending.com.br/
// @version      2.3
// @description  Cadastro de PayBlu em Lote v2.3: Integrado ao Guardião de Sessão (auto-relogin silencioso, CSRF sincronizado e verificação sequencial protegida), detecção de já cadastrados, Smart Paste Excel e Sequência.
// @author       Produção VendPago
// @match        https://www.erpvending.com.br/henger/*
// @match        https://erpvending.com.br/henger/*
// @match        https://agr3w.github.io/vendpago-scripts/*
// @updateURL    https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-cadastro-payblu.user.js
// @downloadURL  https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-cadastro-payblu.user.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    (function registerVpInstalled() {
        try {
            const w = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            w.__VP_INSTALLED__ = w.__VP_INSTALLED__ || {};
            w.__VP_INSTALLED__['cadastro-payblu'] = { id: 'cadastro-payblu', name: 'VendPago - Cadastro de PayBlu em Lote', version: '2.3' };
            try { w.dispatchEvent(new w.CustomEvent('vp-script-registered', { detail: { id: 'cadastro-payblu', version: '2.3' } })); } catch (_) {}
        } catch (_) {}
    })();
    if (window.location.hostname === 'agr3w.github.io') return;

    if (document.getElementById('vp-cadastro-payblu-host')) return;

    const ORIGIN = window.location.origin;
    const ADD_TERMINAL_URL = `${ORIGIN}/henger/add-terminal-payblu`;
    const STORAGE_KEY = 'vp_cadastro_payblu_v20';
    const FETCH_TIMEOUT_MS = 15000;
    const sharedParser = new DOMParser();

    // =========================================================================
    // ÍCONES VETORIAIS (LUCIDE SVG INLINE)
    // =========================================================================
    const ICONS = {
        box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
        zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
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
        cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
        arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
        arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
        extLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
        search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'
    };

    function svgIcon(name, size = 14, cls = '') {
        return `<svg class="vp-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
    }

    // =========================================================================
    // MOTOR DE ÁUDIO SINTETIZADO & CONFETE NATIVO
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
                nota(980, agora, 0.065, 0.042, 'sine');
            } else if (tipo === 'dup') {
                nota(310, agora, 0.11, 0.06, 'triangle');
                nota(230, agora + 0.11, 0.14, 0.055, 'triangle');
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

    function dispararConfete() {
        try {
            if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
            const cv = document.createElement('canvas');
            cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1000040;';
            cv.width = window.innerWidth;
            cv.height = window.innerHeight;
            document.body.appendChild(cv);
            const ctx = cv.getContext('2d');
            const cores = ['#00519c', '#0056b5', '#1483c1', '#16a34a', '#38bdf8', '#f59e0b'];
            const ps = Array.from({ length: 64 }, () => {
                const ang = (-Math.PI / 2) + (Math.random() - 0.5) * 1.25;
                const spd = 7 + Math.random() * 10;
                return {
                    x: cv.width * 0.5, y: cv.height * 0.72,
                    vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                    w: 6 + Math.random() * 5, h: 4 + Math.random() * 4,
                    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.24,
                    cor: cores[(Math.random() * cores.length) | 0], alpha: 1
                };
            });
            let frame = 0;
            const step = () => {
                ctx.clearRect(0, 0, cv.width, cv.height);
                let vivos = 0;
                for (const p of ps) {
                    p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.vx *= 0.99; p.rot += p.vr;
                    if (frame > 52) p.alpha = Math.max(0, p.alpha - 0.03);
                    if (p.alpha > 0 && p.y < cv.height + 20) {
                        vivos++;
                        ctx.save(); ctx.globalAlpha = p.alpha; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
                        ctx.fillStyle = p.cor; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
                    }
                }
                if (vivos > 0 && ++frame < 125) requestAnimationFrame(step);
                else cv.remove();
            };
            requestAnimationFrame(step);
        } catch (_) {}
    }

    // =========================================================================
    // ESTILO MÍNIMO DO BOTÃO NATIVO NO CABEÇALHO DO ERP
    // =========================================================================
    const pageStyle = document.createElement('style');
    pageStyle.textContent = `
        #btn-lote-payblu-producao {
            background: linear-gradient(135deg, #003366 0%, #0056b5 100%) !important;
            color: #ffffff !important;
            border: 1px solid #003b72 !important;
            font-weight: 700 !important;
            display: inline-flex !important;
            align-items: center !important;
            gap: 7px !important;
            cursor: pointer !important;
            transition: transform 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease !important;
        }
        #btn-lote-payblu-producao:hover {
            filter: brightness(1.08);
            transform: translateY(-1px);
            box-shadow: 0 6px 16px rgba(0, 81, 156, 0.28);
            color: #ffffff !important;
        }
    `;
    document.head.appendChild(pageStyle);

    // =========================================================================
    // SHADOW DOM HOST & DESIGN SYSTEM VENDPAGO v2.1 (ULTRA-MINIMALISTA)
    // =========================================================================
    const host = document.createElement('div');
    host.id = 'vp-cadastro-payblu-host';
    host.style.cssText = 'position:fixed; z-index:999990; pointer-events:none; inset:0;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
        :host {
            --vp-navy: #003366;
            --vp-blue: #00519c;
            --vp-blue-mid: #0056b5;
            --vp-blue-soft: #eef6fc;
            --vp-bg: rgba(244, 247, 249, 0.96);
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
            --vp-warn-border: #fcd34d;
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
            0% { opacity: 0; transform: scale(0.95) translateY(-4px); }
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
        @keyframes vpSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .vp-spin { animation: vpSpin 1.1s linear infinite; }

        /* BOTÃO FLUTUANTE FALLBACK (CANTO INFERIOR ESQUERDO) */
        #vp-fallback-btn {
            pointer-events: auto; display: none; position: fixed; bottom: 18px; left: 18px;
            background: linear-gradient(135deg, #003366 0%, #0056b5 100%);
            color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 12px; padding: 10px 15px; font-size: 13px; font-weight: 700;
            cursor: pointer; box-shadow: 0 8px 24px rgba(0, 51, 102, 0.30);
            align-items: center; gap: 8px; font-family: inherit;
            transition: transform 0.16s ease, box-shadow 0.16s ease;
        }
        #vp-fallback-btn.visible { display: inline-flex; }
        #vp-fallback-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0, 81, 156, 0.40); }
        #vp-fallback-btn kbd {
            background: rgba(255, 255, 255, 0.18); color: #fff; padding: 2px 6px;
            border-radius: 5px; font-size: 10px; font-weight: 700;
            border: 1px solid rgba(255, 255, 255, 0.3); font-family: inherit;
        }

        /* OVERLAY & MODAL SHELL */
        #vp-modal-overlay {
            pointer-events: auto; display: none; position: fixed; inset: 0;
            background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(5px);
            align-items: center; justify-content: center; padding: 14px;
        }
        #vp-modal-overlay.open { display: flex; animation: vpFadeOverlay 0.16s ease forwards; }

        #vp-modal-card {
            background: var(--vp-bg); backdrop-filter: blur(14px); color: var(--vp-text);
            width: 92vw; max-width: 1040px; height: 84vh; max-height: 700px;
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

        /* 1. HEADER ULTRA-LIMPO */
        .vp-topbar {
            display: flex; align-items: center; justify-content: space-between; gap: 12px;
            padding: 11px 20px; background: var(--vp-surface);
            border-bottom: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .vp-brand-icon {
            width: 32px; height: 32px; border-radius: 9px;
            background: linear-gradient(135deg, #003366, #0056b5); color: #ffffff;
            display: flex; align-items: center; justify-content: center; flex-shrink: 0;
            box-shadow: 0 4px 10px rgba(0, 81, 156, 0.24);
        }
        .vp-brand h3 {
            margin: 0; font-size: 15.5px; font-weight: 800; color: var(--vp-navy);
            letter-spacing: -0.3px; display: flex; align-items: center; gap: 8px; white-space: nowrap;
        }
        .vp-badge {
            background: #e0f2fe; color: var(--vp-blue); border: 1px solid #bae6fd;
            font-size: 10.5px; padding: 2px 8px; border-radius: 99px; font-weight: 800;
        }

        .vp-topbar-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

        #vp-sync-pill {
            display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border-strong); border-radius: 99px;
            font-size: 11.5px; font-weight: 700; color: var(--vp-text-2); cursor: pointer;
            font-family: inherit; transition: all 0.15s ease;
        }
        #vp-sync-pill:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-navy); }
        #vp-sync-pill.err { background: #fef2f2; border-color: #fca5a5; color: #b91c1c; }
        .vp-sync-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; transition: background 0.2s; }
        .vp-sync-dot.ok { background: #16a34a; box-shadow: 0 0 6px rgba(22, 163, 74, 0.5); }
        .vp-sync-dot.loading { background: #0056b5; animation: vpPulseRing 1.2s infinite; }
        .vp-sync-dot.err { background: #dc2626; box-shadow: 0 0 6px rgba(220, 38, 38, 0.5); }

        .vp-opts-wrap { position: relative; }
        .vp-icon-btn {
            background: var(--vp-surface); color: var(--vp-text-2); border: 1px solid var(--vp-border-strong);
            border-radius: 9px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit;
            transition: background 0.14s, border-color 0.14s, color 0.14s, transform 0.12s;
        }
        .vp-icon-btn:hover { background: var(--vp-blue-soft); color: var(--vp-blue); border-color: #93c5fd; }
        .vp-icon-btn:active { transform: scale(0.97); }
        .vp-icon-btn.active { background: #e0f2fe; color: var(--vp-blue); border-color: #38bdf8; }
        .vp-icon-btn.vp-close-btn:hover { background: #fef2f2; color: var(--vp-err); border-color: #fca5a5; }
        .vp-icon-btn.icon-only { width: 32px; height: 32px; padding: 0; }
        .vp-icon-btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

        #vp-opts-menu {
            display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 60;
            width: 236px; background: var(--vp-surface); border: 1px solid var(--vp-border-strong);
            border-radius: 12px; padding: 6px;
            box-shadow: 0 16px 36px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.06);
            transform-origin: top right;
        }
        #vp-opts-menu.open { display: flex; flex-direction: column; gap: 2px; animation: vpPopIn 0.16s ease-out; }
        .vp-menu-item {
            width: 100%; background: transparent; border: none; border-radius: 8px;
            padding: 8px 10px; font-size: 12.5px; font-weight: 600; color: var(--vp-text);
            cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px;
            text-align: left; font-family: inherit; transition: background 0.12s, color 0.12s;
        }
        .vp-menu-item:hover:not(:disabled) { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-menu-item:disabled { opacity: 0.45; cursor: not-allowed; }
        .vp-menu-left { display: inline-flex; align-items: center; gap: 8px; }
        .vp-menu-sep { height: 1px; background: #e2e8f0; margin: 4px 6px; }
        .vp-menu-pill {
            font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px;
            background: #e2e8f0; color: #475569;
        }
        .vp-menu-pill.on { background: #dcfce7; color: #15803d; }

        /* WORKSPACE 2 COLUNAS */
        .vp-workspace {
            display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 18px;
            padding: 18px 20px; flex: 1; min-height: 0; overflow: hidden;
        }
        @media (max-width: 880px) {
            .vp-workspace { grid-template-columns: 1fr; overflow-y: auto; }
        }

        .vp-panel {
            background: var(--vp-surface); border: 1px solid var(--vp-border);
            border-radius: 14px; padding: 16px 18px;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
            display: flex; flex-direction: column; min-height: 0; overflow: hidden;
        }
        .vp-panel-scroll { flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px; }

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

        /* 2. COLUNA ESQUERDA — ALINHAMENTO RIGOROSO */
        #vp-seq-bar {
            display: none; align-items: center; gap: 8px; padding: 8px 10px; margin-bottom: 10px;
            background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; flex-shrink: 0;
            animation: vpPopIn 0.14s ease-out;
        }
        #vp-seq-bar.open { display: flex; }
        #vp-seq-bar label { font-size: 12px; font-weight: 700; color: var(--vp-navy); white-space: nowrap; }
        #vp-seq-start {
            height: 32px !important; font-size: 12.5px !important; padding: 4px 10px !important;
            font-family: 'Consolas', monospace; font-weight: 700; flex: 1; min-width: 90px;
        }
        #vp-seq-apply {
            background: var(--vp-blue-mid); color: #fff; border: none; border-radius: 8px;
            height: 32px; padding: 0 12px; font-size: 12px; font-weight: 700; cursor: pointer;
            font-family: inherit; white-space: nowrap;
        }
        #vp-seq-apply:hover { background: var(--vp-blue); }

        .vp-pair-grid {
            display: grid; grid-template-columns: 1.08fr 0.92fr; gap: 12px;
            flex: 1; min-height: 0;
        }
        .vp-subcol { display: flex; flex-direction: column; gap: 6px; min-height: 0; }
        .vp-subcol-head {
            height: 28px; display: flex; align-items: center; justify-content: space-between;
            white-space: nowrap; gap: 6px; flex-shrink: 0;
        }
        .vp-subcol-left { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
        .vp-subcol-lbl { font-size: 12.5px; font-weight: 700; color: var(--vp-text-2); }

        .vp-pill-cnt {
            font-size: 11px; font-weight: 800; padding: 1px 7px; border-radius: 99px;
            background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0;
            min-width: 22px; text-align: center;
        }
        .vp-pill-cnt.ok { background: var(--vp-ok-bg); color: #166534; border-color: var(--vp-ok-border); }
        .vp-pill-cnt.warn { background: var(--vp-warn-bg); color: #92400e; border-color: var(--vp-warn-border); }
        .vp-pill-cnt.err { background: var(--vp-err-bg); color: #991b1b; border-color: var(--vp-err-border); }

        .vp-link-btn {
            background: none; border: none; color: var(--vp-muted); font-size: 11.5px;
            font-weight: 600; cursor: pointer; padding: 2px 4px; font-family: inherit;
        }
        .vp-link-btn:hover { color: var(--vp-err); text-decoration: underline; }
        .vp-link-btn:disabled { opacity: 0.45; cursor: not-allowed; text-decoration: none; }

        .vp-seq-trigger {
            background: var(--vp-blue-soft); color: var(--vp-blue); border: 1px solid #bae6fd;
            border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
            transition: all 0.14s ease;
        }
        .vp-seq-trigger:hover:not(:disabled) { background: var(--vp-blue-mid); color: #ffffff; border-color: var(--vp-blue-mid); }
        .vp-seq-trigger:disabled { opacity: 0.45; cursor: not-allowed; }

        .vp-code-area {
            width: 100%; flex: 1; min-height: 180px; resize: none;
            font-family: 'Consolas', 'Cascadia Code', monospace; font-size: 13px; line-height: 1.55;
            background: var(--vp-surface-alt); border: 1.5px solid var(--vp-border-strong);
            border-radius: 10px; padding: 11px 12px; color: var(--vp-text); outline: none;
            transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
        }
        .vp-code-area:focus { background: var(--vp-surface); border-color: var(--vp-blue-mid); box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.13); }
        .vp-code-area[readonly] { background: #f1f5f9; color: #475569; border-color: #dbe4ee; cursor: default; }
        #vp-txt-macs { text-transform: uppercase; }

        /* FAIXA DE ALERTA CONDICIONAL (OCULTA QUANDO VAZIO OU TUDO OK) */
        #vp-pair-alert {
            display: none; margin-top: 10px; padding: 8px 11px; border-radius: 9px;
            font-size: 12px; font-weight: 600; align-items: center; justify-content: space-between;
            gap: 10px; flex-shrink: 0; flex-wrap: wrap;
        }
        #vp-pair-alert.visible { display: flex; }
        #vp-pair-alert.warn { background: #fffbeb; border: 1px solid var(--vp-warn-border); color: var(--vp-warn); }
        #vp-pair-alert.err { background: #fef2f2; border: 1px solid var(--vp-err-border); color: #b91c1c; }
        .vp-pair-msg { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
        #vp-btn-dedup {
            display: none; background: #ffffff; color: #92400e; border: 1px solid #f59e0b;
            border-radius: 7px; padding: 3px 9px; font-size: 11px; font-weight: 700;
            cursor: pointer; font-family: inherit; white-space: nowrap;
        }
        #vp-btn-dedup:hover { background: #fef3c7; }
        #vp-btn-dedup.show { display: inline-flex; }

        /* 3. COLUNA DIREITA — CONFIGURAÇÃO ULTRA-LIMPA */
        .vp-right-view { display: none; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
        .vp-right-view.active { display: flex; animation: vpSlideViewIn 200ms ease-out; }

        #vp-btn-view-last {
            display: none; align-items: center; gap: 5px;
            background: var(--vp-blue-soft); color: var(--vp-blue);
            border: 1px solid #bae6fd; border-radius: 99px;
            padding: 4px 11px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; font-family: inherit; transition: all 0.14s ease;
        }
        #vp-btn-view-last:hover { background: var(--vp-blue-mid); color: #ffffff; border-color: var(--vp-blue-mid); }

        .vp-form-stack { display: flex; flex-direction: column; gap: 16px; }

        /* SELETOR PRINCIPAL PULSO vs MDB */
        .vp-mode-pair {
            display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
        }
        .vp-mode-btn {
            height: 46px; background: var(--vp-surface-alt); color: var(--vp-text-2);
            border: 1.5px solid var(--vp-border-strong); border-radius: 11px;
            font-size: 13.5px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center; gap: 8px;
            font-family: inherit; transition: all 0.15s ease;
        }
        .vp-mode-btn:hover { background: var(--vp-surface); border-color: #93c5fd; color: var(--vp-navy); }
        .vp-mode-btn:active { transform: scale(0.985); }
        .vp-mode-btn.active {
            background: var(--vp-blue-soft); color: var(--vp-navy);
            border: 2px solid var(--vp-blue-mid); font-weight: 800;
            box-shadow: 0 3px 10px rgba(0, 86, 181, 0.12);
        }
        .vp-mode-btn.active .vp-ico { color: var(--vp-blue-mid); }

        /* APENAS 2 CAMPOS VISÍVEIS: CATEGORIA + VERSÃO */
        .vp-main-row { display: grid; grid-template-columns: 1.35fr 0.65fr; gap: 12px; }
        .vp-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vp-field { display: flex; flex-direction: column; gap: 5px; }
        .vp-lbl {
            display: flex; align-items: center; justify-content: space-between;
            font-size: 12px; font-weight: 700; color: var(--vp-text-2);
        }
        input[type="text"], input[type="number"], select {
            width: 100%; height: 40px; background: var(--vp-surface);
            border: 1.5px solid var(--vp-border-strong); border-radius: var(--vp-radius-input);
            color: var(--vp-text); padding: 7px 12px; font-size: 13.5px; font-family: inherit;
            outline: none; transition: border-color 0.15s, box-shadow 0.15s;
        }
        input[type="text"]:focus, input[type="number"]:focus, select:focus {
            border-color: var(--vp-blue-mid); box-shadow: 0 0 0 3px rgba(0, 86, 181, 0.13);
        }

        .vp-compact-inputs input[type="text"],
        .vp-compact-inputs input[type="number"],
        .vp-compact-inputs select { height: 36px; font-size: 12.5px; padding: 5px 10px; }

        /* AUTOCOMPLETE OPERADOR */
        .vp-op-wrap { position: relative; }
        .vp-op-status { margin-top: 2px; font-size: 11.5px; font-weight: 600; min-height: 16px; }
        .vp-op-status.ok { color: var(--vp-ok); }
        .vp-op-status.warn { color: var(--vp-warn); }
        .vp-op-status.info { color: var(--vp-muted); }

        #vp-op-suggestions {
            display: none; position: absolute; left: 0; right: 0; top: 58px; z-index: 50;
            background: var(--vp-surface); border: 1.5px solid var(--vp-blue-mid); border-radius: 10px;
            box-shadow: 0 14px 28px rgba(0, 51, 102, 0.18); max-height: 170px; overflow-y: auto;
        }
        .vp-op-item {
            padding: 8px 11px; font-size: 12px; color: #1e293b; cursor: pointer;
            display: flex; justify-content: space-between; align-items: center; gap: 8px;
            border-bottom: 1px solid #f1f5f9;
        }
        .vp-op-item:last-child { border-bottom: none; }
        .vp-op-item:hover { background: var(--vp-blue-soft); color: var(--vp-navy); }
        .vp-op-item-id { font-family: 'Consolas', monospace; font-size: 11px; color: var(--vp-blue-mid); font-weight: 700; flex-shrink: 0; }

        /* ACORDEÃO ÚNICO E LEVE: AVANÇADO */
        .vp-adv-box {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 11px; overflow: hidden; transition: border-color 0.15s;
        }
        .vp-adv-box:hover { border-color: #93c5fd; }
        .vp-adv-head {
            width: 100%; background: transparent; border: none; padding: 11px 14px;
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
            cursor: pointer; text-align: left; font-family: inherit;
        }
        .vp-adv-summary {
            font-size: 12px; color: var(--vp-text-2); line-height: 1.45; font-weight: 600;
            min-width: 0;
        }
        .vp-adv-summary-sub {
            display: block; font-size: 11.5px; color: var(--vp-muted); font-weight: 500;
            margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .vp-adv-right { display: inline-flex; align-items: center; gap: 7px; flex-shrink: 0; }
        #vp-custom-badge {
            display: none; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 99px;
            background: var(--vp-warn-bg); color: var(--vp-warn); border: 1px solid var(--vp-warn-border);
        }
        #vp-custom-badge.show { display: inline-flex; }
        .vp-adv-toggle-lbl { font-size: 12px; font-weight: 700; color: var(--vp-blue-mid); white-space: nowrap; }

        .vp-adv-body {
            display: none; padding: 12px 14px 14px; border-top: 1px solid var(--vp-border);
            background: var(--vp-surface); flex-direction: column; gap: 11px;
        }
        .vp-adv-box.open .vp-adv-body { display: flex; }
        .vp-adv-sep { height: 1px; background: #e2e8f0; margin: 2px 0; }

        /* PAINEL DE ACOMPANHAMENTO (INTACTO) */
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

        .vp-mon-hero {
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            border-radius: 12px; padding: 12px 14px; margin-bottom: 11px;
            display: flex; flex-direction: column; gap: 8px; flex-shrink: 0;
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
        .vp-cnt-pill.warn { background: var(--vp-warn-bg); color: var(--vp-warn); border: 1px solid var(--vp-warn-border); }
        .vp-cnt-pill.err { background: var(--vp-err-bg); color: var(--vp-err); border: 1px solid var(--vp-err-border); }

        .vp-progress-wrap { height: 6px; width: 100%; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
        .vp-progress-bar {
            height: 100%; width: 0%; border-radius: 99px; transition: width 0.22s ease;
            background: linear-gradient(90deg, #0056b5, #38bdf8, #16a34a);
            background-size: 200% 100%;
        }
        .vp-progress-bar.running { animation: vpShimmer 1.8s linear infinite; }

        #vp-mon-current {
            display: none; font-family: 'Consolas', monospace; font-size: 11.5px;
            color: var(--vp-blue); font-weight: 700;
        }
        #vp-mon-current.show { display: block; }

        #vp-summary-view { flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px; }
        #vp-result-list { display: flex; flex-direction: column; gap: 7px; }
        .vp-res-row {
            display: flex; align-items: flex-start; gap: 10px;
            padding: 9px 12px; border-radius: 10px; border: 1px solid #e2e8f0;
            background: var(--vp-surface-alt); transition: background 0.14s, border-color 0.14s;
        }
        .vp-res-row.running { background: #eff6ff; border-color: #93c5fd; }
        .vp-res-row.ok { background: #f0fdf4; border-color: #bbf7d0; }
        .vp-res-row.exists { background: #fffbeb; border-color: #fde68a; border-left: 3px solid #d97706; }
        .vp-res-row.err { background: #fef2f2; border-color: #fecaca; }

        .vp-res-icon {
            width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; margin-top: 1px;
            display: flex; align-items: center; justify-content: center;
            background: #e2e8f0; color: #64748b; font-size: 11px; font-weight: 800;
        }
        .vp-res-row.running .vp-res-icon { background: var(--vp-blue-mid); color: #ffffff; animation: vpPulseRing 1.2s infinite; }
        .vp-res-row.ok .vp-res-icon { background: #16a34a; color: #ffffff; }
        .vp-res-row.exists .vp-res-icon { background: #d97706; color: #ffffff; }
        .vp-res-row.err .vp-res-icon { background: var(--vp-err); color: #ffffff; }

        .vp-res-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .vp-res-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .vp-res-top-right { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }
        .vp-res-pair { font-family: 'Consolas', monospace; font-weight: 800; color: var(--vp-navy); font-size: 12px; }
        .vp-res-badge {
            font-size: 10.5px; font-weight: 800; padding: 1px 8px; border-radius: 99px;
            background: #e2e8f0; color: #475569; white-space: nowrap;
        }
        .vp-res-row.running .vp-res-badge { background: #dbeafe; color: var(--vp-blue); }
        .vp-res-row.ok .vp-res-badge { background: var(--vp-ok-bg); color: var(--vp-ok); }
        .vp-res-row.exists .vp-res-badge { background: var(--vp-warn-bg); color: var(--vp-warn); }
        .vp-res-row.err .vp-res-badge { background: var(--vp-err-bg); color: var(--vp-err); }

        .vp-res-link {
            display: none; font-size: 11px; font-weight: 700; color: var(--vp-blue-mid);
            text-decoration: none; padding: 1px 6px; border-radius: 6px;
            background: rgba(255, 255, 255, 0.85); border: 1px solid #bae6fd;
            white-space: nowrap; transition: background 0.14s, color 0.14s;
        }
        .vp-res-link.show { display: inline-flex; align-items: center; gap: 3px; }
        .vp-res-link:hover { background: var(--vp-blue-mid); color: #ffffff; border-color: var(--vp-blue-mid); }

        .vp-res-msg { font-size: 12px; color: var(--vp-text-2); line-height: 1.38; word-break: break-word; }
        .vp-res-row.exists .vp-res-msg { color: #92400e; font-weight: 600; }
        .vp-res-row.err .vp-res-msg { color: #b91c1c; font-weight: 600; }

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
            display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
        }
        .vp-mini-btn:hover { background: #475569; color: #fff; }
        #vp-log-terminal {
            flex: 1; min-height: 0; padding: 10px 13px; overflow-y: auto; font-family: 'Consolas', monospace;
            font-size: 11.5px; color: #38bdf8; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
        }

        /* BARRAS CONTEXTUAIS NO MONITOR */
        #vp-pause-banner {
            display: none; align-items: center; justify-content: space-between; gap: 10px;
            margin-top: 10px; padding: 10px 13px; border-radius: 10px; flex-shrink: 0;
            background: #fffbeb; border: 1px solid #fcd34d; color: #92400e;
            font-size: 12px; font-weight: 700; flex-wrap: wrap;
        }
        #vp-pause-banner.show { display: flex; }
        .vp-pause-actions { display: flex; align-items: center; gap: 7px; }
        #vp-btn-open-login {
            background: #ffffff; color: #92400e; border: 1px solid #f59e0b;
            border-radius: 8px; padding: 5px 11px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-open-login:hover { background: #fef3c7; }
        #vp-btn-resume {
            background: var(--vp-blue-mid); color: #ffffff; border: 1px solid var(--vp-blue);
            border-radius: 8px; padding: 5px 12px; font-size: 11.5px; font-weight: 700;
            cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-resume:hover { background: #003d7a; }

        #vp-post-bar {
            display: none; align-items: center; justify-content: space-between; gap: 10px;
            margin-top: 10px; padding: 9px 12px; border-radius: 10px; flex-shrink: 0;
            background: var(--vp-surface-alt); border: 1px solid var(--vp-border);
            flex-wrap: wrap;
        }
        #vp-post-bar.show { display: flex; }
        #vp-post-bar.has-fail { background: #fef2f2; border-color: #fecaca; }
        #vp-post-bar.has-exists { background: #fffbeb; border-color: #fde68a; }
        #vp-btn-retry {
            display: none; background: #d97706; color: #ffffff; border: 1px solid #b45309;
            border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 700;
            cursor: pointer; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-retry.show { display: inline-flex; }
        #vp-btn-retry:hover { background: #b45309; }
        #vp-btn-remove-exists {
            display: none; background: #ffffff; color: #92400e; border: 1px solid #f59e0b;
            border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 700;
            cursor: pointer; align-items: center; gap: 5px; font-family: inherit;
        }
        #vp-btn-remove-exists.show { display: inline-flex; }
        #vp-btn-remove-exists:hover { background: #fef3c7; }
        #vp-btn-reload-erp {
            display: none; background: var(--vp-surface); color: var(--vp-blue);
            border: 1px solid #bae6fd; border-radius: 8px; padding: 6px 12px;
            font-size: 12px; font-weight: 700; cursor: pointer;
            align-items: center; gap: 5px; font-family: inherit; margin-left: auto;
        }
        #vp-btn-reload-erp.show { display: inline-flex; }
        #vp-btn-reload-erp:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); }

        /* 4. RODAPÉ LIMPO */
        .vp-footer {
            display: flex; align-items: center; justify-content: space-between; gap: 14px;
            padding: 12px 20px; background: var(--vp-surface);
            border-top: 1px solid var(--vp-border); flex-shrink: 0;
        }
        .vp-footer-left {
            display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;
        }
        .vp-readiness {
            font-size: 12.5px; color: var(--vp-muted); font-weight: 600; line-height: 1.35;
            min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .vp-readiness.ready { color: var(--vp-text-2); }
        .vp-readiness strong { color: var(--vp-navy); }
        .vp-readiness.warn { color: var(--vp-warn); }
        .vp-readiness.err { color: #b91c1c; font-weight: 700; }

        .vp-inline-btn {
            background: var(--vp-surface-alt); color: var(--vp-navy);
            border: 1px solid var(--vp-border-strong); border-radius: 7px;
            padding: 4px 10px; font-size: 11.5px; font-weight: 700; cursor: pointer;
            display: inline-flex; align-items: center; gap: 4px; font-family: inherit;
            white-space: nowrap; flex-shrink: 0;
        }
        .vp-inline-btn:hover { background: var(--vp-blue-soft); border-color: var(--vp-blue-mid); color: var(--vp-blue); }
        .vp-inline-btn.primary { background: #fef2f2; color: #b91c1c; border-color: #fca5a5; }
        .vp-inline-btn.primary:hover { background: #fee2e2; }

        .vp-footer-actions { display: flex; align-items: center; gap: 9px; flex-shrink: 0; }
        .vp-btn-run {
            background: linear-gradient(135deg, #00519c, #0056b5); color: #ffffff;
            border: none; padding: 9px 18px; border-radius: 10px; cursor: pointer;
            font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 7px;
            font-family: inherit; white-space: nowrap;
            box-shadow: 0 4px 14px rgba(0, 81, 156, 0.26);
            transition: transform 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
        }
        .vp-btn-run:hover:not(:disabled) { background: linear-gradient(135deg, #003d7a, #1483c1); transform: translateY(-1px); }
        .vp-btn-run:active:not(:disabled) { transform: scale(0.98); }
        .vp-btn-run:disabled { background: #94a3b8; color: #f8fafc; cursor: not-allowed; box-shadow: none; transform: none; }

        .vp-btn-stop {
            background: var(--vp-err); color: #ffffff; border: none; padding: 9px 14px; border-radius: 10px;
            cursor: pointer; font-size: 12.5px; font-weight: 700; display: none; align-items: center; gap: 6px;
            font-family: inherit; white-space: nowrap;
        }
        .vp-btn-stop:hover { background: #b91c1c; }

        /* TOAST DISCRETO */
        #vp-toast {
            position: absolute; bottom: 64px; left: 50%; transform: translateX(-50%) translateY(14px);
            background: var(--vp-navy); color: #ffffff; border: 1px solid #38bdf8;
            padding: 8px 16px; border-radius: 10px; font-size: 12px; font-weight: 600;
            box-shadow: 0 12px 28px rgba(0, 51, 102, 0.32); opacity: 0; pointer-events: none;
            transition: all 0.2s ease; z-index: 100; white-space: nowrap; max-width: 90%;
            overflow: hidden; text-overflow: ellipsis;
        }
        #vp-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        @media (max-height: 780px) {
            #vp-modal-card { height: 91vh; max-height: 680px; }
            .vp-topbar { padding: 9px 18px; }
            .vp-workspace { padding: 14px 18px; gap: 14px; }
            .vp-panel { padding: 13px 15px; }
            .vp-footer { padding: 10px 18px; }
        }
        @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
    `;
    shadow.appendChild(style);

    // =========================================================================
    // HTML DO MODAL v2.1
    // =========================================================================
    const container = document.createElement('div');
    container.innerHTML = `
        <button id="vp-fallback-btn" type="button">
            ${svgIcon('box', 15)} <span>Cadastro PayBlu</span> <kbd>Alt+P</kbd>
        </button>

        <div id="vp-modal-overlay">
            <div id="vp-modal-card">
                <!-- 1. HEADER ULTRA-LIMPO -->
                <div class="vp-topbar">
                    <div class="vp-brand">
                        <div class="vp-brand-icon">${svgIcon('box', 16)}</div>
                        <h3>Cadastro PayBlu <span class="vp-badge">v2.3</span></h3>
                    </div>

                    <div class="vp-topbar-right">
                        <button type="button" id="vp-sync-pill" title="Sincronizando com o ERP...">
                            <span class="vp-sync-dot" id="vp-sync-dot"></span>
                            <span id="vp-sync-text">ERP</span>
                        </button>

                        <div class="vp-opts-wrap">
                            <button type="button" class="vp-icon-btn icon-only" id="vp-btn-opts" aria-label="Opções" title="Opções" aria-haspopup="menu" aria-expanded="false">
                                ${svgIcon('settings', 15)}
                            </button>
                            <div id="vp-opts-menu" role="menu">
                                <button type="button" class="vp-menu-item" id="vp-menu-check-exists" role="menuitem" disabled>
                                    <span class="vp-menu-left">${svgIcon('search', 14)} Verificar se já existem</span>
                                </button>
                                <button type="button" class="vp-menu-item" id="vp-menu-resync" role="menuitem">
                                    <span class="vp-menu-left">${svgIcon('refresh', 14)} Recarregar opções do ERP</span>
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

                        <button type="button" class="vp-icon-btn icon-only vp-close-btn" id="vp-btn-close" aria-label="Fechar" title="Fechar (Esc)">${svgIcon('close', 14)}</button>
                    </div>
                </div>

                <!-- WORKSPACE 2 COLUNAS -->
                <div class="vp-workspace">
                    <!-- 2. COLUNA ESQUERDA: 1. EQUIPAMENTOS -->
                    <div class="vp-panel">
                        <div class="vp-step-head">
                            <div class="vp-step-title">
                                <span class="vp-step-num">1</span>
                                <span>Equipamentos</span>
                            </div>
                        </div>

                        <!-- BARRA INLINE DO GERADOR DE SEQUÊNCIA (ACIMA DO GRID PARA MANTER ALINHAMENTO) -->
                        <div id="vp-seq-bar">
                            <label for="vp-seq-start">Nº inicial:</label>
                            <input type="text" id="vp-seq-start" inputmode="numeric" placeholder="46061" />
                            <button type="button" id="vp-seq-apply">Preencher</button>
                        </div>

                        <div class="vp-pair-grid">
                            <!-- SUB-COLUNA MACs -->
                            <div class="vp-subcol">
                                <div class="vp-subcol-head">
                                    <div class="vp-subcol-left">
                                        <span class="vp-subcol-lbl">MACs</span>
                                        <span class="vp-pill-cnt" id="vp-count-macs">0</span>
                                    </div>
                                    <button type="button" class="vp-link-btn" id="vp-clear-macs">Limpar</button>
                                </div>
                                <textarea id="vp-txt-macs" class="vp-code-area" spellcheck="false" placeholder="B0:CB:D8:5F:CA:12&#10;B0:CB:D8:5F:CA:13"></textarea>
                            </div>

                            <!-- SUB-COLUNA Nº MÁQUINA -->
                            <div class="vp-subcol">
                                <div class="vp-subcol-head">
                                    <div class="vp-subcol-left">
                                        <span class="vp-subcol-lbl">Nº Máquina</span>
                                        <span class="vp-pill-cnt" id="vp-count-nums">0</span>
                                    </div>
                                    <button type="button" class="vp-seq-trigger" id="vp-btn-seq" title="Gerar sequência automática">${svgIcon('zap', 11)} Sequência</button>
                                </div>
                                <textarea id="vp-txt-nums" class="vp-code-area" spellcheck="false" placeholder="46061&#10;46062"></textarea>
                            </div>
                        </div>

                        <!-- ALERTA CONDICIONAL (OCULTO QUANDO VAZIO OU VÁLIDO) -->
                        <div id="vp-pair-alert">
                            <span class="vp-pair-msg" id="vp-pair-msg"></span>
                            <button type="button" id="vp-btn-dedup">Remover duplicados</button>
                        </div>
                    </div>

                    <!-- 3. COLUNA DIREITA: CONFIGURAÇÃO <-> ACOMPANHAMENTO -->
                    <div class="vp-panel">
                        <!-- MODO 1: CONFIGURAÇÃO -->
                        <div id="vp-right-config" class="vp-right-view active">
                            <div class="vp-step-head">
                                <div class="vp-step-title">
                                    <span class="vp-step-num">2</span>
                                    <span>Configuração</span>
                                </div>
                                <button type="button" id="vp-btn-view-last">Ver último resultado ${svgIcon('arrowRight', 12)}</button>
                            </div>

                            <div class="vp-panel-scroll">
                                <div class="vp-form-stack">
                                    <!-- SELETOR PRINCIPAL: PULSO vs MDB -->
                                    <div class="vp-mode-pair">
                                        <button type="button" class="vp-mode-btn" id="vp-prof-pulso">${svgIcon('zap', 15)} Pulso</button>
                                        <button type="button" class="vp-mode-btn" id="vp-prof-mdb">${svgIcon('cpu', 15)} MDB</button>
                                    </div>

                                    <!-- APENAS 2 CAMPOS VISÍVEIS: CATEGORIA + VERSÃO -->
                                    <div class="vp-main-row">
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-categoria"><span>Categoria</span></label>
                                            <select id="vp-categoria"><option value="">Carregando...</option></select>
                                        </div>
                                        <div class="vp-field">
                                            <label class="vp-lbl" for="vp-versao"><span>Versão</span></label>
                                            <input type="text" id="vp-versao" value="AP" maxlength="10" placeholder="AP" />
                                        </div>
                                    </div>

                                    <!-- ACORDEÃO ÚNICO E LEVE: AVANÇADO -->
                                    <div id="vp-adv-box" class="vp-adv-box vp-compact-inputs">
                                        <button type="button" class="vp-adv-head" id="vp-adv-toggle" aria-expanded="false">
                                            <div class="vp-adv-summary">
                                                <span id="vp-adv-line1">VendPago (#999) · 00Estoque</span>
                                                <span class="vp-adv-summary-sub" id="vp-adv-line2">PayBlu Comodato</span>
                                            </div>
                                            <div class="vp-adv-right">
                                                <span id="vp-custom-badge">Personalizado</span>
                                                <span class="vp-adv-toggle-lbl" id="vp-adv-toggle-lbl">Avançado ▾</span>
                                            </div>
                                        </button>

                                        <div class="vp-adv-body">
                                            <div class="vp-grid-2">
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-tipo-maquina"><span>Tipo de Máquina</span></label>
                                                    <select id="vp-tipo-maquina"><option value="">Carregando...</option></select>
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-tipo-protocolo"><span>Tipo de Protocolo</span></label>
                                                    <select id="vp-tipo-protocolo"><option value="">Carregando...</option></select>
                                                </div>
                                            </div>

                                            <div class="vp-adv-sep"></div>

                                            <div class="vp-field vp-op-wrap">
                                                <label class="vp-lbl" for="vp-operador-input"><span>Operador (ID ou Nome)</span></label>
                                                <input type="text" id="vp-operador-input" value="999" autocomplete="off" placeholder="Digite ID ou nome (padrão 999)" />
                                                <div id="vp-op-suggestions"></div>
                                                <div id="vp-op-status" class="vp-op-status info">VendPago (#999)</div>
                                            </div>

                                            <div class="vp-field">
                                                <label class="vp-lbl" for="vp-cliente-select"><span>Cliente</span></label>
                                                <select id="vp-cliente-select"><option value="">Carregando clientes...</option></select>
                                            </div>

                                            <div class="vp-field">
                                                <label class="vp-lbl" for="vp-plano-select"><span>Plano</span></label>
                                                <select id="vp-plano-select"><option value="">Carregando planos...</option></select>
                                            </div>

                                            <div class="vp-adv-sep"></div>

                                            <div class="vp-grid-2">
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-configuracao"><span>Configuração</span></label>
                                                    <select id="vp-configuracao"><option value="0" selected>1 pressionamento</option></select>
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-evadts"><span>Protocolo Evadts</span></label>
                                                    <select id="vp-evadts"><option value="0" selected>DEX/UCS</option></select>
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-creditomdb"><span>Crédito MDB</span></label>
                                                    <input type="text" id="vp-creditomdb" inputmode="numeric" value="100" />
                                                </div>
                                                <div class="vp-field">
                                                    <label class="vp-lbl" for="vp-timeout"><span>Timeout (s)</span></label>
                                                    <input type="text" id="vp-timeout" inputmode="numeric" value="90" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- MODO 2: PAINEL DE ACOMPANHAMENTO -->
                        <div id="vp-right-monitor" class="vp-right-view">
                            <div class="vp-mon-top">
                                <button type="button" class="vp-back-btn" id="vp-btn-back">
                                    ${svgIcon('arrowLeft', 13)} <span>Voltar p/ editar</span>
                                </button>
                                <div class="vp-seg" role="tablist">
                                    <button type="button" class="vp-seg-btn active" id="vp-tab-summary" role="tab">Resumo</button>
                                    <button type="button" class="vp-seg-btn" id="vp-tab-log" role="tab">Log técnico</button>
                                </div>
                            </div>

                            <div class="vp-mon-hero">
                                <div class="vp-mon-hero-row1">
                                    <span class="vp-mon-status" id="vp-mon-status">Pronto</span>
                                    <div class="vp-mon-pills">
                                        <span class="vp-cnt-pill ok" id="vp-mon-ok">✓ 0 OK</span>
                                        <span class="vp-cnt-pill warn" id="vp-mon-exists">⚠ 0 já existem</span>
                                        <span class="vp-cnt-pill err" id="vp-mon-err">✗ 0 Falha</span>
                                    </div>
                                </div>
                                <div class="vp-progress-wrap">
                                    <div class="vp-progress-bar" id="vp-progress-bar"></div>
                                </div>
                                <div id="vp-mon-current"></div>
                            </div>

                            <div id="vp-summary-view">
                                <div id="vp-result-list"></div>
                            </div>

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

                            <div id="vp-pause-banner">
                                <span id="vp-pause-txt">Sessão do ERP expirou. Faça login para continuar.</span>
                                <div class="vp-pause-actions">
                                    <button type="button" id="vp-btn-open-login">${svgIcon('extLink', 12)} Abrir Login do ERP</button>
                                    <button type="button" id="vp-btn-resume">${svgIcon('play', 12)} Continuar Lote</button>
                                </div>
                            </div>

                            <div id="vp-post-bar">
                                <button type="button" id="vp-btn-remove-exists">${svgIcon('trash', 12)} Remover já cadastrados da lista</button>
                                <button type="button" id="vp-btn-retry">${svgIcon('refresh', 12)} Carregar Falhas p/ Reprocessar</button>
                                <button type="button" id="vp-btn-reload-erp">${svgIcon('refresh', 12)} Atualizar tabela do ERP</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 4. RODAPÉ LIMPO -->
                <div class="vp-footer">
                    <div class="vp-footer-left" id="vp-footer-left">
                        <div class="vp-readiness" id="vp-readiness">Aguardando MACs e números</div>
                    </div>
                    <div class="vp-footer-actions">
                        <button type="button" class="vp-icon-btn" id="vp-btn-toggle-log" title="Abrir/alternar log técnico">${svgIcon('terminal', 13)} Log</button>
                        <button type="button" class="vp-btn-stop" id="vp-btn-stop">${svgIcon('stop', 13)} Parar</button>
                        <button type="button" class="vp-btn-run" id="vp-btn-start" disabled>${svgIcon('play', 14)} Cadastrar</button>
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

    const fallbackBtn = $('#vp-fallback-btn');
    const overlay = $('#vp-modal-overlay');
    const syncPill = $('#vp-sync-pill');
    const syncDot = $('#vp-sync-dot');
    const syncText = $('#vp-sync-text');

    const btnOpts = $('#vp-btn-opts');
    const optsMenu = $('#vp-opts-menu');
    const menuCheckExists = $('#vp-menu-check-exists');
    const menuResync = $('#vp-menu-resync');
    const menuDebug = $('#vp-menu-debug');
    const debugPill = $('#vp-debug-pill');
    const menuSound = $('#vp-menu-sound');
    const soundPill = $('#vp-sound-pill');
    const soundIco = $('#vp-sound-ico');
    const btnClose = $('#vp-btn-close');

    const txtMacs = $('#vp-txt-macs');
    const txtNums = $('#vp-txt-nums');
    const countMacsEl = $('#vp-count-macs');
    const countNumsEl = $('#vp-count-nums');
    const clearMacsBtn = $('#vp-clear-macs');
    const btnSeq = $('#vp-btn-seq');
    const seqBar = $('#vp-seq-bar');
    const seqStartInput = $('#vp-seq-start');
    const seqApplyBtn = $('#vp-seq-apply');
    const pairAlert = $('#vp-pair-alert');
    const pairMsgEl = $('#vp-pair-msg');
    const btnDedup = $('#vp-btn-dedup');

    const rightConfigEl = $('#vp-right-config');
    const rightMonitorEl = $('#vp-right-monitor');
    const btnViewLast = $('#vp-btn-view-last');
    const btnBack = $('#vp-btn-back');
    const tabSummaryBtn = $('#vp-tab-summary');
    const tabLogBtn = $('#vp-tab-log');
    const summaryView = $('#vp-summary-view');
    const logView = $('#vp-log-view');

    const profPulsoBtn = $('#vp-prof-pulso');
    const profMdbBtn = $('#vp-prof-mdb');
    const selTipoMaq = $('#vp-tipo-maquina');
    const selTipoProt = $('#vp-tipo-protocolo');
    const selCategoria = $('#vp-categoria');
    const inputVersao = $('#vp-versao');

    const advBox = $('#vp-adv-box');
    const advToggle = $('#vp-adv-toggle');
    const advToggleLbl = $('#vp-adv-toggle-lbl');
    const advLine1 = $('#vp-adv-line1');
    const advLine2 = $('#vp-adv-line2');
    const customBadge = $('#vp-custom-badge');

    const inputOperador = $('#vp-operador-input');
    const opSuggestions = $('#vp-op-suggestions');
    const opStatusEl = $('#vp-op-status');
    const selCliente = $('#vp-cliente-select');
    const selPlano = $('#vp-plano-select');
    const selConfig = $('#vp-configuracao');
    const selEvadts = $('#vp-evadts');
    const inputCreditoMdb = $('#vp-creditomdb');
    const inputTimeout = $('#vp-timeout');

    const monStatusEl = $('#vp-mon-status');
    const monOkEl = $('#vp-mon-ok');
    const monExistsEl = $('#vp-mon-exists');
    const monErrEl = $('#vp-mon-err');
    const progressBar = $('#vp-progress-bar');
    const monCurrentEl = $('#vp-mon-current');
    const resultListEl = $('#vp-result-list');
    const logBox = $('#vp-log-terminal');
    const btnCopyLog = $('#vp-btn-copy');
    const btnClearLog = $('#vp-btn-clear-log');

    const pauseBanner = $('#vp-pause-banner');
    const pauseTxt = $('#vp-pause-txt');
    const btnOpenLogin = $('#vp-btn-open-login');
    const btnResume = $('#vp-btn-resume');

    const postBar = $('#vp-post-bar');
    const btnRemoveExists = $('#vp-btn-remove-exists');
    const btnRetry = $('#vp-btn-retry');
    const btnReloadErp = $('#vp-btn-reload-erp');

    const footerLeft = $('#vp-footer-left');
    const readinessEl = $('#vp-readiness');
    const btnToggleLog = $('#vp-btn-toggle-log');
    const btnStop = $('#vp-btn-stop');
    const btnStart = $('#vp-btn-start');
    const toastEl = $('#vp-toast');

    let debugAtivo = false;
    let rightView = 'config';
    let monitorTab = 'summary';
    let temHistoricoMonitor = false;
    let estadoSync = 'idle'; // 'idle' | 'loading' | 'ok' | 'expired' | 'net_error'
    let erroSyncDetalhe = '';
    let executandoLote = false;
    let cancelarLote = false;
    let csrfAtual = '';
    let formTemplateSnapshot = null;
    let listaOperadores = [];
    let operadorSelecionado = { oid: '999', nome: 'VendPago' };
    const cacheClientesPorOid = new Map();
    const rowNodesByIdx = new Map();
    let falhasUltimoLote = [];
    let existentesUltimoLote = new Set(); // MACs (UPPERCASE) já cadastrados no ERP
    let sucessosUltimoLote = 0;
    let qtdMacsValidosAnterior = 0;
    let qtdDuplicadosAnterior = 0;
    let timerToast = null;
    let pausaPromise = null;
    let pausaResolve = null;

    class ErpSessionExpiredError extends Error {
        constructor() {
            super('Sessão do ERP expirada.');
            this.name = 'ErpSessionExpiredError';
            this.isSessionExpired = true;
        }
    }

    class TerminalAlreadyExistsError extends Error {
        constructor(conflito, mensagemErp) {
            super(mensagemErp || 'Terminal já cadastrado no ERP.');
            this.name = 'TerminalAlreadyExistsError';
            this.isAlreadyExists = true;
            this.conflito = conflito || 'indefinido'; // 'mac' | 'numero' | 'ambos' | 'indefinido'
            this.mensagemErp = mensagemErp || '';
        }
    }

    // =========================================================================
    // UTILITÁRIOS, DETECÇÃO SEGURA DE LOGIN, CSRF & FETCH COM TIMEOUT
    // =========================================================================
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

    function extrairCsrfDeHtml(html) {
        if (!html) return '';
        const m = html.match(/csrfToken["']?\s*[:=]\s*["']([a-f0-9]{32,128})["']/i) ||
                  html.match(/name=["']csrfToken["'][^>]*value=["']([a-f0-9]{32,128})["']/i) ||
                  html.match(/value=["']([a-f0-9]{32,128})["'][^>]*name=["']csrfToken["']/i);
        return m && m[1] ? m[1] : '';
    }

    function getGuard() {
        try {
            const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            const g = win.__VP_SESSION__;
            return (g && g.isActive) ? g : null;
        } catch (_) {
            return null;
        }
    }

    function sincronizarCsrfPagina(novoToken) {
        const tok = String(novoToken || '').trim();
        if (!tok || !/^[a-f0-9]{32,128}$/i.test(tok)) return;
        csrfAtual = tok;
        try { window.csrfToken = tok; } catch (_) {}
        const g = getGuard();
        if (g && typeof g.syncCsrf === 'function') {
            try { g.syncCsrf('erp', tok); } catch (_) {}
        }
    }

    function lerCsrfDaPagina() {
        try {
            const tok = String(window.csrfToken || '').trim();
            if (tok && /^[a-f0-9]{32,128}$/i.test(tok)) csrfAtual = tok;
        } catch (_) {}
        const g = getGuard();
        if (g && typeof g.getCsrf === 'function') {
            try {
                const gTok = g.getCsrf('erp');
                if (gTok && /^[a-f0-9]{32,128}$/i.test(gTok)) csrfAtual = gTok;
            } catch (_) {}
        }
        if (!csrfAtual) {
            const inDom = document.querySelector('input[name="csrfToken"]')?.value;
            if (inDom) sincronizarCsrfPagina(inDom);
        }
    }

    // Detecção rigorosa de sessão expirada (sem falsos positivos em HTML normal)
    function respostaEhTelaLogin(res, html = '') {
        if (!res || res.error) return false;
        try {
            const pathname = new URL(res.url || '', ORIGIN).pathname.toLowerCase();
            if (pathname.includes('/auth/login') || pathname === '/login' || pathname.startsWith('/login/')) {
                return true;
            }
        } catch (_) {}

        if (html && /type=["']password["']/i.test(html)) {
            const doc = sharedParser.parseFromString(html, 'text/html');
            const passInput = doc.querySelector('form input[type="password"]');
            if (passInput) {
                const form = passInput.closest('form');
                const action = (form?.getAttribute('action') || '').toLowerCase();
                const isAddTerminal = Boolean(doc.querySelector('select[name="tipo_maquina"], input[name="mac_address"]'));
                if (!isAddTerminal && (action.includes('login') || form?.querySelector('input[name="login"], input[name="email"], input[name="usuario"], #login'))) {
                    return true;
                }
            }
        }
        return false;
    }

    async function executarFetchErpBruto(url, opts = {}) {
        const timeout = opts.timeout || FETCH_TIMEOUT_MS;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeout);

        try {
            const fetchOpts = {
                method: opts.method || 'GET',
                credentials: 'include',
                redirect: 'follow',
                headers: opts.headers || {},
                signal: ctrl.signal
            };
            if (opts.body !== undefined && opts.body !== null) {
                fetchOpts.body = opts.body;
            }
            const res = await fetch(url, fetchOpts);
            const text = await res.text();

            let tok = '';
            if (text.trim().startsWith('{')) {
                try {
                    const j = JSON.parse(text);
                    if (j?.csrfToken) tok = String(j.csrfToken);
                } catch (_) {}
            }
            if (!tok) tok = extrairCsrfDeHtml(text);
            if (tok) sincronizarCsrfPagina(tok);

            return { ok: res.ok, status: res.status, url: res.url || url, text };
        } catch (err) {
            const msg = err?.name === 'AbortError'
                ? `Tempo esgotado (${Math.round(timeout / 1000)}s)`
                : (err?.message || 'Erro de conexão');
            return { ok: false, status: 0, url, text: '', error: msg };
        } finally {
            clearTimeout(timer);
        }
    }

    async function fetchErp(url, opts = {}) {
        lerCsrfDaPagina();
        let result = await executarFetchErpBruto(url, opts);

        // Auto-relogin transparente 1x via Guardião se o ERP expirar
        if (!opts.noAutoRecover && !result.error && (respostaEhTelaLogin(result, result.text) || result.status === 401 || result.status === 403)) {
            const g = getGuard();
            if (g && typeof g.recoverErp === 'function') {
                logDebug(() => `ERP retornou login/HTTP ${result.status} em ${url}. Acionando Guardião (recoverErp)...`);
                const relogOk = await g.recoverErp().catch(() => false);
                if (relogOk) {
                    lerCsrfDaPagina();
                    const retryOpts = { ...opts, noAutoRecover: true };
                    if (csrfAtual) {
                        if (retryOpts.headers && 'X-CSRF-Token' in retryOpts.headers) {
                            retryOpts.headers = { ...retryOpts.headers, 'X-CSRF-Token': csrfAtual };
                        }
                        if (typeof retryOpts.body === 'string' && retryOpts.body.includes('csrfToken=')) {
                            retryOpts.body = retryOpts.body.replace(/csrfToken=[^&]*/i, `csrfToken=${encodeURIComponent(csrfAtual)}`);
                        }
                    }
                    result = await executarFetchErpBruto(url, retryOpts);
                }
            }
        }
        return result;
    }

    function atualizarStatusHeader() {
        syncPill.classList.toggle('err', estadoSync === 'expired' || estadoSync === 'net_error');
        if (estadoSync === 'ok') {
            syncDot.className = 'vp-sync-dot ok';
            syncText.textContent = 'ERP';
            syncPill.title = 'ERP sincronizado. Clique para recarregar opções.';
        } else if (estadoSync === 'loading') {
            syncDot.className = 'vp-sync-dot loading';
            syncText.textContent = 'ERP';
            syncPill.title = 'Sincronizando opções com o ERP...';
        } else if (estadoSync === 'expired') {
            syncDot.className = 'vp-sync-dot err';
            syncText.textContent = 'Expirado';
            syncPill.title = 'Sessão do ERP expirada. Faça login e clique para reconectar.';
        } else if (estadoSync === 'net_error') {
            syncDot.className = 'vp-sync-dot err';
            syncText.textContent = 'Offline';
            syncPill.title = `Erro de conexão: ${erroSyncDetalhe || 'verifique a rede'}. Clique para tentar novamente.`;
        } else {
            syncDot.className = 'vp-sync-dot';
            syncText.textContent = 'ERP';
            syncPill.title = 'Clique para sincronizar com o ERP.';
        }
    }

    // =========================================================================
    // PERSISTÊNCIA DE PREFERÊNCIAS
    // =========================================================================
    function carregarPreferencias() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return {};
            const p = JSON.parse(raw);
            if (typeof p.somAtivado === 'boolean') somAtivado = p.somAtivado;
            if (typeof p.debugAtivo === 'boolean') debugAtivo = p.debugAtivo;
            if (p.versao) inputVersao.value = p.versao;
            if (p.creditoMdb) inputCreditoMdb.value = p.creditoMdb;
            if (p.timeoutConfirmacao) inputTimeout.value = p.timeoutConfirmacao;
            return p;
        } catch (_) {
            return {};
        }
    }

    let prefsSalvas = carregarPreferencias();

    function salvarPreferencias() {
        try {
            prefsSalvas = {
                tipoMaquina: selTipoMaq.value,
                tipoProtocolo: selTipoProt.value,
                categoria: selCategoria.value,
                versao: inputVersao.value.trim() || 'AP',
                configuracao: selConfig.value,
                evadtsProtocolo: selEvadts.value,
                creditoMdb: inputCreditoMdb.value.trim() || '100',
                timeoutConfirmacao: inputTimeout.value.trim() || '90',
                somAtivado,
                debugAtivo
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(prefsSalvas));
        } catch (_) {}
    }

    function atualizarIndicadoresOpcoes() {
        debugPill.textContent = debugAtivo ? 'ON' : 'OFF';
        debugPill.classList.toggle('on', debugAtivo);
        soundPill.textContent = somAtivado ? 'ON' : 'OFF';
        soundPill.classList.toggle('on', somAtivado);
        soundIco.innerHTML = svgIcon(somAtivado ? 'volumeOn' : 'volumeOff', 14);
    }

    // =========================================================================
    // CONTROLE DA COLUNA DIREITA & PAUSA DE SESSÃO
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
        if (view === 'config' && executandoLote) return;
        rightView = view === 'monitor' ? 'monitor' : 'config';
        rightConfigEl.classList.toggle('active', rightView === 'config');
        rightMonitorEl.classList.toggle('active', rightView === 'monitor');
        if (rightView === 'monitor') {
            temHistoricoMonitor = true;
            if (subTab) definirMonitorTab(subTab);
        }
        btnViewLast.style.display = (rightView === 'config' && temHistoricoMonitor) ? 'inline-flex' : 'none';
        btnToggleLog.classList.toggle('active', rightView === 'monitor' && monitorTab === 'log');
    }

    function atualizarEstadoExecucaoUI(rodando) {
        txtMacs.readOnly = rodando;
        txtNums.readOnly = rodando;
        clearMacsBtn.disabled = rodando;
        btnSeq.disabled = rodando;
        btnBack.disabled = rodando;
        btnBack.innerHTML = rodando
            ? `${svgIcon('refresh', 13, 'vp-spin')} <span>Gravando...</span>`
            : `${svgIcon('arrowLeft', 13)} <span>Voltar p/ editar</span>`;
        progressBar.classList.toggle('running', rodando);
        if (!rodando) {
            monCurrentEl.classList.remove('show');
            monCurrentEl.textContent = '';
        }
        atualizarValidacaoEProntidao(false);
    }

    function ocultarPausaSessao() {
        pauseBanner.classList.remove('show');
    }

    function liberarPausaSessao(continuar) {
        ocultarPausaSessao();
        if (pausaResolve) {
            const fn = pausaResolve;
            pausaResolve = null;
            pausaPromise = null;
            fn(continuar);
        }
    }

    function pausarPorSessaoExpirada(contexto = 'durante o lote') {
        if (pausaPromise) return pausaPromise;
        estadoSync = 'expired';
        atualizarStatusHeader();
        monStatusEl.className = 'vp-mon-status warn';
        monStatusEl.textContent = 'Pausado · Sessão expirada';
        pauseTxt.textContent = `Sessão do ERP expirou ${contexto}. Faça login e clique em Continuar.`;
        pauseBanner.classList.add('show');
        tocarSom('error');
        log('⏸️ Sessão do ERP expirou! Fila pausada preservando os terminais restantes.', '#f59e0b');
        pausaPromise = new Promise((resolve) => {
            pausaResolve = resolve;
        });
        return pausaPromise;
    }

    function atualizarBarraPosLote() {
        const temFalha = falhasUltimoLote.length > 0;
        const temExists = existentesUltimoLote.size > 0;
        const temOk = sucessosUltimoLote > 0;
        postBar.classList.toggle('show', temFalha || temExists || temOk);
        postBar.classList.toggle('has-fail', temFalha);
        postBar.classList.toggle('has-exists', !temFalha && temExists);

        if (temExists) {
            btnRemoveExists.innerHTML = `${svgIcon('trash', 12)} Remover ${existentesUltimoLote.size} já cadastrado(s) da lista`;
            btnRemoveExists.classList.add('show');
        } else {
            btnRemoveExists.classList.remove('show');
        }

        if (temFalha) {
            btnRetry.innerHTML = `${svgIcon('refresh', 12)} Carregar ${falhasUltimoLote.length} Falha(s) p/ Reprocessar`;
            btnRetry.classList.add('show');
        } else {
            btnRetry.classList.remove('show');
        }
        btnReloadErp.classList.toggle('show', temOk);
    }

    // =========================================================================
    // NORMALIZAÇÃO DE MAC, PAREAMENTO, PERFIL ATIVO & RODAPÉ LIMPO
    // =========================================================================
    function limparInvisiveis(str) {
        return String(str || '').replace(/[\u200B-\u200D\uFEFF\u00A0\r]/g, '');
    }

    function formatarLinhaMac(raw) {
        const limpo = limparInvisiveis(raw).trim();
        if (!limpo) return '';
        const hex = limpo.replace(/[^0-9a-fA-F]/g, '').toUpperCase().slice(0, 12);
        if (!hex) return '';
        const pares = hex.match(/.{1,2}/g);
        return pares ? pares.join(':') : '';
    }

    function formatarTextoMacsPreservandoLinhas(valor) {
        const semLixo = limparInvisiveis(valor);
        return semLixo.split('\n').map(linha => {
            if (!linha.trim()) return '';
            const tokens = linha.trim().split(/[\s,;]+/).filter(Boolean);
            return tokens.map(formatarLinhaMac).filter(Boolean).join('\n');
        }).join('\n');
    }

    function obterTextoSelect(sel, fallback = '') {
        return sel?.selectedOptions?.[0]?.text?.trim() || fallback;
    }

    function detectarPerfilAtual() {
        const maqNorm = normalizarTexto(obterTextoSelect(selTipoMaq, ''));
        const protNorm = normalizarTexto(obterTextoSelect(selTipoProt, ''));
        if (maqNorm === 'PULSO' && protNorm.includes('POLTRONA')) return 'pulso';
        if (maqNorm === 'MDB' && protNorm === 'MDB') return 'mdb';
        return 'custom';
    }

    function atualizarDestaquePerfis() {
        const perfil = detectarPerfilAtual();
        profPulsoBtn.classList.toggle('active', perfil === 'pulso');
        profMdbBtn.classList.toggle('active', perfil === 'mdb');
        customBadge.classList.toggle('show', estadoSync === 'ok' && perfil === 'custom');
    }

    function atualizarResumoAvancado() {
        const cliTxt = obterTextoSelect(selCliente, '00Estoque');
        const planoTxt = obterTextoSelect(selPlano, 'PayBlu Comodato')
            .replace(/^Dispositivo\s+/i, '');
        advLine1.textContent = `${operadorSelecionado.nome} (#${operadorSelecionado.oid}) · ${cliTxt}`;
        advLine2.textContent = planoTxt;
    }

    function analisarListasPareamento() {
        const linhasMac = limparInvisiveis(txtMacs.value).split('\n').map(l => l.trim()).filter(Boolean);
        const linhasNum = limparInvisiveis(txtNums.value).split('\n').map(l => l.trim().replace(/\D/g, '')).filter(Boolean);

        const regexMac = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;
        const macsValidos = [];
        const macsInvalidos = [];
        const vistosMac = new Set();
        const dupMacLinhas = [];

        linhasMac.forEach((raw, i) => {
            const mac = formatarLinhaMac(raw);
            if (!regexMac.test(mac)) {
                macsInvalidos.push({ linha: i + 1, raw });
            } else {
                macsValidos.push(mac);
                if (vistosMac.has(mac)) dupMacLinhas.push(i + 1);
                else vistosMac.add(mac);
            }
        });

        const vistosNum = new Set();
        const dupNumLinhas = [];
        linhasNum.forEach((num, i) => {
            if (vistosNum.has(num)) dupNumLinhas.push(i + 1);
            else vistosNum.add(num);
        });

        const pares = [];
        const qtd = Math.min(linhasMac.length, linhasNum.length);
        for (let i = 0; i < qtd; i++) {
            pares.push({ mac: formatarLinhaMac(linhasMac[i]), numero: linhasNum[i] });
        }

        const camposOk = Boolean(
            selTipoMaq.value !== '' &&
            selTipoProt.value !== '' &&
            selCategoria.value !== '' &&
            (inputOperador.value.trim() || operadorSelecionado.oid) &&
            selCliente.value !== '' &&
            selPlano.value !== ''
        );

        const pronto = (
            linhasMac.length > 0 &&
            linhasMac.length === linhasNum.length &&
            macsInvalidos.length === 0 &&
            dupMacLinhas.length === 0 &&
            dupNumLinhas.length === 0 &&
            camposOk &&
            estadoSync === 'ok'
        );

        return {
            linhasMac, linhasNum, macsValidos, macsInvalidos,
            dupMacLinhas, dupNumLinhas, pares, camposOk, pronto
        };
    }

    function renderizarRodapeSessaoExpirada() {
        footerLeft.innerHTML = `
            <span class="vp-readiness err">Sessão expirada</span>
            <button type="button" class="vp-inline-btn primary" id="vp-foot-login">${svgIcon('extLink', 12)} Abrir Login</button>
            <button type="button" class="vp-inline-btn" id="vp-foot-reload">${svgIcon('refresh', 12)} Recarregar</button>
        `;
        footerLeft.querySelector('#vp-foot-login')?.addEventListener('click', () => {
            window.open(`${ORIGIN}/auth/login`, '_blank', 'noopener');
        });
        footerLeft.querySelector('#vp-foot-reload')?.addEventListener('click', () => {
            sincronizarOpcoesComErp(true);
        });
    }

    function restaurarReadinessNoRodape() {
        if (!footerLeft.contains(readinessEl)) {
            footerLeft.innerHTML = '';
            footerLeft.appendChild(readinessEl);
        }
    }

    function atualizarValidacaoEProntidao(emitirSom = false) {
        const st = analisarListasPareamento();
        const totalDups = st.dupMacLinhas.length + st.dupNumLinhas.length;
        menuCheckExists.disabled = executandoLote || st.macsValidos.length === 0;

        if (emitirSom) {
            if (totalDups > qtdDuplicadosAnterior) tocarSom('dup');
            else if (st.macsValidos.length > qtdMacsValidosAnterior) tocarSom('scan');
        }
        qtdMacsValidosAnterior = st.macsValidos.length;
        qtdDuplicadosAnterior = totalDups;

        // Pills numéricas compactas
        countMacsEl.className = 'vp-pill-cnt';
        countMacsEl.textContent = String(st.linhasMac.length);
        if (st.linhasMac.length > 0) {
            if (st.macsInvalidos.length > 0) countMacsEl.classList.add('err');
            else if (st.dupMacLinhas.length > 0) countMacsEl.classList.add('warn');
            else countMacsEl.classList.add('ok');
        }

        countNumsEl.className = 'vp-pill-cnt';
        countNumsEl.textContent = String(st.linhasNum.length);
        if (st.linhasNum.length > 0) {
            if (st.dupNumLinhas.length > 0) countNumsEl.classList.add('warn');
            else if (st.linhasNum.length === st.linhasMac.length) countNumsEl.classList.add('ok');
            else countNumsEl.classList.add('err');
        }

        // Faixa de alerta condicional (só aparece se houver problema real)
        pairAlert.className = '';
        btnDedup.classList.toggle('show', totalDups > 0 && !executandoLote);

        if (st.macsInvalidos.length > 0) {
            pairAlert.className = 'visible err';
            const prim = st.macsInvalidos[0];
            pairMsgEl.innerHTML = `${svgIcon('alert', 14)} <span>${st.macsInvalidos.length} MAC inválido (linha ${prim.linha})</span>`;
        } else if (totalDups > 0) {
            pairAlert.className = 'visible warn';
            const partes = [];
            if (st.dupMacLinhas.length > 0) partes.push(`${st.dupMacLinhas.length} MAC duplicado (L${st.dupMacLinhas[0]})`);
            if (st.dupNumLinhas.length > 0) partes.push(`${st.dupNumLinhas.length} Nº duplicado (L${st.dupNumLinhas[0]})`);
            pairMsgEl.innerHTML = `${svgIcon('alert', 14)} <span>${partes.join(' · ')}</span>`;
        } else if (st.linhasMac.length !== st.linhasNum.length && (st.linhasMac.length > 0 || st.linhasNum.length > 0)) {
            pairAlert.className = 'visible warn';
            pairMsgEl.innerHTML = `${svgIcon('alert', 14)} <span>${st.linhasMac.length} MACs ≠ ${st.linhasNum.length} Números</span>`;
        }

        // Rodapé & Botão CTA
        if (executandoLote) {
            restaurarReadinessNoRodape();
            readinessEl.className = 'vp-readiness ready';
            readinessEl.textContent = 'Cadastrando lote em andamento...';
            btnStart.disabled = true;
            return st;
        }

        if (estadoSync === 'expired') {
            renderizarRodapeSessaoExpirada();
            btnStart.disabled = true;
            btnStart.innerHTML = `${svgIcon('play', 14)} Cadastrar`;
            return st;
        }

        restaurarReadinessNoRodape();
        readinessEl.className = 'vp-readiness';

        if (estadoSync === 'net_error') {
            readinessEl.classList.add('err');
            readinessEl.textContent = `Erro de conexão (${erroSyncDetalhe || 'tente recarregar'})`;
            btnStart.disabled = true;
            btnStart.innerHTML = `${svgIcon('play', 14)} Cadastrar`;
            return st;
        }

        if (estadoSync === 'loading') {
            readinessEl.textContent = 'Sincronizando com o ERP...';
            btnStart.disabled = true;
            btnStart.innerHTML = `${svgIcon('play', 14)} Cadastrar`;
            return st;
        }

        const qtd = st.pares.length;
        btnStart.innerHTML = st.pronto
            ? `${svgIcon('play', 14)} Cadastrar (${qtd})`
            : `${svgIcon('play', 14)} Cadastrar`;
        btnStart.disabled = !st.pronto;

        if (st.pronto) {
            const perfil = detectarPerfilAtual();
            const modoNome = perfil === 'pulso' ? 'Pulso' : (perfil === 'mdb' ? 'MDB' : obterTextoSelect(selTipoMaq, 'Personalizado'));
            readinessEl.classList.add('ready');
            readinessEl.innerHTML = `<strong>${qtd} ${qtd === 1 ? 'par' : 'pares'}</strong> · ${escHtml(modoNome)} · <strong>${escHtml(operadorSelecionado.nome)} (#${operadorSelecionado.oid})</strong>`;
        } else if (!st.camposOk && estadoSync === 'ok') {
            readinessEl.classList.add('warn');
            readinessEl.textContent = 'Verifique Categoria, Cliente e Plano em Avançado';
        } else {
            readinessEl.textContent = 'Aguardando MACs e números';
        }

        return st;
    }

    // =========================================================================
    // SINCRONIZAÇÃO ERP (SEM /carregarOperadores JSON DE 1,7 MB!)
    // =========================================================================
    async function carregarClientesDoOperador(oid, clientePreferido = '') {
        const oidStr = String(oid || '999').trim();
        selCliente.innerHTML = '<option value="">Carregando...</option>';

        let cached = cacheClientesPorOid.get(oidStr);
        if (!cached) {
            const res = await fetchErp(`${ORIGIN}/dd-operadores-clientes/carregarClientes/format/json/oid/${encodeURIComponent(oidStr)}`, {
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                timeout: 10000
            });
            if (respostaEhTelaLogin(res, res.text)) throw new ErpSessionExpiredError();

            const lista = [];
            let clienteAtivo = '';
            if (!res.error && res.text && res.text.trim().startsWith('{')) {
                try {
                    const json = JSON.parse(res.text);
                    const arr = json?.clientes || [];
                    for (const c of arr) {
                        const id = c?.cid ?? c?.idcliente ?? c?.id_cliente ?? c?.id;
                        const nome = c?.cliente ?? c?.nome ?? c?.fantasia ?? c?.razao_social ?? `Cliente #${id}`;
                        if (id != null && String(id).trim() !== '') {
                            lista.push({ id: String(id).trim(), nome: String(nome).trim() });
                        }
                    }
                    if (json?.clienteativo != null) clienteAtivo = String(json.clienteativo).trim();
                } catch (_) {}
            }
            cached = { lista, clienteAtivo };
            if (lista.length > 0) cacheClientesPorOid.set(oidStr, cached);
        }

        if (cached.lista.length === 0) {
            selCliente.innerHTML = '<option value="">Nenhum cliente encontrado</option>';
            atualizarResumoAvancado();
            atualizarValidacaoEProntidao(false);
            return;
        }

        selCliente.innerHTML = cached.lista
            .map(c => `<option value="${escHtml(c.id)}">${escHtml(c.nome)}</option>`)
            .join('');

        let escolhido = '';
        if (clientePreferido && cached.lista.some(c => c.id === String(clientePreferido))) {
            escolhido = String(clientePreferido);
        } else if (oidStr === '999') {
            const est = cached.lista.find(c => normalizarTexto(c.nome).includes('ESTOQUE'));
            escolhido = est ? est.id : (cached.clienteAtivo || cached.lista[0].id);
        } else if (cached.clienteAtivo && cached.lista.some(c => c.id === cached.clienteAtivo)) {
            escolhido = cached.clienteAtivo;
        } else {
            escolhido = cached.lista[0].id;
        }

        selCliente.value = escolhido;
        atualizarResumoAvancado();
        atualizarValidacaoEProntidao(false);
    }

    function extrairSnapshotFormulario(doc) {
        const form = doc.querySelector('form');
        if (!form) return null;

        const entries = [];
        let hasSingleUseHash = false;
        for (const [k, v] of new FormData(form).entries()) {
            entries.push([k, v]);
            const kLow = k.toLowerCase();
            if (kLow !== 'csrftoken' && (kLow.includes('hash') || kLow.includes('token') || kLow.includes('nonce'))) {
                hasSingleUseHash = true;
            }
        }
        form.querySelectorAll('input[type="hidden"]').forEach(inp => {
            const name = (inp.getAttribute('name') || '').toLowerCase();
            const val = (inp.value || '').trim();
            if (name && name !== 'csrftoken' && /^[a-f0-9]{32}$/i.test(val)) {
                hasSingleUseHash = true;
            }
        });
        return { entries, hasSingleUseHash };
    }

    function popularSelectComOpcoes(destino, origem, fallbackHtml = '') {
        if (origem && origem.options.length > 0) {
            destino.innerHTML = origem.innerHTML;
        } else if (fallbackHtml) {
            destino.innerHTML = fallbackHtml;
        }
    }

    function aplicarPerfilProducao(tipo, emitirFeedback = true) {
        const alvoMaq = tipo === 'mdb' ? 'MDB' : 'PULSO';
        const alvoProt = tipo === 'mdb' ? 'MDB' : 'POLTRONA';

        const selecionarPorTexto = (sel, termo) => {
            const opts = Array.from(sel.options);
            const opt = opts.find(o => normalizarTexto(o.text) === termo) ||
                        opts.find(o => normalizarTexto(o.text).includes(termo));
            if (opt) sel.value = opt.value;
        };

        selecionarPorTexto(selTipoMaq, alvoMaq);
        selecionarPorTexto(selTipoProt, alvoProt);
        atualizarDestaquePerfis();
        atualizarResumoAvancado();
        salvarPreferencias();
        atualizarValidacaoEProntidao(false);
        if (emitirFeedback) tocarSom('scan');
    }

    async function sincronizarOpcoesComErp(forcar = false) {
        if (estadoSync === 'loading') return;
        if (estadoSync === 'ok' && !forcar) return;

        estadoSync = 'loading';
        erroSyncDetalhe = '';
        atualizarStatusHeader();
        atualizarValidacaoEProntidao(false);

        try {
            const res = await fetchErp(ADD_TERMINAL_URL, { timeout: FETCH_TIMEOUT_MS });
            if (res.error) {
                estadoSync = 'net_error';
                erroSyncDetalhe = res.error;
                atualizarStatusHeader();
                atualizarValidacaoEProntidao(false);
                log(`✗ Erro de conexão ao sincronizar: ${res.error}`, '#ef4444');
                return;
            }
            if (respostaEhTelaLogin(res, res.text)) {
                estadoSync = 'expired';
                atualizarStatusHeader();
                atualizarValidacaoEProntidao(false);
                log('⚠️ Sessão expirada ao sincronizar /henger/add-terminal-payblu.', '#f59e0b');
                return;
            }
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const doc = sharedParser.parseFromString(res.text, 'text/html');
            formTemplateSnapshot = extrairSnapshotFormulario(doc);
            logDebug(() => `Snapshot capturado (${formTemplateSnapshot?.entries.length || 0} campos, hashSingleUse=${Boolean(formTemplateSnapshot?.hasSingleUseHash)})`);

            popularSelectComOpcoes(
                selTipoMaq,
                doc.querySelector('select[name="tipo_maquina"]'),
                '<option value="0">MDB</option><option value="1">2 pressionamentos</option><option value="2">Pulso</option>'
            );
            popularSelectComOpcoes(
                selTipoProt,
                doc.querySelector('select[name="tipo_protocolo"]'),
                '<option value="0">MDB</option><option value="1">Poltrona</option>'
            );
            popularSelectComOpcoes(
                selCategoria,
                doc.querySelector('select[name="form_category"]'),
                '<option value="1">Padrão</option><option value="2">Vending</option><option value="3">Grua</option><option value="4">Lavanderia</option>'
            );
            popularSelectComOpcoes(selConfig, doc.querySelector('select[name="configuracao"]'));
            popularSelectComOpcoes(selEvadts, doc.querySelector('select[name="evadts_protocolo"]'));

            const realPlano = doc.querySelector('select[name="tipo"]') || doc.querySelector('select[name="plano"]');
            popularSelectComOpcoes(selPlano, realPlano, '<option value="134">Dispositivo PayBlu Comodato</option>');

            let planoEscolhido = '';
            for (const o of selPlano.options) {
                const txt = normalizarTexto(o.text);
                if (txt.includes('DISPOSITIVO PAYBLU') && txt.includes('COMODATO') && !txt.includes('FIDELIDADE')) {
                    planoEscolhido = o.value;
                    break;
                }
            }
            if (planoEscolhido) selPlano.value = planoEscolhido;

            if (prefsSalvas.categoria && Array.from(selCategoria.options).some(o => o.value === prefsSalvas.categoria)) {
                selCategoria.value = prefsSalvas.categoria;
            } else {
                const optVend = Array.from(selCategoria.options).find(o => normalizarTexto(o.text).includes('VENDING'));
                if (optVend) selCategoria.value = optVend.value;
            }

            if (prefsSalvas.tipoMaquina && Array.from(selTipoMaq.options).some(o => o.value === prefsSalvas.tipoMaquina)) {
                selTipoMaq.value = prefsSalvas.tipoMaquina;
            }
            if (prefsSalvas.tipoProtocolo && Array.from(selTipoProt.options).some(o => o.value === prefsSalvas.tipoProtocolo)) {
                selTipoProt.value = prefsSalvas.tipoProtocolo;
            }
            if (prefsSalvas.configuracao && Array.from(selConfig.options).some(o => o.value === prefsSalvas.configuracao)) {
                selConfig.value = prefsSalvas.configuracao;
            } else if (Array.from(selConfig.options).some(o => o.value === '0')) {
                selConfig.value = '0';
            }
            if (prefsSalvas.evadtsProtocolo && Array.from(selEvadts.options).some(o => o.value === prefsSalvas.evadtsProtocolo)) {
                selEvadts.value = prefsSalvas.evadtsProtocolo;
            } else if (Array.from(selEvadts.options).some(o => o.value === '0')) {
                selEvadts.value = '0';
            }

            // Lista oficial de Operadores EXCLUSIVAMENTE do <select name="operador"> do HTML
            const realOp = doc.querySelector('select[name="operador"], select#operador');
            if (realOp && realOp.options.length > 1) {
                listaOperadores = Array.from(realOp.options)
                    .filter(o => o.value && o.value.trim() !== '')
                    .map(o => ({ oid: o.value.trim(), nome: o.text.replace(/\s+/g, ' ').trim() }));
            }

            const oidAtual = inputOperador.value.trim() || '999';
            const opMatch = listaOperadores.find(o => o.oid === oidAtual);
            operadorSelecionado = opMatch || { oid: oidAtual, nome: oidAtual === '999' ? 'VendPago' : `Operador #${oidAtual}` };
            opStatusEl.className = 'vp-op-status ok';
            opStatusEl.textContent = `✓ #${operadorSelecionado.oid} — ${operadorSelecionado.nome}`;

            await carregarClientesDoOperador(operadorSelecionado.oid);

            estadoSync = 'ok';
            atualizarStatusHeader();
            atualizarDestaquePerfis();
            atualizarResumoAvancado();
            atualizarValidacaoEProntidao(false);
            log(`✓ ERP sincronizado (${listaOperadores.length} operadores · Plano: ${obterTextoSelect(selPlano)})`, '#10b981');
        } catch (err) {
            if (err?.isSessionExpired) {
                estadoSync = 'expired';
            } else {
                estadoSync = 'net_error';
                erroSyncDetalhe = err.message;
                log(`✗ Erro na sincronização: ${err.message}`, '#ef4444');
            }
            atualizarStatusHeader();
            atualizarValidacaoEProntidao(false);
        }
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
        operadorSelecionado = { oid: String(oid), nome: String(nome) };
        inputOperador.value = operadorSelecionado.oid;
        opSuggestions.style.display = 'none';
        opStatusEl.className = 'vp-op-status ok';
        opStatusEl.textContent = `✓ #${operadorSelecionado.oid} — ${operadorSelecionado.nome}`;
        atualizarResumoAvancado();
        try {
            await carregarClientesDoOperador(operadorSelecionado.oid);
        } catch (err) {
            if (err?.isSessionExpired) {
                estadoSync = 'expired';
                atualizarStatusHeader();
                atualizarValidacaoEProntidao(false);
            }
        }
    }

    inputOperador.addEventListener('input', () => {
        clearTimeout(timerOp);
        timerOp = setTimeout(() => {
            const termo = inputOperador.value.trim();
            if (!termo) {
                opStatusEl.className = 'vp-op-status warn';
                opStatusEl.textContent = 'Informe um operador (padrão 999)';
                opSuggestions.style.display = 'none';
                atualizarValidacaoEProntidao(false);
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
                if (operadorSelecionado.oid !== melhor.oid) {
                    selecionarOperador(melhor.oid, melhor.nome);
                }
            } else {
                opSuggestions.innerHTML = encontrados.map(o => `
                    <div class="vp-op-item" data-oid="${escHtml(o.oid)}" data-nome="${escHtml(o.nome)}">
                        <span>${escHtml(o.nome)}</span>
                        <span class="vp-op-item-id">#${escHtml(o.oid)}</span>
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
    // MOTOR DE ENVIO + DETECÇÃO INTELIGENTE DE DUPLICIDADE & CONSULTA ERP
    // =========================================================================
    const PADROES_DUPLICIDADE = [
        'ja cadastrado', 'ja existe', 'duplicad', 'em uso', 'ja utilizad',
        'ja vinculad', 'existe um terminal', 'registro ja', 'ja possui'
    ];

    function normalizarBusca(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function extrairErrosDomErp(doc) {
        const itens = [];
        const ignorar = 'Ocorreu um erro durante a requisição';

        doc.querySelectorAll('ul.errors li, .errors li').forEach(li => {
            const txt = li.textContent.replace(/\s+/g, ' ').trim();
            if (!txt || txt.includes(ignorar)) return;
            const dd = li.closest('dd');
            const dt = dd ? dd.previousElementSibling : null;
            const grp = li.closest('.form-group');
            const lbl = (dt?.textContent || grp?.querySelector('label')?.textContent || '')
                .replace(/[*:]/g, '').replace(/\s+/g, ' ').trim();
            const fieldHint = (dd?.id || grp?.querySelector('input, select')?.getAttribute('name') || '').toLowerCase();
            const texto = lbl ? `${lbl}: ${txt}` : txt;
            if (!itens.some(x => x.texto === texto)) {
                itens.push({ texto, lbl, fieldHint });
            }
        });

        const seletores = ['.alert-danger', '.has-error .help-block', '.vendpago-alert--danger', '.vendpago-alert-danger', '.invalid-feedback'];
        for (const sel of seletores) {
            doc.querySelectorAll(sel).forEach(el => {
                const txt = el.textContent.replace(/\s+/g, ' ').trim();
                if (!txt || txt.includes(ignorar)) return;
                if (!itens.some(x => x.texto.includes(txt) || txt.includes(x.texto))) {
                    itens.push({ texto: txt, lbl: '', fieldHint: '' });
                }
            });
        }
        return itens;
    }

    function classificarDuplicidadeErp(errosItens) {
        if (!errosItens || errosItens.length === 0) return null;

        let temDuplicidade = false;
        let conflitoMac = false;
        let conflitoNum = false;

        for (const item of errosItens) {
            const norm = normalizarBusca(`${item.lbl} ${item.fieldHint} ${item.texto}`);
            const ehDup = PADROES_DUPLICIDADE.some(p => norm.includes(p));
            if (!ehDup) continue;
            temDuplicidade = true;

            if (/(mac|mac_address|endereco mac)/.test(norm)) conflitoMac = true;
            if (/(identificador|nserial|serial|numero|maquina|payblu)/.test(norm)) conflitoNum = true;
        }

        if (!temDuplicidade) return null;
        const conflito = (conflitoMac && conflitoNum) ? 'ambos'
            : (conflitoMac ? 'mac' : (conflitoNum ? 'numero' : 'indefinido'));
        return {
            conflito,
            mensagemErp: errosItens.map(x => x.texto).join(' | ')
        };
    }

    async function consultarLinhaTabelaTerminais({ mac = '', numeroPayBlu = '', serial = '' }) {
        const searchParams = new URLSearchParams({
            pagina: '1', limit: '50',
            mac_address: mac ? mac.toLowerCase() : '',
            serial: serial || '',
            numero_payblu: numeroPayBlu || '',
            nome_operador: '', sistema: '', form_category: '5',
            status: '', plano: '', plano_ativo: '', pesquisa: 'Pesquisar'
        });

        const res = await fetchErp(`${ORIGIN}/henger/terminais`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: searchParams.toString(),
            timeout: 12000
        });

        if (res.error) return null;
        if (respostaEhTelaLogin(res, res.text)) throw new ErpSessionExpiredError();
        if (!res.ok) return null;

        const doc = sharedParser.parseFromString(res.text, 'text/html');
        const rows = Array.from(doc.querySelectorAll('table.vendpago-table tbody tr, table tbody tr'));
        const macLow = mac.toLowerCase();
        const numAlvo = String(numeroPayBlu || serial || '').trim();

        for (const tr of rows) {
            const rowTxtLow = tr.textContent.toLowerCase();
            if (macLow && !rowTxtLow.includes(macLow)) continue;
            const tds = tr.querySelectorAll('td');
            const numCell = tds[2] ? tds[2].textContent.trim() : '';
            if (!macLow && numAlvo && numCell !== numAlvo && !rowTxtLow.includes(numAlvo.toLowerCase())) continue;

            const mMacRow = tr.textContent.match(/([0-9a-f]{2}:){5}[0-9a-f]{2}/i);
            const planoNome = tds[3] ? tds[3].textContent.trim() : '';
            const opTitle = tr.querySelector('.vendpago-table-title')?.textContent?.trim() || '';
            const opSub = tr.querySelector('.vendpago-table-subtitle')?.textContent?.trim() || '';
            const mOidSub = opSub.match(/#(\d+)/);
            const statusTexto = tds[6] ? tds[6].textContent.replace(/\s+/g, ' ').trim() : '';

            const btnVisualiza = tr.querySelector('.visualiza-terminal');
            const oid = btnVisualiza?.getAttribute('data-oid') || (mOidSub ? mOidSub[1] : '');
            const linkEdit = tr.querySelector('a[href*="/henger/edit-terminal-"]');
            const editHref = linkEdit ? linkEdit.getAttribute('href') : '';
            const editUrl = editHref ? (editHref.startsWith('http') ? editHref : `${ORIGIN}${editHref}`) : '';

            return {
                encontrado: true,
                macEncontrado: mMacRow ? mMacRow[0].toUpperCase() : mac.toUpperCase(),
                oid: String(oid || ''),
                operadorNome: opTitle || (oid ? `Operador #${oid}` : ''),
                numeroPayBlu: numCell,
                planoNome,
                statusTexto,
                editUrl
            };
        }
        return null;
    }

    async function enriquecerTerminalExistente(mac, numero, conflito = 'indefinido') {
        try {
            if (conflito === 'numero') {
                const porNum = (numero ? await consultarLinhaTabelaTerminais({ numeroPayBlu: numero }) : null) ||
                               (numero ? await consultarLinhaTabelaTerminais({ serial: numero }) : null);
                if (porNum) return porNum;
                if (mac) return await consultarLinhaTabelaTerminais({ mac });
                return null;
            }
            const porMac = mac ? await consultarLinhaTabelaTerminais({ mac }) : null;
            if (porMac) return porMac;
            if (numero) {
                return (await consultarLinhaTabelaTerminais({ numeroPayBlu: numero })) ||
                       (await consultarLinhaTabelaTerminais({ serial: numero }));
            }
            return null;
        } catch (err) {
            if (err?.isSessionExpired) throw err;
            logDebug(() => `Falha ao enriquecer terminal existente (${mac}): ${err.message}`);
            return null;
        }
    }

    function formatarDetalheExistente(conflito, info, mensagemErp, macAlvo, numAlvo) {
        if (!info) return mensagemErp || 'Terminal já cadastrado no ERP';

        const opParte = info.oid
            ? (info.operadorNome ? `Op #${info.oid} (${info.operadorNome})` : `Op #${info.oid}`)
            : (info.operadorNome || '');

        if (conflito === 'numero' && info.macEncontrado && info.macEncontrado !== macAlvo.toUpperCase()) {
            const partes = [`Nº ${numAlvo || info.numeroPayBlu} já em uso no MAC ${info.macEncontrado}`];
            if (opParte) partes.push(opParte);
            if (info.statusTexto) partes.push(info.statusTexto);
            return partes.join(' · ');
        }

        const prefixo = conflito === 'ambos'
            ? 'MAC e Nº já cadastrados'
            : (conflito === 'numero' ? `Nº ${numAlvo || info.numeroPayBlu} já cadastrado` : 'MAC já cadastrado');
        const partes = [prefixo];
        if (opParte) partes.push(opParte);
        if (info.numeroPayBlu) partes.push(`Nº ${info.numeroPayBlu}`);
        if (info.statusTexto) partes.push(info.statusTexto);
        return partes.join(' · ');
    }

    async function runPool(items, concurrency = 1, workerFn, spacingMs = 150) {
        let cursor = 0;
        const limite = Math.max(1, Math.min(concurrency, items.length));
        const workers = Array.from({ length: limite }, async () => {
            while (!cancelarLote) {
                if (pausaPromise) await pausaPromise;
                if (cancelarLote) return;
                const idx = cursor++;
                if (idx >= items.length) return;
                await workerFn(items[idx], idx);
                if (spacingMs > 0 && !cancelarLote && cursor < items.length) {
                    await sleep(spacingMs);
                }
            }
        });
        await Promise.all(workers);
    }

    function montarParamsCadastro(snapshotEntries, mac, numero, config) {
        const params = new URLSearchParams();
        for (const [k, v] of snapshotEntries) {
            params.append(k, v);
        }

        lerCsrfDaPagina();
        if (csrfAtual) params.set('csrfToken', csrfAtual);

        params.set('mac_address', mac);
        params.set('identificador', numero);
        params.set('nserial', numero);
        params.set('operador', config.operador);
        params.set('cliente', config.clienteId);
        params.set('tipo', config.planoId);
        params.set('tipo_maquina', config.tipoMaquina);
        params.set('configuracao', config.configuracao);
        params.set('evadts_protocolo', config.evadtsProtocolo);
        params.set('versao', config.versao);
        params.set('creditomdb', config.creditoMdb);
        params.set('data_despache', '');
        params.set('timeout_confirmacao', config.timeoutConfirmacao);
        params.set('tipo_protocolo', config.tipoProtocolo);
        params.set('form_category', config.categoria);
        params.set('save', 'Salvar');
        return params;
    }

    async function atualizarSnapshotFormularioErp() {
        const getRes = await fetchErp(ADD_TERMINAL_URL, { timeout: FETCH_TIMEOUT_MS });
        if (getRes.error) throw new Error(getRes.error);
        if (respostaEhTelaLogin(getRes, getRes.text)) throw new ErpSessionExpiredError();
        if (!getRes.ok) throw new Error(`GET HTTP ${getRes.status}`);
        const doc = sharedParser.parseFromString(getRes.text, 'text/html');
        const snap = extrairSnapshotFormulario(doc);
        if (!snap) throw new Error('Formulário de cadastro não encontrado no ERP.');
        formTemplateSnapshot = snap;
        return snap;
    }

    async function cadastrarTerminalIndividual(mac, numero, config, tentativa = 1) {
        if (!formTemplateSnapshot || formTemplateSnapshot.hasSingleUseHash) {
            await atualizarSnapshotFormularioErp();
        }

        const params = montarParamsCadastro(formTemplateSnapshot.entries, mac, numero, config);
        logDebug(() => `POST ${ADD_TERMINAL_URL} | MAC=${mac} Nº=${numero} Op=${config.operador} Cli=${config.clienteId} Plano=${config.planoId}`);

        let postRes = await fetchErp(ADD_TERMINAL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString(),
            timeout: FETCH_TIMEOUT_MS
        });

        if ((postRes.error || postRes.status >= 500) && tentativa === 1 && !cancelarLote) {
            logDebug(() => `Falha transitória (${postRes.error || 'HTTP ' + postRes.status}). Retry em 350ms...`);
            await sleep(350);
            postRes = await fetchErp(ADD_TERMINAL_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: params.toString(),
                timeout: FETCH_TIMEOUT_MS
            });
        }

        if (postRes.error) throw new Error(postRes.error);
        if (respostaEhTelaLogin(postRes, postRes.text)) throw new ErpSessionExpiredError();

        const postDoc = sharedParser.parseFromString(postRes.text, 'text/html');
        const errosItens = extrairErrosDomErp(postDoc);
        const redirecionouSucesso = postRes.url.includes('/henger/terminais') ||
                                    Boolean(postDoc.querySelector('#pesquisaTerminais'));
        const alertSucesso = Boolean(postDoc.querySelector('.alert-success')) && errosItens.length === 0;

        if (redirecionouSucesso || alertSucesso) return;

        const novoSnap = extrairSnapshotFormulario(postDoc);
        if (novoSnap) formTemplateSnapshot = novoSnap;

        const dupInfo = classificarDuplicidadeErp(errosItens);
        if (dupInfo) {
            throw new TerminalAlreadyExistsError(dupInfo.conflito, dupInfo.mensagemErp);
        }

        const msgErro = errosItens.map(x => x.texto).join(' | ');
        const erroCsrf = postRes.status === 403 || /csrf|token\s*(inv[áa]lido|expirado)|hash/i.test(msgErro);

        if (erroCsrf && tentativa === 1) {
            logDebug(() => `Erro de CSRF/Hash detectado em ${mac}. Renovando GET e tentando 1x...`);
            await atualizarSnapshotFormularioErp();
            return cadastrarTerminalIndividual(mac, numero, config, 2);
        }

        throw new Error(msgErro || `ERP recusou cadastro (HTTP ${postRes.status})`);
    }

    // =========================================================================
    // LISTA DE RESULTADOS O(1) (DOCUMENTFRAGMENT + MAP)
    // =========================================================================
    function prepararListaResultados(pares) {
        rowNodesByIdx.clear();
        resultListEl.innerHTML = '';
        const frag = document.createDocumentFragment();

        pares.forEach((par, idx) => {
            const rowEl = document.createElement('div');
            rowEl.className = 'vp-res-row';

            const iconEl = document.createElement('span');
            iconEl.className = 'vp-res-icon';
            iconEl.textContent = '•';

            const content = document.createElement('div');
            content.className = 'vp-res-content';

            const top = document.createElement('div');
            top.className = 'vp-res-top';

            const pairEl = document.createElement('span');
            pairEl.className = 'vp-res-pair';
            pairEl.textContent = par.numero ? `${par.mac} ➔ Nº ${par.numero}` : par.mac;

            const topRight = document.createElement('div');
            topRight.className = 'vp-res-top-right';

            const linkEl = document.createElement('a');
            linkEl.className = 'vp-res-link';
            linkEl.target = '_blank';
            linkEl.rel = 'noopener noreferrer';
            linkEl.innerHTML = `Abrir ${svgIcon('extLink', 10)}`;

            const badgeEl = document.createElement('span');
            badgeEl.className = 'vp-res-badge';
            badgeEl.textContent = 'Na fila';

            const msgEl = document.createElement('div');
            msgEl.className = 'vp-res-msg';
            msgEl.textContent = 'Aguardando...';

            topRight.appendChild(linkEl);
            topRight.appendChild(badgeEl);
            top.appendChild(pairEl);
            top.appendChild(topRight);
            content.appendChild(top);
            content.appendChild(msgEl);
            rowEl.appendChild(iconEl);
            rowEl.appendChild(content);

            rowNodesByIdx.set(idx, { rowEl, iconEl, badgeEl, linkEl, msgEl });
            frag.appendChild(rowEl);
        });

        resultListEl.appendChild(frag);
    }

    function atualizarLinhaResultado(idx, status, texto, opts = {}) {
        const ref = rowNodesByIdx.get(idx);
        if (!ref) return;
        const labels = {
            queued: 'Na fila',
            running: opts.badge || 'Gravando',
            ok: opts.badge || 'Cadastrado',
            exists: 'Já cadastrado',
            err: 'Falhou'
        };
        ref.rowEl.className = `vp-res-row ${status}`;
        ref.badgeEl.textContent = labels[status] || status;
        ref.msgEl.textContent = texto;

        if (opts.editUrl) {
            ref.linkEl.href = opts.editUrl;
            ref.linkEl.classList.add('show');
        } else {
            ref.linkEl.removeAttribute('href');
            ref.linkEl.classList.remove('show');
        }

        if (status === 'ok') ref.iconEl.innerHTML = svgIcon('check', 12);
        else if (status === 'exists') ref.iconEl.innerHTML = svgIcon('alert', 12);
        else if (status === 'err') ref.iconEl.innerHTML = svgIcon('close', 12);
        else if (status === 'running') ref.iconEl.innerHTML = svgIcon('refresh', 11, 'vp-spin');
        else ref.iconEl.textContent = '•';

        if (status === 'running') {
            ref.rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    function atualizarContadoresMonitor(ok, exists = 0, fail = 0) {
        monOkEl.textContent = `✓ ${ok} OK`;
        monOkEl.classList.toggle('show', ok > 0);
        monExistsEl.textContent = exists === 1 ? '⚠ 1 já existe' : `⚠ ${exists} já existem`;
        monExistsEl.classList.toggle('show', exists > 0);
        monErrEl.textContent = fail === 1 ? '✗ 1 Falha' : `✗ ${fail} Falhas`;
        monErrEl.classList.toggle('show', fail > 0);
    }

    // =========================================================================
    // EVENTOS (SMART PASTE, AUTO-FORMATAÇÃO, SEQUÊNCIA, DEDUP, LOTE)
    // =========================================================================
    txtMacs.addEventListener('paste', (e) => {
        if (executandoLote) return;
        const clip = e.clipboardData?.getData('text') || '';
        const linhas = limparInvisiveis(clip).split('\n').map(l => l.trim()).filter(Boolean);
        const linhasDuplas = linhas.filter(l => /[\t;]/.test(l));

        if (linhasDuplas.length > 0) {
            e.preventDefault();
            const novosMacs = [];
            const novosNums = [];
            for (const linha of linhas) {
                const partes = linha.split(/[\t;]+/).map(p => p.trim()).filter(Boolean);
                if (partes.length >= 2) {
                    const macFmt = formatarLinhaMac(partes[0]);
                    const numFmt = partes[1].replace(/\D/g, '');
                    if (macFmt) novosMacs.push(macFmt);
                    if (numFmt) novosNums.push(numFmt);
                } else if (partes.length === 1) {
                    const macFmt = formatarLinhaMac(partes[0]);
                    if (macFmt) novosMacs.push(macFmt);
                }
            }
            const macsAtuais = txtMacs.value.trim();
            const numsAtuais = txtNums.value.trim();
            txtMacs.value = macsAtuais ? `${macsAtuais}\n${novosMacs.join('\n')}` : novosMacs.join('\n');
            if (novosNums.length > 0) {
                txtNums.value = numsAtuais ? `${numsAtuais}\n${novosNums.join('\n')}` : novosNums.join('\n');
            }
            atualizarValidacaoEProntidao(true);
            const qtdImp = Math.min(novosMacs.length, novosNums.length);
            mostrarToast(`${qtdImp} ${qtdImp === 1 ? 'par importado' : 'pares importados'} da planilha`);
        }
    });

    txtMacs.addEventListener('input', () => {
        if (executandoLote) return;
        const posAntes = txtMacs.selectionStart;
        const valorAntes = txtMacs.value;
        const hexAntesCursor = limparInvisiveis(valorAntes.slice(0, posAntes)).replace(/[^0-9a-fA-F\n]/g, '').length;

        const valorFormatado = formatarTextoMacsPreservandoLinhas(valorAntes);
        if (valorFormatado !== valorAntes) {
            txtMacs.value = valorFormatado;
            let novaPos = 0;
            let cont = 0;
            while (novaPos < valorFormatado.length && cont < hexAntesCursor) {
                if (/[0-9A-F\n]/i.test(valorFormatado[novaPos])) cont++;
                novaPos++;
            }
            txtMacs.setSelectionRange(novaPos, novaPos);
        }
        atualizarValidacaoEProntidao(true);
    });

    txtNums.addEventListener('input', () => {
        if (executandoLote) return;
        const limpo = limparInvisiveis(txtNums.value).replace(/[^\d\n]/g, '');
        if (limpo !== txtNums.value) {
            const pos = txtNums.selectionStart;
            txtNums.value = limpo;
            txtNums.setSelectionRange(Math.min(pos, limpo.length), Math.min(pos, limpo.length));
        }
        atualizarValidacaoEProntidao(false);
    });

    clearMacsBtn.addEventListener('click', () => {
        if (executandoLote) return;
        txtMacs.value = '';
        atualizarValidacaoEProntidao(false);
        txtMacs.focus();
    });

    btnSeq.addEventListener('click', () => {
        if (executandoLote) return;
        const aberto = seqBar.classList.toggle('open');
        if (aberto) {
            const primeiroAtual = txtNums.value.split('\n').map(n => n.replace(/\D/g, '')).find(Boolean);
            if (primeiroAtual && !seqStartInput.value) seqStartInput.value = primeiroAtual;
            seqStartInput.focus();
            seqStartInput.select();
        }
    });

    function aplicarSequenciaNumeros() {
        const st = analisarListasPareamento();
        const qtd = st.linhasMac.length;
        const inicioStr = seqStartInput.value.replace(/\D/g, '');
        if (!inicioStr) {
            mostrarToast('Informe o número inicial.');
            seqStartInput.focus();
            return;
        }
        if (qtd === 0) {
            mostrarToast('Adicione os MACs primeiro.');
            txtMacs.focus();
            return;
        }
        const inicio = BigInt(inicioStr);
        const largura = inicioStr.length;
        const seq = [];
        for (let i = 0; i < qtd; i++) {
            const val = (inicio + BigInt(i)).toString();
            seq.push(inicioStr.startsWith('0') ? val.padStart(largura, '0') : val);
        }
        txtNums.value = seq.join('\n');
        seqBar.classList.remove('open');
        tocarSom('scan');
        atualizarValidacaoEProntidao(false);
        mostrarToast(`Sequência gerada (${seq[0]} → ${seq[seq.length - 1]})`);
    }

    seqApplyBtn.addEventListener('click', aplicarSequenciaNumeros);
    seqStartInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            aplicarSequenciaNumeros();
        }
    });

    btnDedup.addEventListener('click', () => {
        if (executandoLote) return;
        const macs = limparInvisiveis(txtMacs.value).split('\n').map(l => formatarLinhaMac(l)).filter(Boolean);
        const nums = limparInvisiveis(txtNums.value).split('\n').map(l => l.replace(/\D/g, '')).filter(Boolean);
        const mesmaQtd = macs.length === nums.length;

        const vistosMac = new Set();
        const vistosNum = new Set();
        const macsLimpos = [];
        const numsLimpos = [];

        if (mesmaQtd) {
            for (let i = 0; i < macs.length; i++) {
                if (vistosMac.has(macs[i]) || vistosNum.has(nums[i])) continue;
                vistosMac.add(macs[i]);
                vistosNum.add(nums[i]);
                macsLimpos.push(macs[i]);
                numsLimpos.push(nums[i]);
            }
        } else {
            for (const m of macs) if (!vistosMac.has(m)) { vistosMac.add(m); macsLimpos.push(m); }
            for (const n of nums) if (!vistosNum.has(n)) { vistosNum.add(n); numsLimpos.push(n); }
        }

        txtMacs.value = macsLimpos.join('\n');
        txtNums.value = numsLimpos.join('\n');
        atualizarValidacaoEProntidao(false);
        mostrarToast('Duplicados removidos');
    });

    profPulsoBtn.addEventListener('click', () => aplicarPerfilProducao('pulso', true));
    profMdbBtn.addEventListener('click', () => aplicarPerfilProducao('mdb', true));

    advToggle.addEventListener('click', () => {
        const aberto = advBox.classList.toggle('open');
        advToggle.setAttribute('aria-expanded', aberto ? 'true' : 'false');
        advToggleLbl.textContent = aberto ? 'Recolher ▴' : 'Avançado ▾';
    });

    [selTipoMaq, selTipoProt, selCategoria, selCliente, selPlano, selConfig, selEvadts].forEach(el => {
        el.addEventListener('change', () => {
            atualizarDestaquePerfis();
            atualizarResumoAvancado();
            salvarPreferencias();
            atualizarValidacaoEProntidao(false);
        });
    });

    [inputVersao, inputCreditoMdb, inputTimeout].forEach(el => {
        el.addEventListener('input', () => {
            salvarPreferencias();
            atualizarResumoAvancado();
        });
    });

    function fecharMenuOpcoes() {
        optsMenu.classList.remove('open');
        btnOpts.setAttribute('aria-expanded', 'false');
    }

    btnOpts.addEventListener('click', (e) => {
        e.stopPropagation();
        const aberto = optsMenu.classList.toggle('open');
        btnOpts.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });

    syncPill.addEventListener('click', () => sincronizarOpcoesComErp(true));
    menuCheckExists.addEventListener('click', () => {
        fecharMenuOpcoes();
        verificarExistentesEmLote();
    });
    menuResync.addEventListener('click', () => {
        fecharMenuOpcoes();
        sincronizarOpcoesComErp(true);
    });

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
            if (!executandoLote) definirRightView('config');
            else definirMonitorTab('summary');
        } else {
            definirRightView('monitor', 'log');
        }
    });

    btnCopyLog.addEventListener('click', () => {
        navigator.clipboard.writeText(logBox.innerText).then(() => mostrarToast('Log copiado'));
    });

    btnClearLog.addEventListener('click', () => {
        logBox.innerHTML = '';
    });

    btnOpenLogin.addEventListener('click', () => {
        window.open(`${ORIGIN}/auth/login`, '_blank', 'noopener');
    });

    btnResume.addEventListener('click', async () => {
        btnResume.disabled = true;
        btnResume.textContent = 'Verificando...';
        try {
            const g = getGuard();
            if (g && typeof g.recoverErp === 'function') {
                await g.recoverErp().catch(() => false);
            }
            const res = await fetchErp(ADD_TERMINAL_URL, { timeout: 10000 });
            if (!res.error && !respostaEhTelaLogin(res, res.text) && res.ok) {
                const doc = sharedParser.parseFromString(res.text, 'text/html');
                const snap = extrairSnapshotFormulario(doc);
                if (snap) formTemplateSnapshot = snap;
                estadoSync = 'ok';
                atualizarStatusHeader();
                log('▶️ Sessão confirmada! Retomando lote...', '#10b981');
                liberarPausaSessao(true);
            } else {
                mostrarToast('Faça login na aba aberta e clique em Continuar.');
            }
        } finally {
            btnResume.disabled = false;
            btnResume.innerHTML = `${svgIcon('play', 12)} Continuar Lote`;
        }
    });

    btnRemoveExists.addEventListener('click', () => {
        if (existentesUltimoLote.size === 0 || executandoLote) return;
        const macs = limparInvisiveis(txtMacs.value).split('\n').map(l => formatarLinhaMac(l)).filter(Boolean);
        const nums = limparInvisiveis(txtNums.value).split('\n').map(l => l.replace(/\D/g, '')).filter(Boolean);
        const mesmaQtd = macs.length === nums.length;

        const macsRestantes = [];
        const numsRestantes = [];
        let removidos = 0;

        for (let i = 0; i < macs.length; i++) {
            if (existentesUltimoLote.has(macs[i])) {
                removidos++;
                continue;
            }
            macsRestantes.push(macs[i]);
            if (mesmaQtd) numsRestantes.push(nums[i]);
        }

        txtMacs.value = macsRestantes.join('\n');
        if (mesmaQtd) txtNums.value = numsRestantes.join('\n');

        existentesUltimoLote.clear();
        atualizarBarraPosLote();
        definirRightView('config');
        atualizarValidacaoEProntidao(false);
        mostrarToast(`${removidos} terminal(is) já cadastrado(s) removido(s) da lista`);
    });

    btnRetry.addEventListener('click', () => {
        if (falhasUltimoLote.length === 0 || executandoLote) return;
        const qtd = falhasUltimoLote.length;
        txtMacs.value = falhasUltimoLote.map(f => f.mac).join('\n');
        txtNums.value = falhasUltimoLote.map(f => f.numero).join('\n');
        falhasUltimoLote = [];
        atualizarBarraPosLote();
        definirRightView('config');
        atualizarValidacaoEProntidao(false);
        mostrarToast(`${qtd} falha(s) carregada(s) para reprocessar`);
    });

    btnReloadErp.addEventListener('click', () => window.location.reload());

    btnStop.addEventListener('click', () => {
        cancelarLote = true;
        btnStop.disabled = true;
        liberarPausaSessao(false);
        log('⏹️ Parada solicitada! Aguardando terminal atual...', '#f59e0b');
    });

    // =========================================================================
    // VERIFICAÇÃO PRÉVIA OPCIONAL (MENU ⚙ OPÇÕES -> VERIFICAR SE JÁ EXISTEM)
    // =========================================================================
    async function verificarExistentesEmLote() {
        if (executandoLote) return;
        const st = analisarListasPareamento();
        if (st.macsValidos.length === 0) {
            mostrarToast('Adicione pelo menos um MAC válido para verificar.');
            return;
        }

        const itens = st.macsValidos.map((mac, i) => ({
            mac,
            numero: st.linhasNum[i] || ''
        }));

        cancelarLote = false;
        executandoLote = true;
        falhasUltimoLote = [];
        existentesUltimoLote.clear();
        sucessosUltimoLote = 0;

        ocultarPausaSessao();
        atualizarBarraPosLote();
        atualizarContadoresMonitor(0, 0, 0);
        progressBar.style.width = '0%';
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;

        prepararListaResultados(itens);
        definirRightView('monitor', 'summary');
        atualizarEstadoExecucaoUI(true);

        logBox.innerHTML = '';
        log(`🔎 Verificando ${itens.length} equipamento(s) em /henger/terminais (sequencial protegido)...`, '#38bdf8');

        let livres = 0;
        let existem = 0;
        let erros = 0;
        let proc = 0;

        await runPool(itens, 1, async (item, idx) => {
            if (cancelarLote) return;
            monStatusEl.className = 'vp-mon-status';
            monStatusEl.textContent = `Verificando ${proc + 1} de ${itens.length}...`;
            monCurrentEl.textContent = item.mac;
            monCurrentEl.classList.add('show');
            atualizarLinhaResultado(idx, 'running', 'Consultando ERP...', { badge: 'Verificando' });

            while (!cancelarLote) {
                try {
                    const info = await consultarLinhaTabelaTerminais({ mac: item.mac });
                    if (info?.encontrado) {
                        const detalhe = formatarDetalheExistente('mac', info, '', item.mac, item.numero);
                        atualizarLinhaResultado(idx, 'exists', detalhe, { editUrl: info.editUrl });
                        log(`⚠ ${item.mac} · ${detalhe}`, '#f59e0b');
                        existentesUltimoLote.add(item.mac);
                        existem++;
                    } else {
                        atualizarLinhaResultado(idx, 'ok', 'Livre para cadastro', { badge: 'Livre' });
                        log(`✓ ${item.mac} · Livre para cadastro`, '#4ade80');
                        livres++;
                    }
                    break;
                } catch (err) {
                    if (err?.isSessionExpired) {
                        atualizarLinhaResultado(idx, 'queued', 'Pausado — aguardando login...');
                        const cont = await pausarPorSessaoExpirada('durante a verificação');
                        if (!cont || cancelarLote) return;
                        atualizarLinhaResultado(idx, 'running', 'Retomando consulta...', { badge: 'Verificando' });
                        continue;
                    }
                    atualizarLinhaResultado(idx, 'err', err.message || 'Erro ao consultar');
                    log(`✗ ${item.mac}: ${err.message}`, '#f87171');
                    erros++;
                    break;
                }
            }

            proc++;
            atualizarContadoresMonitor(livres, existem, erros);
            progressBar.style.width = `${Math.round((proc / itens.length) * 100)}%`;
        });

        ocultarPausaSessao();
        atualizarBarraPosLote();

        const partesStatus = [];
        if (livres > 0) partesStatus.push(`${livres} livre${livres === 1 ? '' : 's'}`);
        if (existem > 0) partesStatus.push(`${existem} já existe${existem === 1 ? '' : 'm'}`);
        if (erros > 0) partesStatus.push(`${erros} erro${erros === 1 ? '' : 's'}`);

        monStatusEl.className = `vp-mon-status ${cancelarLote ? 'warn' : (erros > 0 ? 'err' : (existem > 0 ? 'warn' : 'ok'))}`;
        monStatusEl.textContent = cancelarLote ? 'Verificação interrompida' : `Verificação: ${partesStatus.join(' · ') || 'concluída'}`;
        log(`🏁 Verificação concluída! Livres: ${livres} | Já existem: ${existem} | Erros: ${erros}`, existem > 0 ? '#f59e0b' : '#4ade80');

        if (!cancelarLote) {
            if (erros > 0) tocarSom('error');
            else if (existem > 0) tocarSom('warn');
            else if (livres > 0) tocarSom('success');
        }

        executandoLote = false;
        btnStop.style.display = 'none';
        atualizarEstadoExecucaoUI(false);
    }

    // =========================================================================
    // EXECUÇÃO DO LOTE
    // =========================================================================
    btnStart.addEventListener('click', async () => {
        const st = atualizarValidacaoEProntidao(false);
        if (!st.pronto) return;

        salvarPreferencias();
        fecharMenuOpcoes();

        const config = {
            operador: operadorSelecionado.oid || inputOperador.value.trim() || '999',
            clienteId: selCliente.value,
            planoId: selPlano.value,
            tipoMaquina: selTipoMaq.value,
            tipoProtocolo: selTipoProt.value,
            categoria: selCategoria.value,
            versao: inputVersao.value.trim() || 'AP',
            configuracao: selConfig.value || '0',
            evadtsProtocolo: selEvadts.value || '0',
            creditoMdb: inputCreditoMdb.value.trim() || '100',
            timeoutConfirmacao: inputTimeout.value.trim() || '90'
        };

        const pares = st.pares;
        cancelarLote = false;
        executandoLote = true;
        falhasUltimoLote = [];
        existentesUltimoLote.clear();
        sucessosUltimoLote = 0;

        ocultarPausaSessao();
        atualizarBarraPosLote();
        atualizarContadoresMonitor(0, 0, 0);
        progressBar.style.width = '0%';
        btnStop.style.display = 'inline-flex';
        btnStop.disabled = false;

        prepararListaResultados(pares);
        definirRightView('monitor', 'summary');
        atualizarEstadoExecucaoUI(true);

        logBox.innerHTML = '';
        log(`🚀 Iniciando cadastro de ${pares.length} terminal(is) · ${operadorSelecionado.nome} (#${config.operador}) · ${obterTextoSelect(selCliente)} · ${obterTextoSelect(selPlano)}`, '#38bdf8');

        try {
            await atualizarSnapshotFormularioErp();
            logDebug(() => formTemplateSnapshot.hasSingleUseHash
                ? 'Modo GET+POST por item (hash single-use detectado).'
                : 'Modo Turbo: reaproveitando snapshot do formulário (1 POST por terminal).');
        } catch (err) {
            if (err?.isSessionExpired) {
                const cont = await pausarPorSessaoExpirada('ao iniciar');
                if (!cont || cancelarLote) {
                    executandoLote = false;
                    btnStop.style.display = 'none';
                    atualizarEstadoExecucaoUI(false);
                    return;
                }
            } else {
                log(`✗ Falha ao preparar formulário: ${err.message}`, '#ef4444');
                monStatusEl.className = 'vp-mon-status err';
                monStatusEl.textContent = 'Erro ao iniciar lote';
                tocarSom('error');
                executandoLote = false;
                btnStop.style.display = 'none';
                atualizarEstadoExecucaoUI(false);
                return;
            }
        }

        let ok = 0;
        let exists = 0;
        let fail = 0;

        for (let i = 0; i < pares.length; i++) {
            if (cancelarLote) {
                log(`⏹️ Lote interrompido após ${i}/${pares.length}.`, '#f59e0b');
                break;
            }

            const { mac, numero } = pares[i];
            monStatusEl.className = 'vp-mon-status';
            monStatusEl.textContent = `Cadastrando ${i + 1} de ${pares.length}...`;
            monCurrentEl.textContent = `${mac} ➔ Nº ${numero}`;
            monCurrentEl.classList.add('show');

            atualizarLinhaResultado(i, 'running', 'Enviando cadastro ao ERP...');
            log(`(${i + 1}/${pares.length}) Gravando ${mac} ➔ Nº ${numero}...`, '#e2e8f0');

            while (!cancelarLote) {
                try {
                    await cadastrarTerminalIndividual(mac, numero, config, 1);
                    atualizarLinhaResultado(i, 'ok', `Cadastrado em ${operadorSelecionado.nome} · ${obterTextoSelect(selCliente)}`);
                    log(`✓ OK: ${mac} ➔ Nº ${numero}`, '#4ade80');
                    ok++;
                    sucessosUltimoLote = ok;
                    break;
                } catch (err) {
                    if (err?.isSessionExpired) {
                        atualizarLinhaResultado(i, 'queued', 'Pausado — aguardando login...');
                        const continuar = await pausarPorSessaoExpirada(`no item ${i + 1}/${pares.length}`);
                        if (!continuar || cancelarLote) break;
                        monStatusEl.className = 'vp-mon-status';
                        monStatusEl.textContent = `Cadastrando ${i + 1} de ${pares.length}...`;
                        atualizarLinhaResultado(i, 'running', 'Retomando envio...');
                        continue;
                    }

                    if (err?.isAlreadyExists) {
                        atualizarLinhaResultado(i, 'running', 'Já cadastrado — consultando detalhes no ERP...', { badge: 'Consultando' });
                        let info = null;
                        try {
                            info = await enriquecerTerminalExistente(mac, numero, err.conflito);
                        } catch (enrErr) {
                            if (enrErr?.isSessionExpired) {
                                const continuar = await pausarPorSessaoExpirada(`ao consultar ${mac}`);
                                if (continuar && !cancelarLote) {
                                    info = await enriquecerTerminalExistente(mac, numero, err.conflito).catch(() => null);
                                }
                            }
                        }
                        const detalhe = formatarDetalheExistente(err.conflito, info, err.mensagemErp, mac, numero);
                        atualizarLinhaResultado(i, 'exists', detalhe, { editUrl: info?.editUrl || '' });
                        log(`⚠ ${mac} (Nº ${numero}): ${detalhe}`, '#f59e0b');
                        existentesUltimoLote.add(mac);
                        exists++;
                        break;
                    }

                    atualizarLinhaResultado(i, 'err', err.message);
                    log(`✗ Falha em ${mac} (Nº ${numero}): ${err.message}`, '#f87171');
                    falhasUltimoLote.push({ mac, numero });
                    fail++;
                    break;
                }
            }

            atualizarContadoresMonitor(ok, exists, fail);
            progressBar.style.width = `${Math.round(((i + 1) / pares.length) * 100)}%`;
            if (!cancelarLote && i + 1 < pares.length) await sleep(120);
        }

        ocultarPausaSessao();
        atualizarBarraPosLote();

        const resumoPartes = [];
        if (ok > 0) resumoPartes.push(exists === 0 && fail === 0 ? `${ok} cadastrado${ok === 1 ? '' : 's'}` : `${ok} OK`);
        if (exists > 0) resumoPartes.push(`${exists} já existia${exists === 1 ? '' : 'm'}`);
        if (fail > 0) resumoPartes.push(`${fail} falha${fail === 1 ? '' : 's'}`);

        monStatusEl.className = `vp-mon-status ${cancelarLote ? 'warn' : (fail > 0 ? (ok > 0 ? 'warn' : 'err') : (exists > 0 ? 'warn' : 'ok'))}`;
        monStatusEl.textContent = cancelarLote
            ? 'Interrompido'
            : `Concluído: ${resumoPartes.join(' · ') || '0 itens'}`;

        log(`🏁 Finalizado! Cadastrados: ${ok} | Já existiam: ${exists} | Falhas: ${fail}`,
            fail === 0 && exists === 0 && ok > 0 ? '#4ade80' : '#f59e0b');

        if (!cancelarLote) {
            if (fail > 0) {
                tocarSom('error');
            } else if (exists > 0) {
                tocarSom('warn');
                if (ok > 0) mostrarToast(`${ok} cadastrado(s) · ${exists} já existia(m)`);
            } else if (ok > 0) {
                tocarSom('success');
                dispararConfete();
                mostrarToast(`${ok} PayBlu(s) cadastrado(s) com sucesso`);
            }
        }

        executandoLote = false;
        btnStop.style.display = 'none';
        atualizarEstadoExecucaoUI(false);
    });

    // =========================================================================
    // CONTROLE MODAL, ATALHOS (ALT+P / ESC) & INJEÇÃO VIA MUTATIONOBSERVER
    // =========================================================================
    async function abrirModal() {
        host.style.zIndex = '1000010';
        overlay.classList.add('open');
        atualizarIndicadoresOpcoes();
        atualizarValidacaoEProntidao(false);
        if (estadoSync !== 'ok') {
            await sincronizarOpcoesComErp(false);
        }
        if (!executandoLote) txtMacs.focus();
    }

    function fecharModal() {
        fecharMenuOpcoes();
        opSuggestions.style.display = 'none';
        overlay.classList.remove('open');
        host.style.zIndex = '999990';
    }

    btnClose.addEventListener('click', fecharModal);
    fallbackBtn.addEventListener('click', abrirModal);

    document.addEventListener('click', (e) => {
        const path = e.composedPath ? e.composedPath() : [];
        if (!path.some(el => el?.classList?.contains('vp-opts-wrap'))) fecharMenuOpcoes();
        if (!path.some(el => el?.classList?.contains('vp-op-wrap'))) opSuggestions.style.display = 'none';
    });

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'p') {
            e.preventDefault();
            if (overlay.classList.contains('open')) fecharModal();
            else abrirModal();
        } else if (e.key === 'Escape' && overlay.classList.contains('open')) {
            if (optsMenu.classList.contains('open')) fecharMenuOpcoes();
            else fecharModal();
        }
    });

    function injetarBotaoNativoOuFallback() {
        const headerRight = document.querySelector('.vendpago-page-header-right');
        const existente = document.getElementById('btn-lote-payblu-producao');

        if (headerRight) {
            fallbackBtn.classList.remove('visible');
            if (!existente) {
                const btn = document.createElement('button');
                btn.id = 'btn-lote-payblu-producao';
                btn.className = 'vendpago-btn';
                btn.type = 'button';
                btn.title = 'Abrir Cadastro de PayBlu em Lote (Alt+P)';
                btn.innerHTML = `${svgIcon('box', 15)} <span>Cadastro PayBlu em Lote</span>`;
                btn.addEventListener('click', abrirModal);
                headerRight.prepend(btn);
            }
        } else {
            fallbackBtn.classList.add('visible');
        }
    }

    let timerObs = null;
    const bodyObserver = new MutationObserver(() => {
        clearTimeout(timerObs);
        timerObs = setTimeout(injetarBotaoNativoOuFallback, 180);
    });
    if (document.body) {
        bodyObserver.observe(document.body, { childList: true, subtree: true });
    }
    function conectarStatusGuardiao() {
        const g = getGuard();
        if (!g || typeof g.onStatusChange !== 'function') return false;
        const aplicar = (st) => {
            if (!st) return;
            if (st.erp === 'err') {
                estadoSync = 'expired';
                atualizarStatusHeader();
            } else if (st.erp === 'ok' && estadoSync === 'expired') {
                estadoSync = 'ok';
                atualizarStatusHeader();
            }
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

    injetarBotaoNativoOuFallback();
    atualizarStatusHeader();
    atualizarIndicadoresOpcoes();
})();
