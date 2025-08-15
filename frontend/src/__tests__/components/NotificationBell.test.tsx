import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import NotificationBell from "../../components/NotificationBell";
import { useNotifications } from "../../context/NotificationsContext";
import { createMockNotificationsHook } from "../../test-utils/notificationTestUtils";

// Mock the useNotifications hook
jest.mock("../../context/NotificationsContext", () => ({
  useNotifications: jest.fn(),
}));

// Mock date-fns format function
jest.mock("date-fns", () => ({
  format: jest.fn(() => "2023-05-15"),
}));

describe("NotificationBell Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders notification bell button", () => {
    // Set up the mock implementation
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook({ notifications: [] }),
    );

    render(<NotificationBell />);

    // Check if the bell icon button is rendered
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    expect(bellButton).toBeInTheDocument();
  });

  test("shows unread indicator when there are unread notifications", () => {
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook({
        hasUnreadNotifications: true,
      }),
    );

    render(<NotificationBell />);

    // Check if the unread indicator is present
    const unreadIndicator = document.querySelector(".bg-red-500");
    expect(unreadIndicator).toBeInTheDocument();
  });

  test("opens dropdown when bell is clicked", () => {
    const mockHook = createMockNotificationsHook({
      hasUnreadNotifications: true,
    });

    (useNotifications as jest.Mock).mockReturnValue(mockHook);

    render(<NotificationBell />);

    // Click the bell button
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellButton);

    // Check if dropdown opens
    const notificationHeader = screen.getByText("Notifications");
    expect(notificationHeader).toBeInTheDocument();

    // Check if markAllAsRead was called
    expect(mockHook.markAllAsRead).toHaveBeenCalled();
  });

  test("renders notification items correctly", () => {
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook(),
    );

    render(<NotificationBell />);

    // Click the bell button to open the dropdown
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellButton);

    // Check if notification content is displayed correctly
    expect(screen.getByText("Test Company")).toBeInTheDocument();
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Applied")).toBeInTheDocument();

    // Also check the second notification
    expect(screen.getByText("Another Company")).toBeInTheDocument();
    expect(screen.getByText("Frontend Developer")).toBeInTheDocument();
    expect(screen.getByText("Interview")).toBeInTheDocument();
  });

  test("displays loading state", () => {
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook({
        loading: true,
        notifications: [],
      }),
    );

    render(<NotificationBell />);

    // Click the bell button to open the dropdown
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellButton);

    // Check if loading message is displayed
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  test("displays empty state when no notifications", () => {
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook({
        notifications: [],
      }),
    );

    render(<NotificationBell />);

    // Click the bell button to open the dropdown
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellButton);

    // Check if empty state message is displayed
    expect(screen.getByText("No upcoming deadlines")).toBeInTheDocument();
  });

  test("closes dropdown when clicking outside", async () => {
    (useNotifications as jest.Mock).mockReturnValue(
      createMockNotificationsHook(),
    );

    render(
      <div>
        <div data-testid="outside-element">Outside</div>
        <NotificationBell />
      </div>,
    );

    // Click the bell button to open the dropdown
    const bellButton = screen.getByRole("button", { name: /notifications/i });
    fireEvent.click(bellButton);

    // Verify dropdown is open
    expect(screen.getByText("Notifications")).toBeInTheDocument();

    // Click outside
    const outsideElement = screen.getByTestId("outside-element");
    fireEvent.mouseDown(outsideElement);

    // Mock the event listener behavior since it's using useEffect
    await waitFor(() => {
      expect(screen.queryByText("Notifications")).not.toBeInTheDocument();
    });
  });
});
