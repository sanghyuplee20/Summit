import { SupabaseClient, Session } from "@supabase/supabase-js";

// Define a generic type for mock data, mapping table names to arrays of records
type MockData = Record<string, unknown[]>;
// Define a type for mock errors, mapping table names to Error objects
type MockErrors = Record<string, Error>;

// Define an interface for our simplified mock query builder
interface MockQueryBuilder {
  select: jest.Mock<
    {
      in: (
        column: string,
        values: unknown[],
      ) => Promise<{ data: unknown[]; error: Error | null }>;
      single: () => Promise<{ data: unknown; error: Error | null }>;
    } & MockQueryBuilder
  >;

  insert: jest.Mock<MockQueryBuilder>;
  update: jest.Mock<MockQueryBuilder>;
  upsert: jest.Mock<MockQueryBuilder>;
  eq: jest.Mock<MockQueryBuilder, [string, unknown]>;
  order: jest.Mock<Promise<{ data: unknown[]; error: Error | null }>>;
  delete: jest.Mock<Promise<{ error: Error | null }>>;
}

// Interface for the mock Supabase client configuration
interface MockSupabaseConfig {
  // Mock data for different tables (e.g., { 'cycles': mockCyclesData, 'applications': mockAppsData })
  data?: MockData;
  // Mock errors for different table operations (e.g., { 'cycles': new Error('Failed to fetch') })
  errors?: MockErrors;
  // Specific session to return, defaults to a basic mock session
  session?: Session | null;
  // Specific error to return for getSession, defaults to null
  sessionError?: Error | null;
}

// Default mock session if none is provided
const defaultMockSession: Session = {
  access_token: "mock-access-token",
  refresh_token: "mock-refresh-token",
  user: {
    id: "mock-user-id",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  },
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Date.now() / 1000 + 3600,
};

/**
 * Sets up a flexible mock Supabase client for testing.
 * Allows specifying mock data and errors for different tables.
 *
 * @param config Configuration object for mock data, errors, and session.
 * @returns A partial SupabaseClient object with mocked methods.
 */
export const setupMockSupabaseClient = (
  config: MockSupabaseConfig = {},
): Partial<SupabaseClient> => {
  const {
    data: mockData = {},
    errors: mockErrors = {},
    session = defaultMockSession,
    sessionError = null,
  } = config;

  const mockQueryBuilder = (tableName: string): MockQueryBuilder => {
    const tableData = mockData[tableName] || [];
    const tableError = mockErrors[tableName] || null;

    let filters: Record<string, unknown> = {};

    const builder = {} as MockQueryBuilder;

    builder.eq = jest.fn((column: string, value: unknown) => {
      filters[column] = value;
      return builder;
    });

    builder.insert = jest.fn(() => builder);
    builder.update = jest.fn(() => builder);
    builder.upsert = jest.fn(() => builder);

    builder.order = jest.fn(() => {
      const filteredData = tableData.filter((item) =>
        Object.entries(filters).every(([key, val]) => {
          return String((item as Record<string, unknown>)[key]) === String(val);
        }),
      );
      filters = {};
      return Promise.resolve({ data: filteredData, error: tableError });
    });

    builder.delete = jest.fn(() => {
      const remaining = tableData.filter(
        (item) =>
          !Object.entries(filters).every(
            ([key, val]) => (item as Record<string, unknown>)[key] === val,
          ),
      );
      filters = {};
      return Promise.resolve({
        error:
          remaining.length === tableData.length
            ? new Error("No rows deleted")
            : null,
      });
    });

    builder.select = jest.fn(() => {
      const selectBuilder = {
        in: (column: string, values: unknown[]) => {
          const filteredData = tableData.filter((item) =>
            values.includes((item as Record<string, unknown>)[column]),
          );
          return Promise.resolve({ data: filteredData, error: tableError });
        },
        single: () => {
          const singleItem = Array.isArray(tableData)
            ? tableData[0]
            : tableData;
          return Promise.resolve({ data: singleItem, error: tableError });
        },
        ...builder,
      };
      return selectBuilder;
    });

    return builder;
  };

  return {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session },
        error: sessionError,
      }),
      onAuthStateChange: jest.fn().mockReturnValue({
        data: {
          subscription: {
            unsubscribe: jest.fn(),
          },
        },
      }),
    },
    // Mock the 'from' method to return our custom query builder
    from: jest.fn((tableName: string) => mockQueryBuilder(tableName)),
  } as unknown as Partial<SupabaseClient>; // Cast to Partial<SupabaseClient> to satisfy type checking
};
