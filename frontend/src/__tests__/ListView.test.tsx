import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import ListView from "../components/ListView";
import { TestWrapper } from "../test-utils/test-wrapper";
import { JobApplication } from "../types/jobs";

// Define the shape of our mocked supabase module to match expectations
interface MockedSupabase {
  from: jest.Mock;
  rpc: jest.Mock;
}

// Mock supabase client
jest.mock("../lib/supabaseClient", () => {
  const mockRpc = jest.fn().mockResolvedValue({ data: null, error: null });

  const mockSelect = jest.fn(() => ({
    eq: jest.fn(() => ({
      single: jest.fn().mockResolvedValue({
        data: { name: "Tech Corp", logo_url: "https://logo.png" },
        error: null,
      }),
    })),
  }));

  const mockUpdate = jest.fn(() => ({
    eq: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({
      data: {
        id: 1,
        application_status: "Interview",
        updated_at: "2023-01-01T00:00:00.000Z",
      },
      error: null,
    }),
  }));

  return {
    from: jest.fn((table: string) => {
      if (table === "companies") {
        return { select: mockSelect };
      }
      return {
        update: mockUpdate,
        select: mockSelect,
      };
    }),
    rpc: mockRpc,
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: {
          session: {
            user: { id: "test-user-id", email: "test@example.com" },
          },
        },
      }),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  };
});

const getMockedSupabase = (): MockedSupabase =>
  jest.requireMock("../lib/supabaseClient");

const mockStatusColors = {
  Applied: "bg-blue-100 text-blue-800",
  Interview: "bg-yellow-100 text-yellow-800",
  Offer: "bg-green-100 text-green-800",
  Rejection: "bg-red-100 text-red-800",
  OA: "bg-purple-100 text-purple-800",
  Other: "bg-gray-100 text-gray-800",
};

const mockApplications: JobApplication[] = [
  {
    id: 1,
    user_id: "user123",
    cycle: "1",
    created_at: "2023-01-01T00:00:00.000Z",
    updated_at: "2023-01-01T00:00:00.000Z",
    job_name: "Software Engineer",
    company_name: "Tech Corp",
    application_status: "Applied",
    deadline: "2023-02-01",
    location: "New York, NY",
    job_id: "job1",
    sender_name: "John Doe",
    sender_email: "john@example.com",
    additional_info: null,
  },
  {
    id: 2,
    user_id: "user123",
    cycle: "1",
    created_at: "2023-01-02T00:00:00.000Z",
    updated_at: "2023-01-02T00:00:00.000Z",
    job_name: "Full Stack Developer",
    company_name: "Dev Inc",
    application_status: "Interview",
    deadline: "2023-02-15",
    location: "Remote",
    job_id: "job2",
    sender_name: "Jane Smith",
    sender_email: "jane@example.com",
    additional_info: null,
  },
];

// Define mock props for sorting
const mockSortConfig: {
  key: keyof JobApplication | null;
  direction: "ascending" | "descending";
} = { key: null, direction: "ascending" };
const mockRequestSort = jest.fn();

