describe("Job Listings Page", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/job_list**").as("getJobs");
    cy.visit("/jobs");
    cy.wait("@getJobs");
  });

  it("loads job listings", () => {
    cy.get('[data-testid="job-item"]').should("have.length.greaterThan", 0);
  });

  it("searches for a job", () => {
    cy.get('input[placeholder="Search jobs..."]').type("Frontend");
    cy.wait(2000);
    cy.get('[data-testid="job-item"]').should("exist");
  });

  it("filters jobs by work type", () => {
    cy.get('select[aria-label="Work Type Filter"]').select("Remote");
    cy.wait(2000);
    cy.get('[data-testid="job-item"]').should("exist");
  });

  it("selects a job and displays details", () => {
    cy.get('[data-testid="job-item"]').should("exist").first().click();
    cy.wait(1000);

    cy.get('[data-testid="job-details"]').should("exist").and("be.visible");
  });
});
