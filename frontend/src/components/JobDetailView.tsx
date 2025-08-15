import React from "react";
import ReactMarkdown from "react-markdown";
import { Job } from "@/types/jobs";
import { ArrowLeft } from "lucide-react";

interface JobDetailViewProps {
  job: Job;
  closeMobileDetail?: () => void;
}

const JobDetailView: React.FC<JobDetailViewProps> = ({
  job,
  closeMobileDetail,
}) => {
  return (
    <div
      className="relative bg-[#FFF9EA] rounded-lg p-6"
      data-testid="job-details"
    >
      {/* Close/Back Button */}
      {closeMobileDetail && (
        <button
          onClick={closeMobileDetail}
          className="absolute top-4 left-4 text-gray-500 hover:text-gray-700 focus:outline-none"
          aria-label="Back"
          data-testid="back-button"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
      )}

      <h1 className="mt-6 md:mt-0 text-2xl font-bold text-gray-800">
        {job.title}
      </h1>

      {/* Description */}
      <div className="mt-4 text-gray-800 prose prose-sm">
        <ReactMarkdown>
          {job.description
            .replace(/\\([.*&+\\-])/g, "$1")
            .replace(/\*\*\*\*(.+?)\*\*\*\*/g, (_, p) => `**${p.trim()}**`)
            .replace(/\r\n|\r/g, "\n")
            .trim()}
        </ReactMarkdown>
      </div>

      {/* Job Info */}
      <p className="mt-4 text-sm text-gray-800">
        <strong>Job Level:</strong> {job.job_level}
      </p>

      {job.salary_min != null && job.salary_max != null && (
        <p className="mt-4 text-sm text-gray-800">
          <strong>Salary:</strong> ${job.salary_min} – ${job.salary_max}
        </p>
      )}

      <p className="mt-4 text-sm text-gray-800">
        <strong>Location:</strong> {job.location}
      </p>

      <p className="mt-4 text-sm text-gray-800">
        <strong>Posted on:</strong>{" "}
        {new Date(job.date_posted).toLocaleDateString()}
      </p>

      {/* Job URL */}
      <a
        href={job.job_url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-block text-blue-500 hover:underline"
      >
        View Job Posting
      </a>

      {/* Company Info */}
      {job.company && (
        <div className="mt-6 p-6 bg-white/70 backdrop-blur-md rounded-2xl shadow-xl text-[#3F2A0A]">
          <div className="flex items-center mb-4">
            {job.company.logo_url && (
              <img
                src={job.company.logo_url}
                alt={job.company.name}
                className="w-12 h-12 rounded-full mr-3"
              />
            )}
            <div>
              <h2 className="text-xl font-bold text-gray-800">
                {job.company.website ? (
                  <a
                    href={job.company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:underline"
                  >
                    {job.company.name}
                  </a>
                ) : (
                  <span className="text-sm text-gray-700">
                    {job.company.name}
                  </span>
                )}
              </h2>
              <p className="text-gray-700">
                {job.company.num_emp_lower || 0} –{" "}
                {job.company.num_emp_upper || 0} employees
              </p>
            </div>
          </div>

          <p className="text-gray-700 mb-2">
            {job.company.description || "No company description available."}
          </p>

          {job.company.address && (
            <p className="text-gray-700">
              <strong>Address:</strong> {job.company.address}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default JobDetailView;
