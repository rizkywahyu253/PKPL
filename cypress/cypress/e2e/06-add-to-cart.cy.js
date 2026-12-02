import { expectCall, openCart, openProduct, visitStore } from '../support/tds-rev22';

const line = '#cartItemsList .item-row';

function chooseMediumAndAdd() {
  openProduct();
  cy.get('#detailSizeOptions [data-size="M"]').click();
  cy.get('#addToCartBtn').click();
}

describe('FS-006 Add to Cart', () => {
  it('TC-CART-01: Menambah item baru dan menggabungkan produk dengan ukuran sama', () => {
    visitStore({ signedIn: true });
    chooseMediumAndAdd();
    cy.get('#cartModal').should('have.class', 'active');
    cy.get(line).should('have.length', 1).and('contain.text', 'CultureSquared Basic Black');
    cy.get(line + ' .cart-qty-value').should('have.text', '1');
    cy.get('#closeCartModal').click();
    chooseMediumAndAdd();
    cy.get(line).should('have.length', 1);
    cy.get(line + ' .cart-qty-value').should('have.text', '2');
    expectCall('insert', 1, 'cart');
    expectCall('update', 1, 'cart');
  });

  it('TC-CART-02: Pengunjung diminta login sebelum produk masuk keranjang', () => {
    visitStore();
    chooseMediumAndAdd();
    cy.get('#loginModal').should('have.class', 'active');
    cy.get('#cartCountBadge').should('not.be.visible');
    cy.window().its('userCart').should('be.empty');
    expectCall('insert', 0, 'cart');
  });

  it('TC-CART-06: Ukuran wajib dipilih sebelum menambah produk', () => {
    visitStore({ signedIn: true });
    openProduct();
    cy.get('#addToCartBtn').click();
    cy.get('#sizeErrorMsg').should('be.visible').and('contain.text', 'Please select a size');
    cy.get('#closeProductDetailModal').click();
    openCart();
    cy.get('#emptyCartState').should('be.visible');
    expectCall('insert', 0, 'cart');
  });
});
