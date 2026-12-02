import { cartItem, expectCall, openCart, visitStore } from '../support/tds-rev22';

const line = '#cartItemsList .item-row';
const quantity = line + ' .cart-qty-value';
const cartAction = action => cy.get(line + ' button[data-action="' + action + '"]').click();

describe('FS-005 Manage Cart', () => {
  it('TC-CART-03: Menghitung total lalu menghapus item', () => {
    visitStore({ signedIn: true, cart: [cartItem(2)] });
    openCart();
    cy.get('#cartSubtotal').should('contain.text', '170.000');
    cy.get('#cartShipping').should('contain.text', '20.000');
    cy.get('#cartTotal').should('contain.text', '190.000');
    cartAction('remove');
    cy.get('#closeCartModal').click();
    openCart();
    cy.get(line).should('not.exist');
    cy.get('#emptyCartState').should('be.visible');
    expectCall('delete', 1, 'cart');
  });

  it('TC-CART-04: Mengubah jumlah dan menghapus baris pada nol', () => {
    visitStore({ signedIn: true, cart: [cartItem()] });
    openCart();
    cy.get(quantity).should('have.text', '1');
    cartAction('increase');
    cy.get(quantity).should('have.text', '2');
    cy.get('#cartSubtotal').should('contain.text', '170.000');
    cartAction('decrease');
    cy.get(quantity).should('have.text', '1');
    cy.get('#cartSubtotal').should('contain.text', '85.000');
    cartAction('decrease');
    cy.get(line).should('not.exist');
  });

  it('TC-CART-05: Menghitung ongkir di bawah ambang, tepat pada ambang, dan saat kosong', () => {
    visitStore({ signedIn: true, cart: [cartItem()] });
    const scenarios = [
      { subtotal: 499999, shippingFee: 20000, total: 519999 },
      { subtotal: 500000, shippingFee: 0, total: 500000 },
      { subtotal: 0, shippingFee: 0, total: 0 },
    ];
    for (const expected of scenarios) {
      cy.window().then(win => {
        // Harga fixture memungkinkan nilai persis yang tidak tersedia pada katalog standar.
        win.appProducts = win.appProducts.map(product => product.id === 'prod-1' ? { ...product, price: expected.subtotal } : product);
        win.userCart = expected.subtotal === 0 ? [] : [cartItem()];
        expect(win.getCartTotals()).to.deep.equal(expected);
      });
    }
  });

  it('TC-CART-07: Keranjang kosong menyembunyikan ringkasan dan badge', () => {
    visitStore({ signedIn: true });
    openCart();
    cy.get('#emptyCartState').should('be.visible');
    cy.get('#cartSummarySection').should('not.be.visible');
    cy.get('#proceedCheckoutBtn').should('not.be.visible');
    cy.get('#cartCountBadge').should('not.be.visible');
  });

  it('TC-CART-08: Jumlah item dibatasi sampai lima unit', () => {
    visitStore({ signedIn: true, cart: [cartItem(4)] });
    openCart();
    cy.get(quantity).should('have.text', '4');
    cartAction('increase');
    cy.get(quantity).should('have.text', '5');
    cartAction('increase');
    cy.get(quantity).should('have.text', '5');
    cy.get('#cartSubtotal').should('contain.text', '425.000');
  });
});
