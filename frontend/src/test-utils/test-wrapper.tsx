import React from "react";
import { MemoryRouter } from "react-router-dom";
import { ReactNode } from "react";
import { TestAuthWrapper } from "./TestAuthWrapper";
import { Session } from "@supabase/supabase-js";
// import supabase from "../lib/supabaseClient";

// Mock navigation function
const mockedUsedNavigate = jest.fn();

// Mock react-router-dom
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockedUsedNavigate,
}));

// Mock Supabase auth methods
jest.mock("../lib/supabaseClient", () => ({
  auth: {
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({
      data: {
        subscription: {
          unsubscribe: jest.fn(),
        },
      },
    }),
    signInWithOAuth: jest.fn(),
  },
  from: jest.fn(),
}));

interface TestWrapperProps {
  children: ReactNode;
  initialRoute?: string;
  session?: Session | null;
}

export function TestWrapper({
  children,
  initialRoute = "/",
  session = null,
}: TestWrapperProps) {
  return (
    <MemoryRouter initialEntries={[initialRoute]}>
      <TestAuthWrapper session={session}>{children}</TestAuthWrapper>
    </MemoryRouter>
  );
}