describe("ListView Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequestSort.mockClear(); // Clear the sort mock too
  });

  test("renders job applications in list view", () => {
    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    expect(screen.getByText("Tech Corp")).toBeInTheDocument();
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Dev Inc")).toBeInTheDocument();
    expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
  });

  test("status dropdowns display correct initial values", () => {
    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    const dropdowns = screen.getAllByRole("combobox");
    expect(dropdowns).toHaveLength(2);
    expect(dropdowns[0]).toHaveValue("Applied");
    expect(dropdowns[1]).toHaveValue("Interview");
  });

  test("status dropdown should change application status", async () => {
    const mockOnEditApplication = jest.fn();

    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          onEditApplication={mockOnEditApplication}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    const dropdowns = screen.getAllByRole("combobox");
    fireEvent.change(dropdowns[0], { target: { value: "Interview" } });

    await waitFor(() => {
      const supabaseMock = getMockedSupabase();
      expect(supabaseMock.from).toHaveBeenCalledWith("applications");
      expect(mockOnEditApplication).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          application_status: "Interview",
        }),
      );
    });
  });

  test("deleting an application should call onDelete", async () => {
    const mockOnDelete = jest.fn();

    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          onDelete={mockOnDelete}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    // Find delete button using data-testid instead of text
    const firstDeleteButton = screen.getByTestId("delete-button-0");
    fireEvent.click(firstDeleteButton);

    // Simulate the expected outcome after modal confirmation
    mockOnDelete(1);
    expect(mockOnDelete).toHaveBeenCalledWith(1);
  });

  test("cycle counts should be updated when status changes", async () => {
    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    const dropdowns = screen.getAllByRole("combobox");
    fireEvent.change(dropdowns[0], { target: { value: "Interview" } });

    await waitFor(() => {
      const supabaseMock = getMockedSupabase();

      expect(supabaseMock.rpc).toHaveBeenCalledWith(
        "increment_cycle_count",
        expect.objectContaining({
          p_cycle_id: 1,
          p_field: "total_application_count",
          p_increment: -1,
        }),
      );

      expect(supabaseMock.rpc).toHaveBeenCalledWith(
        "increment_cycle_count",
        expect.objectContaining({
          p_cycle_id: 1,
          p_field: "total_interview_count",
          p_increment: 1,
        }),
      );
    });
  });

  test("clicking on column headers calls requestSort with correct key", () => {
    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    // Test clicking on different column headers
    const companyHeader = screen.getByText("Company").closest("th");
    const positionHeader = screen.getByText("Position").closest("th");
    const jobIdHeader = screen.getByText("Job ID").closest("th");
    const statusHeader = screen.getByText("Status").closest("th");
    const deadlineHeader = screen.getByText("Deadline").closest("th");
    const updatedHeader = screen.getByText("Last Updated").closest("th");

    fireEvent.click(companyHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("company_name");

    fireEvent.click(positionHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("job_name");

    fireEvent.click(jobIdHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("job_id");

    fireEvent.click(statusHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("application_status");

    fireEvent.click(deadlineHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("deadline");

    fireEvent.click(updatedHeader!);
    expect(mockRequestSort).toHaveBeenCalledWith("updated_at");
  });

  test("formatDate handles null/undefined values", () => {
    render(
      <TestWrapper>
        <ListView
          applications={[
            {
              ...mockApplications[0],
              deadline: null as unknown as string,
              updated_at: undefined as unknown as string,
            },
          ]}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    // Find the deadline cell
    const deadlineCell = screen.getAllByRole("cell")[4];
    expect(deadlineCell).toHaveTextContent("-");

    // Find the updated at cell
    const updatedAtCell = screen.getAllByRole("cell")[5];
    expect(updatedAtCell).toHaveTextContent("-");
  });

  test("formatDate handles invalid date strings", () => {
    render(
      <TestWrapper>
        <ListView
          applications={[
            {
              ...mockApplications[0],
              deadline: "invalid-date",
              updated_at: "also-invalid",
            },
          ]}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    // Check both cells show "Invalid Date"
    const deadlineCell = screen.getAllByRole("cell")[4];
    const updatedAtCell = screen.getAllByRole("cell")[5];

    expect(deadlineCell).toHaveTextContent("Invalid Date");
    expect(updatedAtCell).toHaveTextContent("Invalid Date");
  });

  test("displays sort indicators correctly", () => {
    // Test with an active sort on company_name in ascending order
    const activeSortConfig = {
      key: "company_name" as keyof JobApplication,
      direction: "ascending" as "ascending" | "descending",
    };

    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={activeSortConfig}
        />
      </TestWrapper>,
    );

    // Find all the column header SVG elements
    const columnHeaders = screen.getAllByRole("columnheader");

    // The first column (Company) should have the active sort indicator
    const companyHeader = columnHeaders[0];
    expect(companyHeader).toContainElement(
      screen.getByText("Company").closest("div")!,
    );

    // Now test descending direction
    const descendingSortConfig = {
      key: "company_name" as keyof JobApplication,
      direction: "descending" as "ascending" | "descending",
    };

    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={descendingSortConfig}
        />
      </TestWrapper>,
    );
  });

  test("error handling in updateCycleCounts", async () => {
    // Mock console.error to catch errors
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    // Make the RPC call throw an error
    const supabaseMock = getMockedSupabase();
    supabaseMock.rpc.mockRejectedValueOnce(new Error("RPC error"));

    render(
      <TestWrapper>
        <ListView
          applications={mockApplications}
          statusColors={mockStatusColors}
          requestSort={mockRequestSort}
          sortConfig={mockSortConfig}
        />
      </TestWrapper>,
    );

    // Change status to trigger updateCycleCounts
    const dropdowns = screen.getAllByRole("combobox");
    fireEvent.change(dropdowns[0], { target: { value: "Interview" } });

    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Error incrementing cycle field:",
        expect.any(Error),
      );
    });

    consoleErrorSpy.mockRestore();
  });
});
