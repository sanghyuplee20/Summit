import { JobApplication } from "../types/jobs";

/**
 * Mock notification data for testing
 */
export const mockNotifications: JobApplication[] = [
  {
    id: 1,
    company_name: "Test Company",
    job_name: "Software Engineer",
    job_id: "job123",
    application_status: "Applied",
    deadline: "2023-05-15",
    created_at: "2023-05-01",
    updated_at: "2023-05-01",
    user_id: "user123",
    cycle: "2023",
    sender_name: "HR Manager",
    sender_email: "hr@testcompany.com",
    additional_info: null,
  },
  {
    id: 2,
    company_name: "Another Company",
    job_name: "Frontend Developer",
    job_id: "job456",
    application_status: "Interview",
    deadline: "2023-05-20",
    created_at: "2023-05-02",
    updated_at: "2023-05-05",
    user_id: "user123",
    cycle: "2023",
    sender_name: "Hiring Manager",
    sender_email: "hiring@anothercompany.com",
    additional_info: "Virtual interview scheduled",
  },
];

/**
 * Mock implementation of the useNotifications hook for testing
 */
export const createMockNotificationsHook = (
  options: {
    notifications?: JobApplication[];
    hasUnreadNotifications?: boolean;
    loading?: boolean;
  } = {},
) => {
  const {
    notifications = mockNotifications,
    hasUnreadNotifications = false,
    loading = false,
  } = options;

  return {
    notifications,
    hasUnreadNotifications,
    markAllAsRead: jest.fn(),
    refreshNotifications: jest.fn().mockResolvedValue(undefined),
    loading,
  };
};

/**
 * Setup mock localStorage for notification tests
 */
export const setupMockLocalStorage = () => {
  const storageMock = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: jest.fn((key: string) => store[key] || null),
      setItem: jest.fn((key: string, value: string) => {
        store[key] = value;
      }),
      clear: jest.fn(() => {
        store = {};
      }),
      removeItem: jest.fn((key: string) => {
        delete store[key];
      }),
      getAll: () => store,
    };
  })();

  Object.defineProperty(window, "localStorage", {
    value: storageMock,
    writable: true,
  });

  return storageMock;
};

/**
 * Setup mock Supabase client for notification tests
 */
export const setupMockSupabase = (
  options: {
    userData?: { id: string; email: string } | null;
    applications?: JobApplication[];
    error?: Error | null;
  } = {},
) => {
  const {
    userData = { id: "user123", email: "test@example.com" },
    applications = mockNotifications,
    error = null,
  } = options;

  const sessionData = userData
    ? {
        session: {
          user: userData,
        },
      }
    : { session: null };

  return {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: sessionData,
        error,
      }),
      onAuthStateChange: jest.fn().mockImplementation(() => ({
        data: {
          subscription: {
            unsubscribe: jest.fn(),
          },
        },
      })),
    },
    from: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          gte: jest.fn().mockReturnValue({
            lte: jest.fn().mockReturnValue({
              order: jest.fn().mockReturnValue({
                data: applications,
                error: null,
              }),
            }),
          }),
        }),
      }),
    }),
  };
};
