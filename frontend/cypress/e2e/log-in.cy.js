// EXAMPLE OF HOW YOU SHOULD AUTHENTICATE

describe("Supabase Authentication", () => {
  it("should sign in the user and load the dashboard", () => {
    cy.signIn();
    cy.visit("/");
  });
});
