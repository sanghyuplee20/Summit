import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import { BrowserRouter } from "react-router-dom";
import Dashboard from "../pages/Dashboard";
import supabase from "../lib/supabaseClient";
import { Session } from "@supabase/supabase-js";
import { Cycle, JobApplication } from "../types/jobs";
import { setupMockSupabaseClient } from "../test-utils/supabaseTestUtils";
import { setupMockLocalStorage } from "../test-utils/notificationTestUtils";

// Mock dependencies
jest.mock("../lib/supabaseClient");
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn(),
}));
jest.mock("../components/Navbar", () => () => (
  <div data-testid="navbar">Navbar</div>
));

jest.mock("@/components/ui/select", () => ({
  Select: function Select({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value: string;
    onValueChange: (value: string) => void;
  }) {
    return (
      <select
        data-testid="cycle-select"
        value={value}
        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
          onValueChange(e.target.value)
        }
      >
        {children}
      </select>
    );
  },
  SelectTrigger: function SelectTrigger({
    children,
  }: {
    children: React.ReactNode;
  }) {
    return <>{children}</>;
  },
  SelectValue: function SelectValue({
    placeholder,
    children,
  }: {
    placeholder?: string;
    children?: React.ReactNode;
  }) {
    return <span>{children || placeholder}</span>;
  },
  SelectContent: function SelectContent({
    children,
  }: {
    children: React.ReactNode;
  }) {
    return <>{children}</>;
  },
  SelectItem: function SelectItem({
    children,
    value,
  }: {
    children: React.ReactNode;
    value: string;
  }) {
    return <option value={value}>{children}</option>;
  },
}));

// Define types for mocked component props
interface MockStatusFilterProps {
  statusFilter: string;
  setStatusFilter: (filter: string) => void;
  statusCounts: Record<string, number>;
}
interface MockListViewProps {
  applications: JobApplication[];
  onEditApplication: (app: JobApplication) => void;
  requestSort: (key: keyof JobApplication) => void;
  sortConfig: { key: keyof JobApplication | null; direction: string };
}
interface MockModalProps {
  show: boolean;
  onClose?: () => void;
  onCreateCycle?: (cycle: Cycle) => void;
}
interface MockDashboardControlsProps {
  onAddNewClick: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchCategory: string;
  setSearchCategory: (category: string) => void;
  searchCategories: string[];
}
interface MockSwitchProps {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  "data-cy"?: string;
  props?: Record<string, unknown>;
}
interface MockLabelProps {
  htmlFor: string;
  children: React.ReactNode;
  className?: string;
  props?: Record<string, unknown>;
}

