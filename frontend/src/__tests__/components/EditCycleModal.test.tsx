import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

type ChainFn = jest.Mock<SupabaseMock, unknown[]>;

interface SupabaseMock {
  from: ChainFn;
  select: ChainFn;
  update: ChainFn;
  delete: ChainFn;
  eq: ChainFn;
  neq: ChainFn;
  is: ChainFn;
  gte: ChainFn;
  lte: ChainFn;
  single: jest.Mock<Promise<{ data: unknown; error: unknown }>, unknown[]>;
}

let mockSupabase!: SupabaseMock;

jest.mock("../../lib/supabaseClient", () => {
  const chain = (): ChainFn =>
    jest.fn<SupabaseMock, unknown[]>().mockReturnThis() as unknown as ChainFn;

  mockSupabase = {
    from: chain(),
    select: chain(),
    update: chain(),
    delete: chain(),
    eq: chain(),
    neq: chain(),
    is: chain(),
    gte: chain(),
    lte: chain(),
    single: jest.fn(),
  };

  return { __esModule: true, default: mockSupabase };
});

import EditCycleModal from "../../components/EditCycleModal";

describe("EditCycleModal", () => {
  const mockProps = {
    show: true,
    onClose: jest.fn(),
    cycleId: "test-cycle-id",
    cycleName: "Test Cycle",
    onEdit: jest.fn(),
    userId: "test-user-id",
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockSupabase.single.mockResolvedValue({
      data: {
        name: "Test Cycle",
        start_date: "2023-01-01T00:00:00Z",
        end_date: "2023-02-01T00:00:00Z",
      },
      error: null,
    });
  });

  it("renders correctly when show=true", () => {
    render(<EditCycleModal {...mockProps} />);
    expect(screen.getByText(/Edit Cycle/i)).toBeInTheDocument();
  });

  it("does not render when show=false", () => {
    render(<EditCycleModal {...mockProps} show={false} />);
    expect(screen.queryByText(/Edit Cycle/i)).not.toBeInTheDocument();
  });

  it("loads cycle details on open", async () => {
    render(<EditCycleModal {...mockProps} />);
    await waitFor(() => {
      expect(mockSupabase.from).toHaveBeenCalledWith("cycles");
    });
  });

  it("shows an error banner if loading fails", async () => {
    mockSupabase.single.mockResolvedValueOnce({
      data: null,
      error: { message: "Failed to load cycle details" },
    });

    render(<EditCycleModal {...mockProps} />);

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load cycle details/i),
      ).toBeInTheDocument();
    });
  });

  it("validates required fields and date ordering", async () => {
    render(<EditCycleModal {...mockProps} />);

    const nameInput = await screen.findByLabelText(/Cycle Name/i);
    const updateBtn = screen.getByText(/Update Cycle/i);

    /* empty name ⇒ required-field error */
    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.click(updateBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Please fill in all fields/i),
      ).toBeInTheDocument();
    });

    /* endDate < startDate ⇒ date-order error */
    fireEvent.change(nameInput, { target: { value: "Test Cycle" } });
    fireEvent.change(screen.getByLabelText(/Start Date/i), {
      target: { value: "2023-02-01" },
    });
    fireEvent.change(screen.getByLabelText(/End Date/i), {
      target: { value: "2023-01-01" },
    });
    fireEvent.click(updateBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/End date must be after start date/i),
      ).toBeInTheDocument();
    });
  });

  it("updates the cycle and invokes callbacks", async () => {
    /* no overlaps */
    mockSupabase.neq.mockReturnValueOnce({
      data: [],
      error: null,
    } as unknown as SupabaseMock);

    /* simulate successful update on single() */
    mockSupabase.single.mockResolvedValueOnce({
      data: { id: mockProps.cycleId },
      error: null,
    });

    render(<EditCycleModal {...mockProps} />);

    fireEvent.change(await screen.findByLabelText(/Cycle Name/i), {
      target: { value: "Updated Cycle" },
    });
    fireEvent.change(screen.getByLabelText(/Start Date/i), {
      target: { value: "2023-03-01" },
    });
    fireEvent.change(screen.getByLabelText(/End Date/i), {
      target: { value: "2023-04-01" },
    });
    fireEvent.click(screen.getByText(/Update Cycle/i));

    await waitFor(() => {
      expect(mockProps.onEdit).toHaveBeenCalledWith(mockProps.cycleId);
      expect(mockProps.onClose).toHaveBeenCalled();
    });
  });

  it("closes the modal on cancel", () => {
    render(<EditCycleModal {...mockProps} />);
    fireEvent.click(screen.getByText(/Cancel/i));
    expect(mockProps.onClose).toHaveBeenCalled();
  });
});
