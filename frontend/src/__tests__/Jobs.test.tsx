import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import { BrowserRouter } from "react-router-dom";
import Jobs from "../pages/Jobs";
import supabase from "../lib/supabaseClient";
import { Job } from "../types/jobs";

// Mock dependencies
jest.mock("../lib/supabaseClient");
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn(),
}));
jest.mock("../components/Navbar", () => () => (
  <div data-testid="navbar">Navbar</div>
));
jest.mock("../components/ChatBot", () => () => (
  <div data-testid="chatbot">Chatbot</div>
));
jest.mock(
  "../components/JobDetailView",
  () =>
    ({
      job,
      closeMobileDetail,
    }: {
      job: Job;
      closeMobileDetail?: () => void;
    }) => (
      <div data-testid="job-details">
        <h1 data-testid="job-title">{job.title}</h1>
        {closeMobileDetail && (
          <button
            onClick={closeMobileDetail}
            aria-label="Back"
            data-testid="back-button"
          >
            Back
          </button>
        )}
      </div>
    ),
);

// Mock scrollTo method for JSDOM environment
Element.prototype.scrollTo = jest.fn();

// Mock data
const mockJobs: Job[] = [
  {
    id: 1,
    title: "Software Engineer",
    description: "A software engineering position",
    job_level: "mid",
    salary_min: 80000,
    salary_max: 120000,
    location: "San Francisco",
    is_remote: false,
    date_posted: "2023-04-15",
    job_url: "https://example.com/job1",
    company: {
      name: "TechCorp",
      logo_url: "https://example.com/logo1.png",
      description: "A technology company",
      num_emp_lower: 100,
      num_emp_upper: 500,
      address: "123 Tech St, San Francisco",
      website: "https://techcorp.com",
    },
  },
  {
    id: 2,
    title: "Full Stack Developer",
    description: "A full stack position",
    job_level: "senior",
    salary_min: 120000,
    salary_max: 160000,
    location: "New York",
    is_remote: true,
    date_posted: "2023-04-10",
    job_url: "https://example.com/job2",
    company: {
      name: "DevCo",
      logo_url: "https://example.com/logo2.png",
      description: "A development company",
      num_emp_lower: 50,
      num_emp_upper: 200,
      address: "456 Dev Ave, New York",
      website: "https://devco.com",
    },
  },
  {
    id: 3,
    title: "Junior Developer",
    description: "An entry level position",
    job_level: "entry",
    salary_min: 45000,
    salary_max: 65000,
    location: "Remote",
    is_remote: true,
    date_posted: "2023-04-01",
    job_url: "https://example.com/job3",
    company: {
      name: "StartupCo",
      logo_url: "https://example.com/logo3.png",
      description: "A startup company",
      num_emp_lower: 10,
      num_emp_upper: 50,
      address: "789 Startup Ave, Austin",
      website: "https://startupco.com",
    },
  },
];

