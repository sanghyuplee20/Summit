/// <reference types="cypress" />

describe("Dashboard Statistics", () => {
  // --- Mock Data ---
  const mockUserId = "test-user-id";

  const mockCyclesDbData = [
    {
      id: 1,
      name: "Test Cycle Spring",
      user_id: mockUserId,
      start_date: "2024-01-01",
      end_date: "2024-06-30",
      total_application_count: 5,
      total_oa_count: 2,
      total_interview_count: 2,
      total_offer_count: 1,
      total_rejection_count: 1,
      total_other_count: 1,
    },
    {
      id: 2,
      name: "Test Cycle Fall",
      user_id: mockUserId,
      start_date: "2024-07-01",
      end_date: "2024-12-31",
      total_application_count: 0,
      total_oa_count: 0,
      total_interview_count: 0,
      total_offer_count: 0,
      total_rejection_count: 0,
      total_other_count: 0,
    },
  ];

  // Helper to Generate Mock Applications (DB Schema)
  const generateMockApps = (counts) => {
    let idCounter = 101; // Start IDs higher to avoid potential conflicts if needed
    const apps = [];
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);
    const thirtyOneDaysAgo = new Date();
    thirtyOneDaysAgo.setDate(now.getDate() - 31);

    const addApp = (status, date, cycleId = 1) => {
      // Allow specifying cycle
      apps.push({
        id: idCounter++,
        cycle: cycleId,
        user_id: mockUserId,
        company_name: `Company ${status}${idCounter}`,
        job_name: `Job ${status}${idCounter}`,
        application_status: status,
        created_at: date.toISOString(),
        updated_at: date.toISOString(),
        job_id: `JID${idCounter}`,
        deadline: "",
        sender_name: "",
        sender_email: "",
        additional_info: null,
      });
    };

    for (let i = 0; i < (counts.appliedInside ?? 0); i++)
      addApp("Applied", now);
    for (let i = 0; i < (counts.appliedOutside ?? 0); i++)
      addApp("Applied", thirtyOneDaysAgo);
    for (let i = 0; i < (counts.oaInside ?? 0); i++) addApp("OA", now);
    for (let i = 0; i < (counts.interviewInside ?? 0); i++)
      addApp("Interview", thirtyDaysAgo);
    for (let i = 0; i < (counts.offerInside ?? 0); i++)
      addApp("Offer", thirtyDaysAgo);
    for (let i = 0; i < (counts.rejectionInside ?? 0); i++)
      addApp("Rejection", now);
    for (let i = 0; i < (counts.otherInside ?? 0); i++)
      addApp("OtherStatus", now);

    return apps;
  };

  // Standard mock applications for Cycle 1
  const standardCounts = {
    appliedInside: 2,
    appliedOutside: 1,
    oaInside: 1,
    interviewInside: 2,
    offerInside: 1,
    rejectionInside: 1,
    otherInside: 1,
  };
  const mockAppsStandardCycle1 = generateMockApps(standardCounts);
  const totalStandardApps = mockAppsStandardCycle1.length;

  // --- Test Setup ---
  beforeEach(() => {
    cy.signIn();

    // Intercept API calls
    cy.intercept("GET", "**/rest/v1/cycles**", {
      statusCode: 200,
      body: mockCyclesDbData,
    }).as("getCycles");

    // Intercept applications for Cycle 1
    cy.intercept(
      "GET",
      "**/rest/v1/applications?select=*&user_id=eq.*&cycle=eq.1&order=updated_at.desc",
      { statusCode: 200, body: mockAppsStandardCycle1 },
    ).as("getApplicationsCycle1");

    // Intercept applications for Cycle 2 (empty for now)
    cy.intercept(
      "GET",
      "**/rest/v1/applications?select=*&user_id=eq.*&cycle=eq.2*",
      { statusCode: 200, body: [] },
    ).as("getApplicationsCycle2");

    // Visit the dashboard page
    cy.visit("/dashboard");

    // Wait for essential data to load
    cy.wait("@getCycles");
    cy.wait("@getApplicationsCycle1");

    // Add an assertion to ensure the dashboard is loaded before tests run
    if (mockAppsStandardCycle1.length > 0) {
      cy.get(`[data-testid="app-${mockAppsStandardCycle1[0].id}"]`).should(
        "be.visible",
      );
    } else {
      cy.get('[data-testid="dashboard-controls"]').should("be.visible");
    }
  });

  // --- Test Cases ---
  it("should open the Stats & Graphs modal, display basic elements, and close", () => {
    cy.get('[data-cy="stats-graphs-button"]').should("be.visible").click();

    // Check modal visibility and basic content
    cy.get('[data-cy="stats-modal"]').should("be.visible");
    cy.get('[data-cy="stats-modal-title"]')
      .should("be.visible")
      .and("contain.text", "Statistics");

    // Check default tab (Area Chart)
    cy.get('[data-cy="area-chart-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Switch to Sankey tab and check container
    cy.get('[data-cy="sankey-tab-trigger"]').click();
    cy.get('[data-cy="sankey-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Close the modal using a more robust selector for the default close button
    cy.get('[data-cy="stats-modal"] button:has(svg)')
      .first()
      .click({ force: true });
    cy.get('[data-cy="stats-modal"]').should("not.exist");
  });

  it("should display correct total application count and render graphs", () => {
    cy.get('[data-cy="stats-graphs-button"]').click();
    cy.get('[data-cy="stats-modal"]').should("be.visible");

    // Verify the total count (using the hidden div added for testing)
    cy.get('[data-cy="stat-count-all"]').should(
      "contain.text",
      totalStandardApps,
    );

    // Check default tab (Area Chart)
    cy.get('[data-cy="area-chart-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Switch to Sankey tab and check container
    cy.get('[data-cy="sankey-tab-trigger"]').click();
    cy.get('[data-cy="sankey-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Close the modal using a more robust selector
    cy.get('[data-cy="stats-modal"] button:has(svg)')
      .first()
      .click({ force: true });
    cy.get('[data-cy="stats-modal"]').should("not.exist");
  });

  it("should handle zero applications correctly", () => {
    // Override application fetch for cycle 1 to return empty
    cy.intercept(
      "GET",
      "**/rest/v1/applications?select=*&user_id=eq.*&cycle=eq.1&order=updated_at.desc",
      { statusCode: 200, body: [] },
    ).as("getApplicationsCycle1Empty");

    // Reload the page to trigger the new intercept
    cy.reload();

    // Wait for data loading after reload
    cy.wait("@getCycles");
    cy.wait("@getApplicationsCycle1Empty");
    // Verify controls are visible even with no apps
    cy.get('[data-testid="dashboard-controls"]').should("be.visible");
    // Verify the "No applications found" message is shown
    cy.contains("No applications found").should("be.visible");

    cy.get('[data-cy="stats-graphs-button"]').click();
    cy.get('[data-cy="stats-modal"]').should("be.visible");

    // Verify total count is zero
    cy.get('[data-cy="stat-count-all"]').should("contain.text", 0);

    // Check default tab (Area Chart)
    cy.get('[data-cy="area-chart-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Switch to Sankey tab and check container
    cy.get('[data-cy="sankey-tab-trigger"]').click();
    cy.get('[data-cy="sankey-container"]')
      .scrollIntoView()
      .should("be.visible");

    // Close the modal using a more robust selector
    cy.get('[data-cy="stats-modal"] button:has(svg)')
      .first()
      .click({ force: true });
    cy.get('[data-cy="stats-modal"]').should("not.exist");
  });
});
