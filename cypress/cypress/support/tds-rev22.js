export const account = {
  email: 'prelab@example.test',
  password: 'Uji12345',
};

export const products = {
  basic: { id: 'prod-1', name: 'CultureSquared Basic Black', category: "Men's BoardShorts" },
  fatigue: { id: 'prod-2', name: 'CultureSquared Fatigue Short Black', category: "Men's Streetwear Shorts" },
};

const user = { id: 'culture-test-user', email: account.email, user_metadata: { name: 'Pelanggan Uji' } };

export function cartItem(quantity = 1) {
  return { id: 'cart-fixture-1', user_id: user.id, product_id: products.basic.id, size: 'M', quantity };
}

function createBackend({ signedIn, cart }) {
  const state = { calls: [], inbox: [], tables: { cart: cart.map(row => ({ ...row })), wishlist: [], profiles: [], orders: [], order_items: [] } };
  const subscribers = [];
  let session = signedIn ? { user } : null;
  let password = account.password;
  let nextId = 1;

  function publish(event) {
    for (const callback of subscribers) callback(event, session);
  }

  function from(table) {
    let operation = 'select';
    let payload;
    let single = false;
    const filters = [];
    const query = {
      select() { return query; },
      eq(key, value) { filters.push([key, value]); return query; },
      order() { return query; },
      single() { single = true; return query; },
      insert(value) { operation = 'insert'; payload = value; return query; },
      upsert(value) { operation = 'upsert'; payload = value; return query; },
      update(value) { operation = 'update'; payload = value; return query; },
      delete() { operation = 'delete'; return query; },
      then(resolve, reject) {
        return Promise.resolve().then(() => {
          state.calls.push({ action: operation, table, payload });
          const rows = state.tables[table];
          if (!rows) throw new Error('Tabel fixture tidak dikenal: ' + table);
          const matches = row => filters.every(([key, value]) => row[key] === value);
          let data = rows.filter(matches);
          if (operation === 'insert' || operation === 'upsert') {
            data = [payload].flat().map(row => ({ id: 'fixture-' + nextId++, created_at: '2026-12-02T00:00:00Z', ...row }));
            if (operation === 'upsert') {
              state.tables[table] = rows.filter(row => !data.some(item => item.id === row.id));
            }
            state.tables[table].push(...data);
          } else if (operation === 'update') {
            data.forEach(row => Object.assign(row, payload));
          } else if (operation === 'delete') {
            state.tables[table] = rows.filter(row => !matches(row));
          }
          return { data: single ? { ...data[0] } : data.map(row => ({ ...row })), error: null };
        }).then(resolve, reject);
      },
    };
    return query;
  }

  const auth = {
    async getSession() { return { data: { session } }; },
    onAuthStateChange(callback) {
      subscribers.push(callback);
      Promise.resolve().then(() => callback('INITIAL_SESSION', session));
    },
    async signInWithPassword(credentials) {
      state.calls.push({ action: 'login', email: credentials.email });
      if (credentials.email !== account.email || credentials.password !== password) {
        return { data: null, error: { message: 'Invalid login credentials' } };
      }
      session = { user };
      publish('SIGNED_IN');
      return { data: { user, session }, error: null };
    },
    async signUp({ email, options }) {
      state.calls.push({ action: 'register', email, metadata: options.data });
      return { data: { user: { ...user, email } }, error: null };
    },
    async resetPasswordForEmail(email) {
      state.calls.push({ action: 'request-reset', email });
      state.inbox.push({ email, url: '/#type=recovery' });
      return { data: {}, error: null };
    },
    async updateUser({ password: nextPassword }) {
      state.calls.push({ action: 'update-password' });
      password = nextPassword;
      session = null;
      publish('SIGNED_OUT');
      return { data: { user }, error: null };
    },
  };
  return { client: { auth, from }, state };
}

export function visitStore({ signedIn = false, cart = [], emptyCatalog = false } = {}) {
  const backend = createBackend({ signedIn, cart });
  cy.intercept('GET', '**/npm/@supabase/supabase-js@2', {
    headers: { 'content-type': 'application/javascript' },
    body: '// Supabase dipasang oleh fixture Cypress.',
  });
  cy.intercept('GET', '**/supabaseClient.js', {
    headers: { 'content-type': 'application/javascript' },
    body: '// Klien fixture sudah dipasang sebelum aplikasi dimuat.',
  });
  cy.on('window:before:load', win => {
    win.supabaseClient = backend.client;
    win.testBackend = backend.state;
    if (emptyCatalog) {
      win.document.addEventListener('DOMContentLoaded', () => {
        win.document.querySelector('#productGrid').replaceChildren();
        win.appProducts = [];
      }, { once: true });
    }
  });
  cy.visit('/');
  if (signedIn) {
    cy.get('#userNavContainer').should('be.visible');
    cy.window().its('userCart').should('have.length', cart.length);
  } else {
    cy.get('#openLoginBtn').should('be.visible');
  }
}

export function expectCall(action, count, table) {
  cy.window().should(win => {
    const calls = win.testBackend.calls.filter(call => call.action === action && (!table || call.table === table));
    expect(calls, action + (table ? ' ' + table : '')).to.have.length(count);
  });
}

export function login(email = account.email, password = account.password, open = true) {
  if (open) cy.get('#openLoginBtn').click();
  cy.get('#loginEmail').type(email);
  cy.get('#loginPassword').type(password, { log: false });
  cy.get('#loginSubmitBtn').click();
}

export function productCard(product) {
  return cy.get('#productGrid .product-card[data-id="' + product.id + '"]');
}

export function openProduct(product = products.basic) {
  productCard(product).contains('button', 'View Details').click();
  cy.get('#productDetailModal').should('have.class', 'active');
}

export function openCart() {
  cy.get('#openCartBtn').click();
  cy.get('#cartModal').should('have.class', 'active');
}
