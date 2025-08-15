import { configure, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

import CreateCycleModal from "@/components/CreateCycleModal";
import DeleteCycleModal from "@/components/DeleteCycleModal";

configure({ testIdAttribute: "data-cy" });

const ok = <T,>(data: T) =>
  Promise.resolve<{ data: T; error: null }>({ data, error: null });

const mockCyclesInsert = jest.fn();
const mockCyclesDelete = jest.fn();
const mockApplicationsSelect = jest.fn();
const mockApplicationsDelete = jest.fn();

jest.mock("@/lib/supabaseClient", () => ({
  __esModule: true,
  default: {
    from: (table: string) => {
      if (table === "cycles") {
        return {
          select: () => ({ eq: () => ok([]) }),

          insert: () => {
            mockCyclesInsert();
            const row = {
              id: 0,
              name: "Spring 2025",
              start_date: "2025-03-01",
              end_date: "2025-05-31T23:59:59",
              total_application_count: 0,
              total_interview_count: 0,
              total_offer_count: 0,
              total_oa_count: 0,
              total_rejection_count: 0,
              total_other_count: 0,
            };
            return {
              select: () => ({
                single: () => ok(row),
              }),
            };
          },

          delete: () => ({
            eq: () => {
              mockCyclesDelete();
              return ok(null);
            },
          }),
        };
      }

      if (table === "applications") {
        return {
          select: () =>
            ({
              eq: (col: string) => {
                /* path used by DeleteCycleModal – no gte/lte afterwards */
                if (col === "cycle") {
                  mockApplicationsSelect();
                  return ok([{ id: 123 }]);
                }

                return {
                  gte: () => ({
                    lte: () => {
                      mockApplicationsSelect();
                      return ok([
                        { application_status: "Applied" },
                        { application_status: "Interview" },
                      ]);
                    },
                  }),
                };
              },
            }) as {
              eq: (col: string) => {
                gte?: () => {
                  lte: () => Promise<{
                    data: { application_status: string }[];
                    error: null;
                  }>;
                };
              };
            },

          delete: () => ({
            eq: () => {
              mockApplicationsDelete();
              return ok(null);
            },
          }),

          update: () => ({
            eq: () => ({
              gte: () => ({
                lte: () => ok(null),
              }),
            }),
          }),
        };
      }

      return {};
    },
  },
}));

const renderCreate = () => {
  const onCreateCycle = jest.fn();
  render(
    <CreateCycleModal
      show
      onClose={jest.fn()}
      userId="user‑id"
      onCreateCycle={onCreateCycle}
    />,
  );
  return { onCreateCycle };
};

const renderDelete = () => {
  const onDelete = jest.fn();
  render(
    <DeleteCycleModal
      show
      onClose={jest.fn()}
      cycleId="0"
      cycleName="Spring 2025"
      onDelete={onDelete}
    />,
  );
  return { onDelete };
};

describe("Cycle management modals", () => {
  beforeEach(() => jest.clearAllMocks());

  it("creates a cycle when the form is submitted", async () => {
    const { onCreateCycle } = renderCreate();

    userEvent.click(screen.getByText("Spring"));
    userEvent.click(screen.getByTestId("create-cycle-button"));

    await waitFor(() => expect(onCreateCycle).toHaveBeenCalled());
    expect(mockCyclesInsert).toHaveBeenCalled();
  });

  it("deletes a cycle when confirmed", async () => {
    const { onDelete } = renderDelete();

    userEvent.click(screen.getByTestId("confirm-delete-cycle-button"));

    await waitFor(() => {
      expect(mockApplicationsDelete).toHaveBeenCalled();
      expect(mockCyclesDelete).toHaveBeenCalled();
      expect(onDelete).toHaveBeenCalledWith("0");
    });
  });
});
