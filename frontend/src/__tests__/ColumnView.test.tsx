import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import ColumnView from "../components/ColumnView";
import { TestWrapper } from "../test-utils/test-wrapper";
import { DropResult } from "@hello-pangea/dnd";
import { JobApplication } from "../types/jobs";

// Properly declare the custom global variable
declare global {
  let __onDragEnd: ((result: DropResult) => void) | undefined;
}

// Mock supabase client
jest.mock("../lib/supabaseClient", () => {
  const mockUpdate = jest.fn(() => ({
    eq: jest.fn(() => ({
      select: jest.fn(() => ({
        single: jest.fn().mockResolvedValue({
          data: {
            id: 1,
            application_status: "Interview",
            order: 0,
            updated_at: "2023-01-01T00:00:00.000Z",
          },
          error: null,
        }),
      })),
    })),
  }));

  const mockSelect = jest.fn(() => ({
    eq: jest.fn(() => ({
      single: jest.fn().mockResolvedValue({
        data: { name: "Tech Corp", logo_url: "https://logo.url" },
        error: null,
      }),
    })),
  }));

  return {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { user: { id: "test-user-id" } } },
      }),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
    from: jest.fn((table: string) => {
      if (table === "companies") {
        return { select: mockSelect };
      }
      return {
        update: mockUpdate,
      };
    }),
  };
});

// Type-safe mocks for @hello-pangea/dnd
jest.mock("@hello-pangea/dnd", () => {
  return {
    DragDropContext: ({
      children,
      onDragEnd,
    }: {
      children: React.ReactNode;
      onDragEnd: (result: DropResult) => void;
    }) => {
      globalThis.__onDragEnd = onDragEnd;
      return <div data-testid="mock-drag-context">{children}</div>;
    },
    Droppable: ({
      children,
      droppableId,
    }: {
      children: (
        provided: {
          droppableProps: Record<string, unknown>;
          innerRef: (element: HTMLElement | null) => void;
          placeholder: React.ReactNode;
        },
        snapshot: unknown,
      ) => React.ReactNode;
      droppableId: string;
    }) => {
      return (
        <div data-testid={`droppable-${droppableId}`}>
          {children(
            {
              droppableProps: {},
              innerRef: jest.fn(),
              placeholder: null,
            },
            {},
          )}
        </div>
      );
    },
    Draggable: ({
      children,
      draggableId,
    }: {
      children: (
        provided: {
          draggableProps: Record<string, unknown>;
          dragHandleProps: Record<string, unknown>;
          innerRef: (element: HTMLElement | null) => void;
        },
        snapshot: {
          isDragging: boolean;
          isDropAnimating: boolean;
        },
      ) => React.ReactNode;
      draggableId: string;
      index: number;
    }) => {
      return (
        <div data-testid={`draggable-${draggableId}`}>
          {children(
            {
              draggableProps: { "data-testid": `draggable-${draggableId}` },
              dragHandleProps: {},
              innerRef: jest.fn(),
            },
            {
              isDragging: false,
              isDropAnimating: false,
            },
          )}
        </div>
      );
    },
  };
});

const mockApplicationsByStatus: Record<string, JobApplication[]> = {
  Applied: [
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
  ],
  Interview: [
    {
      id: 2,
      user_id: "user123",
      cycle: "1",
      created_at: "2023-01-02T00:00:00.000Z",
      updated_at: "2023-01-02T00:00:00.000Z",
      job_name: "Backend Developer",
      company_name: "Dev Inc",
      application_status: "Interview",
      deadline: "2023-03-01",
      location: "Remote",
      job_id: "job2",
      sender_name: "Jane Smith",
      sender_email: "jane@example.com",
      additional_info: null,
    },
  ],
};

const mockStatusColors: Record<string, string> = {
  Applied: "bg-blue-100 text-blue-800",
  Interview: "bg-yellow-100 text-yellow-800",
};

describe("ColumnView Component", () => {
  test("renders all columns and applications", () => {
    render(
      <TestWrapper>
        <ColumnView
          applicationsByStatus={mockApplicationsByStatus}
          statusColors={mockStatusColors}
        />
      </TestWrapper>,
    );

    expect(screen.getByText("Tech Corp")).toBeInTheDocument();
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Dev Inc")).toBeInTheDocument();
    expect(screen.getByText("Backend Developer")).toBeInTheDocument();
  });

  test("calls onUpdate after mock drag and drop", async () => {
    const mockOnUpdate = jest.fn();

    render(
      <TestWrapper>
        <ColumnView
          applicationsByStatus={mockApplicationsByStatus}
          statusColors={mockStatusColors}
          onUpdate={mockOnUpdate}
        />
      </TestWrapper>,
    );

    const dropResult: DropResult = {
      draggableId: "1",
      source: { droppableId: "Applied", index: 0 },
      destination: { droppableId: "Interview", index: 0 },
      reason: "DROP",
      mode: "FLUID",
      type: "DEFAULT",
      combine: null,
    };

    await act(async () => {
      globalThis.__onDragEnd?.(dropResult);
    });

    await waitFor(() => {
      expect(mockOnUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          application_status: "Interview",
        }),
      );
    });
  });
});
