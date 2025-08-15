import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const clickDeleteButton = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));

type QueryRes = { data: unknown; error: unknown };
type ChainFn = jest.Mock<Builder, unknown[]>;

interface Builder {
  delete: ChainFn;
  select: ChainFn;
  update: ChainFn;
  eq: (...a: unknown[]) => Promise<QueryRes> & Builder;
  single: () => Promise<QueryRes>;
  then: Promise<QueryRes>["then"];
}

let builder: Builder;
let supabase: { from: jest.Mock };

jest.mock("../../lib/supabaseClient", () => {
  const makeRes = (payload: QueryRes = { data: [], error: null }) =>
    Promise.resolve(payload);

  const makeChain = (): ChainFn =>
    jest.fn<Builder, unknown[]>().mockReturnValue(builder);

  builder = {
    delete: makeChain(),
    select: makeChain(),
    update: makeChain(),

    eq: jest.fn(() => makeRes()) as unknown as Builder["eq"],
    single: jest.fn(() => makeRes()),

    then: (...args) => makeRes().then(...args),
  };

  supabase = { from: jest.fn(() => builder) };
  return { __esModule: true, default: supabase };
});

import DeleteApplicationModal from "../../components/DeleteApplicationModal";
import { JobApplication } from "../../types/jobs";

const fakeApp: JobApplication = {
  id: 1,
  company_name: "Acme",
  job_name: "Frontend Dev",
  application_status: "Applied",
  cycle: 10,
  created_at: "2024-04-01",
} as unknown as JobApplication;

const defaultProps = {
  application: fakeApp,
  isOpen: true,
  onClose: jest.fn(),
  onDelete: jest.fn(),
};

