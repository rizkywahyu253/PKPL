import { account, expectCall, login, visitStore } from '../support/tds-rev22';

function requestReset(email = '') {
  cy.get('#openLoginBtn').click();
  cy.get('#forgotPasswordLink').click();
  if (email) cy.get('#forgotEmail').type(email);
  cy.get('#forgotSubmitBtn').click();
}

describe('FS-003 Forgot Password', () => {
  beforeEach(() => visitStore());

  it('TC-FORGOT-01: Meminta tautan reset untuk email valid', () => {
    requestReset(account.email);
    cy.get('#forgotAlert').should('be.visible').and('contain.text', 'Password reset email sent!');
    cy.window().its('testBackend.inbox').should('deep.equal', [{ email: account.email, url: '/#type=recovery' }]);
    expectCall('request-reset', 1);
  });

  it('TC-FORGOT-02: Email reset kosong ditolak', () => {
    requestReset();
    cy.get('#forgotAlert').should('be.visible').and('contain.text', 'Please enter your email address.');
    expectCall('request-reset', 0);
  });

  it('TC-FORGOT-03: Format email reset salah ditolak', () => {
    requestReset('email-salah');
    cy.get('#forgotAlert').should('be.visible').and('contain.text', 'Please enter a valid email address.');
    expectCall('request-reset', 0);
  });

  it('TC-FORGOT-04: Mengganti kata sandi melalui tautan reset fixture', () => {
    const newPassword = 'Reset12345';
    requestReset(account.email);
    cy.window().its('testBackend.inbox.0.url').then(url => {
      cy.window().then(win => { win.location.hash = new URL(url, win.location.origin).hash; });
    });
    // Navigasi hash saja tidak memuat ulang halaman dan pemeriksaan recovery berjalan saat startup.
    cy.location('hash').should('eq', '#type=recovery');
    cy.reload();
    cy.get('#resetPasswordModal').should('have.class', 'active');
    cy.get('#resetNewPassword').type(newPassword, { log: false });
    cy.get('#resetConfirmPassword').type(newPassword, { log: false });
    cy.get('#resetSubmitBtn').click();
    cy.get('#resetAlert').should('be.visible').and('contain.text', 'Password updated successfully!');
    cy.get('#loginModal').should('have.class', 'active');
    login(account.email, newPassword, false);
    cy.get('#navUserName').should('have.text', 'Hi, Pelanggan Uji');
    expectCall('update-password', 1);
  });
});
