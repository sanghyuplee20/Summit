import React, { useCallback, useEffect, useRef, useState } from "react";
import supabase from "@/lib/supabaseClient";
import Navbar from "@/components/Navbar";
import Chatbot from "@/components/ChatBot";
import { Job } from "@/types/jobs";
import { SupabaseClient } from "@supabase/supabase-js";
import JobDetailView from "@/components/JobDetailView";

const JOBS_PER_PAGE = 12;

const Jobs: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState({
    jobLevel: "All",
    salary: "All",
    location: "All",
    datePosted: "All",
  });
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);

  const jobListRef = useRef<HTMLDivElement>(null);
  const countReqIdRef = useRef(0);
  const listReqIdRef = useRef(0);

  const getDateRange = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileDetailOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const applyFiltersToQuery = useCallback(
    (query: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => {
      if (filters.jobLevel !== "All") {
        query = query.eq("job_level", filters.jobLevel.toLowerCase());
      }
      if (filters.salary !== "All") {
        if (filters.salary === "<50k") {
          query = query.lte("salary_max", 50000);
        } else if (filters.salary === "50k-100k") {
          query = query.gte("salary_max", 50000).lte("salary_max", 100000);
        } else if (filters.salary === ">100k") {
          query = query.gte("salary_max", 100000);
        }
      }
      if (filters.location !== "All") {
        query = query.eq("is_remote", filters.location === "Remote");
      }
      if (filters.datePosted !== "All") {
        const days =
          filters.datePosted === "7days"
            ? 7
            : filters.datePosted === "14days"
              ? 14
              : 30;
        query = query.gte("date_posted", getDateRange(days));
      }
      if (searchQuery.trim() !== "") {
        query = query.ilike("title", `%${searchQuery}%`);
      }
      return query;
    },
    [filters, searchQuery],
  );

  useEffect(() => {
    const controller = new AbortController();
    const reqId = ++countReqIdRef.current;
    (async () => {
      let query = supabase
        .from("job_list")
        .select("*", { count: "exact", head: true });
      query = applyFiltersToQuery(query).abortSignal(controller.signal);
      const { count, error } = await query;
      if (reqId !== countReqIdRef.current) return;
      if (error) {
        console.error("Error fetching job count:", error);
        setTotalJobs(0);
      } else {
        setTotalJobs(count || 0);
      }
      setCurrentPage(1);
    })();
    return () => controller.abort();
  }, [filters, searchQuery, applyFiltersToQuery]);

  useEffect(() => {
    const controller = new AbortController();
    const reqId = ++listReqIdRef.current;
    (async () => {
      setLoading(true);
      const from = (currentPage - 1) * JOBS_PER_PAGE;
      const to = from + JOBS_PER_PAGE - 1;
      let query = supabase
        .from("job_list")
        .select(
          `
          *,
          company:company (
            name,
            logo_url,
            description,
            num_emp_lower,
            num_emp_upper,
            address,
            website
          )
        `,
        )
        .range(from, to);
      query = applyFiltersToQuery(query).abortSignal(controller.signal);
      const { data, error } = await query;
      if (reqId !== listReqIdRef.current) return;
      setLoading(false);
      if (error) {
        console.error("Error fetching jobs:", error);
        setJobs([]);
      } else {
        setJobs(data || []);
      }
    })();
    return () => controller.abort();
  }, [currentPage, filters, searchQuery, applyFiltersToQuery]);

  useEffect(() => {
    jobListRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  const totalPages = Math.max(1, Math.ceil(totalJobs / JOBS_PER_PAGE));
  const nextPage = () =>
    currentPage < totalPages && setCurrentPage((p) => p + 1);
  const prevPage = () => currentPage > 1 && setCurrentPage((p) => p - 1);

  const handleJobClick = (job: Job) => {
    setSelectedJob(job);
    if (window.innerWidth < 768) {
      setIsMobileDetailOpen(true);
    }
  };

  const closeMobileDetail = () => setIsMobileDetailOpen(false);

  return (
    <div className="h-screen w-full flex flex-col bg-gradient-to-br from-[#684313] to-[#EAD898] overflow-x-hidden">
      <Navbar />

      <div className="sticky top-0 flex flex-col md:flex-row flex-wrap md:items-center p-4 gap-4 z-10">
        <input
          type="text"
          placeholder="Search jobs..."
          className="p-2 border border-gray-700 bg-gray-800 text-white rounded w-full md:w-auto"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="grid grid-cols-2 flex-1 gap-4 md:flex md:flex-row md:items-center md:space-x-4 md:gap-0">
          <select
            aria-label="Experience Level Filter"
            className="p-2 border border-gray-700 bg-gray-800 text-white rounded w-full md:w-auto"
            value={filters.jobLevel}
            onChange={(e) =>
              setFilters({ ...filters, jobLevel: e.target.value })
            }
          >
            <option value="All">All Experience Levels</option>
            <option value="Entry">Entry Level</option>
            <option value="Mid">Mid Level</option>
            <option value="Senior">Senior Level</option>
          </select>

          <select
            aria-label="Salary Filter"
            className="p-2 border border-gray-700 bg-gray-800 text-white rounded w-full md:w-auto"
            value={filters.salary}
            onChange={(e) => setFilters({ ...filters, salary: e.target.value })}
          >
            <option value="All">All Salaries</option>
            <option value="<50k">Below 50k</option>
            <option value="50k-100k">50k-100k</option>
            <option value=">100k">Above 100k</option>
          </select>

          <select
            aria-label="Work Type Filter"
            className="p-2 border border-gray-700 bg-gray-800 text-white rounded w-full md:w-auto"
            value={filters.location}
            onChange={(e) =>
              setFilters({ ...filters, location: e.target.value })
            }
          >
            <option value="All">All Work Type</option>
            <option value="Remote">Remote</option>
            <option value="On-Site">On-Site</option>
          </select>

          <select
            aria-label="Date Filter"
            className="p-2 border border-gray-700 bg-gray-800 text-white rounded w-full md:w-auto"
            value={filters.datePosted}
            onChange={(e) =>
              setFilters({ ...filters, datePosted: e.target.value })
            }
          >
            <option value="All">All Dates</option>
            <option value="7days">Past 7 Days</option>
            <option value="14days">Past 14 Days</option>
            <option value="30days">Past 30 Days</option>
          </select>

          <div className="px-4 py-2 text-white text-sm w-full md:w-auto">
            {totalJobs} job{totalJobs !== 1 && "s"} found
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div
          ref={jobListRef}
          className="w-full md:w-1/3 p-4 overflow-y-auto custom-scrollbar"
        >
          {loading ? (
            <div className="text-center text-white">Loading jobs…</div>
          ) : jobs.length === 0 ? (
            <div className="text-white text-center mt-4">
              No jobs available. Try different search terms or filters.
            </div>
          ) : (
            <ul>
              {jobs.map((job) => (
                <li
                  key={job.id}
                  data-testid="job-item"
                  className={`p-4 mb-2 rounded-lg cursor-pointer transition-colors ${
                    selectedJob?.id === job.id
                      ? "bg-[#D7B574]"
                      : "bg-white/20 text-[#FFF9EA]"
                  }`}
                  onClick={() => handleJobClick(job)}
                >
                  <div className="flex items-center mb-2">
                    {job.company?.logo_url && (
                      <img
                        src={job.company.logo_url}
                        alt={job.company.name}
                        className="w-8 h-8 rounded-full mr-2"
                      />
                    )}
                    <span className="text-sm">{job.company?.name}</span>
                  </div>
                  <h3 className="font-bold">{job.title}</h3>
                  <p className="text-sm">
                    Posted: {new Date(job.date_posted).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {/* Pagination */}
          {!loading && jobs.length > 0 && totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 text-black font-semibold pb-2">
              <button onClick={prevPage} disabled={currentPage === 1}>
                Previous
              </button>
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <button onClick={nextPage} disabled={currentPage === totalPages}>
                Next
              </button>
            </div>
          )}
        </div>

        {/* Job Details */}
        {/* Desktop */}
        <div className="hidden md:block w-2/3 mt-4 overflow-y-auto min-h-0 rounded-lg">
          {selectedJob ? (
            <JobDetailView job={selectedJob} />
          ) : (
            <p className="text-center text-gray-800">
              Select a job to see details
            </p>
          )}
        </div>

        {/* Mobile Popup */}
        {isMobileDetailOpen && (
          <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto p-16">
            {selectedJob && (
              <JobDetailView
                job={selectedJob}
                closeMobileDetail={closeMobileDetail}
              />
            )}
          </div>
        )}
      </div>
      <div className="hidden md:block">
        <Chatbot />
      </div>
    </div>
  );
};

export default Jobs;