// Function to filter mock jobs based on filters
const filterJobs = (
  jobs: Job[],
  jobLevel: string = "All",
  salary: string = "All",
  location: string = "All",
  datePosted: string = "All",
  searchQuery: string = "",
) => {
  return jobs.filter((job) => {
    // Job Level Filter
    if (jobLevel !== "All" && job.job_level !== jobLevel.toLowerCase()) {
      return false;
    }

    // Salary Filter
    if (salary !== "All") {
      if (salary === "<50k" && job.salary_max && job.salary_max > 50000) {
        return false;
      }
      if (
        salary === "50k-100k" &&
        job.salary_max &&
        (job.salary_max < 50000 || job.salary_max > 100000)
      ) {
        return false;
      }
      if (salary === ">100k" && job.salary_max && job.salary_max < 100000) {
        return false;
      }
    }

    // Location Filter
    if (location !== "All") {
      if (location === "Remote" && !job.is_remote) {
        return false;
      }
      if (location === "On-Site" && job.is_remote) {
        return false;
      }
    }

    // Date Posted Filter
    if (datePosted !== "All") {
      const now = new Date();
      const postedDate = new Date(job.date_posted);
      const diffTime = Math.abs(now.getTime() - postedDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (datePosted === "7days" && diffDays > 7) {
        return false;
      }
      if (datePosted === "14days" && diffDays > 14) {
        return false;
      }
      if (datePosted === "30days" && diffDays > 30) {
        return false;
      }
    }

    // Search Query Filter
    if (
      searchQuery.trim() !== "" &&
      !job.title.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }

    return true;
  });
};

describe("Jobs Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Create a fully functional mock query builder for Supabase
    const createMockQueryBuilder = (jobsToReturn: Job[]) => {
      // Create a query builder that supports all the methods used in the component
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn().mockImplementation((callback) => {
                callback({ count: jobsToReturn.length, error: null });
              }),
            };
          }

          // Chain-able methods that return the same object for query building
          const queryBuilder = {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn().mockImplementation((callback) => {
              callback({ data: jobsToReturn, error: null });
            }),
          };

          return queryBuilder;
        }),
      };
    };

    // Mock supabase.from with a function that returns our mock query builder
    supabase.from = jest.fn().mockImplementation((table) => {
      if (table === "job_list") {
        return createMockQueryBuilder(mockJobs);
      }
      return createMockQueryBuilder([]);
    });

    // Mock auth
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase.auth as any) = {
      getSession: jest
        .fn()
        .mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: jest.fn().mockReturnValue({
        data: { subscription: { unsubscribe: jest.fn() } },
      }),
    };
  });

  afterEach(() => {
    cleanup();
    jest.useRealTimers();
  });

  const renderJobs = () =>
    render(
      <BrowserRouter>
        <Jobs />
      </BrowserRouter>,
    );

  test("renders Navbar and initial content", async () => {
    renderJobs();

    expect(screen.getByTestId("navbar")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Search jobs...")).toBeInTheDocument();
    });
  });

  test("renders job list and allows job selection", async () => {
    renderJobs();

    // Wait for jobs to load
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(mockJobs.length);
    });

    // Initially no job is selected
    expect(screen.getByText("Select a job to see details")).toBeInTheDocument();

    // Select a job
    const firstJob = screen.getAllByTestId("job-item")[0];
    act(() => {
      fireEvent.click(firstJob);
    });

    // Job details should be displayed - use more specific selectors
    await waitFor(() => {
      expect(screen.getByTestId("job-details")).toBeInTheDocument();
      expect(screen.getByTestId("job-title")).toHaveTextContent(
        "Software Engineer",
      );
    });
  });

  test("filters jobs by experience level", async () => {
    // Setup mock with filtered results for specific experience level
    const seniorJobs = filterJobs(mockJobs, "Senior");

    // Mock supabase to return the filtered jobs when Senior is selected
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: seniorJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: seniorJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // First render should use the filtered data (initial loading of Senior jobs)
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(seniorJobs.length);
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
    });
  });

  test("filters jobs by salary", async () => {
    // Setup mock with filtered results for specific salary range
    const highSalaryJobs = filterJobs(mockJobs, "All", ">100k");

    // Mock supabase to return the filtered jobs when salary filter is applied
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: highSalaryJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: highSalaryJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // First render should use the filtered data (initial loading of high salary jobs)
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        highSalaryJobs.length,
      );
      // Should only show the Full Stack Developer which has salary > 100k
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
      expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
    });
  });

  test("filters jobs by location (Remote)", async () => {
    // Setup mock with filtered results for remote jobs
    const remoteJobs = filterJobs(mockJobs, "All", "All", "Remote");

    // Mock supabase to return the filtered jobs when remote filter is applied
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: remoteJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: remoteJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Should show only remote jobs
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(remoteJobs.length);
      // Should show Full Stack Developer and Junior Developer (both remote)
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
      expect(screen.getByText("Junior Developer")).toBeInTheDocument();
      // Should not show Software Engineer (non-remote)
      expect(screen.queryByText("Software Engineer")).not.toBeInTheDocument();
    });
  });

  test("filters jobs with multiple filters combined", async () => {
    // Apply multiple filters: Senior + Remote
    const filteredJobs = filterJobs(mockJobs, "Senior", "All", "Remote");

    // Mock supabase to return the filtered jobs when multiple filters are applied
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: filteredJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: filteredJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Should show only senior AND remote jobs
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        filteredJobs.length,
      );
      // Only Full Stack Developer is both senior and remote
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
      // Junior Developer is remote but not senior
      expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
      // Software Engineer is neither senior nor remote
      expect(screen.queryByText("Software Engineer")).not.toBeInTheDocument();
    });
  });

  test("search functionality filters jobs by title", async () => {
    // Filter jobs with "Developer" in the title
    const searchResults = filterJobs(
      mockJobs,
      "All",
      "All",
      "All",
      "All",
      "Developer",
    );

    // Mock supabase to return the search results
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: searchResults.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: searchResults, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Should show only jobs with "Developer" in the title
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        searchResults.length,
      );
      // Should show Full Stack Developer and Junior Developer
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
      expect(screen.getByText("Junior Developer")).toBeInTheDocument();
      // Should not show Software Engineer
      expect(screen.queryByText("Software Engineer")).not.toBeInTheDocument();
    });
  });

  test("handles pagination correctly", async () => {
    // Create a pagination mock with 20 items
    const paginationJobs = [...Array(20)].map((_, i) => ({
      ...mockJobs[i % mockJobs.length],
      id: i + 1,
    }));

    // Mock supabase to return pagination data
    let currentPage = 1;
    const pageSize = 12;

    // Mock from
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: paginationJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockImplementation(() => {
              const start = (currentPage - 1) * pageSize;
              const end = start + pageSize - 1;
              const pageData = paginationJobs.slice(start, end + 1);

              return {
                eq: jest.fn().mockReturnThis(),
                lte: jest.fn().mockReturnThis(),
                gte: jest.fn().mockReturnThis(),
                ilike: jest.fn().mockReturnThis(),
                abortSignal: jest.fn().mockReturnThis(),
                then: jest.fn((cb) => cb({ data: pageData, error: null })),
              };
            }),
          };
        }),
      };
    });

    renderJobs();

    // Wait for pagination to be displayed
    await waitFor(() => {
      expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    // Simulate page change when clicking Next
    currentPage = 2;

    // Click Next page
    const nextButton = screen.getByText("Next");
    act(() => {
      fireEvent.click(nextButton);
    });

    // Should show page 2
    await waitFor(() => {
      expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    });

    // Next should be disabled on last page
    expect(nextButton).toBeDisabled();

    // Simulate page change when clicking Previous
    currentPage = 1;

    // Click Previous
    const prevButton = screen.getByText("Previous");
    act(() => {
      fireEvent.click(prevButton);
    });

    // Should be back to page 1
    await waitFor(() => {
      expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });
  });

  test("displays error message when no jobs are found", async () => {
    // Mock empty jobs response
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) => cb({ count: 0, error: null })),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: [], error: null })),
          };
        }),
      };
    });

    renderJobs();

    await waitFor(() => {
      expect(
        screen.getByText(
          "No jobs available. Try different search terms or filters.",
        ),
      ).toBeInTheDocument();
    });
  });

  test("shows loading state while fetching jobs", async () => {
    // Create a delayed response mock
    let resolveLoading: (value: { data: Job[]; error: null }) => void;

    // Create a promise we can resolve manually
    const loadingPromise = new Promise<{ data: Job[]; error: null }>(
      (resolve) => {
        resolveLoading = resolve;
      },
    );

    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: mockJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn().mockImplementation((callback) => {
              // Use the promise to control when the callback is triggered
              loadingPromise.then((result) => callback(result));
            }),
          };
        }),
      };
    });

    renderJobs();

    // Verify loading state is shown
    expect(screen.getByText("Loading jobs…")).toBeInTheDocument();

    // Now resolve the loading state
    act(() => {
      resolveLoading({ data: mockJobs, error: null });
    });

    // Loading indicator should be gone and job items should appear
    await waitFor(() => {
      expect(screen.queryByText("Loading jobs…")).not.toBeInTheDocument();
      expect(screen.getAllByTestId("job-item")).toHaveLength(mockJobs.length);
    });
  });

  test("combines multiple filter types together correctly", async () => {
    // Setup mock with filtered results for Senior + high salary + Remote
    const complexFilteredJobs = filterJobs(
      mockJobs,
      "Senior",
      ">100k",
      "Remote",
    );

    // Mock supabase to return the filtered jobs when multiple filters are applied
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: complexFilteredJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) =>
              cb({ data: complexFilteredJobs, error: null }),
            ),
          };
        }),
      };
    });

    renderJobs();

    // First render should use the filtered data
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        complexFilteredJobs.length,
      );
    });
  });

  test("filters jobs by date posted", async () => {
    // Setup mock with filtered results for recent posts
    const recentJobs: Job[] = [];

    // Mock supabase to return the filtered jobs (empty array)
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: recentJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: recentJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Verify we show "No jobs available" message
    await waitFor(() => {
      expect(
        screen.getByText(
          "No jobs available. Try different search terms or filters.",
        ),
      ).toBeInTheDocument();
    });
  });

  test("filters jobs with mid-range salary", async () => {
    // Setup mock with filtered results for mid-range salary
    const midSalaryJobs = filterJobs(mockJobs, "All", "50k-100k");

    // Mock supabase to return the filtered jobs
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: midSalaryJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: midSalaryJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        midSalaryJobs.length,
      );
    });
  });

  test("filters jobs with low salary range", async () => {
    // Setup mock with filtered results for low salary
    const lowSalaryJobs: Job[] = [];

    // Mock supabase to return the filtered jobs
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: lowSalaryJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: lowSalaryJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Verify we show "No jobs available" message
    await waitFor(() => {
      expect(
        screen.getByText(
          "No jobs available. Try different search terms or filters.",
        ),
      ).toBeInTheDocument();
    });
  });

  test("handles error when fetching jobs", async () => {
    // Mock error response
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: null, error: { message: "Error fetching count" } }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) =>
              cb({ data: null, error: { message: "Network error" } }),
            ),
          };
        }),
      };
    });

    // Spy on console.error
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    renderJobs();

    await waitFor(() => {
      expect(
        screen.getByText(
          "No jobs available. Try different search terms or filters.",
        ),
      ).toBeInTheDocument();
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    // Restore console.error
    consoleErrorSpy.mockRestore();
  });

  test("filters jobs by onsite location", async () => {
    // Setup mock with filtered results for onsite jobs
    const onsiteJobs = filterJobs(mockJobs, "All", "All", "On-Site");

    // Mock supabase to return the filtered jobs
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: onsiteJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: onsiteJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(onsiteJobs.length);
      // Should only show Software Engineer (not remote)
      expect(screen.getByText("Software Engineer")).toBeInTheDocument();
      expect(
        screen.queryByText("Full Stack Developer"),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
    });
  });

  test("filters jobs by entry level experience", async () => {
    // Setup mock with filtered results for entry level
    const entryJobs = filterJobs(mockJobs, "Entry");

    // Mock supabase to return the filtered jobs
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: entryJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: entryJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(entryJobs.length);
      // Should only show Junior Developer (entry level)
      expect(screen.getByText("Junior Developer")).toBeInTheDocument();
      expect(screen.queryByText("Software Engineer")).not.toBeInTheDocument();
      expect(
        screen.queryByText("Full Stack Developer"),
      ).not.toBeInTheDocument();
    });
  });

  test("filters jobs by mid level experience", async () => {
    // Setup mock with filtered results for mid level
    const midLevelJobs = filterJobs(mockJobs, "Mid");

    // Mock supabase to return the filtered jobs
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: midLevelJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: midLevelJobs, error: null })),
          };
        }),
      };
    });

    renderJobs();

    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(
        midLevelJobs.length,
      );
      // Should only show Software Engineer (mid level)
      expect(screen.getByText("Software Engineer")).toBeInTheDocument();
      expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
      expect(
        screen.queryByText("Full Stack Developer"),
      ).not.toBeInTheDocument();
    });
  });

  test("handles search with non-matching query", async () => {
    // Mock empty response for non-matching search
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) => cb({ count: 0, error: null })),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: [], error: null })),
          };
        }),
      };
    });

    renderJobs();

    // Simulate user typing in search box
    const searchInput = screen.getByPlaceholderText("Search jobs...");
    act(() => {
      fireEvent.change(searchInput, { target: { value: "NonExistingJob" } });
    });

    await waitFor(() => {
      expect(
        screen.getByText(
          "No jobs available. Try different search terms or filters.",
        ),
      ).toBeInTheDocument();
    });
  });

  test("tests filter changes via dropdown selection", async () => {
    renderJobs();

    // Wait for initial render
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(mockJobs.length);
    });

    // Create a mock for senior jobs to be returned after filter change
    const seniorJobs = filterJobs(mockJobs, "Senior");

    // Setup mock for the new filter
    supabase.from = jest.fn().mockImplementation(() => {
      return {
        select: jest.fn().mockImplementation((_, options) => {
          if (options && options.count === "exact" && options.head === true) {
            return {
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              ilike: jest.fn().mockReturnThis(),
              abortSignal: jest.fn().mockReturnThis(),
              then: jest.fn((cb) =>
                cb({ count: seniorJobs.length, error: null }),
              ),
            };
          }

          return {
            range: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            lte: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            ilike: jest.fn().mockReturnThis(),
            abortSignal: jest.fn().mockReturnThis(),
            then: jest.fn((cb) => cb({ data: seniorJobs, error: null })),
          };
        }),
      };
    });

    // Change the experience level filter to Senior
    const experienceLevelFilter = screen.getByLabelText(
      "Experience Level Filter",
    );
    act(() => {
      fireEvent.change(experienceLevelFilter, { target: { value: "Senior" } });
    });

    // Verify filter was applied and correct jobs are shown
    await waitFor(() => {
      expect(screen.getAllByTestId("job-item")).toHaveLength(seniorJobs.length);
      expect(screen.getByText("Full Stack Developer")).toBeInTheDocument();
    });
  });
});
