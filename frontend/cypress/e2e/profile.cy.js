/// <reference types="cypress" />

// Profile page tests
describe("Profile Page Tests", () => {
  beforeEach(() => {
    // Use the sign in command
    cy.signIn();

    // Visit profile page
    cy.visit("/profile");

    // Wait for page to load
    cy.contains("h1", "User Preference", { timeout: 10000 }).should(
      "be.visible",
    );
  });

  // Basic test: Verify profile information display
  it("should display the profile information correctly", () => {
    // Check page title
    cy.contains("h1", "User Preference").should("be.visible");
    cy.contains("Manage your profile").should("be.visible");

    // Check user information section
    cy.contains("Email:").should("be.visible");
    cy.contains("Display Name:").should("be.visible");

    // Check feature status
    cy.contains("Email Parsing:").should("be.visible");
    cy.contains("Calendar Integration:").should("be.visible");

    // Check edit button
    cy.contains("button", "Edit Profile").should("be.visible");
  });

  // Edit mode entry test
  it("should enter edit mode when Edit Profile is clicked", () => {
    // Click edit button
    cy.contains("button", "Edit Profile").click();

    // Verify edit mode UI elements
    cy.get("label").contains("Email").should("be.visible");
    cy.get("label").contains("Display Name").should("be.visible");
    cy.get('input[type="email"]').should("be.disabled");
    cy.get('input[type="text"]').should("be.visible");

    // Verify toggle switches
    cy.contains("Email Parsing").should("be.visible");
    cy.contains("Calendar Integration").should("be.visible");

    // Verify buttons
    cy.contains("button", "Update Profile").should("be.visible");
    cy.contains("button", "Cancel").should("be.visible");
  });

  // Email parsing toggle test
  it("should toggle email parsing and affect calendar integration", () => {
    // Enter edit mode
    cy.contains("button", "Edit Profile").click();

    // Click email parsing toggle
    cy.contains("Email Parsing").parent().find("button").click();

    // Verify changed state
    cy.contains("Email Parsing - Disabled").should("be.visible");
    cy.contains("Calendar Integration - Disabled").should("be.visible");

    // Verify calendar toggle is disabled
    cy.contains("Calendar Integration")
      .parent()
      .find("button")
      .should("be.disabled");

    // Toggle email parsing back on
    cy.contains("Email Parsing").parent().find("button").click();

    // Verify changed state
    cy.contains("Email Parsing - Enabled").should("be.visible");

    // Verify calendar toggle is enabled
    cy.contains("Calendar Integration")
      .parent()
      .find("button")
      .should("not.be.disabled");
  });
});

Cypress.Commands.add("getByCy", (dataCyAttribute) => {
  return cy.get(`[data-cy="${dataCyAttribute}"]`);
});

Cypress.Commands.add("getByTestId", (testId) => {
  return cy.get(`[data-testid="${testId}"]`);
});
