import { openProduct, products, productCard, visitStore } from '../support/tds-rev22';

describe('FS-004 View Product Catalog', () => {
  it('TC-CATALOG-04: Kartu produk menampilkan atribut katalog', () => {
    visitStore();
    for (const product of Object.values(products)) {
      productCard(product).should('be.visible').within(() => {
        cy.get('h3').should('have.text', product.name);
        cy.get('.category').should('have.text', product.category);
        cy.get('.color-count').should('have.text', '1 Color');
        cy.get('.price').should('have.text', 'Rp. 85.000');
        cy.get('img').should('be.visible').and($img => expect($img[0].naturalWidth).to.be.greaterThan(0));
      });
    }
  });

  it('TC-CATALOG-05: Mengamati perilaku katalog pada fixture tanpa data', () => {
    visitStore({ emptyCatalog: true });
    cy.get('#productGrid .product-card').should('not.exist');
    cy.window().its('appProducts').should('be.empty');
    cy.get('#noProductsFound').then($message => {
      const visible = $message.is(':visible');
      cy.log('Saat halaman dimuat, pesan kosong ' + (visible ? 'terlihat' : 'tersembunyi'));
      cy.log('Verdict bisnis menunggu aturan produk bawaan di TDS.');
    });
  });

  it('TC-CATALOG-06: Detail sesuai dengan produk yang dipilih', () => {
    visitStore();
    openProduct(products.fatigue);
    cy.get('#detailProductName').should('have.text', products.fatigue.name);
    cy.get('#detailProductCategory').should('have.text', products.fatigue.category);
    cy.get('#detailProductPrice').should('have.text', 'Rp. 85.000');
  });

  it('TC-CATALOG-01: Pencarian dan filter menampilkan kartu yang sesuai', () => {
    visitStore();
    cy.get('#productSearchInput').type('fatigue');
    productCard(products.fatigue).should('be.visible');
    productCard(products.basic).should('not.be.visible');
    cy.get('#productSearchInput').clear();
    cy.contains('#categoryPills button', /^BoardShorts$/).click();
    productCard(products.basic).should('be.visible');
    productCard(products.fatigue).should('not.be.visible');
  });

  it('TC-CATALOG-02: Pencarian tanpa kecocokan menampilkan keadaan kosong', () => {
    visitStore();
    cy.get('#productSearchInput').type('produk-tidak-ada-123');
    cy.get('#noProductsFound').should('be.visible').and('contain.text', 'No products found');
    cy.get('#productGrid .product-card:visible').should('not.exist');
  });

  it('TC-CATALOG-03: Membuka produk lain mengatur ulang kuantitas', () => {
    visitStore();
    openProduct();
    cy.get('#qtyPlusBtn').click();
    cy.get('#detailQuantity').should('have.value', '2');
    cy.get('#closeProductDetailModal').click();
    openProduct(products.fatigue);
    cy.get('#detailProductName').should('have.text', products.fatigue.name);
    cy.get('#detailQuantity').should('have.value', '1');
  });
});
