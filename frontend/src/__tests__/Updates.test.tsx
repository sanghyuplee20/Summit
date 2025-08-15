import React, { useEffect } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import user from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

jest.mock("@/components/Navbar", () => () => <div data-testid="navbar" />);
jest.mock("@/components/ChatBot", () => () => <div data-testid="chatbot" />);

let mockSheetType: "notSame" | "incomplete" = "notSame";

jest.mock(
  "@/components/ModificationCard",
  () =>
    (props: {
      app: { id: number };
      onMakeChanges: (
        app: { id: number; [key: string]: string | number | null },
        sheetType: string,
      ) => void;
      onOverwrite: (app: {
        id: number;
        [key: string]: string | number | null;
      }) => void;
      onDelete: (app: {
        id: number;
        [key: string]: string | number | null;
      }) => void;
    }) => (
      <div
        data-testid={`card-${props.app.id}`}
        data-app={JSON.stringify(props.app)}
      >
        <button
          data-testid={`edit-${props.app.id}`}
          onClick={() => props.onMakeChanges(props.app, mockSheetType)}
        >
          edit
        </button>
        <button
          data-testid={`over-${props.app.id}`}
          onClick={() => props.onOverwrite(props.app)}
        >
          over
        </button>
        <button
          data-testid={`del-${props.app.id}`}
          onClick={() => props.onDelete(props.app)}
        >
          del
        </button>
      </div>
    ),
);

jest.mock(
  "@/components/UpdateSheet",
  () =>
    (props: {
      setFormData: (data: { company_name: string; job_name: string }) => void;
      onConfirm: (
        record: { id: number; [key: string]: string | number | null },
        data: { company_name: string; job_name: string },
      ) => void;
      onClose: () => void;
      activeRecord: { id: number; [key: string]: string | number | null };
    }) => {
      useEffect(() => {
        props.setFormData({ company_name: "Acme", job_name: "FE" });
      }, []);
      return (
        <div data-testid="sheet">
          <button
            data-testid="sheet-confirm"
            onClick={() =>
              props.onConfirm(props.activeRecord, {
                company_name: "Acme",
                job_name: "FE",
              })
            }
          >
            confirm
          </button>
          <button data-testid="sheet-close" onClick={props.onClose}>
            x
          </button>
        </div>
      );
    },
);

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});

type MockFn<T> = jest.Mock<T, []>;

interface SupabaseBuilder {
  select: MockFn<SupabaseBuilder>;
  eq: MockFn<SupabaseBuilder>;
  order: MockFn<SupabaseBuilder>;
  match: MockFn<SupabaseBuilder>;
  neq: MockFn<SupabaseBuilder>;
  limit: MockFn<SupabaseBuilder>;
  update: MockFn<SupabaseBuilder>;
  insert: MockFn<SupabaseBuilder>;
  delete: MockFn<SupabaseBuilder>;
  single: MockFn<Promise<{ data: unknown; error: unknown }>>;
  maybeSingle: MockFn<Promise<{ data: unknown; error: unknown }>>;
  then: jest.Mock<
    Promise<unknown>,
    [(result: { data: unknown; error: unknown }) => unknown]
  >;
}

type AuthCallback = (event: string, session: unknown) => void;

const builder: SupabaseBuilder = {
  select: jest.fn(() => builder),
  eq: jest.fn(() => builder),
  order: jest.fn(() => builder),
  match: jest.fn(() => builder),
  neq: jest.fn(() => builder),
  limit: jest.fn(() => builder),
  update: jest.fn(() => builder),
  insert: jest.fn(() => builder),
  delete: jest.fn(() => builder),
  single: jest.fn(() => Promise.resolve({ data: null, error: null })),
  maybeSingle: jest.fn(() => Promise.resolve({ data: null, error: null })),
  then: jest.fn((callback) =>
    Promise.resolve(callback({ data: null, error: null })),
  ),
};

