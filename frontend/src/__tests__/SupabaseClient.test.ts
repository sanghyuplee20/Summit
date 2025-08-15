// Prepare mock implementations
const mockFrom = jest.fn();
const mockRpc = jest.fn();
const mockOnAuthStateChange = jest.fn().mockReturnValue({
  data: { subscription: { unsubscribe: jest.fn() } },
});
const mockClient = {
  auth: {
    getSession: jest.fn(),
    signInWithOAuth: jest.fn(),
    onAuthStateChange: mockOnAuthStateChange,
  },
  from: mockFrom,
  rpc: mockRpc,
};
const mockCreateClient = jest.fn().mockReturnValue(mockClient);

// Mock the Supabase module
jest.mock("@supabase/supabase-js", () => ({
  createClient: mockCreateClient,
}));

// Mock window for environment variables
global.window = {
  env: {
    VITE_SUPABASE_URL: "http://localhost:54321",
    VITE_SUPABASE_KEY: "test-key",
  },
} as unknown as Window & typeof globalThis;

// Import the actual module to test
import supabase from "../lib/supabaseClient";
import { renderHook } from "@testing-library/react";
import { useAuthContext } from "../hooks/useAuthContext";

describe("Supabase client", () => {
  test("createClient should be called with correct parameters", () => {
    expect(mockCreateClient).toHaveBeenCalledWith(
      "http://localhost:54321",
      "test-key",
      expect.any(Object), // Allow optional third argument
    );
  });

  test("supabase provides expected API methods", () => {
    expect(supabase).toBeDefined();
    expect(supabase.from).toBeDefined();
    expect(supabase.rpc).toBeDefined();
    expect(supabase.auth).toBeDefined();
  });

  test("can call supabase.from with table name", () => {
    supabase.from("applications");
    expect(mockFrom).toHaveBeenCalledWith("applications");
  });

  test("can call supabase.rpc with function name and parameters", () => {
    const params = {
      p_cycle_id: "1",
      p_field: "total_application_count",
      p_increment: 1,
    };

    supabase.rpc("increment_cycle_count", params);
    expect(mockRpc).toHaveBeenCalledWith("increment_cycle_count", params);
  });
});

describe("useAuthContext", () => {
  it("throws an error when used outside of AuthProvider", () => {
    // Suppress console.error during this test to keep output clean
    const originalConsoleError = console.error;
    console.error = jest.fn();

    // Attempt to use the hook outside of an AuthProvider
    expect(() => {
      renderHook(() => useAuthContext());
    }).toThrow("useAuthContext must be used inside an <AuthProvider/>");

    // Restore console.error
    console.error = originalConsoleError;
  });
});
