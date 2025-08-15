import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ApplicationCard from "../../components/ApplicationCard";
import { JobApplication } from "../../types/jobs";

// Create a version of ApplicationCard with exposed state for testing
const mockSetShowDeleteModal = jest.fn();
jest.mock("react", () => {
  const originalReact = jest.requireActual("react");
  return {
    ...originalReact,
    useState: jest.fn((initialValue) => [initialValue, mockSetShowDeleteModal]),
  };
});

// Mock the ApplicationDetailsDialog component
jest.mock("../../components/ApplicationDetailsDialog", () => {
  return {
    __esModule: true,
    default: ({
      application,
      trigger,
      onEditApplication,
    }: {
      application: JobApplication;
      trigger: React.ReactNode;
      onEditApplication?: (application: JobApplication) => void;
    }) => (
      <div data-testid="mock-details-dialog">
        {trigger}
        <button
          data-testid="mock-edit-button"
          onClick={() => onEditApplication && onEditApplication(application)}
        >
          Edit Application
        </button>
      </div>
    ),
  };
});

// Mock the DeleteApplicationModal component
jest.mock("../../components/DeleteApplicationModal", () => {
  return {
    __esModule: true,
    default: ({
      application,
      isOpen,
      onClose,
      onDelete,
    }: {
      application: JobApplication;
      isOpen: boolean;
      onClose: () => void;
      onDelete: (id: number) => void;
    }) => (
      <div
        data-testid="mock-delete-modal"
        style={{ display: isOpen ? "block" : "none" }}
        data-is-open={isOpen.toString()}
      >
        <button
          data-testid="modal-delete-button"
          onClick={() => onDelete && onDelete(application.id)}
        >
          Confirm Delete
        </button>
        <button data-testid="modal-close-button" onClick={onClose}>
          Close Modal
        </button>
      </div>
    ),
  };
});

// Mock the logo import
jest.mock("../../assets/logo.png", () => "mock-logo-path");

const mockApplication: JobApplication = {
  id: 123,
  company_name: "Test Company",
  job_name: "Software Engineer",
  job_id: "JOB-123",
  application_status: "Applied",
  deadline: "2024-12-31",
  created_at: "2023-01-01",
  updated_at: "2023-01-02",
  user_id: "user-123",
  cycle: "Summer 2023",
  sender_name: "John Doe",
  sender_email: "john@example.com",
  additional_info: "Some notes",
  logo_url: "https://example.com/logo.png",
  location: "San Francisco, CA",
};

describe("ApplicationCard", () => {
  const defaultProps = {
    application: mockApplication,
    onDelete: jest.fn(),
    onEditApplication: jest.fn(),
    onDragStart: jest.fn(),
    onDragEnd: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (React.useState as jest.Mock) {
      (React.useState as jest.Mock).mockImplementation(
        jest.requireActual("react").useState,
      );
    }
  });

  it("renders application details correctly", () => {
    render(<ApplicationCard {...defaultProps} />);

    expect(screen.getByText("Test Company")).toBeInTheDocument();
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByAltText("Test Company logo")).toBeInTheDocument();
  });

  it("calls onDragStart and onDragEnd when dragging", () => {
    render(<ApplicationCard {...defaultProps} />);

    const card = screen.getByText("Test Company").closest("div");
    expect(card).not.toBeNull();

    if (card) {
      fireEvent.dragStart(card);
      expect(defaultProps.onDragStart).toHaveBeenCalledWith(
        expect.any(Object),
        mockApplication,
      );

      fireEvent.dragEnd(card);
      expect(defaultProps.onDragEnd).toHaveBeenCalled();
    }
  });

  it("handles image loading error correctly", () => {
    render(<ApplicationCard {...defaultProps} />);

    const img = screen.getByAltText("Test Company logo");
    fireEvent.error(img);

    // Check that the src has been set to the fallback logo
    expect(img).toHaveAttribute("src", "mock-logo-path");
  });

  it("handles delete confirmation correctly", () => {
    render(<ApplicationCard {...defaultProps} />);

    // Open delete modal using class selector
    const buttonContainer = screen.getByText("Software Engineer").parentElement;
    const buttons = buttonContainer?.querySelectorAll("button");
    const deleteButton = buttons?.[1]; // Second button is the trash button

    // Ensure deleteButton is not undefined before clicking
    expect(deleteButton).not.toBeUndefined();
    if (deleteButton) {
      fireEvent.click(deleteButton);
    }

    // Confirm deletion
    const confirmButton = screen.getByTestId("modal-delete-button");
    fireEvent.click(confirmButton);

    // Check if onDelete callback was called with the correct ID
    expect(defaultProps.onDelete).toHaveBeenCalledWith("123");
  });

  it("closes delete modal without deleting", () => {
    render(<ApplicationCard {...defaultProps} />);

    // Open delete modal using class selector
    const buttonContainer = screen.getByText("Software Engineer").parentElement;
    const buttons = buttonContainer?.querySelectorAll("button");
    const deleteButton = buttons?.[1]; // Second button is the trash button

    // Ensure deleteButton is not undefined before clicking
    expect(deleteButton).not.toBeUndefined();
    if (deleteButton) {
      fireEvent.click(deleteButton);
    }

    // Close modal without confirming
    const closeButton = screen.getByTestId("modal-close-button");
    fireEvent.click(closeButton);

    // Modal should be hidden
    expect(screen.getByTestId("mock-delete-modal")).toHaveStyle(
      "display: none",
    );

    // Delete should not have been called
    expect(defaultProps.onDelete).not.toHaveBeenCalled();
  });

  it("shows deadline for OA status with deadline", () => {
    const appWithOA = {
      ...mockApplication,
      application_status: "OA",
      deadline: "2023-12-31",
    };

    render(<ApplicationCard application={appWithOA} />);

    expect(screen.getByText(/Due:/)).toBeInTheDocument();
  });

  it("shows deadline for Interview status with deadline", () => {
    const appWithInterview = {
      ...mockApplication,
      application_status: "Interview",
      deadline: "2023-12-31",
    };

    render(<ApplicationCard application={appWithInterview} />);

    expect(screen.getByText(/Due:/)).toBeInTheDocument();
  });

  it("does not show deadline for other statuses with deadline", () => {
    const appWithApplied = {
      ...mockApplication,
      application_status: "Applied",
      deadline: "2023-12-31",
    };

    render(<ApplicationCard application={appWithApplied} />);

    expect(screen.queryByText(/Due:/)).not.toBeInTheDocument();
  });

  it("calls onEditApplication when edit is triggered", () => {
    render(<ApplicationCard {...defaultProps} />);

    // Find and click edit button in mocked dialog
    const editButton = screen.getByTestId("mock-edit-button");
    fireEvent.click(editButton);

    // Check if onEditApplication was called with the application
    expect(defaultProps.onEditApplication).toHaveBeenCalledWith(
      mockApplication,
    );
  });

  it("renders with custom className when provided", () => {
    render(<ApplicationCard {...defaultProps} className="custom-class" />);

    // Get the root component div, not just the company name's container
    const card = screen.getByText("Test Company").closest(".bg-white");
    expect(card).toHaveClass("custom-class");
  });
});
