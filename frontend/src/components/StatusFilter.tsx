import { ApplicationStats } from "../types/jobs";
import React from "react";

interface StatusFilterProps {
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  statusCounts: ApplicationStats;
}

const StatusFilter: React.FC<StatusFilterProps> = ({
  statusFilter,
  setStatusFilter,
  statusCounts,
}) => {
  return (
    <div className="bg-white shadow overflow-hidden sm:rounded-lg mb-8">
      <div className="px-4 py-5 sm:p-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-7">
          {[
            "All",
            "Applied",
            "OA",
            "Interview",
            "Rejection",
            "Offer",
            "Other",
          ].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-3 rounded-lg text-center transition-colors ${
                statusFilter === status
                  ? "bg-gray-800 text-white"
                  : "bg-gray-100 text-gray-800 hover:bg-gray-200"
              }`}
              data-cy={`status-select-${status}`}
            >
              <div className="text-lg font-semibold">
                {statusCounts[
                  status.toLocaleLowerCase() as keyof ApplicationStats
                ] || 0}
              </div>
              <div className="text-sm">{status}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StatusFilter;
