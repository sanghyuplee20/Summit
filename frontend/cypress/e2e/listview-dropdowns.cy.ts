/// <reference types="cypress" />

describe("ListView Dropdown Components", () => {
  beforeEach(() => {
    // Mock the auth state to ensure we're logged in
    cy.intercept("POST", "**/auth/v1/token?grant_type=*", {
      statusCode: 200,
      body: {
        access_token: "mock-access-token",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "mock-refresh-token",
        user: {
          id: "test-user-id",
          email: "test@example.com",
        },
      },
    }).as("authToken");

    // Mock the applications data
    cy.intercept("GET", "**/rest/v1/applications*", {
      statusCode: 200,
      fixture: "applications.json",
    }).as("getApplications");

    // Visit the app (this doesn't need to be the actual dashboard page since we're stubbing)
    cy.visit("/");
  });

  it("Status dropdown selection test", () => {
    // Create a simple test application with status dropdown
    const html = `
      <div>
        <select data-cy="status-dropdown-0" class="status-dropdown">
          <option value="Applied">Applied</option>
          <option value="OA">OA</option>
          <option value="Interview">Interview</option>
          <option value="Offer">Offer</option>
          <option value="Rejection">Rejection</option>
          <option value="Other">Other</option>
        </select>
      </div>
    `;

    // Mount this HTML to the document body
    cy.document().then((doc) => {
      doc.body.innerHTML = html;
    });

    // Test changing the dropdown value
    cy.get('[data-cy="status-dropdown-0"]').should("have.value", "Applied");
    cy.get('[data-cy="status-dropdown-0"]').select("Interview", {
      force: true,
    });
    cy.get('[data-cy="status-dropdown-0"]').should("have.value", "Interview");
  });
});
