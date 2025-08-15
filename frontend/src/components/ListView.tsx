import React, { useState, useEffect } from "react";
import { JobApplication } from "../types/jobs";
import ApplicationDetailsDialog from "./ApplicationDetailsDialog";
import DeleteApplicationModal from "./DeleteApplicationModal";
import supabase from "../lib/supabaseClient";
import { ArrowUpDown, Eye, Trash2 } from "lucide-react";

interface ListViewProps {
  applications: JobApplication[];
  statusColors: Record<string, string>;
  onDelete?: (id: number) => void;
  onEditApplication?: (application: JobApplication) => void;
  requestSort: (key: keyof JobApplication) => void;
  sortConfig: {
    key: keyof JobApplication | null;
    direction: "ascending" | "descending";
  };
}

const ListView: React.FC<ListViewProps> = ({
  applications,
  statusColors,
  onDelete,
  onEditApplication,
  requestSort,
  sortConfig,
}) => {
  const [applicationsList, setApplicationsList] =
    useState<JobApplication[]>(applications);
  const [selectedApplication, setSelectedApplication] =
    useState<JobApplication | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<number | null>(null);

  useEffect(() => {
    setApplicationsList(applications);
  }, [applications]);

  const handleDeleteApplication = (id: number) => {
    if (onDelete) {
      onDelete(id);
    }
    setIsDeleteModalOpen(false);
    setSelectedApplication(null);
  };

  const getSortIndicator = (columnKey: keyof JobApplication) => {
    const isActive = sortConfig && sortConfig.key === columnKey;
    const iconClass = isActive
      ? "inline-block ml-1 h-3 w-3 text-gray-700 transition-opacity" // Active column icon (same size)
      : "inline-block ml-1 h-3 w-3 text-gray-400 opacity-50 group-hover:opacity-100 transition-opacity"; // Inactive column icon

    if (isActive && sortConfig.direction === "descending") {
      return <ArrowUpDown className={`${iconClass} transform rotate-180`} />;
    }
    return <ArrowUpDown className={iconClass} />;
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return "-";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        timeZone: "UTC",
      });
    } catch {
      return "Invalid Date";
    }
  };

  const formatUpdatedAt = (dateString: string | null | undefined) => {
    if (!dateString) return "-";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        timeZone: "UTC",
      });
    } catch {
      return "Invalid Date";
    }
  };

  const incrementCycleField = async (
    cycleId: number,
    field: string,
    increment: number,
  ) => {
    try {
      await supabase.rpc("increment_cycle_count", {
        p_cycle_id: cycleId,
        p_field: field,
        p_increment: increment,
      });
    } catch (error) {
      console.error("Error incrementing cycle field:", error);
    }
  };

  const updateCycleCounts = async (
    cycleId: number | undefined,
    existingStatus: string,
    newStatus: string,
  ) => {
    if (!cycleId) return;

    if (existingStatus === newStatus) {
      return; // No change in status, no need to update counts
    }

    const statusCountMap: Record<string, string> = {
      Applied: "total_application_count",
      Interview: "total_interview_count",
      Offer: "total_offer_count",
      Rejection: "total_rejection_count",
      OA: "total_oa_count",
      Other: "total_other_count",
    };

    // Decrement previous status count
    const prevField = statusCountMap[existingStatus];
    if (prevField) {
      await incrementCycleField(cycleId, prevField, -1);
    }

    // Increment new status count
    const fieldToUpdate = statusCountMap[newStatus];
    if (fieldToUpdate) {
      await incrementCycleField(cycleId, fieldToUpdate, 1);
    }
  };

  const handleStatusChange = async (
    applicationId: number,
    newStatus: string,
  ) => {
    setUpdatingStatus(applicationId);

    try {
      const application = applicationsList.find(
        (app) => app.id === applicationId,
      );
      if (!application) return;

      const currentStatus = application.application_status;
      const updatedAt = new Date().toISOString();

      const { data, error } = await supabase
        .from("applications")
        .update({
          application_status: newStatus,
          updated_at: updatedAt,
        })
        .eq("id", applicationId)
        .select()
        .single();

      if (error) {
        console.error("Error updating application status:", error);
        return;
      }

      if (data) {
        // Update cycle counts
        const cycleId = application.cycle
          ? Number(application.cycle)
          : undefined;
        await updateCycleCounts(cycleId, currentStatus, newStatus);

        // Update local state
        setApplicationsList(
          applicationsList.map((app) =>
            app.id === applicationId
              ? { ...app, application_status: newStatus, updated_at: updatedAt }
              : app,
          ),
        );

        // Notify parent component
        if (onEditApplication) {
          onEditApplication(data);
        }
      }
    } catch (err) {
      console.error("Error in status update:", err);
    } finally {
      setUpdatingStatus(null);
    }
  };

  return (
    <div className="flex flex-col" data-testid="list-view">
      <div className="-my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
        <div className="py-2 align-middle inline-block min-w-full sm:px-6 lg:px-8">
          <div className="shadow overflow-hidden border-b border-gray-200 sm:rounded-lg">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 whitespace-nowrap"
                    onClick={() => requestSort("company_name")}
                  >
                    <div className="flex items-center">
                      <span>Company</span>
                      {getSortIndicator("company_name")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 whitespace-nowrap"
                    onClick={() => requestSort("job_name")}
                  >
                    <div className="flex items-center">
                      <span>Position</span>
                      {getSortIndicator("job_name")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 w-32 whitespace-nowrap"
                    onClick={() => requestSort("job_id")}
                  >
                    <div className="flex items-center">
                      <span>Job ID</span>
                      {getSortIndicator("job_id")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 whitespace-nowrap"
                    onClick={() => requestSort("application_status")}
                  >
                    <div className="flex items-center">
                      <span>Status</span>
                      {getSortIndicator("application_status")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 whitespace-nowrap"
                    onClick={() => requestSort("deadline")}
                  >
                    <div className="flex items-center">
                      <span>Deadline</span>
                      {getSortIndicator("deadline")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="group px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 whitespace-nowrap"
                    onClick={() => requestSort("updated_at")}
                  >
                    <div className="flex items-center">
                      <span>Last Updated</span>
                      {getSortIndicator("updated_at")}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="relative px-6 py-3 whitespace-nowrap"
                  >
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {applicationsList.map((application, index) => (
                  <tr
                    key={application.id}
                    data-testid={`app-${application.id}`}
                    className="hover:bg-gray-50 group"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div
                        className="text-sm font-medium text-gray-900 w-45 truncate"
                        title={application.company_name}
                      >
                        {application.company_name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div
                        className="text-sm text-gray-900 w-60 truncate"
                        title={application.job_name}
                      >
                        {application.job_name}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div
                        className="text-sm text-gray-500 max-w-[60px] truncate overflow-hidden whitespace-nowrap"
                        title={application.job_id}
                      >
                        {application.job_id || "-"}
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center relative">
                        <div className="relative inline-block w-full">
                          <select
                            value={application.application_status}
                            onChange={(e) =>
                              handleStatusChange(application.id, e.target.value)
                            }
                            className={`w-full px-3 py-1 pr-6 text-xs leading-5 font-semibold rounded-full 
                              ${statusColors[application.application_status] || "bg-gray-100 text-gray-800"}
                              shadow-sm border-0 cursor-pointer hover:brightness-90 hover:shadow-md transition-all duration-150
                              appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-500`}
                            disabled={updatingStatus === application.id}
                            data-cy={`status-dropdown-${index}`}
                            style={{ minWidth: "90px" }}
                            title="Click to change status"
                          >
                            <option value="Applied">Applied</option>
                            <option value="OA">OA</option>
                            <option value="Interview">Interview</option>
                            <option value="Offer">Offer</option>
                            <option value="Rejection">Rejection</option>
                            <option value="Other">Other</option>
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center mr-1">
                            <svg
                              className="h-3 w-3 opacity-70"
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                        </div>
                        {updatingStatus === application.id && (
                          <svg
                            className="animate-spin ml-2 h-4 w-4 text-indigo-600"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {application.deadline ? (
                        <span className="text-red-600">
                          {formatDate(application.deadline)}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatUpdatedAt(application.updated_at)}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex justify-end space-x-3 items-center">
                        <ApplicationDetailsDialog
                          application={application}
                          trigger={
                            <button
                              className="text-gray-500 hover:text-indigo-600"
                              data-testid={`view-button-${index}`}
                              title="View Details"
                            >
                              <Eye className="w-5 h-5" />
                            </button>
                          }
                          onEditApplication={onEditApplication}
                        />
                        <button
                          onClick={() => {
                            setSelectedApplication(application);
                            setIsDeleteModalOpen(true);
                          }}
                          className="text-gray-500 hover:text-red-600"
                          data-testid={`delete-button-${index}`}
                          title="Delete Application"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedApplication && (
        <DeleteApplicationModal
          application={selectedApplication}
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onDelete={handleDeleteApplication}
        />
      )}
    </div>
  );
};

export default ListView;
