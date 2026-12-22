(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.KALENDARZ_CONFIG;
  const TABLE = 'kalendarz_docs';
  const login = $('login'), main = document.querySelector('main'), msg = $('authmsg');
  let ready;
  const database = new Promise(resolve => { ready = resolve; });
  window.claude = { use: () => database };

  if (!window.supabase) {
    login.hidden = false;
    msg.textContent = 'Nie mogę się połączyć. Sprawdź internet i odśwież stronę.';
    return;
  }
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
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

  let signedIn = null;
  function apply(session) {
    const id = session?.user.id || null;
    if (signedIn && id !== signedIn) return location.reload();
    login.hidden = !!id;
    main.hidden = !id;
    if (id && !signedIn) { signedIn = id; ready(db); }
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
  $('logout').addEventListener('click', () => client.auth.signOut());
})();
