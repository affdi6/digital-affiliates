/* =========================================================
   DIGITAL AFFILIATE — AUTH GUARD
   Chrome-friendly: no false kicks to login
   ========================================================= */

(function() {
  'use strict';
  
  var SUPABASE_URL = 'https://wqbncuypryuvlmmaasjv.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_LWIJ_plmtEhG_waEtGIu_g_BxBdxuVi';
  
  var page = (window.location.pathname.split('/').pop() || 'index').toLowerCase();
  page = page.replace(/\.html$/, '');
  
  var publicPages = [
    '',
    'index',
    'login',
    'signup',
    'register',
    'forgot',
    'forgotten-verify',
    'verify',
    'reset',
    'reset-password',
    'admin-login'
  ];
  
  if (publicPages.indexOf(page) !== -1) return;
  
  var softPages = ['invest-success', 'withdraw-pending'];
  
  function looksLoggedIn() {
    try {
      if (localStorage.getItem('userId')) return true;
      if (localStorage.getItem('userEmail')) return true;
      if (localStorage.getItem('userFirstName')) return true;
      
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i) || '';
        if (
          key.indexOf('auth-token') !== -1 ||
          key.indexOf('supabase.auth') !== -1 ||
          key.indexOf('sb-') === 0
        ) {
          var val = localStorage.getItem(key);
          if (val && val.length > 20) return true;
        }
      }
    } catch (e) {}
    return false;
  }
  
  // Never hide the page for long — show immediately if login data exists
  if (looksLoggedIn()) {
    document.documentElement.classList.add('da-auth-ready');
  }
  
  function goLogin() {
    if (page === 'login') return;
    window.location.replace('login.html');
  }
  
  function waitForSupabase(cb, n) {
    n = n || 0;
    if (window.supabase) {
      cb();
      return;
    }
    if (n >= 40) {
      // Library missing — stay if we already look logged in
      if (!looksLoggedIn() && softPages.indexOf(page) === -1) goLogin();
      return;
    }
    setTimeout(function() {
      waitForSupabase(cb, n + 1);
    }, 25);
  }
  
  function makeClient() {
    if (window.supabaseClient) return window.supabaseClient;
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage
      }
    });
  }
  
  async function readUser(client) {
    try {
      var s = await client.auth.getSession();
      if (s.data && s.data.session && s.data.session.user) {
        return s.data.session.user;
      }
    } catch (e) {}
    try {
      var u = await client.auth.getUser();
      if (u.data && u.data.user) return u.data.user;
    } catch (e) {}
    return null;
  }
  
  waitForSupabase(async function() {
    try {
      var client = makeClient();
      var user = await readUser(client);
      
      if (!user) {
        await new Promise(function(r) {
          setTimeout(r, 200);
        });
        user = await readUser(client);
      }
      
      if (user) {
        window.DA_AUTH_USER = user;
        try {
          localStorage.setItem('userId', user.id);
          if (user.email) localStorage.setItem('userEmail', user.email);
        } catch (e) {}
        return;
      }
      
      // Soft success pages
      if (softPages.indexOf(page) !== -1) {
        if (
          localStorage.getItem('lastInvestment') ||
          localStorage.getItem('lastWithdraw')
        ) {
          return;
        }
      }
      
      /*
        IMPORTANT FOR CHROME:
        If the app still has user data from login,
        DO NOT force login. Session may refresh later.
      */
      if (looksLoggedIn()) {
        return;
      }
      
      // Only real logged-out users go to login
      goLogin();
    } catch (err) {
      console.error('Auth guard error:', err);
      // On error: never kick if we still look logged in
      if (!looksLoggedIn() && softPages.indexOf(page) === -1) {
        goLogin();
      }
    }
  });
})();