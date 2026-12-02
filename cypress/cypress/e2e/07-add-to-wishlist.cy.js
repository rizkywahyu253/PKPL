import { expectCall, openProduct, products, visitStore } from '../support/tds-rev22';

describe('FS-007 Add to Wishlist', () => {
  it('TC-WISHLIST-01: Menambah satu baris unik lalu menghapusnya', () => {
    visitStore({ signedIn: true });
    openProduct();
    cy.get('#addToWishlistBtn').click();
    cy.get('#wishlistCountBadge').should('have.text', '1');
    // Tombol UI men-toggle favorit. Harness memanggil operasi tambah yang sama untuk menguji duplikasi.
    cy.window().then(win => win.addToWishlist(products.basic.id));
    cy.get('#closeProductDetailModal').click();
    cy.get('#openWishlistBtn').click();
    const row = '#wishlistItemsList .item-row';
    cy.get(row).should('have.length', 1).and('contain.text', products.basic.name);
    expectCall('insert', 1, 'wishlist');
    cy.get(row + ' button[data-action="remove"]').click();
    cy.get(row).should('not.exist');
    cy.get('#emptyWishlistState').should('be.visible');
    expectCall('delete', 1, 'wishlist');
  });

  it('TC-WISHLIST-02: Pengunjung diminta login sebelum menyimpan produk', () => {
    visitStore();
    openProduct();
    cy.get('#addToWishlistBtn').click();
    cy.get('#loginModal').should('have.class', 'active');
    cy.get('#wishlistCountBadge').should('not.be.visible');
    cy.window().its('userWishlist').should('be.empty');
    expectCall('insert', 0, 'wishlist');
  });
});
