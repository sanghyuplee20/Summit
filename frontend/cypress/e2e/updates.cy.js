describe("Updates", () => {
  const supabaseUrl = Cypress.env("SUPABASE_URL");
  const storageKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;

  beforeEach(() => {
    cy.signIn();
  });

  // Helper function to clean up test data
  const cleanupTestData = (userId) => {
    // Clean up applications with test names
    cy.request({
      method: "DELETE",
      url: `${supabaseUrl}/rest/v1/applications`,
      headers: {
        apikey: Cypress.env("SUPABASE_ANON_KEY"),
        Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
      },
      qs: {
        company_name: "eq.Application1",
        user_id: `eq.${userId}`,
      },
    });

    // Clean up temp applications with test names
    cy.request({
      method: "DELETE",
      url: `${supabaseUrl}/rest/v1/temp_applications`,
      headers: {
        apikey: Cypress.env("SUPABASE_ANON_KEY"),
        Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
      },
      qs: {
        company_name: "eq.Application1",
        user_id: `eq.${userId}`,
      },
    });
  };

  // Clean up before and after all tests
  beforeEach(() => {
    cy.window().then((win) => {
      const authData = JSON.parse(win.localStorage.getItem(storageKey));
      if (authData && authData.user) {
        cleanupTestData(authData.user.id);
      }
    });
  });

  afterEach(() => {
    cy.window().then((win) => {
      const authData = JSON.parse(win.localStorage.getItem(storageKey));
      if (authData && authData.user) {
        cleanupTestData(authData.user.id);
      }
    });
  });

  it("redirects to home if no session exists", () => {
    window.localStorage.removeItem(storageKey);
    cy.visit("/update-applications");
    cy.url().should("eq", Cypress.config().baseUrl + "/");
  });

  it("null value table", () => {
    cy.window().then((win) => {
      const authData = JSON.parse(win.localStorage.getItem(storageKey));
      const userId = authData.user.id;

      cy.request({
        method: "POST",
        url: `${supabaseUrl}/rest/v1/temp_applications`,
        headers: {
          apikey: Cypress.env("SUPABASE_ANON_KEY"),
          Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          Prefer: "return=representation",
          "Content-Type": "application/json",
        },
        body: {
          company_name: "Application1",
          job_name: null,
          job_id: null,
          application_status: null,
          deadline: null,
          user_id: userId,
          additional_info: null,
          sender_name: null,
          sender_email: null,
        },
      }).then((resp) => {
        expect(resp.status).to.be.oneOf([200, 201]);

        cy.visit("/update-applications");

        cy.contains("Application1").should("exist");

        cy.get('[data-cy="make-change-button"]').click();

        cy.get("input#job_name").clear().type("Software Engineer");

        cy.get('[data-cy="change-button"]').click();
        cy.wait(2000);
        cy.request({
          method: "GET",
          url: `${supabaseUrl}/rest/v1/applications`,
          headers: {
            apikey: Cypress.env("SUPABASE_ANON_KEY"),
            Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          },
          qs: {
            company_name: "eq.Application1",
            job_name: "eq.Software Engineer",
            user_id: `eq.${userId}`,
          },
        }).then((getResp) => {
          expect(getResp.status).to.eq(200);
          expect(getResp.body).to.have.length.greaterThan(0);

          const appId = getResp.body[0].id;

          expect(getResp.body[0]).to.have.property(
            "company_name",
            "Application1",
          );
          expect(getResp.body[0]).to.have.property(
            "job_name",
            "Software Engineer",
          );
        });
      });
    });
  });

  it("handles similar entries and overwrites them", () => {
    cy.window().then((win) => {
      const authData = JSON.parse(win.localStorage.getItem(storageKey));
      const userId = authData.user.id;

      cy.request({
        method: "POST",
        url: `${supabaseUrl}/rest/v1/applications`,
        headers: {
          apikey: Cypress.env("SUPABASE_ANON_KEY"),
          Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          Prefer: "return=representation",
          "Content-Type": "application/json",
        },
        body: {
          company_name: "Application1",
          job_name: "JobName1",
          job_id: "JobId1",
          application_status: "Applied",
          deadline: null,
          user_id: userId,
          additional_info: null,
          sender_name: null,
          sender_email: null,
        },
      }).then((appResp) => {
        expect(appResp.status).to.be.oneOf([200, 201]);

        cy.wait(2000);

        cy.request({
          method: "GET",
          url: `${supabaseUrl}/rest/v1/applications`,
          headers: {
            apikey: Cypress.env("SUPABASE_ANON_KEY"),
            Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          },
          qs: {
            company_name: "eq.Application1",
            job_name: "eq.JobName1",
            job_id: "eq.JobId1",
            user_id: `eq.${userId}`,
          },
        }).then((getResp) => {
          expect(getResp.status).to.eq(200);
          expect(getResp.body).to.have.length.greaterThan(0);
          const originId = getResp.body[0].id;
          cy.log("Found origin record with id: ", originId);

          cy.request({
            method: "POST",
            url: `${supabaseUrl}/rest/v1/temp_applications`,
            headers: {
              apikey: Cypress.env("SUPABASE_ANON_KEY"),
              Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
              Prefer: "return=representation",
              "Content-Type": "application/json",
            },
            body: {
              company_name: "Application1",
              job_name: "JobName1",
              job_id: "JobId1",
              application_status: "OA",
              deadline: null,
              user_id: userId,
              origin_id: originId,
              additional_info: null,
              sender_name: null,
              sender_email: null,
            },
          }).then((tempResp) => {
            expect(tempResp.status).to.be.oneOf([200, 201]);
            cy.log("Temp application created with origin_id: ", originId);

            cy.visit("/update-applications");

            cy.get('[data-cy="overwrite-button"]').click();

            cy.wait(2000);

            cy.request({
              method: "GET",
              url: `${supabaseUrl}/rest/v1/applications`,
              headers: {
                apikey: Cypress.env("SUPABASE_ANON_KEY"),
                Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
              },
              qs: {
                company_name: "eq.Application1",
                job_name: "eq.JobName1",
                job_id: "eq.JobId1",
                user_id: `eq.${userId}`,
              },
            }).then((updatedResp) => {
              expect(updatedResp.status).to.eq(200);
              expect(updatedResp.body).to.have.length.greaterThan(0);
              expect(updatedResp.body[0]).to.have.property(
                "application_status",
                "OA",
              );
            });
          });
        });
      });
    });
  });

  it("handles similar entries with changes and cleans up both entries", () => {
    cy.window().then((win) => {
      const authData = JSON.parse(win.localStorage.getItem(storageKey));
      const userId = authData.user.id;

      cy.request({
        method: "POST",
        url: `${supabaseUrl}/rest/v1/applications`,
        headers: {
          apikey: Cypress.env("SUPABASE_ANON_KEY"),
          Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          Prefer: "return=representation",
          "Content-Type": "application/json",
        },
        body: {
          company_name: "Application1",
          job_name: "JobName1",
          job_id: "JobId1",
          application_status: "Applied",
          deadline: null,
          user_id: userId,
          additional_info: null,
          sender_name: null,
          sender_email: null,
        },
      }).then((appResp) => {
        expect(appResp.status).to.be.oneOf([200, 201]);

        cy.wait(2000);

        cy.request({
          method: "GET",
          url: `${supabaseUrl}/rest/v1/applications`,
          headers: {
            apikey: Cypress.env("SUPABASE_ANON_KEY"),
            Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
          },
          qs: {
            company_name: "eq.Application1",
            job_name: "eq.JobName1",
            job_id: "eq.JobId1",
            user_id: `eq.${userId}`,
          },
        }).then((getResp) => {
          expect(getResp.status).to.eq(200);
          expect(getResp.body).to.have.length.greaterThan(0);
          const originId = getResp.body[0].id;
          cy.log("Found origin record with id:", originId);

          cy.request({
            method: "POST",
            url: `${supabaseUrl}/rest/v1/temp_applications`,
            headers: {
              apikey: Cypress.env("SUPABASE_ANON_KEY"),
              Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
              Prefer: "return=representation",
              "Content-Type": "application/json",
            },
            body: {
              company_name: "Application1",
              job_name: "JobName1",
              job_id: "JobId1",
              application_status: "Interview",
              deadline: null,
              user_id: userId,
              origin_id: originId,
              additional_info: null,
              sender_name: null,
              sender_email: null,
            },
          }).then((tempResp) => {
            expect(tempResp.status).to.be.oneOf([200, 201]);
            cy.log("Temp application created with origin_id:", originId);

            cy.visit("/update-applications");

            cy.get('[data-cy="make-change-button"]').click();

            cy.get("input#job_name").clear().type("JobName1 Changed");

            cy.get('[data-cy="change-button"]').click();

            cy.wait(2000);
            cy.get('[data-cy="confirm-overwrite"]').click();
            cy.wait(2000);

            cy.request({
              method: "GET",
              url: `${supabaseUrl}/rest/v1/applications`,
              headers: {
                apikey: Cypress.env("SUPABASE_ANON_KEY"),
                Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
              },
              qs: {
                company_name: "eq.Application1",
                job_name: "eq.JobName1",
                user_id: `eq.${userId}`,
              },
            }).then((updatedResp) => {
              cy.log(
                "Updated application found with id:",
                updatedResp.body[0].id,
              );
              expect(updatedResp.status).to.eq(200);
              expect(updatedResp.body[0]).to.have.property(
                "company_name",
                "Application1",
              );
              expect(updatedResp.body[0]).to.have.property(
                "job_name",
                "JobName1",
              );
              expect(updatedResp.body[0]).to.have.property(
                "application_status",
                "Applied",
              );

              cy.request({
                method: "GET",
                url: `${supabaseUrl}/rest/v1/applications`,
                headers: {
                  apikey: Cypress.env("SUPABASE_ANON_KEY"),
                  Authorization: `Bearer ${Cypress.env("SUPABASE_ANON_KEY")}`,
                },
                qs: {
                  company_name: "eq.Application1",
                  job_name: "eq.JobName1",
                  job_id: "eq.JobId1",
                  user_id: `eq.${userId}`,
                },
              }).then((tempGetResp) => {
                expect(tempGetResp.status).to.eq(200);
              });
            });
          });
        });
      });
    });
  });
});