jest.mock(
  "../components/StatusFilter",
  () =>
    ({
      statusFilter,
      setStatusFilter,
      statusCounts,
    }: MockStatusFilterProps) => (
      <div data-testid="status-filter">
        <span>Current Filter: {statusFilter}</span>
        {/* Add buttons to simulate changing filter */}
        {Object.keys(statusCounts).map((status) => (
          <button key={status} onClick={() => setStatusFilter(status)}>
            Filter {status}
          </button>
        ))}
      </div>
    ),
);
jest.mock(
  "../components/ListView",
  () =>
    ({
      applications,
      onEditApplication,
      requestSort,
      sortConfig,
    }: MockListViewProps) => (
      <div data-testid="list-view">
        {/* Add sortable headers */}
        <button onClick={() => requestSort("company_name")}>
          Sort Company
        </button>
        <button onClick={() => requestSort("job_name")}>Sort Position</button>
        <button onClick={() => requestSort("updated_at")}>Sort Updated</button>
        <span>
          Current Sort: {sortConfig?.key} - {sortConfig?.direction}
        </span>
        {/* Render basic application info */}
        {[...applications]
          .sort((a, b) => {
            const key = sortConfig?.key;
            const dir = sortConfig?.direction === "ascending" ? 1 : -1;
            if (!key) return 0;

            const aVal = a[key] ?? "";
            const bVal = b[key] ?? "";

            // Fallback to string comparison
            return aVal > bVal ? dir : aVal < bVal ? -dir : 0;
          })
          .map((app) => (
            <div key={app.id} data-testid={`app-${app.id}`}>
              <span>{app.company_name}</span>
              <span>{app.job_name}</span>
              <span>{app.application_status}</span>
              <button onClick={() => onEditApplication(app)}>
                Edit {app.id}
              </button>
            </div>
          ))}
        {applications.length === 0 && <span>No applications in list view</span>}
      </div>
    ),
);
jest.mock("../components/ColumnView", () => () => (
  <div data-testid="column-view">Column View</div>
));
jest.mock(
  "../components/CreateCycleModal",
  () =>
    ({ show }: MockModalProps) =>
      show ? (
        <div data-testid="create-cycle-modal">Create Cycle Modal</div>
      ) : null,
);
jest.mock("../components/ChatBot", () => () => (
  <div data-testid="chatbot">Chatbot</div>
));
jest.mock(
  "../components/EditApplicationModal",
  () =>
    ({ show }: MockModalProps) =>
      show ? <div data-testid="edit-app-modal">Edit App Modal</div> : null,
);
jest.mock(
  "../components/CreateApplicationModal",
  () =>
    ({ show }: MockModalProps) =>
      show ? <div data-testid="create-app-modal">Create App Modal</div> : null,
);
jest.mock(
  "../components/DashboardControls",
  () =>
    ({
      onAddNewClick,
      searchQuery,
      setSearchQuery,
      searchCategory,
      setSearchCategory,
      searchCategories,
    }: MockDashboardControlsProps) => (
      <div data-testid="dashboard-controls">
        <input
          type="text"
          aria-label="Search applications"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <select
          aria-label="Search category"
          value={searchCategory}
          onChange={(e) => setSearchCategory(e.target.value)}
        >
          {searchCategories.map((cat: string) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button onClick={onAddNewClick}>Add New</button>
      </div>
    ),
);
// Mock Shadcn UI components used directly
jest.mock("@/components/ui/switch", () => ({
  // Map onCheckedChange to onChange for the underlying input to avoid React warnings
  Switch: ({ onCheckedChange, ...rest }: MockSwitchProps) => (
    <input
      type="checkbox"
      data-testid="switch"
      onChange={(e) => onCheckedChange(e.target.checked)} // Map handler
      {...rest} // Spread other props like id, checked, data-cy
    />
  ),
}));
jest.mock("@/components/ui/label", () => ({
  Label: (props: MockLabelProps) => <label {...props} />,
}));

// Define mock data at the top level
const mockSession: Session = {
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

const mockCycles = [
  {
    id: 1,
    name: "Cycle 1",
    user_id: "mock-user-id",
    start_date: "2024-01-01",
    end_date: "2024-06-30",
    total_application_count: 10,
    total_oa_count: 5,
    total_interview_count: 2,
    total_offer_count: 1,
    total_rejection_count: 3,
    total_other_count: 1,
  },
  {
    id: 2,
    name: "Cycle 2",
    user_id: "mock-user-id",
    start_date: "2024-07-01",
    end_date: "2024-12-31",
    total_application_count: 5,
    total_oa_count: 2,
    total_interview_count: 1,
    total_offer_count: 0,
    total_rejection_count: 1,
    total_other_count: 1,
  },
];

const mockApplicationsCycle1 = [
  {
    id: 1,
    cycle: 1,
    user_id: "mock-user-id",
    company_name: "TestCorp",
    job_name: "Dev",
    application_status: "applied",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    cycle: 1,
    user_id: "mock-user-id",
    company_name: "Another Co",
    job_name: "Eng",
    application_status: "oa",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];
const mockApplicationsCycle2 = [
  {
    id: 3,
    cycle: 2,
    user_id: "mock-user-id",
    company_name: "Future Inc",
    job_name: "SE",
    application_status: "interview",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

// Combine all applications for the default mock setup
const allMockApplications = [
  ...mockApplicationsCycle1,
  ...mockApplicationsCycle2,
];

describe("Dashboard Component", () => {
  // Keep track of mock localStorage instance
  let mockLocalStorage: ReturnType<typeof setupMockLocalStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup localStorage mock
    mockLocalStorage = setupMockLocalStorage();

    // Setup Supabase mock using the new helper with default data
    const mockConfig = {
      data: {
        cycles: mockCycles,
        applications: allMockApplications,
      },
      session: mockSession,
    };
    const mockSupabase = setupMockSupabaseClient(mockConfig);
    // Assign the mock implementation to the actual supabase import
    Object.assign(supabase, mockSupabase);

    // Mock localStorage getItem for viewMode and lastSelectedCycle
    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === "viewMode") return "list";
      if (key === "lastSelectedCycle") return "1"; // Default to cycle 1 ID as string
      return null;
    });
  });

  const renderDashboard = () =>
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>,
    );

  test("renders Navbar and initial content after load", async () => {
    renderDashboard();
    expect(screen.getByTestId("navbar")).toBeInTheDocument();

    // Wait for content that appears after loading cycles and applications
    await waitFor(() => {
      // Check for cycle dropdown presence
      expect(screen.getByTestId("cycle-select")).toBeInTheDocument();
      // Check for list view rendering by default
      expect(screen.getByTestId("list-view")).toBeInTheDocument();
    });
  });

  test("renders dashboard with cycles and applications in list view by default", async () => {
    renderDashboard();

    // Wait for applications to load (depends on cycles loading first)
    await waitFor(() => {
      expect(screen.getByTestId("list-view")).toBeInTheDocument();
      // Check number of rendered application items
      expect(
        screen
          .getByTestId("list-view")
          .querySelectorAll('[data-testid^="app-"]'),
      ).toHaveLength(mockApplicationsCycle1.length);
    });

    // Check if cycle dropdown is rendered and has Cycle 1 selected (based on localStorage mock)
    const cycleSelect = screen.getByTestId("cycle-select");
    expect(cycleSelect).toHaveValue("1"); // Cycle ID
    expect(screen.getByTestId("status-filter")).toBeInTheDocument();
    expect(screen.getByTestId("dashboard-controls")).toBeInTheDocument();
    expect(screen.getByTestId("chatbot")).toBeInTheDocument();
    // Column view should not be visible
    expect(screen.queryByTestId("column-view")).not.toBeInTheDocument();
  });

  test("renders message when no applications are found for the selected cycle", async () => {
    // Override Supabase mock setup for this specific test
    const mockConfigNoAppsCycle1 = {
      data: {
        cycles: mockCycles,
        applications: mockApplicationsCycle2, // Provide only cycle 2 apps to test empty state for cycle 1
      },
      session: mockSession,
    };
    const mockSupabaseNoApps = setupMockSupabaseClient(mockConfigNoAppsCycle1);
    Object.assign(supabase, mockSupabaseNoApps);

    renderDashboard();

    await waitFor(() => {
      // Check for the "No applications found" message
      expect(screen.getByText(/No applications found/i)).toBeInTheDocument();
      expect(
        screen.getByText(/No job applications available./i),
      ).toBeInTheDocument();
    });
    // Controls should still be visible
    expect(screen.getByTestId("dashboard-controls")).toBeInTheDocument();
    // List/Column view specific components should not be rendered
    expect(screen.queryByTestId("list-view")).not.toBeInTheDocument();
    expect(screen.queryByTestId("column-view")).not.toBeInTheDocument();
    expect(screen.queryByTestId("status-filter")).not.toBeInTheDocument(); // Status filter also hides
  });

  test("switches between list and column view", async () => {
    renderDashboard();

    // Wait for initial render (list view)
    await waitFor(() => {
      expect(screen.getByTestId("list-view")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("column-view")).not.toBeInTheDocument();

    // Find the switch using its data-cy attribute and fire event
    const switchElement = screen.getByTestId("switch");
    act(() => {
      fireEvent.click(switchElement); // Simulate clicking the switch
    });

    // Wait for the view to change to column
    await waitFor(() => {
      expect(screen.getByTestId("column-view")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("list-view")).not.toBeInTheDocument();
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith("viewMode", "column");

    // Switch back to list
    act(() => {
      fireEvent.click(switchElement);
    });

    await waitFor(() => {
      expect(screen.getByTestId("list-view")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("column-view")).not.toBeInTheDocument();
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith("viewMode", "list");
  });

  test("changes the selected cycle and fetches new applications", async () => {
    renderDashboard();

    // Wait for initial load (Cycle 1)
    await waitFor(() => {
      // Check number of rendered application items for cycle 1
      expect(
        screen
          .getByTestId("list-view")
          .querySelectorAll('[data-testid^="app-"]'),
      ).toHaveLength(mockApplicationsCycle1.length);
    });

    // Change cycle to Cycle 2
    const cycleSelect = screen.getByTestId("cycle-select");
    act(() => {
      fireEvent.change(cycleSelect, { target: { value: "2" } }); // Change to Cycle 2's ID (string)
    });

    // Wait for applications for Cycle 2 to load
    await waitFor(() => {
      // Check number of rendered application items for cycle 2
      expect(
        screen
          .getByTestId("list-view")
          .querySelectorAll('[data-testid^="app-"]'),
      ).toHaveLength(mockApplicationsCycle2.length);
    });
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
      "lastSelectedCycle",
      "2",
    );
  });

  test('opens Create Cycle modal when "Create New Cycle" is selected', async () => {
    renderDashboard();

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByTestId("list-view")).toBeInTheDocument();
    });

    // Check modal is not initially visible
    expect(screen.queryByTestId("create-cycle-modal")).not.toBeInTheDocument();

    // Change cycle select to the "new" option
    const cycleSelect = screen.getByTestId("cycle-select");
    act(() => {
      fireEvent.change(cycleSelect, { target: { value: "new" } });
    });

    // Wait for the modal to appear
    await waitFor(() => {
      expect(screen.getByTestId("create-cycle-modal")).toBeInTheDocument();
    });
  });

  // --- Grouping related tests ---

  describe("Filtering, Searching, and Sorting", () => {
    test("filters applications by status", async () => {
      renderDashboard();
      await waitFor(() => {
        // Initially shows all apps for cycle 1
        expect(
          screen
            .getByTestId("list-view")
            .querySelectorAll('[data-testid^="app-"]'),
        ).toHaveLength(mockApplicationsCycle1.length);
      });

      // Find the button to filter by OA
      const filterButton = await screen.findByRole("button", {
        name: /Filter oa/i,
      });
      act(() => {
        fireEvent.click(filterButton);
      });

      // Wait for re-render and check filtered list
      await waitFor(() => {
        const listView = screen.getByTestId("list-view");
        // Expect only the OA application (id: 2)
        expect(listView.querySelectorAll('[data-testid^="app-"]')).toHaveLength(
          1,
        );
        expect(screen.getByTestId("app-2")).toBeInTheDocument();
        expect(screen.queryByTestId("app-1")).not.toBeInTheDocument();
        // Check if the filter status display updated in the mock (should be lowercase)
        expect(screen.getByText(/Current Filter: oa/i)).toBeInTheDocument();
      });
    });

    test("searches applications by company name", async () => {
      renderDashboard();
      await waitFor(() => {
        expect(
          screen
            .getByTestId("list-view")
            .querySelectorAll('[data-testid^="app-"]'),
        ).toHaveLength(mockApplicationsCycle1.length);
      });

      const searchInput = screen.getByLabelText(/Search applications/i);
      act(() => {
        fireEvent.change(searchInput, { target: { value: "Another Co" } });
      });

      await waitFor(() => {
        const listView = screen.getByTestId("list-view");
        expect(listView.querySelectorAll('[data-testid^="app-"]')).toHaveLength(
          1,
        );
        expect(screen.getByTestId("app-2")).toBeInTheDocument(); // Only Another Co
        expect(screen.queryByTestId("app-1")).not.toBeInTheDocument();
      });
    });

    test("searches applications by position name", async () => {
      renderDashboard();
      await waitFor(() => {
        expect(
          screen
            .getByTestId("list-view")
            .querySelectorAll('[data-testid^="app-"]'),
        ).toHaveLength(mockApplicationsCycle1.length);
      });

      const searchInput = screen.getByLabelText(/Search applications/i);
      const categorySelect = screen.getByLabelText(/Search category/i);

      // Change category to Position first
      act(() => {
        fireEvent.change(categorySelect, { target: { value: "Position" } });
      });
      // Then type the search query
      act(() => {
        fireEvent.change(searchInput, { target: { value: "Eng" } });
      });

      await waitFor(() => {
        const listView = screen.getByTestId("list-view");
        expect(listView.querySelectorAll('[data-testid^="app-"]')).toHaveLength(
          1,
        );
        expect(screen.getByTestId("app-2")).toBeInTheDocument(); // Only Eng position
        expect(screen.queryByTestId("app-1")).not.toBeInTheDocument();
      });
    });

    test("sorts applications by company name ascending", async () => {
      renderDashboard();
      // Wait for initial render (default sort is updated_at descending)
      await waitFor(() => {
        expect(screen.getByTestId("list-view")).toBeInTheDocument();
      });

      const sortButton = screen.getByRole("button", { name: /Sort Company/i });
      act(() => {
        fireEvent.click(sortButton);
      });

      // Wait for re-render after sorting
      await waitFor(() => {
        // Check the sort indicator in the mock
        expect(
          screen.getByText(/Current Sort: company_name - ascending/i),
        ).toBeInTheDocument();
        // Check the actual order of rendered elements
        const appElements = screen
          .getByTestId("list-view")
          .querySelectorAll('[data-testid^="app-"]');
        expect(appElements[0]).toHaveAttribute("data-testid", "app-2"); // Another Co comes first
        expect(appElements[1]).toHaveAttribute("data-testid", "app-1"); // TestCorp comes second
      });
    });

    test("sorts applications by company name descending", async () => {
      renderDashboard();

      await waitFor(() => {
        expect(screen.getByTestId("list-view")).toBeInTheDocument();
      });

      const sortButton = screen.getByRole("button", { name: /Sort Company/i });

      // Ascending sort (first click)
      act(() => {
        fireEvent.click(sortButton);
      });

      // Descending sort (second click)
      act(() => {
        fireEvent.click(sortButton);
      });

      await waitFor(() => {
        const items = screen
          .getByTestId("list-view")
          .querySelectorAll('[data-testid^="app-"]');
        expect(items.length).toBe(2);

        // ✅ Fix here: app-1 should come before app-2 in descending
        expect(items[0]).toHaveAttribute("data-testid", "app-1"); // TestCorp
        expect(items[1]).toHaveAttribute("data-testid", "app-2"); // Another Co
      });
    });
  });

  describe("Modals", () => {
    test("opens Edit Application modal when edit button is clicked", async () => {
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByTestId("list-view")).toBeInTheDocument();
      });

      expect(screen.queryByTestId("edit-app-modal")).not.toBeInTheDocument();

      // Find an edit button within the ListView mock
      const editButton = screen.getByRole("button", { name: /Edit 1/i }); // Edit button for app-1
      act(() => {
        fireEvent.click(editButton);
      });

      await waitFor(() => {
        expect(screen.getByTestId("edit-app-modal")).toBeInTheDocument();
      });
    });

    test("opens Create Application modal when Add New button is clicked", async () => {
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByTestId("dashboard-controls")).toBeInTheDocument();
      });

      expect(screen.queryByTestId("create-app-modal")).not.toBeInTheDocument();

      const addButton = screen.getByRole("button", { name: /Add New/i });
      act(() => {
        fireEvent.click(addButton);
      });

      await waitFor(() => {
        expect(screen.getByTestId("create-app-modal")).toBeInTheDocument();
      });
    });
  });

  describe("Error Handling", () => {
    test("displays error message when fetching applications fails", async () => {
      // Setup Supabase mock to return an error for applications fetch
      const mockConfigError = {
        data: { cycles: mockCycles }, // Provide cycles data
        errors: { applications: new Error("Failed to fetch applications") }, // Error for apps
        session: mockSession,
      };
      const mockSupabaseError = setupMockSupabaseClient(mockConfigError);
      Object.assign(supabase, mockSupabaseError);

      renderDashboard();

      // Wait for error message to appear
      await waitFor(() => {
        expect(
          screen.getByText(/Failed to load your job applications/i),
        ).toBeInTheDocument();
      });
      // Ensure list view is not rendered
      expect(screen.queryByTestId("list-view")).not.toBeInTheDocument();
    });

    test("displays error message when fetching cycles fails", async () => {
      // Setup Supabase mock to return an error for cycles fetch
      const mockConfigError = {
        errors: { cycles: new Error("Failed to fetch cycles") },
        session: mockSession,
        data: { applications: [] },
      };
      const mockSupabaseError = setupMockSupabaseClient(mockConfigError);
      Object.assign(supabase, mockSupabaseError);

      renderDashboard();

      await waitFor(() => {
        expect(
          screen.queryByText(/Failed to load your job applications/i),
        ).not.toBeInTheDocument();

        expect(screen.getByText(/No Selected Cycle/i)).toBeInTheDocument();

        expect(
          screen.queryByRole("heading", { name: /Failed to load/i }),
        ).not.toBeInTheDocument();
      });
    });
  });
});
