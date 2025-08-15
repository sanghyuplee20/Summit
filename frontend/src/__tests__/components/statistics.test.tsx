import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { BrowserRouter } from "react-router-dom";
import Dashboard from "../../pages/Dashboard";
import supabase from "../../lib/supabaseClient";
import { Session } from "@supabase/supabase-js";
import { JobApplication, ApplicationStats } from "../../types/jobs";
import { setupMockSupabaseClient } from "../../test-utils/supabaseTestUtils";
import { setupMockLocalStorage } from "../../test-utils/notificationTestUtils";

jest.mock("../../lib/supabaseClient");
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn(),
}));
jest.mock("../../components/Navbar", () => () => (
  <div data-testid="navbar">Navbar</div>
));
jest.mock("../../components/ListView", () => () => (
  <div data-testid="list-view">List View</div>
));
jest.mock("../../components/ColumnView", () => () => (
  <div data-testid="column-view">Column View</div>
));
jest.mock("../../components/ChatBot", () => () => (
  <div data-testid="chatbot">Chatbot</div>
));
jest.mock("../../components/CreateCycleModal", () => () => null);
jest.mock("../../components/EditApplicationModal", () => () => null);
jest.mock("../../components/CreateApplicationModal", () => () => null);
jest.mock("../../components/DeleteCycleModal", () => () => null);
jest.mock("../../components/EditCycleModal", () => () => null);
jest.mock("@/components/ui/switch", () => ({
  Switch: () => <input type="checkbox" data-testid="switch" />,
}));

interface MockLabelProps {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}

jest.mock("@/components/ui/label", () => ({
  Label: (props: MockLabelProps) => <label {...props} />,
}));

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
    const displayValue = children || placeholder;
    return <span>{displayValue ?? ""}</span>;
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
jest.mock("../../components/StatusFilter", () => () => (
  <div data-testid="status-filter">Status Filter</div>
));

interface MockDashboardControlsProps {
  stats: ApplicationStats;
  areaChartData: { date: string; applications: number }[];
  sankeyInputText: string;
  onAddNewClick: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchCategory: string;
  setSearchCategory: (category: string) => void;
  searchCategories: string[];
}

