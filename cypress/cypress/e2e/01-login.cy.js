import { account, expectCall, login, visitStore } from '../support/tds-rev22';

describe('FS-001 Login', () => {
  beforeEach(() => visitStore());

  it('TC-LOGIN-01: Login dengan akun valid', () => {
    login();
    cy.get('#navUserName').should('have.text', 'Hi, Pelanggan Uji');
    cy.get('#logoutBtn').should('be.visible');
    cy.window().its('currentUser.email').should('eq', account.email);
    expectCall('login', 1);
  });

  it('TC-LOGIN-02: Format email login tidak valid', () => {
    login('email-salah');
    cy.get('#loginAlert').should('be.visible').and('contain.text', 'Please enter a valid email address.');
    cy.get('#userNavContainer').should('not.be.visible');
    expectCall('login', 0);
  });

  it('TC-LOGIN-03: Kredensial salah ditolak', () => {
    login(account.email, 'Salah123');
    cy.get('#loginAlert').should('be.visible').and('contain.text', 'Invalid email or password.');
    cy.get('#userNavContainer').should('not.be.visible');
    expectCall('login', 1);
  });
});
