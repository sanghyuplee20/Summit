import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { BrowserRouter, useNavigate, useLocation } from "react-router-dom";
import Navbar from "../../components/Navbar";
import supabase from "../../lib/supabaseClient";

// Mock the react-router-dom hooks
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: jest.fn(),
  useLocation: jest.fn(),
}));

// Mock the Supabase auth functions
jest.mock("../../lib/supabaseClient", () => ({
  auth: {
    getSession: jest.fn(),
    signOut: jest.fn(),
    onAuthStateChange: jest.fn(),
  },
}));

// Mock the NotificationBell component
jest.mock("../../components/NotificationBell", () => () => (
  <div data-testid="notification-bell">Notification Bell</div>
));

// Mock the LoginDialog component
jest.mock("../../components/LoginDialog", () => () => (
  <button data-testid="login-button">Login</button>
));

const renderNavbar = () => {
  return render(
    <BrowserRouter>
      <Navbar />
    </BrowserRouter>,
  );
};

describe("Navbar Component", () => {
  const mockNavigate = jest.fn();
  const mockLocation = { pathname: "/" };
  const mockSession = {
    user: { id: "test-user-id", email: "test@example.com" },
  };
  const mockSubscription = { unsubscribe: jest.fn() };

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Setup React Router mocks
    (useNavigate as jest.Mock).mockReturnValue(mockNavigate);
    (useLocation as jest.Mock).mockReturnValue(mockLocation);

    // Setup Supabase auth mocks
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({
      data: { session: null },
    });
    (supabase.auth.onAuthStateChange as jest.Mock).mockReturnValue({
      data: { subscription: mockSubscription },
    });
  });

  test("renders correctly when not logged in", async () => {
    renderNavbar();

    // Brand should always be visible
    expect(screen.getByText("Summit")).toBeInTheDocument();

    // Jobs link should be visible
    expect(screen.getByText("Jobs")).toBeInTheDocument();

    // Login button should be visible
    expect(screen.getByTestId("login-button")).toBeInTheDocument();

    // Dashboard and other auth-required links should not be visible
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
    expect(screen.queryByText("Review")).not.toBeInTheDocument();
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
    expect(screen.queryByText("Logout")).not.toBeInTheDocument();
  });

  test("renders correctly when logged in", async () => {
    // Mock logged in session
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({
      data: { session: mockSession },
    });

    renderNavbar();

    // Wait for session state to update
    await waitFor(() => {
      expect(screen.getByText("Dashboard")).toBeInTheDocument();
    });

    // Auth-required links should be visible
    expect(screen.getByText("Review")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(screen.getByText("Logout")).toBeInTheDocument();
    expect(screen.getByTestId("notification-bell")).toBeInTheDocument();

    // Login button should not be visible
    expect(screen.queryByTestId("login-button")).not.toBeInTheDocument();
  });

  test("toggles mobile menu when button is clicked", () => {
    renderNavbar();

    // Find the menu button (it contains an SVG)
    const menuButton = screen.getByRole("button", { name: "" });

    // Mobile menu should initially be closed
    expect(
      screen.queryByText("Jobs", { selector: ".md\\:hidden a" }),
    ).not.toBeInTheDocument();

    // Click to open the menu
    fireEvent.click(menuButton);

    // Mobile menu should now be open
    expect(screen.getAllByText("Jobs")[1]).toBeInTheDocument();

    // Click again to close
    fireEvent.click(menuButton);

    // Mobile menu should be closed again
    expect(
      screen.queryByText("Jobs", { selector: ".md\\:hidden a" }),
    ).not.toBeInTheDocument();
  });

  test("highlights active link based on current route", () => {
    // Mock location for /jobs path
    (useLocation as jest.Mock).mockReturnValue({ pathname: "/jobs" });

    renderNavbar();

    // Find the Jobs link
    const jobsLink = screen.getByText("Jobs");

    // Check if it has the active class/decoration
    expect(jobsLink.className).toContain("underline");
  });

  test("signs out when logout button is clicked", async () => {
    // Mock logged in session
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({
      data: { session: mockSession },
    });

    // Mock signOut to return a resolved promise
    (supabase.auth.signOut as jest.Mock).mockResolvedValue({ error: null });

    renderNavbar();

    // Wait for the logged-in state to render
    await waitFor(() => {
      expect(screen.getByText("Logout")).toBeInTheDocument();
    });

    // Click logout
    fireEvent.click(screen.getByText("Logout"));

    // Wait for the async signOut function to complete
    await waitFor(() => {
      // Should call signOut
      expect(supabase.auth.signOut).toHaveBeenCalled();

      // Should navigate home
      expect(mockNavigate).toHaveBeenCalledWith("/");
    });
  });

  test("unsubscribes from auth changes on unmount", async () => {
    const { unmount } = renderNavbar();

    // Unmount the component
    unmount();

    // Should call unsubscribe
    expect(mockSubscription.unsubscribe).toHaveBeenCalled();
  });
});
