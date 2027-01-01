/*
 * Comportamento do site wellmint.com.br: aviso de cookies, medição (só depois do aceite), lista de espera e menu.
 * Editado em scripts/site/site.js e copiado para site/site.js por scripts/build-site.mjs, que preenche o CFG abaixo.
 *
 * REGRA: nenhuma ferramenta de audiência ou de anúncios é carregada antes de a pessoa aceitar no aviso.
 * Recusar custa o mesmo toque que aceitar. O e-mail da lista de espera nunca é enviado a essas ferramentas.
 */
(function () {
  'use strict';
  let CFG = {"contato":"contato@wellmint.com.br","lista":{"url":"https://radxckyrkrhsfwoxshxw.supabase.co/rest/v1/rpc/entrar_na_lista_de_espera","confirma":"https://radxckyrkrhsfwoxshxw.supabase.co/functions/v1/lista-confirmacao","sair":"https://radxckyrkrhsfwoxshxw.supabase.co/rest/v1/rpc/sair_da_lista_de_espera","chave":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhZHhja3lya3Joc2Z3b3hzaHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1ODAwOTIsImV4cCI6MjExMjE1NjA5Mn0._SLiQYnIZ0l6XjPnC4H_qvqz6zQhEfPqB8k3b80Puws"},"posthog":{"token":"phc_qphvLgpFuJUwpUhVCBWzRDZHWLMnY8x8DBGR9df9HmAW","host":"https://eu.i.posthog.com"},"meta":"","tiktok":"","google":[],"googleConversaoLista":""};
  let CHAVE = 'wm-cookies';
  let VERSAO = 1; // aumente se as categorias mudarem: o aviso volta a aparecer para todo mundo
  let doc = document;
  let $ = function (s, el) { return (el || doc).querySelector(s); };
  let $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  doc.documentElement.classList.add('js');
  // Páginas que recebem dados de acesso no endereço (confirmação de e-mail) nunca carregam medição.
  let SEM = doc.documentElement.hasAttribute('data-sem-medicao');

  /* ---------- Escolha de cookies ---------- */
  function ler() {
    try {
      let v = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      return v && v.v === VERSAO ? v : null;
    } catch (_e) { return null; }
  }
  function gravar(audiencia, anuncios) {
    let v = { v: VERSAO, audiencia: !!audiencia, anuncios: !!anuncios, em: new Date().toISOString().slice(0, 10) };
    try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (_e) { /* navegador sem armazenamento: vale só nesta página */ }
    return v;
  }
  let escolha = ler();
  let ligado = { audiencia: false, anuncios: false };

  /* ---------- Ferramentas (só entram depois do aceite) ---------- */
  function script(src, attrs) {
    let s = doc.createElement('script');
    s.async = true; s.src = src;
    for (let k in attrs || {}) s.setAttribute(k, attrs[k]);
    doc.head.appendChild(s);
    return s;
  }

  // PostHog: contagem de visitas e de onde elas vêm (servidores na União Europeia).
  function ligarPostHog() {
    let c = CFG.posthog;
    if (!c || !c.token || window.posthog) return;
    // Fila oficial do PostHog: guarda as chamadas até a biblioteca chegar.
    let ph = (window.posthog = []);
    ph._i = []; ph.__SV = 1;
    'capture register opt_in_capturing opt_out_capturing reset'.split(' ').forEach(function (m) {
      ph[m] = function () { ph.push([m].concat(Array.prototype.slice.call(arguments))); };
    });
    ph.init = function (token, opts, nome) { ph._i.push([token, opts, nome]); };
    script(c.host.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js', { crossorigin: 'anonymous' });
    ph.init(c.token, {
      api_host: c.host,
      person_profiles: 'identified_only', // visitas anônimas, sem perfil de pessoa
      autocapture: false,                 // nada de capturar cliques ou campos sozinho
      capture_pageview: true,
      capture_pageleave: true,
      disable_session_recording: true,    // não grava a tela
      disable_surveys: true,
    });
    ph.register({ origem: 'site' });
  }

  // Google: Ads (AW-...) depende de "anúncios"; Analytics (G-...) depende de "audiência".
  function ligarGoogle() {
    let ids = (CFG.google || []).filter(function (id) {
      return id.indexOf('G-') === 0 ? escolha.audiencia : escolha.anuncios;
    });
    if (!ids.length) return;
    let novo = !window.gtag;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    if (novo) {
      // Modo de consentimento do Google: tudo negado por padrão, liberado só o que foi aceito.
      window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    }
    let anuncio = escolha.anuncios ? 'granted' : 'denied';
    window.gtag('consent', 'update', { ad_storage: anuncio, ad_user_data: anuncio, ad_personalization: anuncio, analytics_storage: escolha.audiencia ? 'granted' : 'denied' });
    if (novo) {
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ids[0]));
      window.gtag('js', new Date());
    }
    ids.forEach(function (id) {
      if (ligarGoogle.feitos.indexOf(id) < 0) { window.gtag('config', id); ligarGoogle.feitos.push(id); }
    });
  }
  ligarGoogle.feitos = [];

  // Pixel do Meta (Facebook e Instagram). Confira o código com o que o Gerenciador de Eventos mostra ao criar o pixel.
  function ligarMeta() {
    if (!CFG.meta || window.fbq) return;
    const n = (window.fbq = function () {
      if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments);
    });
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    script('https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', CFG.meta);
    window.fbq('track', 'PageView');
  }

  // Pixel do TikTok. Confira o código com o que o TikTok Ads mostra ao criar o pixel.
  function ligarTikTok() {
    if (!CFG.tiktok || window.ttq) return;
    let ttq = (window.ttq = []);
    window.TiktokAnalyticsObject = 'ttq';
    ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
    ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
    ttq.methods.forEach(function (m) { ttq.setAndDefer(ttq, m); });
    ttq.instance = function (t) {
      let e = ttq._i[t] || [];
      ttq.methods.forEach(function (m) { ttq.setAndDefer(e, m); });
      return e;
    };
    ttq.load = function (id, opts) {
      let url = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      ttq._i = ttq._i || {}; ttq._i[id] = []; ttq._i[id]._u = url;
      ttq._t = ttq._t || {}; ttq._t[id] = +new Date();
      ttq._o = ttq._o || {}; ttq._o[id] = opts || {};
      script(url + '?sdkid=' + encodeURIComponent(id) + '&lib=ttq');
    };
    ttq.load(CFG.tiktok);
    ttq.page();
  }

  function aplicar() {
    if (!escolha || SEM) return;
    if (escolha.audiencia && !ligado.audiencia) { ligado.audiencia = true; ligarPostHog(); }
    if (escolha.anuncios && !ligado.anuncios) { ligado.anuncios = true; ligarMeta(); ligarTikTok(); }
    if (escolha.audiencia || escolha.anuncios) ligarGoogle();
  }

  /** Registra uma ação do site nas ferramentas que a pessoa aceitou. Nunca recebe e-mail nem texto digitado. */
  function evento(nome, props) {
    if (!escolha || SEM) return;
    props = props || {};
    if (escolha.audiencia && window.posthog) window.posthog.capture(nome, props);
    if (window.gtag && (escolha.audiencia || escolha.anuncios)) {
      window.gtag('event', nome === 'lista_de_espera_entrou' ? 'generate_lead' : nome, props);
      if (nome === 'lista_de_espera_entrou' && escolha.anuncios && CFG.googleConversaoLista) window.gtag('event', 'conversion', { send_to: CFG.googleConversaoLista });
    }
    if (escolha.anuncios) {
      if (window.fbq && nome === 'lista_de_espera_entrou') window.fbq('track', 'Lead');
      else if (window.fbq) window.fbq('trackCustom', nome, props);
      if (window.ttq) window.ttq.track(nome === 'lista_de_espera_entrou' ? 'SubmitForm' : 'ClickButton', props);
    }
  }

  // Ao desligar uma categoria, apaga os cookies que ela deixou e recarrega a página sem a ferramenta.
  function limpar(prefixos) {
    let host = location.hostname;
    let dominios = ['', host, '.' + host, '.' + host.split('.').slice(-3).join('.'), '.' + host.split('.').slice(-2).join('.')];
    doc.cookie.split(';').forEach(function (c) {
      let nome = c.split('=')[0].trim();
      if (!prefixos.some(function (p) { return nome.indexOf(p) === 0; })) return;
      dominios.forEach(function (d) { doc.cookie = nome + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : ''); });
    });
    try {
      Object.keys(localStorage).forEach(function (k) { if (prefixos.some(function (p) { return k.indexOf(p) === 0; })) localStorage.removeItem(k); });
    } catch (_e) { /* sem armazenamento */ }
  }
  let COOKIES = { audiencia: ['ph_', '_ga'], anuncios: ['_fbp', '_fbc', '_ttp', '_tt_', '_gcl', 'ttcsid'] };

  function decidir(audiencia, anuncios) {
    let antes = escolha;
    escolha = gravar(audiencia, anuncios);
    let desligou = false;
    ['audiencia', 'anuncios'].forEach(function (cat) {
      if (antes && antes[cat] && !escolha[cat]) { limpar(COOKIES[cat]); desligou = true; }
    });
    fecharAviso();
    if (desligou && (ligado.audiencia || ligado.anuncios)) { location.reload(); return; }
    aplicar();
  }

  /* ---------- Aviso e janela de preferências ---------- */
  let aviso = $('#cookies');
  let pref = $('#cookies-pref');
  function fecharAviso() { if (aviso) aviso.hidden = true; }
  function abrirPref() {
    if (!pref) return;
    $('#ck-audiencia').checked = !!(escolha && escolha.audiencia);
    $('#ck-anuncios').checked = !!(escolha && escolha.anuncios);
    if (pref.showModal) pref.showModal(); else pref.setAttribute('open', '');
  }
  function fecharPref() { if (pref.close) pref.close(); else pref.removeAttribute('open'); }

  if (aviso && !SEM) {
    if (!escolha) aviso.hidden = false;
    $('[data-ck=aceitar]', aviso).addEventListener('click', function () { decidir(true, true); });
    $('[data-ck=recusar]', aviso).addEventListener('click', function () { decidir(false, false); });
    $('[data-ck=escolher]', aviso).addEventListener('click', abrirPref);
  }
  // O aviso nunca fica em cima do campo de e-mail nem do botão da lista de espera: quando a rolagem os leva para baixo
  // dele, ele sai da frente e volta assim que há espaço. Enquanto isso nada é medido, porque ainda não houve escolha.
  if (aviso && !SEM && !escolha) {
    let alvos = $$('form.lista input[type=email], form.lista button[type=submit]');
    let marcado = false;
    let darLugar = function () {
      marcado = false;
      if (aviso.hidden) return;
      let a = aviso.getBoundingClientRect(), folga = 8;
      aviso.classList.toggle('cede', alvos.some(function (el) {
        let r = el.getBoundingClientRect();
        return r.width > 0 && r.left < a.right + folga && r.right > a.left - folga && r.top < a.bottom + folga && r.bottom > a.top - folga;
      }));
    };
    let pedir = function () { if (!marcado) { marcado = true; requestAnimationFrame(darLugar); } };
    if (alvos.length) {
      darLugar();
      window.addEventListener('scroll', pedir, { passive: true });
      window.addEventListener('resize', pedir);
      window.addEventListener('load', pedir);
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(pedir);
    }
  }
  if (pref) {
    $('[data-ck=salvar]', pref).addEventListener('click', function (e) {
      e.preventDefault(); fecharPref(); decidir($('#ck-audiencia').checked, $('#ck-anuncios').checked);
    });
    $('[data-ck=aceitar]', pref).addEventListener('click', function (e) { e.preventDefault(); fecharPref(); decidir(true, true); });
    $('[data-ck=recusar]', pref).addEventListener('click', function (e) { e.preventDefault(); fecharPref(); decidir(false, false); });
    pref.addEventListener('click', function (e) { if (e.target === pref) fecharPref(); }); // toque fora da janela fecha
  }
  $$('[data-abre-cookies]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); abrirPref(); }); });
  aplicar();

  /* ---------- Lista de espera ---------- */
  // De qual campanha a visita veio (utm_source, utm_medium, utm_campaign, utm_content). Só é usado com "audiência" aceita.
  function origem() {
    if (!escolha || !escolha.audiencia) return null;
    let q = new URLSearchParams(location.search);
    let partes = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map(function (k) { return (q.get(k) || '').slice(0, 40); });
    return partes.join('') ? partes.join('|') : null;
  }
  $$('form.lista').forEach(function (form) {
    let erro = $('.lista-erro', form.parentNode);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      let dados = new FormData(form);
      let email = String(dados.get('email') || '').trim();
      if (dados.get('site')) return; // campo invisível: só robô preenche
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { mostrarErro('Confira o e-mail e tente de novo.'); return; }
      let botao = $('button[type=submit]', form);
      botao.disabled = true;
      let plataforma = String(dados.get('plataforma') || 'nao_sei');
      let envio = CFG.lista && CFG.lista.url
        ? fetch(CFG.lista.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', apikey: CFG.lista.chave, authorization: 'Bearer ' + CFG.lista.chave },
            body: JSON.stringify({ p_email: email, p_plataforma: plataforma, p_origem: origem() }),
          }).then(function (r) {
            if (!r.ok) throw new Error('http ' + r.status);
            // pede o e-mail de confirmação; se este pedido falhar, a inscrição continua valendo
            if (CFG.lista.confirma) {
              fetch(CFG.lista.confirma, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: CFG.lista.chave, authorization: 'Bearer ' + CFG.lista.chave }, body: '{}' }).catch(function () {});
            }
          })
        : new Promise(function (ok) { setTimeout(ok, 500); }); // prévia: nada é enviado
      envio.then(function () {
        let ok = doc.createElement('p');
        ok.className = 'lista-ok'; ok.setAttribute('role', 'status');
        ok.textContent = CFG.lista && CFG.lista.url
          ? 'Pronto! Seu benefício está guardado: 14 dias grátis e R$ 60 a menos no primeiro ano. Mandamos uma confirmação para o seu e-mail, e o código chega no dia do lançamento.'
          : 'Pronto! (Prévia do site: nenhum e-mail foi guardado.)';
        form.replaceWith(ok);
        if (erro) erro.hidden = true;
        evento('lista_de_espera_entrou', { plataforma: plataforma });
      }).catch(function () {
        botao.disabled = false;
        mostrarErro('Não deu certo agora. Tente de novo em instantes ou escreva para ' + CFG.contato + '.');
      });
      function mostrarErro(t) { if (erro) { erro.textContent = t; erro.hidden = false; } }
    });
  });
  $$('[data-loja]').forEach(function (a) { a.addEventListener('click', function () { evento('clique_loja', { loja: a.getAttribute('data-loja') }); }); });

  /* ---------- Sair da lista de espera (página sair-da-lista.html) ---------- */
  // O código chega no link do e-mail de confirmação; a página já o tirou do endereço e guardou em window.__sair.
  let botaoSair = $('#sair-botao');
  if (botaoSair) {
    let mostrar = function (id) {
      ['sair-pergunta', 'sair-pronto', 'sair-sem-codigo'].forEach(function (x) { let el = $('#' + x); if (el) el.hidden = x !== id; });
    };
    let codigo = window.__sair || '';
    if (!codigo) mostrar('sair-sem-codigo');
    botaoSair.addEventListener('click', function () {
      let erroSair = $('#sair-erro');
      botaoSair.disabled = true;
      let pedido = CFG.lista && CFG.lista.sair
        ? fetch(CFG.lista.sair, {
            method: 'POST',
            headers: { 'content-type': 'application/json', apikey: CFG.lista.chave, authorization: 'Bearer ' + CFG.lista.chave },
            body: JSON.stringify({ p_codigo: codigo }),
          }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); })
        : new Promise(function (ok) { setTimeout(ok, 500); }); // prévia: nada é enviado
      pedido.then(function () { mostrar('sair-pronto'); }).catch(function () {
        botaoSair.disabled = false;
        if (erroSair) { erroSair.textContent = 'Não deu certo agora. Tente de novo em instantes ou escreva para ' + CFG.contato + '.'; erroSair.hidden = false; }
      });
    });
  }

  /* ---------- Menu, cabeçalho, vídeos e entrada suave ---------- */
  let topo = $('.top'), menu = $('#menu'), botaoMenu = $('.menu-btn');
  if (topo) {
    let rolou = function () { topo.classList.toggle('rolou', window.scrollY > 8); };
    window.addEventListener('scroll', rolou, { passive: true }); rolou();
  }
  if (menu && botaoMenu) {
    botaoMenu.addEventListener('click', function () {
      let aberto = menu.classList.toggle('aberto');
      botaoMenu.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    });
    menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') { menu.classList.remove('aberto'); botaoMenu.setAttribute('aria-expanded', 'false'); } });
  }

  /* ---------- Movimento: entrada discreta ao descer a página, grifo e contagem ---------- */
  let calmo = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let temIO = 'IntersectionObserver' in window;
  window.__wm = 1; // avisa o script do <head> de que este arquivo carregou

  // Os vídeos só carregam e tocam quando aparecem na tela (sem som, em repetição).
  if (temIO) {
    let tocar = new IntersectionObserver(function (itens) {
      itens.forEach(function (i) {
        let v = i.target;
        if (i.isIntersecting && !calmo) { let p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
      });
    }, { threshold: 0.35 });
    $$('video[data-auto]').forEach(function (v) { tocar.observe(v); });
  }

  // O que anima na página inicial. Pedido do Pedro (19/12/2026): discreto na descida e nada na subida.
  // Cada item entra uma vez só, ao chegar à tela pela parte de baixo, e depois fica parado. O que entra pela
  // parte de cima (rolando para cima, ou depois de um salto na página) aparece pronto, sem animação.
  // Os itens da abertura já saem do molde com a classe "anima", para não piscarem ao carregar.
  const ANIMA = '.fato, .videos, .passo, .plano, .faq details, .cofre li, .medalha, .minutos div, ' +
    '.texto > .pill, .texto > h2, .texto > .lead, .texto .checks li, .aviso, .sec-head > *, .inclui li, ' +
    '.faixa > div:first-child > *, .cofre > div > *, .cena, .pratos, ' +
    '.final > .pill, .final > h2, .final > .lead, .final > .lista, .final > .note';

  if (!$('.hero') || calmo || !temIO) {
    // Outras páginas, movimento reduzido ou navegador antigo: tudo visível, sem animação.
    $$('.anima, .anima-grifo').forEach(function (el) { el.classList.add('visto', 'ja'); });
    return;
  }

  $$(ANIMA).forEach(function (el) { el.classList.add('anima'); });
  $$('h1 mark, h2 mark').forEach(function (el) { el.classList.add('anima-grifo'); });

  // Contagem dos números (132, 100, 26, 14 dias, 10 e 20 minutos) na primeira vez em que aparecem.
  function contar(el) {
    let alvo = el.querySelector('b');
    let m = alvo && alvo.textContent.match(/^(\d+)(.*)$/);
    if (!m) return;
    let final = alvo.textContent, fim = +m[1], resto = m[2], t0 = performance.now(), dur = 800;
    (function passo(t) {
      let k = Math.max(0, Math.min(1, (t - t0) / dur)), suave = 1 - Math.pow(1 - k, 3);
      alvo.textContent = Math.round(fim * suave) + resto;
      if (k < 1) requestAnimationFrame(passo); else alvo.textContent = final;
    })(t0);
  }

  let faltam = $$('.anima, .anima-grifo');
  let ultimoY = window.scrollY, subindo = false, marcado = false;
  let ver;
  function mostrar(el, semAnimar, ordem) {
    let onde = faltam.indexOf(el);
    if (onde < 0) return;
    faltam.splice(onde, 1);
    ver.unobserve(el);
    if (semAnimar) el.classList.add('ja');
    else {
      el.style.setProperty('--i', ordem);
      if (el.matches('.fato, .minutos div')) contar(el);
    }
    el.classList.add('visto');
  }
  ver = new IntersectionObserver(function (itens) {
    let ordem = 0;
    itens.forEach(function (i) {
      if (!i.isIntersecting) return;
      let porCima = subindo || i.boundingClientRect.top < 0;
      mostrar(i.target, porCima, porCima ? 0 : Math.min(ordem++, 4));
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  faltam.forEach(function (el) { ver.observe(el); });

  // Ao rolar: o que ficou para cima da tela sem ter sido visto, e tudo o que aparece enquanto a pessoa sobe,
  // fica visível direto. Quando não falta mais nada, para de escutar a rolagem.
  function varrer() {
    marcado = false;
    let alto = window.innerHeight;
    faltam.slice().forEach(function (el) {
      let r = el.getBoundingClientRect();
      if (r.bottom < 0 || (subindo && r.top < alto)) mostrar(el, true, 0);
    });
    if (!faltam.length) window.removeEventListener('scroll', aoRolar);
  }
  function aoRolar() {
    let y = window.scrollY;
    if (y !== ultimoY) subindo = y < ultimoY;
    ultimoY = y;
    if (!marcado) { marcado = true; requestAnimationFrame(varrer); }
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  varrer();
})();