describe("DeleteApplicationModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not render when isOpen=false", () => {
    render(<DeleteApplicationModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText(/Confirm Deletion/i)).not.toBeInTheDocument();
  });

  it("closes without calling Supabase on cancel", () => {
    render(<DeleteApplicationModal {...defaultProps} />);
    fireEvent.click(screen.getByText(/Cancel/i));
    expect(defaultProps.onClose).toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("happy-path deletes, updates cycle & fires callbacks", async () => {
    const appsBuilder = {
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: null }),
    };

    const cycleSelectBuilder = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: {
          id: 10,
          total_application_count: 5,
          total_interview_count: 0,
          total_offer_count: 0,
          total_rejection_count: 0,
          total_oa_count: 0,
          total_other_count: 0,
        },
        error: null,
      }),
    };

    const cycleUpdateBuilder = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: null }),
    };

    supabase.from
      .mockImplementationOnce(() => appsBuilder)
      .mockImplementationOnce(() => cycleSelectBuilder)
      .mockImplementationOnce(() => cycleUpdateBuilder);

    render(<DeleteApplicationModal {...defaultProps} />);
    clickDeleteButton();

    await waitFor(() => {
      expect(appsBuilder.delete).toHaveBeenCalled();
      expect(appsBuilder.eq).toHaveBeenCalledWith("id", fakeApp.id);

      expect(cycleSelectBuilder.select).toHaveBeenCalledWith("*");
      expect(cycleSelectBuilder.eq).toHaveBeenCalledWith("id", fakeApp.cycle);
      expect(cycleSelectBuilder.single).toHaveBeenCalled();

      expect(cycleUpdateBuilder.update).toHaveBeenCalled();
      expect(cycleUpdateBuilder.eq).toHaveBeenCalledWith("id", fakeApp.cycle);

      expect(defaultProps.onDelete).toHaveBeenCalledWith(fakeApp.id);
      expect(defaultProps.onClose).toHaveBeenCalled();
    });
  });

  it("shows console error & stays open if Supabase returns error", async () => {
    const errObj = { message: "boom" };

    const appsBuilder = {
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: errObj }),
    };

    supabase.from.mockImplementationOnce(() => appsBuilder);

    jest.spyOn(console, "error").mockImplementation(() => {});

    render(<DeleteApplicationModal {...defaultProps} />);
    clickDeleteButton();

    await waitFor(() => {
      expect(appsBuilder.delete).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith(
        "Error deleting application:",
        errObj,
      );
    });

    expect(screen.getByText(/Confirm Deletion/i)).toBeInTheDocument();

    (console.error as jest.Mock).mockRestore();
  });

  // Test for different application statuses
  it.each([
    ["Interview", "total_interview_count"],
    ["Offer", "total_offer_count"],
    ["Rejection", "total_rejection_count"],
    ["OA", "total_oa_count"],
    ["Other", "total_other_count"],
  ])(
    "updates cycle counts when deleting %s application",
    async (status, countField) => {
      const appWithStatus = {
        ...fakeApp,
        application_status: status,
      };

      const appsBuilder = {
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ data: null, error: null }),
      };

      const cycleData = {
        id: 10,
        total_application_count: 5,
        total_interview_count: 3,
        total_offer_count: 2,
        total_rejection_count: 1,
        total_oa_count: 4,
        total_other_count: 2,
      };

      const cycleSelectBuilder = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: cycleData,
          error: null,
        }),
      };

      const cycleUpdateBuilder = {
        update: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ data: null, error: null }),
      };

      supabase.from
        .mockImplementationOnce(() => appsBuilder)
        .mockImplementationOnce(() => cycleSelectBuilder)
        .mockImplementationOnce(() => cycleUpdateBuilder);

      render(
        <DeleteApplicationModal
          {...defaultProps}
          application={appWithStatus}
        />,
      );
      clickDeleteButton();

      await waitFor(() => {
        expect(cycleUpdateBuilder.update).toHaveBeenCalled();
        const updateCall = cycleUpdateBuilder.update.mock.calls[0][0];
        expect(updateCall.total_application_count).toBe(4);
        expect(updateCall[countField as keyof typeof cycleData]).toBe(
          cycleData[countField as keyof typeof cycleData] - 1,
        );
      });
    },
  );

  it("shows error when fetching cycle record fails", async () => {
    const errObj = { message: "fetch error" };

    const appsBuilder = {
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: null }),
    };

    const cycleSelectBuilder = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: null,
        error: errObj,
      }),
    };

    supabase.from
      .mockImplementationOnce(() => appsBuilder)
      .mockImplementationOnce(() => cycleSelectBuilder);

    jest.spyOn(console, "error").mockImplementation(() => {});

    render(<DeleteApplicationModal {...defaultProps} />);
    clickDeleteButton();

    await waitFor(() => {
      expect(console.error).toHaveBeenCalledWith(
        "Error fetching cycle record:",
        errObj,
      );
    });

    (console.error as jest.Mock).mockRestore();
  });

  it("shows error when updating cycle record fails", async () => {
    const errObj = { message: "update error" };

    const appsBuilder = {
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: null }),
    };

    const cycleSelectBuilder = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: {
          id: 10,
          total_application_count: 5,
          total_interview_count: 0,
          total_offer_count: 0,
          total_rejection_count: 0,
          total_oa_count: 0,
          total_other_count: 0,
        },
        error: null,
      }),
    };

    const cycleUpdateBuilder = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ data: null, error: errObj }),
    };

    supabase.from
      .mockImplementationOnce(() => appsBuilder)
      .mockImplementationOnce(() => cycleSelectBuilder)
      .mockImplementationOnce(() => cycleUpdateBuilder);

    jest.spyOn(console, "error").mockImplementation(() => {});

    render(<DeleteApplicationModal {...defaultProps} />);
    clickDeleteButton();

    await waitFor(() => {
      expect(console.error).toHaveBeenCalledWith(
        "Error updating cycle record:",
        errObj,
      );
    });

    (console.error as jest.Mock).mockRestore();
  });
});
