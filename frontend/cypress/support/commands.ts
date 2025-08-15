/// <reference types="cypress" />
export {};
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      signIn(): Chainable<void>;
    }
  }
}

Cypress.Commands.add("signIn", () => {
  const supabaseUrl = Cypress.env("SUPABASE_URL");
  const anonKey = Cypress.env("SUPABASE_ANON_KEY");
  const testPassword = Cypress.env("VITE_TEST_PASS");

  const requestUrl = `${supabaseUrl}/auth/v1/token?grant_type=password`;

  cy.log(`Supabase URL: ${supabaseUrl}`);
  cy.log(`Request URL: ${requestUrl}`);
  cy.log(`Using Test Password: ${testPassword ? "******" : "Not Set"}`);

  cy.request({
    method: "POST",
    url: requestUrl,
    headers: {
      apikey: anonKey,
      "Content-Type": "application/json",
    },
    body: {
      email: "test_user1@test.com",
      password: testPassword,
    },
  }).then(({ body }) => {
    cy.window().then((win) => {
      const storageKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;
      win.localStorage.setItem(storageKey, JSON.stringify(body));
    });
  });
});
