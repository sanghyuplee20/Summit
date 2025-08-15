import dotenv from "dotenv";
dotenv.config({ path: ".env.test" });

export default {
  preset: "ts-jest",
  testEnvironment: "jest-environment-jsdom",
  transform: {
    "^.+\\.(ts|tsx)$": [
      "ts-jest",
      {
        useESM: true,
        tsconfig: {
          jsx: "react",
          esModuleInterop: true,
          module: "esnext",
        },
      },
    ],
    "^.+\\.(js|jsx|mjs)$": [
      "babel-jest",
      {
        presets: [
          ["@babel/preset-env", { targets: { node: "current" } }],
          "@babel/preset-react",
        ],
      },
    ],
    "node_modules/react-markdown/.+\\.(j|t)sx?$": [
      "babel-jest",
      {
        presets: [
          ["@babel/preset-env", { targets: { node: "current" } }],
          "@babel/preset-react",
        ],
      },
    ],
  },
  transformIgnorePatterns: ["/node_modules/(?!react-markdown/)"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "\\.(png|jpg|jpeg|gif|svg)$": "<rootDir>/__mocks__/fileMock.js",
    "canvas-confetti": "<rootDir>/__mocks__/canvas-confetti.js",
  },
  extensionsToTreatAsEsm: [".ts", ".tsx"],
  moduleFileExtensions: ["js", "jsx", "ts", "tsx", "mjs", "cjs", "json"],
  setupFilesAfterEnv: ["@testing-library/jest-dom", "<rootDir>/jest.setup.js"],
  testEnvironmentOptions: {
    customExportConditions: ["node", "node-addons"],
  },
};
