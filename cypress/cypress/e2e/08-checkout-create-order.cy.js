import { cartItem, expectCall, openCart, visitStore } from '../support/tds-rev22';

function enterDelivery({ phone = '081234567890', postalCode = '65100' } = {}) {
  cy.get('#checkoutRecipientName').clear().type('Pelanggan Uji');
  cy.get('#checkoutPhone').clear().type(phone);
  cy.get('#checkoutAddress').clear().type('Jalan Uji No. 10');
  cy.get('#checkoutCity').clear().type('Malang');
  cy.get('#checkoutPostalCode').clear();
  if (postalCode) cy.get('#checkoutPostalCode').type(postalCode);
}

function assertOrderBlocked(message) {
  cy.get('#checkoutAlert').should('be.visible').and('contain.text', message);
  cy.get('#orderConfirmationModal').should('not.have.class', 'active');
  expectCall('insert', 0, 'orders');
}

describe('FS-008 Checkout & Create Order', () => {
  beforeEach(() => {
    visitStore({ signedIn: true, cart: [cartItem()] });
    openCart();
    cy.get('#proceedCheckoutBtn').click();
    cy.get('#checkoutModal').should('have.class', 'active');
  });

  it('TC-CHECKOUT-02: Data valid membuat pesanan dan mengosongkan keranjang', () => {
    enterDelivery();
    cy.get('#placeOrderBtn').click();
    cy.get('#orderConfirmationModal').should('have.class', 'active');
    cy.window().its('testBackend.tables.orders.0.id').then(id => {
      cy.get('#confirmedOrderId').should('have.text', '#' + id.slice(0, 8));
    });
    cy.get('#confirmedOrderStatus').should('have.text', 'Pending');
    cy.get('#confirmedOrderTotal').should('contain.text', '105.000');
    cy.get('#confirmedOrderAddress').should('contain.text', 'Jalan Uji No. 10');
    cy.window().should(win => {
      const { orders, order_items: items, cart } = win.testBackend.tables;
      expect(orders).to.have.length(1);
      expect(orders[0]).to.include({ total: 105000, status: 'Pending' });
      expect(items).to.have.length(1);
      expect(items[0]).to.include({ order_id: orders[0].id, product_id: 'prod-1', size: 'M', quantity: 1, price: 85000 });
      expect(cart).to.be.empty;
    });
    cy.get('#closeConfirmationModal').click();
    openCart();
    cy.get('#emptyCartState').should('be.visible');
  });

  it('TC-CHECKOUT-01: Kode pos kosong memblokir pesanan', () => {
    enterDelivery({ postalCode: '' });
    cy.get('#placeOrderBtn').click();
    assertOrderBlocked('Please fill in all delivery details completely.');
  });

  it('TC-CHECKOUT-03: Nomor telepon di luar aturan memblokir pesanan', () => {
    const variants = [
      ['081234567', 'Phone number must be between 10 and 13 digits.'],
      ['08123456789012', 'Phone number must be between 10 and 13 digits.'],
      ['08123A567890', 'Phone number must contain only numbers (0-9).'],
    ];
    for (const [phone, message] of variants) {
      enterDelivery({ phone });
      cy.get('#placeOrderBtn').click();
      assertOrderBlocked(message);
    }
  });
});
