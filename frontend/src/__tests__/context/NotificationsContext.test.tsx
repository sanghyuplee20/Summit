import { renderHook, act, waitFor } from "@testing-library/react";
import {
  useNotifications,
  NotificationsProvider,
} from "../../context/NotificationsContext";
import supabase from "../../lib/supabaseClient";
import React from "react";
import {
  mockNotifications,
  setupMockLocalStorage,
  setupMockSupabase,
} from "../../test-utils/notificationTestUtils";

// Mock supabase client
jest.mock("../../lib/supabaseClient");

describe("NotificationsContext", () => {
  // Set up mock localStorage
  const mockLocalStorage = setupMockLocalStorage();

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.clear();

    // Set up the supabase mock for this test
    const mockSupabase = setupMockSupabase();
    Object.assign(supabase, mockSupabase);
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NotificationsProvider>{children}</NotificationsProvider>
  );

  test("provides notifications context", async () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Check if the context provides the correct values
    expect(result.current.notifications).toEqual(mockNotifications);
    expect(typeof result.current.markAllAsRead).toBe("function");
    expect(typeof result.current.refreshNotifications).toBe("function");
  });

  test("markAllAsRead updates localStorage and resets hasUnreadNotifications", async () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Simulate unread notifications
    act(() => {
      result.current.markAllAsRead();
    });

    // Check if localStorage was updated with the notification IDs
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
      "readNotifications",
      JSON.stringify(mockNotifications.map((notification) => notification.id)),
    );

    // Check if hasUnreadNotifications is now false
    expect(result.current.hasUnreadNotifications).toBe(false);
  });

  test("refreshNotifications fetches new notifications", async () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Reset mocks to track new calls
    jest.clearAllMocks();

    // Call refreshNotifications
    await act(async () => {
      await result.current.refreshNotifications();
    });

    // Check if data was fetched again
    expect(supabase.from).toHaveBeenCalledWith("applications");
  });

  test("handles authentication changes", async () => {
    // Create a mock callback function that we can capture
    let capturedCallback:
      | ((event: string, session: { user: { id: string } }) => void)
      | null = null;

    // Reset the mock implementation of onAuthStateChange
    (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation(
      (callback) => {
        // Store the callback so we can call it later
        capturedCallback = callback;
        return {
          data: {
            subscription: {
              unsubscribe: jest.fn(),
            },
          },
        };
      },
    );

    // Render the hook to initialize the context
    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Reset the mocks to track new calls
    jest.clearAllMocks();

    // Make sure we captured the callback
    expect(capturedCallback).not.toBeNull();

    // Trigger the auth state change with our captured callback
    await act(async () => {
      if (capturedCallback) {
        capturedCallback("SIGNED_IN", { user: { id: "user456" } });
      }

      // Wait for a tick to allow effects to run
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Now check if the from method was called
    expect(supabase.from).toHaveBeenCalledWith("applications");
  });

  test("detects unread notifications correctly", async () => {
    // Mock localStorage to return previously read notification IDs
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify([2, 3]));

    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Since our mockNotifications have ID 1 which is not in the read list, it should be marked as unread
    expect(result.current.hasUnreadNotifications).toBe(true);
  });

  test("handles auth session error", async () => {
    // Set up error case
    const errorSupabase = setupMockSupabase({
      userData: null,
      error: new Error("Auth error"),
    });

    Object.assign(supabase, errorSupabase);

    const { result } = renderHook(() => useNotifications(), { wrapper });

    // Wait for initial data fetch to complete
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Notifications should be empty
    expect(result.current.notifications).toEqual([]);
  });
});
