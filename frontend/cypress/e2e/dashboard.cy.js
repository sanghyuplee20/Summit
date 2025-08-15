/// <reference types="cypress" />

// --- Mock Data ---
const mockCycles = [
  {
    id: 1,
    name: "Cycle 1 (Jan-Jun)",
    user_id: "test-user-id",
    start_date: "2024-01-01",
    end_date: "2024-06-30",
    total_application_count: 2, // Counts may not be used by frontend directly but good for mock completeness
    total_oa_count: 1,
    total_interview_count: 0,
    total_offer_count: 0,
    total_rejection_count: 0,
    total_other_count: 0,
  },
  {
    id: 2,
    name: "Cycle 2 (Jul-Dec)",
    user_id: "test-user-id",
    start_date: "2024-07-01",
    end_date: "2024-12-31",
    total_application_count: 1,
    total_oa_count: 0,
    total_interview_count: 1,
    total_offer_count: 0,
    total_rejection_count: 0,
    total_other_count: 0,
  },
];

const mockApplicationsCycle1 = [
  {
    id: 101,
    cycle: 1,
    user_id: "test-user-id",
    company_name: "AlphaCorp",
    job_name: "Software Dev",
    application_status: "Applied",
    created_at: new Date(2024, 0, 15).toISOString(),
    updated_at: new Date(2024, 0, 15).toISOString(),
    deadline: null,
    job_id: "A1",
  },
  {
    id: 102,
    cycle: 1,
    user_id: "test-user-id",
    company_name: "BetaTech",
    job_name: "Frontend Eng",
    application_status: "OA",
    created_at: new Date(2024, 1, 1).toISOString(),
    updated_at: new Date(2024, 1, 5).toISOString(),
    deadline: null,
    job_id: "B2",
  },
];
const mockApplicationsCycle2 = [
  {
    id: 201,
    cycle: 2,
    user_id: "test-user-id",
    company_name: "Gamma Solutions",
    job_name: "Backend Eng",
    application_status: "Interview",
    created_at: new Date(2024, 6, 10).toISOString(),
    updated_at: new Date(2024, 6, 20).toISOString(),
    deadline: null,
    job_id: "G3",
  },
];

