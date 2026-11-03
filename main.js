/* =========================================================
   Digital Affiliate — main.js
   Floating support chat (all pages)
   ========================================================= */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://wqbncuypryuvlmmaasjv.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_LWIJ_plmtEhG_waEtGIu_g_BxBdxuVi';

  var client = null;
  try {
    if (window.supabaseClient) {
      client = window.supabaseClient;
    } else if (window.supabase && window.supabase.createClient) {
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      window.supabaseClient = client;
    }
  } catch (e) {}

  function lang() {
    return localStorage.getItem('lang') || 'en';
  }

  function t(key) {
    var L = {
      en: {
        title: 'Support',
        sub: 'We typically reply within a few minutes',
        welcome: 'Hi! Send us a message and our team will reply shortly.',
        placeholder: 'How can we help you today?',
        send: 'Send',
        offline: 'Could not send. Check your connection.',
        sending: 'Sending...'
      },
      de: {
        title: 'Support',
        sub: 'Wir antworten in der Regel in wenigen Minuten',
        welcome: 'Hallo! Senden Sie uns eine Nachricht und unser Team antwortet in Kürze.',
        placeholder: 'Wie können wir Ihnen helfen?',
        send: 'Senden',
        offline: 'Senden fehlgeschlagen. Verbindung prüfen.',
        sending: 'Senden...'
      }
    };
    var pack = L[lang()] || L.en;
    return pack[key] || L.en[key] || key;
  }

  function sessionId() {
    var id = localStorage.getItem('da_support_session');
    if (!id) {
      id = 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      localStorage.setItem('da_support_session', id);
    }
    return id;
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function timeStr(d) {
    try {
      var dt = d ? new Date(d) : new Date();
      return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function ensureDom() {
    if (document.getElementById('daChatBtn')) return;

    var btn = document.createElement('button');
    btn.id = 'daChatBtn';
    btn.className = 'da-chat-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Support');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
      '</svg><span class="da-chat-dot" id="daChatDot"></span>';
    document.body.appendChild(btn);

    var bg = document.createElement('div');
    bg.id = 'daChatBg';
    bg.className = 'da-chat-modal-bg';
    bg.innerHTML =
      '<div class="da-chat-modal" id="daChatModal">' +
      '  <div class="da-chat-head">' +
      '    <div>' +
      '      <div class="title" id="daChatTitle"></div>' +
      '      <div class="sub" id="daChatSub"></div>' +
      '    </div>' +
      '    <button type="button" class="da-chat-close" id="daChatClose">×</button>' +
      '  </div>' +
      '  <div class="da-chat-body" id="daChatBody"></div>' +
      '  <div class="da-chat-input-area">' +
      '    <input id="daChatInput" type="text" autocomplete="off" />' +
      '    <button type="button" class="da-chat-send" id="daChatSend"></button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(bg);

    applyI18n();
    restoreBtnPosition();
    bindEvents();
  }

  function applyI18n() {
    var title = document.getElementById('daChatTitle');
    var sub = document.getElementById('daChatSub');
    var input = document.getElementById('daChatInput');
    var send = document.getElementById('daChatSend');
    if (title) title.textContent = t('title');
    if (sub) sub.textContent = t('sub');
    if (input) input.placeholder = t('placeholder');
    if (send) send.textContent = t('send');
  }

  function updateChatSize() {
    var bg = document.getElementById('daChatBg');
    var modal = document.getElementById('daChatModal');
    var body = document.getElementById('daChatBody');
    if (!bg || !modal || !body) return;
    var count = body.querySelectorAll('.da-msg').length;
    if (count >= 4) {
      bg.classList.add('da-fullscreen');
      modal.classList.add('da-expanded');
    } else {
      bg.classList.remove('da-fullscreen');
      modal.classList.remove('da-expanded');
    }
  }

  function appendMsg(text, who, at) {
    var body = document.getElementById('daChatBody');
    if (!body) return;
    var div = document.createElement('div');
    div.className = 'da-msg ' + (who === 'user' ? 'user' : 'admin');
    div.innerHTML = escapeHtml(text) + '<span class="time">' + escapeHtml(timeStr(at)) + '</span>';
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
    updateChatSize();
  }

  function showWelcome() {
    var body = document.getElementById('daChatBody');
    if (!body) return;
    if (body.querySelector('[data-welcome]')) return;
    var div = document.createElement('div');
    div.className = 'da-msg admin';
    div.setAttribute('data-welcome', '1');
    div.innerHTML = escapeHtml(t('welcome')) + '<span class="time">' + escapeHtml(timeStr()) + '</span>';
    body.appendChild(div);
  }

  async function currentUserInfo() {
    var info = {
      user_id: null,
      email: localStorage.getItem('userEmail') || null,
      user_name: localStorage.getItem('userFirstName') || null
    };
    if (!client) return info;
    try {
      var auth = await client.auth.getUser();
      var u = auth.data && auth.data.user;
      if (u) {
        info.user_id = u.id;
        info.email = u.email || info.email;
        var meta = u.user_metadata || {};
        info.user_name = meta.first_name || info.user_name;
      }
    } catch (e) {}
    return info;
  }

  async function loadMessages() {
    var body = document.getElementById('daChatBody');
    if (!body || !client) {
      showWelcome();
      return;
    }
    body.innerHTML = '';
    showWelcome();

    var info = await currentUserInfo();
    try {
      var q = client
        .from('support_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(200);

      if (info.user_id) {
        q = q.eq('user_id', info.user_id);
      } else {
        q = q.eq('session_id', sessionId());
      }

      var res = await q;
      var rows = res.data || [];
      rows.forEach(function (m) {
        var who = (m.sender === 'admin' || m.is_admin) ? 'admin' : 'user';
        if (m.message) appendMsg(m.message, who, m.created_at);
      });
      updateChatSize();
    } catch (e) {
      console.error(e);
    }
  }

  var sending = false;

  async function sendMessage() {
    if (sending) return;
    var input = document.getElementById('daChatInput');
    if (!input) return;
    var text = (input.value || '').trim();
    if (!text) return;

    sending = true;
    var btn = document.getElementById('daChatSend');
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('sending');
    }

    appendMsg(text, 'user', new Date().toISOString());
    input.value = '';

    try {
      if (!client) throw new Error('no client');
      var info = await currentUserInfo();
      var row = {
        message: text,
        sender: 'user',
        is_admin: false,
        session_id: sessionId(),
        user_id: info.user_id,
        email: info.email,
        user_name: info.user_name
      };
      var ins = await client.from('support_messages').insert(row);
      if (ins.error) throw ins.error;
    } catch (err) {
      console.error(err);
      appendMsg(t('offline') + (err && err.message ? ' (' + err.message + ')' : ''), 'admin');
    }

    sending = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = t('send');
    }
  }

  function openChat() {
    var bg = document.getElementById('daChatBg');
    if (!bg) return;
    applyI18n();
    bg.classList.add('show');
    loadMessages();
    setTimeout(function () {
      var input = document.getElementById('daChatInput');
      if (input) input.focus();
    }, 200);
  }

  function closeChat() {
    var bg = document.getElementById('daChatBg');
    var modal = document.getElementById('daChatModal');
    if (bg) {
      bg.classList.remove('show');
      bg.classList.remove('da-fullscreen');
    }
    if (modal) modal.classList.remove('da-expanded');
  }

  /* ---- Draggable button ---- */
  function restoreBtnPosition() {
    var btn = document.getElementById('daChatBtn');
    if (!btn) return;
    try {
      var raw = localStorage.getItem('da_chat_btn_pos');
      if (!raw) return;
      var pos = JSON.parse(raw);
      if (typeof pos.left === 'number' && typeof pos.top === 'number') {
        btn.style.left = pos.left + 'px';
        btn.style.top = pos.top + 'px';
        btn.style.right = 'auto';
        btn.style.bottom = 'auto';
      }
    } catch (e) {}
  }

  function saveBtnPosition(left, top) {
    try {
      localStorage.setItem('da_chat_btn_pos', JSON.stringify({ left: left, top: top }));
    } catch (e) {}
  }

  function bindDrag(btn) {
    var dragging = false;
    var moved = false;
    var startX = 0;
    var startY = 0;
    var origLeft = 0;
    var origTop = 0;

    function point(e) {
      if (e.touches && e.touches[0]) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      return { x: e.clientX, y: e.clientY };
    }

    function onStart(e) {
      var p = point(e);
      dragging = true;
      moved = false;
      startX = p.x;
      startY = p.y;
      var rect = btn.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      btn.style.left = origLeft + 'px';
      btn.style.top = origTop + 'px';
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
    }

    function onMove(e) {
      if (!dragging) return;
      var p = point(e);
      var dx = p.x - startX;
      var dy = p.y - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      e.preventDefault();
      var left = origLeft + dx;
      var top = origTop + dy;
      var maxL = window.innerWidth - btn.offsetWidth;
      var maxT = window.innerHeight - btn.offsetHeight;
      left = Math.max(0, Math.min(maxL, left));
      top = Math.max(0, Math.min(maxT, top));
      btn.style.left = left + 'px';
      btn.style.top = top + 'px';
    }

    function onEnd() {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        var rect = btn.getBoundingClientRect();
        saveBtnPosition(rect.left, rect.top);
      } else {
        openChat();
      }
    }

    btn.addEventListener('mousedown', onStart);
    btn.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchend', onEnd);
  }

  function bindEvents() {
    var btn = document.getElementById('daChatBtn');
    var bg = document.getElementById('daChatBg');
    var close = document.getElementById('daChatClose');
    var send = document.getElementById('daChatSend');
    var input = document.getElementById('daChatInput');

    if (btn) bindDrag(btn);
    if (close) close.addEventListener('click', closeChat);
    if (bg) {
      bg.addEventListener('click', function (e) {
        if (e.target === bg && !bg.classList.contains('da-fullscreen')) closeChat();
      });
    }
    if (send) send.addEventListener('click', sendMessage);
    if (input) {
      input.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') sendMessage();
      });
    }
  }

  function subscribeRealtime() {
    if (!client) return;
    try {
      client
        .channel('user-support-chat')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'support_messages' },
          function (payload) {
            var m = payload.new;
            if (!m) return;
            currentUserInfo().then(function (info) {
              var mine =
                (info.user_id && m.user_id === info.user_id) ||
                (m.session_id && m.session_id === sessionId());
              if (!mine) return;
              if (m.sender === 'admin' || m.is_admin) {
                var bg = document.getElementById('daChatBg');
                if (bg && bg.classList.contains('show')) {
                  appendMsg(m.message, 'admin', m.created_at);
                } else {
                  var dot = document.getElementById('daChatDot');
                  if (dot) dot.classList.add('show');
                }
              }
            });
          }
        )
        .subscribe();
    } catch (e) {}
  }

  function init() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', init);
      return;
    }
    // skip admin pages
    var page = (location.pathname.split('/').pop() || '').toLowerCase();
    if (page.indexOf('admin') !== -1) return;

    ensureDom();
    subscribeRealtime();
  }

  init();

  window.DASupport = {
    open: openChat,
    close: closeChat,
    reload: loadMessages
  };
})();