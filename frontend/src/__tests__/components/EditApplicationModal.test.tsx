import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

type QueryRes = { data: unknown; error: unknown };
const makeRes = (p: QueryRes = { data: null, error: null }) =>
  Promise.resolve(p);

type Builder = {
  select: jest.Mock<Builder>;
  update: jest.Mock<Builder>;
  eq: jest.Mock<Builder>;
  single: jest.Mock<Promise<QueryRes>>;
};

const defaultBuilder: Builder = {
  select: jest.fn(() => defaultBuilder),
  update: jest.fn(() => defaultBuilder),
  eq: jest.fn(() => defaultBuilder),
  single: jest.fn(() => makeRes()),
};

const supabase = { from: jest.fn(() => defaultBuilder) };

jest.mock("../../lib/supabaseClient", () => ({
  __esModule: true,
  default: supabase,
}));

import EditApplicationModal from "../../components/EditApplicationModal";
import { JobApplication } from "../../types/jobs";

const fakeApp: JobApplication = {
  id: 1,
  company_name: "Acme",
  job_name: "FE Dev",
  job_id: "123",
  application_status: "Applied",
  deadline: "2025-05-30T00:00:00Z",
  sender_name: "Alice",
  sender_email: "alice@example.com",
  user_id: "user-1",
  cycle: 55,
  created_at: "2025-04-01",
  updated_at: "2025-04-01",
} as unknown as JobApplication;

const defaultProps = {
  application: fakeApp,
  show: true,
  onClose: jest.fn(),
  onUpdate: jest.fn(),
};

const makeAppUpdateBuilder = (payload: QueryRes) => {
  const b: Builder = {
    select: jest.fn(() => b),
    update: jest.fn(() => b),
    eq: jest.fn(() => b),
    single: jest.fn(() => Promise.resolve({ data: null, error: null })),
  };
  b.update = jest.fn(() => b);
  b.eq = jest.fn(() => b);
  b.select = jest.fn(() => b);
  b.single = jest.fn(() => Promise.resolve(payload));
  return b;
};

const makeCyclesBuilder = (
  singlePayload: QueryRes = { data: null, error: null },
) => {
  const b: Builder = {
    select: jest.fn(() => b),
    update: jest.fn(() => b),
    eq: jest.fn(() => b),
    single: jest.fn(() => Promise.resolve(singlePayload)),
  };
  b.select = jest.fn(() => b);
  b.update = jest.fn(() => b);
  b.eq = jest.fn(() => b);
  b.single = jest.fn(() => Promise.resolve(singlePayload));
  return b;
};

describe("EditApplicationModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.values(defaultBuilder).forEach(
      (fn) => typeof fn === "function" && (fn as jest.Mock).mockClear(),
    );
  });

  it("does not render when show=false", () => {
    render(<EditApplicationModal {...defaultProps} show={false} />);
    expect(screen.queryByTestId("edit-app-modal")).toBeNull();
  });

  it("closes without calling Supabase on Cancel", () => {
    render(<EditApplicationModal {...defaultProps} />);
    fireEvent.click(screen.getByText(/Cancel/i));
    expect(defaultProps.onClose).toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("happy-path saves changes and fires callbacks", async () => {
    const updatedRow = { ...fakeApp, company_name: "MegaCorp" };

    const appUpdateBuilder = makeAppUpdateBuilder({
      data: updatedRow,
      error: null,
    });

    supabase.from
      .mockImplementationOnce(() => appUpdateBuilder)
      .mockImplementationOnce(() =>
        makeCyclesBuilder({
          data: { total_application_count: 5 },
          error: null,
        }),
      )
      .mockImplementationOnce(() => makeCyclesBuilder())
      .mockImplementationOnce(() =>
        makeCyclesBuilder({
          data: { total_application_count: 4 },
          error: null,
        }),
      )
      .mockImplementationOnce(() => makeCyclesBuilder());

    render(<EditApplicationModal {...defaultProps} />);

    fireEvent.change(screen.getByDisplayValue("Acme"), {
      target: { value: "MegaCorp" },
    });
    fireEvent.change(screen.getByDisplayValue("Applied"), {
      target: { value: "Interview" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(appUpdateBuilder.update).toHaveBeenCalled();
      expect(appUpdateBuilder.eq).toHaveBeenCalledWith("id", fakeApp.id);
      expect(appUpdateBuilder.single).toHaveBeenCalled();

      expect(defaultProps.onUpdate).toHaveBeenCalledWith(updatedRow);
      expect(defaultProps.onClose).toHaveBeenCalled();
    });
  });

  it("shows error banner if Supabase returns error", async () => {
    const err = { message: "DB down" };
    const failingBuilder = makeAppUpdateBuilder({ data: null, error: err });
    supabase.from.mockImplementationOnce(() => failingBuilder);

    render(<EditApplicationModal {...defaultProps} />);
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText(/DB down/i)).toBeInTheDocument();
    });

    expect(defaultProps.onUpdate).not.toHaveBeenCalled();
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });
});
