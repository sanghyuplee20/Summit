const formatDate = (date) => date.toISOString().split("T")[0];

const createMockNotification = (id, daysFromNow, status = "applied") => {
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + daysFromNow);
  return {
    id,
    company_name: `Company ${id}`,
    job_name: `Job ${id}`,
    application_status: status,
    deadline: formatDate(deadline),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    user_id: "test-user-id",
    cycle: "2024",
  };
};

const upcomingNotification1 = createMockNotification(101, 3);
const upcomingNotification2 = createMockNotification(102, 6);
const farFutureNotification = createMockNotification(103, 10);
const pastNotification = createMockNotification(104, -2);

describe("Notification System", () => {
  beforeEach(() => {
    cy.signIn();
    cy.clearLocalStorage("readNotifications");

    cy.intercept("GET", "**/rest/v1/applications**", {
      statusCode: 200,
      body: [],
    }).as("getNotifications");

    cy.visit("/");
    cy.wait("@getNotifications");
  });

  it("should not show unread indicator when there are no upcoming deadlines", () => {
    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "not.exist",
    );

    cy.get('button[aria-label="Notifications"]').click();
    cy.contains("h3", "Notifications").should("be.visible");
    cy.contains("No upcoming deadlines").should("be.visible");
  });

  it("should show unread indicator when there are new upcoming deadlines", () => {
    cy.intercept("GET", "**/rest/v1/applications**", {
      statusCode: 200,
      body: [upcomingNotification1, upcomingNotification2],
    }).as("getNotificationsWithData");

    cy.visit("/");
    cy.wait("@getNotificationsWithData");

    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "be.visible",
    );
  });

  it("should display notifications in the dropdown and hide indicator after closing", () => {
    cy.intercept("GET", "**/rest/v1/applications**", {
      statusCode: 200,
      body: [upcomingNotification1, upcomingNotification2],
    }).as("getNotificationsWithData");
    cy.visit("/");
    cy.wait("@getNotificationsWithData");
    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "be.visible",
    );

    cy.get('button[aria-label="Notifications"]').click();
    cy.contains("h3", "Notifications").should("be.visible");
    cy.contains(upcomingNotification1.company_name).should("be.visible");
    cy.contains(upcomingNotification1.job_name).should("be.visible");
    cy.contains(upcomingNotification2.company_name).should("be.visible");
    cy.contains(upcomingNotification2.job_name).should("be.visible");

    cy.get("body").click(0, 0);

    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "not.exist",
    );

    cy.window()
      .its("localStorage")
      .invoke("getItem", "readNotifications")
      .then((readIds) => {
        const parsedIds = JSON.parse(readIds);
        expect(parsedIds).to.deep.equal([
          upcomingNotification1.id,
          upcomingNotification2.id,
        ]);
      });

    cy.reload();
    cy.intercept("GET", "**/rest/v1/applications**", {
      statusCode: 200,
      body: [upcomingNotification1, upcomingNotification2],
    }).as("getNotificationsWithDataAfterReload");
    cy.wait("@getNotificationsWithDataAfterReload");
    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "not.exist",
    );
  });

  it("should not show indicator if upcoming deadlines have already been read", () => {
    cy.window().then((win) => {
      win.localStorage.setItem(
        "readNotifications",
        JSON.stringify([upcomingNotification1.id, upcomingNotification2.id]),
      );
    });

    cy.intercept("GET", "**/rest/v1/applications**", {
      statusCode: 200,
      body: [upcomingNotification1, upcomingNotification2],
    }).as("getNotificationsWithData");
    cy.visit("/");
    cy.wait("@getNotificationsWithData");

    cy.get('button[aria-label="Notifications"] .bg-red-500').should(
      "not.exist",
    );

    cy.get('button[aria-label="Notifications"]').click();
    cy.contains("h3", "Notifications").should("be.visible");
    cy.contains(upcomingNotification1.company_name).should("be.visible");
    cy.contains(upcomingNotification2.job_name).should("be.visible");
  });
});
