import React from "react";
import "@testing-library/jest-dom";

// Mock react-markdown
jest.mock("react-markdown", () => {
  return function MockMarkdown({ children }) {
    return <div>{children}</div>;
  };
});

const { TextEncoder, TextDecoder } = require("util");

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Mock window.env for Vite environment variables
global.window = {
  ...global.window,
  env: {
    VITE_SUPABASE_URL: "http://localhost:54321",
    VITE_SUPABASE_KEY: "test-key",
  },
};

// Also set process.env for Node environment
process.env.VITE_SUPABASE_URL = "http://localhost:54321";
process.env.VITE_SUPABASE_KEY = "test-key";
