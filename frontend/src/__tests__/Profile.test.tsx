// Stub ResizeObserver for Radix-based components
class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserver;

jest.spyOn(console, "error").mockImplementation(() => {});

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Profile from "../pages/Profile";
import { TestWrapper } from "../test-utils/test-wrapper";
import supabase from "../lib/supabaseClient";

// Mock NotificationsContext
jest.mock("../context/NotificationsContext", () => {
  const actual = jest.requireActual("../context/NotificationsContext");
  return {
    ...actual,
    useNotifications: () => ({
      notifications: [],
      markAsRead: jest.fn(),
      fetchNotifications: jest.fn(),
      hasUnread: false,
    }),
  };
});

const mockedNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockedNavigate,
}));

// Improve supabase mock
jest.mock("../lib/supabaseClient", () => ({
  __esModule: true,
  default: {
    auth: {
      getSession: jest.fn(() =>
        Promise.resolve({
          data: {
            session: {
              user: {
                id: "test-user-id",
                email: "test@example.com",
              },
            },
          },
          error: null,
        }),
      ),
      getUser: jest.fn(() =>
        Promise.resolve({
          data: {
            user: {
              id: "test-user-id",
              email: "test@example.com",
            },
          },
          error: null,
        }),
      ),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
    from: jest.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              maybeSingle: jest.fn(() =>
                Promise.resolve({
                  data: {
                    username: "TestUser",
                    has_consented: true,
                    email_parsing_enabled: true,
                    calendar_integration_enabled: true,
                  },
                  error: null,
                }),
              ),
            })),
          })),
          update: jest.fn(() => ({
            eq: jest.fn(() => ({
              select: jest.fn(() => Promise.resolve({ error: null, data: {} })),
            })),
          })),
        };
      }
      return {};
    }),
  },
}));

describe("Profile Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders profile view after fetching data", async () => {
    render(<Profile />, { wrapper: TestWrapper });
    await waitFor(() => {
      expect(screen.getByText(/User Preference/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/test@example\.com/i)).toBeInTheDocument();
    expect(screen.getByText(/TestUser/i)).toBeInTheDocument();

    const emailParsingLabel = screen.getByText(/Email Parsing:/i);
    expect(emailParsingLabel).toBeInTheDocument();
    const emailParsingContainer = emailParsingLabel.closest("p");
    expect(emailParsingContainer).toHaveTextContent(/Enabled/i);

    const calendarLabel = screen.getByText(/Calendar Integration:/i);
    expect(calendarLabel).toBeInTheDocument();
    const calendarContainer = calendarLabel.closest("p");
    expect(calendarContainer).toHaveTextContent(/Enabled/i);

    expect(
      screen.getByRole("button", { name: /Edit Profile/i }),
    ).toBeInTheDocument();
  });

  test("toggles to editing mode when 'Edit Profile' is clicked", async () => {
    render(<Profile />, { wrapper: TestWrapper });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Edit Profile/i }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    expect(screen.getByDisplayValue("test@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Update Profile/i }),
    ).toBeInTheDocument();
  });

  test("updates profile successfully on form submit", async () => {
    render(<Profile />, { wrapper: TestWrapper });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Edit Profile/i }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    const displayNameInput = screen.getByDisplayValue("TestUser");
    fireEvent.change(displayNameInput, { target: { value: "NewDisplayName" } });

    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(2);

    fireEvent.click(switches[0]);

    fireEvent.click(screen.getByRole("button", { name: /Update Profile/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Profile updated successfully!/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: /Update Profile/i }),
    ).not.toBeInTheDocument();
  });

  test("cancels editing mode when 'Cancel' is clicked", async () => {
    render(<Profile />, { wrapper: TestWrapper });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Edit Profile/i }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Update Profile/i }),
      ).not.toBeInTheDocument();
    });
  });

  test("navigates to '/' when session fetch fails", async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: null },
      error: new Error("Session error"),
    });
    (supabase.auth.getUser as jest.Mock).mockResolvedValueOnce({
      data: { user: null },
      error: new Error("User error"),
    });
    render(<Profile />, { wrapper: TestWrapper });
    await waitFor(() => {
      expect(mockedNavigate).toHaveBeenCalledWith("/");
    });
  });

  test("navigates to '/' when profile fetch returns null", async () => {
    // Clear any previous mock calls
    mockedNavigate.mockClear();

    // Mock the supabase response for this specific test
    const originalFrom = supabase.from;
    type SupabaseQueryBuilder = ReturnType<typeof supabase.from>;
    supabase.from = jest.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              maybeSingle: jest.fn(() =>
                Promise.resolve({ data: null, error: null }),
              ),
            })),
          })),
        } as unknown as SupabaseQueryBuilder;
      }
      return originalFrom(table);
    });

    render(<Profile />, { wrapper: TestWrapper });

    // Wait longer for navigation to happen
    await waitFor(
      () => {
        expect(mockedNavigate).toHaveBeenCalledWith("/");
      },
      { timeout: 3000 },
    );

    // Restore the mock
    supabase.from = originalFrom;
  });

  test("toggles email parsing and calendar integration and reflects changes after update", async () => {
    render(<Profile />, { wrapper: TestWrapper });
    // enter edit mode
    await waitFor(() => screen.getByRole("button", { name: /Edit Profile/i }));
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));

    const switches = screen.getAllByRole("switch");
    expect(switches).toHaveLength(2);
    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(switches[1]).toHaveAttribute("aria-checked", "true");

    // toggle off email parsing which should also disable calendar integration
    fireEvent.click(switches[0]);

    // submit
    fireEvent.click(screen.getByRole("button", { name: /Update Profile/i }));
    await waitFor(() => screen.getByText(/Profile updated successfully!/i));

    const emailParsingLabel = screen.getByText(/Email Parsing:/i);
    const emailParsingContainer = emailParsingLabel.closest("p");
    expect(emailParsingContainer).toHaveTextContent(/Disabled/i);

    const calendarLabel = screen.getByText(/Calendar Integration:/i);
    const calendarContainer = calendarLabel.closest("p");
    expect(calendarContainer).toHaveTextContent(/Disabled/i);
    expect(calendarContainer).toHaveTextContent(/\(Requires Email Parsing/i);
  });
});