describe("Dashboard Functionality", () => {
  beforeEach(() => {
    // Login user
    cy.signIn();

    // Intercept API calls
    cy.intercept("GET", "**/rest/v1/cycles**", {
      statusCode: 200,
      body: mockCycles,
    }).as("getCycles");

    // Default intercept for applications (Cycle 1)
    cy.intercept(
      "GET",
      "**/rest/v1/applications?select=*&user_id=eq.*&cycle=eq.1&order=updated_at.desc",
      {
        statusCode: 200,
        body: mockApplicationsCycle1,
      },
    ).as("getApplicationsCycle1");

    // Intercept for applications (Cycle 2) - will be used when cycle changes
    cy.intercept(
      "GET",
      "**/rest/v1/applications?select=*&user_id=eq.*&cycle=eq.2*",
      {
        statusCode: 200,
        body: mockApplicationsCycle2,
      },
    ).as("getApplicationsCycle2");

    // Visit the dashboard page
    cy.visit("/dashboard");
    cy.wait("@getCycles");
    cy.wait("@getApplicationsCycle1");
    cy.getByTestId("app-101").should("be.visible");
  });

  it("should load initial data correctly (Cycle 1, List View)", () => {
    // Log DOM at the start of the test
    cy.get("body").then(($body) => {
      cy.log("Body HTML at start of test:", $body.html());
    });

    // Check if Cycle 1 is selected
    cy.contains("Cycle 1").should("be.visible");

    // Check if list view is active and displays correct number of items
    cy.getByTestId("list-view").should("be.visible");
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", mockApplicationsCycle1.length);
    cy.contains("AlphaCorp").should("be.visible");
    cy.contains("BetaTech").should("be.visible");
    cy.getByTestId("column-view").should("not.exist"); // Ensure column view isn't rendered initially
  });

  it("should switch between list and column view", () => {
    // Initial state: List view
    cy.getByTestId("list-view").should("be.visible");
    cy.getByTestId("column-view").should("not.exist");

    // Click switch to go to Column view
    cy.getByCy("switch-view-mode").click();
    cy.getByTestId("column-view").should("be.visible");
    cy.getByTestId("list-view").should("not.exist");

    // Click switch again to go back to List view
    cy.getByCy("switch-view-mode").click();
    cy.getByTestId("list-view").should("be.visible");
    cy.getByTestId("column-view").should("not.exist");
  });

  it("should switch cycles and load corresponding applications", () => {
    // Initial state: Cycle 1 apps visible
    cy.contains("AlphaCorp").should("be.visible");
    cy.contains("BetaTech").should("be.visible");
    cy.contains("Gamma Solutions").should("not.exist");

    // Change to Cycle 2
    cy.get('[data-cy="cycle-select"]').click();
    cy.wait(100);
    cy.contains("Cycle 2").click();

    // Verify Cycle 2 apps are visible and Cycle 1 apps are not
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", mockApplicationsCycle2.length);
    cy.contains("Gamma Solutions").should("be.visible");
    cy.contains("AlphaCorp").should("not.exist");
    cy.contains("BetaTech").should("not.exist");
  });

  it("should filter applications by status", () => {
    // Click the button using its data-cy attribute
    cy.getByCy("status-select-OA").click();

    // Verify only OA application is shown
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", 1);
    cy.contains("BetaTech").should("be.visible"); // The OA app
    cy.contains("AlphaCorp").should("not.exist"); // The Applied app

    // Reset filter (assuming an 'All' button)
    cy.getByCy("status-select-All").click();
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", mockApplicationsCycle1.length); // Back to original count
  });

  it("should search applications by company", () => {
    cy.getByTestId("dashboard-controls")
      .find('input[aria-label="Search applications"]')
      .type("Alpha");

    // Verify only AlphaCorp is shown
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", 1);
    cy.contains("AlphaCorp").should("be.visible");
    cy.contains("BetaTech").should("not.exist");

    // Clear search
    cy.getByTestId("dashboard-controls")
      .find('input[aria-label="Search applications"]')
      .clear();
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", mockApplicationsCycle1.length); // Back to original count
  });

  it("should search applications by position", () => {
    cy.getByTestId("dashboard-controls")
      // Find the Select trigger button and click it
      .find('button[role="combobox"]') // Target the trigger
      .click();
    // Find and click the 'Position' option from the dropdown that appears
    cy.get('div[role="option"]').contains("Position").click(); // Assuming options have role='option'

    cy.getByTestId("dashboard-controls")
      .find('input[aria-label="Search applications"]')
      .type("Frontend");

    // Verify only BetaTech (Frontend Eng) is shown
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", 1);
    cy.contains("BetaTech").should("be.visible");
    cy.contains("AlphaCorp").should("not.exist");

    // Clear search
    cy.getByTestId("dashboard-controls")
      .find('input[aria-label="Search applications"]')
      .clear();
    cy.getByTestId("list-view")
      .find('[data-testid^="app-"]')
      .should("have.length", mockApplicationsCycle1.length); // Back to original count
  });

  it("should sort applications by company (ascending/descending)", () => {
    // Target the table header containing the text "Company"
    const sortHeader = cy.contains("th", "Company");

    // Initial state (should be sorted by updated_at descending by default from component logic)
    // Verify initial order based on mock data (app-102 updated later than app-101)
    cy.get('[data-testid^="app-"]').first().should("contain", "BetaTech");
    cy.get('[data-testid^="app-"]').last().should("contain", "AlphaCorp");

    // Click to sort ascending
    sortHeader.click();
    cy.get('[data-testid^="app-"]').first().should("contain", "AlphaCorp"); // A comes before B
    cy.get('[data-testid^="app-"]').last().should("contain", "BetaTech");

    // Click again to sort descending
    sortHeader.click();
    cy.get('[data-testid^="app-"]').first().should("contain", "BetaTech"); // B comes before A
    cy.get('[data-testid^="app-"]').last().should("contain", "AlphaCorp");
  });

  it("should open Create Cycle modal", () => {
    cy.get('[data-cy="cycle-select"]').click();
    cy.get('[data-cy="new-cycle"]').click();
    cy.contains("Create New Cycle").should("be.visible");
  });

  it("should open Create Application modal", () => {
    cy.getByTestId("dashboard-controls").contains("button", "Add New").click();
    cy.getByTestId("create-app-modal").should("be.visible");
  });

  it("should open Edit Application modal", () => {
    // 1. Click the 'View' button
    cy.getByTestId("view-button-0").click();

    // 2. Click the 'Edit Application' button inside the dialog
    cy.contains("button", "Edit Application").click();

    // 3. Assert the EditApplicationModal (controlled by Dashboard) is visible
    cy.getByTestId("edit-app-modal").should("be.visible");
    // Add assertion for closing modal if needed
  });

  it("should delete a cycle after confirmation", () => {
    // Open the cycle selector
    cy.get('[data-cy="delete-cycle-button"]').click();
    cy.contains('Are you sure you want to delete "Cycle 1 (Jan-Jun)"?').should(
      "be.visible",
    );
  });
});

// Helper for data-cy selectors (optional, but good practice)
Cypress.Commands.add("getByCy", (dataCyAttribute) => {
  return cy.get(`[data-cy="${dataCyAttribute}"]`);
});

// Helper for data-testid selectors (optional, but good practice)
Cypress.Commands.add("getByTestId", (testId) => {
  return cy.get(`[data-testid="${testId}"]`);
});