jest.mock("../../components/DashboardControls", () =>
  jest.fn(
    ({
      stats,
      areaChartData,
      sankeyInputText,
      onAddNewClick,
      searchQuery,
      setSearchQuery,
      searchCategory,
      setSearchCategory,
      searchCategories,
    }: MockDashboardControlsProps) => (
      <div data-testid="dashboard-controls">
        <button onClick={onAddNewClick}>Add New</button>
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
          {searchCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <div data-testid="stats-display">
          All: {stats.all}, Applied: {stats.applied}, OA: {stats.oa}, Interview:{" "}
          {stats.interview}, Offer: {stats.offer}, Rejection: {stats.rejection},
          Other: {stats.other}
        </div>
        <div data-testid="area-chart-data">{JSON.stringify(areaChartData)}</div>
        <div data-testid="sankey-input">{sankeyInputText}</div>
      </div>
    ),
  ),
);

const mockDashboardControls = jest.requireMock(
  "../../components/DashboardControls",
) as jest.Mock<JSX.Element, [MockDashboardControlsProps]>;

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

const mockCyclesDbData = [
  {
    id: 1,
    name: "Test Cycle",
    user_id: "mock-user-id",
    start_date: "2024-01-01",
    end_date: "2024-12-31",
    total_application_count: 0,
    total_oa_count: 0,
    total_interview_count: 0,
    total_offer_count: 0,
    total_rejection_count: 0,
    total_other_count: 0,
  },
];

const now = new Date();
const yesterday = new Date(now);
yesterday.setDate(now.getDate() - 1);
const thirtyDaysAgo = new Date(now);
thirtyDaysAgo.setDate(now.getDate() - 30);
const thirtyOneDaysAgo = new Date(now);
thirtyOneDaysAgo.setDate(now.getDate() - 31);

const mockApplications: JobApplication[] = [
  {
    id: 1,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company A",
    job_name: "Dev",
    application_status: "Applied",
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 2,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company B",
    job_name: "Eng",
    application_status: "OA",
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 3,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company C",
    job_name: "SE",
    application_status: "Interview",
    created_at: yesterday.toISOString(),
    updated_at: yesterday.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 4,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company D",
    job_name: "Data Sci",
    application_status: "Offer",
    created_at: yesterday.toISOString(),
    updated_at: yesterday.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 5,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company E",
    job_name: "PM",
    application_status: "Rejection",
    created_at: thirtyDaysAgo.toISOString(),
    updated_at: thirtyDaysAgo.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 6,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company F",
    job_name: "Analyst",
    application_status: "UnknownStatus",
    created_at: thirtyDaysAgo.toISOString(),
    updated_at: thirtyDaysAgo.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 7,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company G",
    job_name: "Old Job",
    application_status: "Applied",
    created_at: thirtyOneDaysAgo.toISOString(),
    updated_at: thirtyOneDaysAgo.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
  {
    id: 8,
    cycle: "1",
    user_id: "mock-user-id",
    company_name: "Company H",
    job_name: "Very Old Job",
    application_status: "OA",
    created_at: thirtyOneDaysAgo.toISOString(),
    updated_at: thirtyOneDaysAgo.toISOString(),
    job_id: "",
    deadline: "",
    sender_name: "",
    sender_email: "",
    additional_info: null,
  },
];

describe("Dashboard Statistics", () => {
  let mockLocalStorage: ReturnType<typeof setupMockLocalStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage = setupMockLocalStorage();
    mockDashboardControls.mockClear();

    const mockConfig = {
      data: {
        cycles: mockCyclesDbData,
        applications: mockApplications,
      },
      session: mockSession,
    };
    const mockSupabase = setupMockSupabaseClient(mockConfig);
    Object.assign(supabase, mockSupabase);

    mockLocalStorage.getItem.mockImplementation((key: string) => {
      if (key === "viewMode") return "list";
      if (key === "lastSelectedCycle") return "1";
      return null;
    });
  });

  const renderDashboard = () =>
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>,
    );

  test("calculates and passes correct ApplicationStats to DashboardControls", async () => {
    renderDashboard();

    await waitFor(() => {
      expect(screen.getByTestId("cycle-select")).toHaveValue("1");
    });

    await waitFor(() => {
      expect(screen.getByTestId("stats-display")).toHaveTextContent(
        "All: 8, Applied: 2, OA: 2, Interview: 1, Offer: 1, Rejection: 1, Other: 1",
      );
    });

    const lastCallProps =
      mockDashboardControls.mock.calls[
        mockDashboardControls.mock.calls.length - 1
      ][0];

    const expectedStats: ApplicationStats = {
      all: 8,
      applied: 2,
      oa: 2,
      interview: 1,
      offer: 1,
      rejection: 1,
      other: 1,
    };

    expect(lastCallProps.stats).toEqual(expectedStats);
  });

  test("calculates and passes correct areaChartData to DashboardControls", async () => {
    renderDashboard();

    const expectedAreaChartData = [
      {
        date: thirtyDaysAgo.toISOString().split("T")[0],
        applications: 2,
      },
      { date: yesterday.toISOString().split("T")[0], applications: 2 },
      { date: now.toISOString().split("T")[0], applications: 2 },
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    await waitFor(() => {
      expect(screen.getByTestId("cycle-select")).toHaveValue("1");
    });

    await waitFor(() => {
      expect(screen.getByTestId("area-chart-data")).toHaveTextContent(
        JSON.stringify(expectedAreaChartData),
      );
    });

    const lastCallProps =
      mockDashboardControls.mock.calls[
        mockDashboardControls.mock.calls.length - 1
      ][0];

    expect(lastCallProps.areaChartData).toEqual(expectedAreaChartData);
  });

  test("generates and passes correct sankeyInputText to DashboardControls", async () => {
    renderDashboard();

    const expectedSankeyLines = [
      "Applications [4] OA",
      "OA [2] Interview",
      "Interview [1] Offer",
      "Applications [1] Other",
      "Applications [1] Rejected",
      "Applications [2] No Answer",
    ];
    const expectedSankeyInputText = expectedSankeyLines.join("\n");

    await waitFor(() => {
      expect(screen.getByTestId("stats-display")).toHaveTextContent(
        "All: 8, Applied: 2, OA: 2, Interview: 1, Offer: 1, Rejection: 1, Other: 1",
      );
    });

    const lastCallProps =
      mockDashboardControls.mock.calls[
        mockDashboardControls.mock.calls.length - 1
      ][0];

    expect(lastCallProps.sankeyInputText).toEqual(expectedSankeyInputText);
  });

  test("handles zero applications correctly for stats, area chart, and sankey", async () => {
    const mockConfigEmpty = {
      data: {
        cycles: mockCyclesDbData,
        applications: [],
      },
      session: mockSession,
    };
    const mockSupabaseEmpty = setupMockSupabaseClient(mockConfigEmpty);
    Object.assign(supabase, mockSupabaseEmpty);

    renderDashboard();

    await waitFor(() => {
      expect(
        screen.getByText(/No applications found/i, { exact: false }),
      ).toBeInTheDocument();
      expect(mockDashboardControls).toHaveBeenCalled();
    });

    const lastCallProps =
      mockDashboardControls.mock.calls[
        mockDashboardControls.mock.calls.length - 1
      ][0];

    const expectedStatsZero: ApplicationStats = {
      all: 0,
      applied: 0,
      oa: 0,
      interview: 0,
      rejection: 0,
      offer: 0,
      other: 0,
    };
    expect(lastCallProps.stats).toEqual(expectedStatsZero);
    expect(screen.getByTestId("stats-display")).toHaveTextContent(
      "All: 0, Applied: 0, OA: 0, Interview: 0, Offer: 0, Rejection: 0, Other: 0",
    );

    expect(lastCallProps.areaChartData).toEqual([]);
    expect(screen.getByTestId("area-chart-data")).toHaveTextContent("[]");

    expect(lastCallProps.sankeyInputText).toEqual("");
    expect(screen.getByTestId("sankey-input")).toBeEmptyDOMElement();
  });
});
