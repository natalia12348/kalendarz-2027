(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.KALENDARZ_CONFIG;
  const TABLE = 'kalendarz_docs';
  const login = $('login'), main = document.querySelector('main'), msg = $('authmsg');
  let ready;
  const database = new Promise(resolve => { ready = resolve; });
  window.kalendarz = { db: () => database };

  const GUEST = 'kalendarz_guest', LOCAL = 'kalendarz_local';
  const flag = () => { try { return localStorage.getItem(GUEST) === '1'; } catch { return false; } };

  function startGuest() {
    window.KAL_GUEST = true;
    const listeners = {};
    const all = () => JSON.parse(localStorage.getItem(LOCAL) || '{}');
    const read = async name => ({
      docs: Object.entries(all())
        .filter(([path]) => path.startsWith(name + '/'))
        .map(([path, data]) => ({ id: path.slice(name.length + 1), data: () => data }))
    });
    const refresh = async name => { for (const next of listeners[name] || []) next(await read(name)); };
    const write = async (path, data) => {
      const docs = all();
      if (data === undefined) delete docs[path]; else docs[path] = data;
      localStorage.setItem(LOCAL, JSON.stringify(docs));
      await refresh(path.split('/')[0]);
    };
    login.hidden = true;
    main.hidden = false;
    $('logout').textContent = 'Zaloguj się lub załóż konto';
    $('logout').addEventListener('click', () => { localStorage.removeItem(GUEST); location.reload(); });
    window.addEventListener('storage', () => Object.keys(listeners).forEach(refresh));
    ready({
      collection: name => ({ get: () => read(name), onSnapshot: next => { (listeners[name] ||= []).push(next); } }),
      doc: path => ({ set: data => write(path, data), delete: () => write(path) })
    });
  }

  if (flag()) return startGuest();
  let client = null;
  $('guest').addEventListener('click', () => {
    try { localStorage.setItem(GUEST, '1'); } catch {
      msg.textContent = 'Ta przeglądarka blokuje zapis. Zaloguj się.';
      return;
    }
    location.reload();
  });
  if (!window.supabase) {
    login.hidden = false;
    msg.textContent = 'Logowanie chwilowo niedostępne. Sprawdź internet i odśwież stronę.';
    return;
  }
  client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const listeners = {};
  const check = ({ data, error }) => { if (error) throw error; return data; };

  async function read(name) {
    const rows = check(await client.from(TABLE).select('path,data').like('path', name + '/%'));
    return { docs: rows.map(r => ({ id: r.path.slice(name.length + 1), data: () => r.data })) };
  }
  async function refresh(name) {
    for (const [next, fail] of listeners[name] || []) {
      try { next(await read(name)); } catch (e) { fail(e); }
    }
  }
  const db = {
    collection: name => ({
      get: () => read(name),
      onSnapshot: (next, fail) => { (listeners[name] ||= []).push([next, fail]); }
    }),
    doc: path => {
      const name = path.split('/')[0];
      return {
        set: async data => { check(await client.from(TABLE).upsert({ path, data }, { onConflict: 'user_id,path' })); await refresh(name); },
        delete: async () => { check(await client.from(TABLE).delete().eq('path', path)); await refresh(name); }
      };
    }
  };

  async function moveGuestData() {
    const local = JSON.parse(localStorage.getItem(LOCAL) || '{}');
    if (!Object.keys(local).length) return;
    const saved = check(await client.from(TABLE).select('path,data'));
    const cloud = Object.fromEntries(saved.map(r => [r.path, r.data]));
    for (const [path, data] of Object.entries(local)) {
      let merged = data;
      if (path.startsWith('months/')) merged = { d: { ...data.d, ...cloud[path]?.d } };
      else if (cloud[path]) continue;
      check(await client.from(TABLE).upsert({ path, data: merged }, { onConflict: 'user_id,path' }));
    }
    localStorage.removeItem(LOCAL);
  }

  let signedIn = null;
  function apply(session) {
    const id = session?.user.id || null;
    if (signedIn && id !== signedIn) return location.reload();
    login.hidden = !!id;
    main.hidden = !id;
    if (id && !signedIn) {
      signedIn = id;
      $('who').value = session.user.email || '';
      $('passopen').hidden = false;
      moveGuestData().catch(() => {}).finally(() => ready(db));
    }
  }
  client.auth.onAuthStateChange((event, session) => setTimeout(() => apply(session), 0));

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && signedIn) Object.keys(listeners).forEach(refresh);
  });

  const errors = {
    'Invalid login credentials': 'Zły e-mail lub hasło.',
    'Email not confirmed': 'Najpierw potwierdź konto linkiem z maila.',
    'User already registered': 'To konto już istnieje. Zaloguj się.'
  };
  async function submit(create) {
    if (!$('auth').reportValidity()) return;
    const email = $('email').value.trim(), password = $('pass').value;
    msg.textContent = 'Chwileczkę…';
    $('signin').disabled = $('signup').disabled = true;
    const { data, error } = create
      ? await client.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
      : await client.auth.signInWithPassword({ email, password });
    $('signin').disabled = $('signup').disabled = false;
    if (error) msg.textContent = errors[error.message] || 'Nie udało się: ' + error.message;
    else if (create && data.user?.identities?.length === 0) msg.textContent = errors['User already registered'];
    else msg.textContent = create && !data.session ? 'Sprawdź pocztę i kliknij link, a potem zaloguj się tutaj.' : '';
  }
  $('auth').addEventListener('submit', e => { e.preventDefault(); submit(false); });
  $('signup').addEventListener('click', () => submit(true));
  $('link').addEventListener('click', async () => {
    if (!$('email').reportValidity()) return;
    msg.textContent = 'Chwileczkę…';
    const { error } = await client.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: location.origin + location.pathname } });
    msg.textContent = error ? 'Nie udało się: ' + error.message : 'Sprawdź pocztę i kliknij link.';
  });
  $('passopen').addEventListener('click', () => {
    const open = $('newpass').hidden;
    $('newpass').hidden = !open;
    $('passopen').setAttribute('aria-expanded', open);
    $('passmsg').textContent = '';
    if (open) $('pass2').focus();
  });
  $('newpass').addEventListener('submit', async e => {
    e.preventDefault();
    $('passmsg').textContent = 'Zapisuję…';
    const { error } = await client.auth.updateUser({ password: $('pass2').value });
    if (error) {
      $('passmsg').textContent = error.code === 'same_password' ? 'To jest Twoje obecne hasło.' : 'Nie udało się: ' + error.message;
      return;
    }
    $('newpass').reset();
    $('newpass').hidden = true;
    $('passopen').setAttribute('aria-expanded', false);
    $('passmsg').textContent = 'Hasło zapisane. Następnym razem zaloguj się nim.';
  });
  $('logout').addEventListener('click', () => client.auth.signOut());
})();
