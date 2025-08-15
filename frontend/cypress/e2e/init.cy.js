describe("Example Test", () => {
  it("visits the homepage and checks for an element", () => {
    cy.visit("/");
    cy.contains("Streamline Your Job Hunt");
  });
});