let authStateCb: AuthCallback | null = null;
const supabase = {
  auth: {
    getSession: jest.fn(),
    onAuthStateChange: jest.fn((cb: AuthCallback) => {
      authStateCb = cb;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
  },
  from: jest.fn(() => builder),
};

jest.mock("../lib/supabaseClient", () => ({
  __esModule: true,
  default: supabase,
}));

import Updates from "../pages/Updates";

interface AppData {
  id: number;
  company_name: string;
  job_name: string;
  origin_id: number | null;
  application_status: string;
  deadline: null;
  sender_name: string;
  sender_email: string;
  additional_info: null;
  created_at: string;
  user_id: string;
  job_id: string;
}

const makeApp = (id: number, origin: number | null = null): AppData => ({
  id,
  company_name: id === 1 ? "Acme" : "Beta",
  job_name: id === 1 ? "FE" : "BE",
  origin_id: origin,
  application_status: "Applied",
  deadline: null,
  sender_name: "",
  sender_email: "",
  additional_info: null,
  created_at: new Date().toISOString(),
  user_id: "u1",
  job_id: "",
});

describe("Updates – extended coverage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    supabase.from.mockReturnValue(builder);
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: null, error: null })),
    );
    builder.select.mockReturnValue(builder);
  });

  it("redirects immediately when no session", async () => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
  });

  it("delete flow", async () => {
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(1)], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("del-1"));
    await waitFor(() => expect(builder.delete).toHaveBeenCalled());
  });

  it("overwrite same‑job flow", async () => {
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(2, 10)], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("over-2"));
    await waitFor(() => expect(builder.update).toHaveBeenCalled());
    expect(builder.delete).toHaveBeenCalled();
  });

  it("insert via make‑changes (notSame)", async () => {
    mockSheetType = "notSame";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(3)], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("edit-3"));
    await user.click(await screen.findByTestId("sheet-confirm"));
    await waitFor(() => expect(builder.insert).toHaveBeenCalled());
  });

  it("duplicate modal and confirm overwrite", async () => {
    mockSheetType = "notSame";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(4)], error: null })),
    );
    builder.maybeSingle.mockResolvedValueOnce({
      data: { id: 999 },
      error: null,
    });
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("edit-4"));
    await user.click(await screen.findByTestId("sheet-confirm"));
    const confirmBtn = await screen.findByText(/Yes, overwrite it/i);
    await user.click(confirmBtn);
    await waitFor(() => expect(builder.update).toHaveBeenCalled());
    expect(builder.delete).toHaveBeenCalled();
  });

  it("incomplete sheet inserts", async () => {
    mockSheetType = "incomplete";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(5)], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("edit-5"));
    await user.click(await screen.findByTestId("sheet-confirm"));
    await waitFor(() => expect(builder.insert).toHaveBeenCalled());
  });

  it("SIGNED_OUT redirect", async () => {
    mockSheetType = "notSame";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    if (authStateCb) {
      authStateCb("SIGNED_OUT", null);
    }
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
  });

  it("sheet close resets state", async () => {
    mockSheetType = "notSame";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((callback) =>
      Promise.resolve(callback({ data: [makeApp(6)], error: null })),
    );
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("edit-6"));
    expect(await screen.findByTestId("sheet")).toBeInTheDocument();
    await user.click(screen.getByTestId("sheet-close"));
    await waitFor(() => expect(screen.queryByTestId("sheet")).toBeNull());
  });

  it("modal cancel hides overwrite dialog", async () => {
    mockSheetType = "notSame";
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
    });
    builder.then.mockImplementation((resolve) =>
      Promise.resolve(resolve({ data: [makeApp(7)], error: null })),
    );
    builder.maybeSingle.mockResolvedValueOnce({
      data: { id: 1000 },
      error: null,
    });
    render(
      <MemoryRouter>
        <Updates />
      </MemoryRouter>,
    );
    await user.click(await screen.findByTestId("edit-7"));
    await user.click(await screen.findByTestId("sheet-confirm"));
    const cancelBtn = await screen.findByText(/^Cancel$/);
    await user.click(cancelBtn);
    await waitFor(() =>
      expect(screen.queryByText(/Overwrite Confirmation/i)).toBeNull(),
    );
  });
  expect(screen.queryByText(/Overwrite Confirmation/i)).toBeNull();
});

it("create new from original inserts and cleans up", async () => {
  mockSheetType = "notSame";
  supabase.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: "u1" } } },
  });
  builder.then.mockImplementation((resolve) =>
    Promise.resolve(resolve({ data: [makeApp(8, 15)], error: null })),
  );
  builder.single.mockResolvedValueOnce({
    data: { created_at: new Date().toISOString() },
    error: null,
  });
  builder.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
  render(
    <MemoryRouter>
      <Updates />
    </MemoryRouter>,
  );
  await user.click(await screen.findByTestId("edit-8"));
  await user.click(await screen.findByTestId("sheet-confirm"));
  await waitFor(() => expect(builder.insert).toHaveBeenCalled());
  expect(builder.delete).toHaveBeenCalled();
});
