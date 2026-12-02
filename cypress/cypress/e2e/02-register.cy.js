import { account, expectCall, visitStore } from '../support/tds-rev22';

const email = 'baru@example.test';

function register(password = account.password, confirmation = password) {
  cy.get('#openRegisterBtn').click();
  cy.get('#regName').type('Pelanggan Uji');
  cy.get('#regEmail').type(email);
  cy.get('#regPhone').type('081234567890');
  cy.get('#regPassword').type(password, { log: false });
  cy.get('#regConfirmPassword').type(confirmation, { log: false });
  cy.get('#regSubmitBtn').click();
}

describe('FS-002 Register', () => {
  beforeEach(() => visitStore());

  it('TC-REG-01: Pendaftaran dengan data valid', () => {
    register();
    cy.get('#registerAlert').should('be.visible').and('contain.text', 'Account created successfully!');
    expectCall('register', 1);
    cy.window().its('testBackend.tables.profiles').should('deep.include', {
      id: 'culture-test-user', created_at: '2026-12-02T00:00:00Z', name: 'Pelanggan Uji', email, phone: '081234567890',
    });
  });

  it('TC-REG-02: Kata sandi di bawah minimum ditolak', () => {
    register('Uji1234');
    cy.get('#registerAlert').should('be.visible').and('contain.text', 'Password must be at least 8 characters');
    expectCall('register', 0);
  });

  it('TC-REG-03: Konfirmasi kata sandi berbeda ditolak', () => {
    register('Uji12345', 'Uji12346');
    cy.get('#registerAlert').should('be.visible').and('contain.text', 'Passwords do not match.');
    expectCall('register', 0);
  });
});
