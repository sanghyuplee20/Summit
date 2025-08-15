/// <reference types="cypress" />

describe("ColumnView Integration", () => {
  beforeEach(() => {
    cy.signIn(); // Custom command that logs in a test user

    cy.intercept("GET", "**/rest/v1/cycles*", {
      fixture: "cycles.json",
    }).as("getCycles");

    cy.intercept("GET", "**/rest/v1/applications*", {
      fixture: "column-applications.json",
    }).as("getApplications");

    cy.intercept("GET", "**/rest/v1/companies*", {
      body: [
        { name: "Column Corp", logo_url: null },
        { name: "Status Systems", logo_url: null },
      ],
    }).as("getCompanies");

    cy.visit("/dashboard");
    cy.wait("@getCycles");
    cy.wait("@getApplications");

    cy.get('[data-cy="switch-view-mode"]').click(); // Switch to column view
    cy.get('[data-testid="column-view"]').should("exist");
  });

  it("renders ColumnView and draggable applications", () => {
    cy.get('[data-testid="column-view"]').should("exist");
    cy.get('[data-testid^="draggable-"]').should("have.length", 2);
    cy.contains("Column Corp").should("exist");
    cy.contains("Status Systems").should("exist");
  });

  it("displays correct columns for statuses", () => {
    cy.get('[data-testid="droppable-Applied"]').should("exist");
    cy.get('[data-testid="droppable-Interview"]').should("exist");
    cy.get('[data-testid="draggable-301"]').should("contain", "Column Corp");
    cy.get('[data-testid="draggable-302"]').should("contain", "Status Systems");
  });
});
