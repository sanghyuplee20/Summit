import React, { useState, useEffect } from "react";
import supabase from "../lib/supabaseClient";

interface Props {
  show: boolean;
  onClose: () => void;
  cycleId: string;
  cycleName: string;
  onEdit: (cycleId: string) => void;
  userId: string;
}

const EditCycleModal: React.FC<Props> = ({
  show,
  onClose,
  cycleId,
  cycleName,
  onEdit,
  userId,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [name, setName] = useState(cycleName);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // fetch current cycle details when modal opens
  useEffect(() => {
    const fetchCycleDetails = async () => {
      if (!show) return;

      try {
        const { data, error } = await supabase
          .from("cycles")
          .select("name, start_date, end_date")
          .eq("id", cycleId)
          .single();

        if (error) throw error;

        if (data) {
          setName(data.name);
          setStartDate(data.start_date.split("T")[0]);
          setEndDate(data.end_date.split("T")[0]);
        }
      } catch (err) {
        console.error("Error fetching cycle details:", err);
        setError("Failed to load cycle details");
      }
    };

    if (show) {
      fetchCycleDetails();
    }
  }, [show, cycleId]);

  // function to check for overlapping cycles
  const checkOverlap = async (): Promise<boolean> => {
    const { data, error } = await supabase
      .from("cycles")
      .select("id, start_date, end_date")
      .eq("user_id", userId)
      .neq("id", cycleId);

    if (error) {
      setError("Failed to check for overlapping cycles");
      return true;
    }

    if (data) {
      const newStart = new Date(`${startDate}T00:00:00Z`);
      const newEnd = new Date(`${endDate}T00:00:00Z`);

      for (const cycle of data) {
        const existingStart = new Date(cycle.start_date);
        const existingEnd = new Date(cycle.end_date);

        if (
          (newStart <= existingEnd && newEnd >= existingStart) ||
          (newStart >= existingStart && newStart <= existingEnd) ||
          (newEnd >= existingStart && newEnd <= existingEnd)
        ) {
          setError("Cycle dates overlap with another existing cycle.");
          return true;
        }
      }
    }

    return false;
  };

  const handleEdit = async () => {
    if (!name || !startDate || !endDate) {
      setError("Please fill in all fields.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end <= start) {
      setError("End date must be after start date.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const hasOverlap = await checkOverlap();
      if (hasOverlap) {
        setLoading(false);
        return;
      }

      // update cycle information
      const { error: updateError } = await supabase
        .from("cycles")
        .update({
          name,
          start_date: startDate,
          end_date: `${endDate}T23:59:59`,
        })
        .eq("id", cycleId);

      if (updateError) {
        throw new Error("Failed to update cycle information");
      }

      // first remove all applications from this cycle
      const { error: resetError } = await supabase
        .from("applications")
        .update({ cycle: null })
        .eq("cycle", cycleId)
        .eq("user_id", userId);

      if (resetError) {
        throw new Error("Failed to reset applications for this cycle");
      }

      // then add every application between the start and end date to the cycle
      const { error: assignError } = await supabase
        .from("applications")
        .update({ cycle: cycleId })
        .eq("user_id", userId)
        .gte("created_at", `${startDate}T00:00:00`)
        .lte("created_at", `${endDate}T23:59:59`);

      if (assignError) {
        throw new Error("Failed to assign applications to this cycle");
      }

      // update application counts
      const { data: applications, error: countError } = await supabase
        .from("applications")
        .select("application_status")
        .eq("cycle", cycleId)
        .eq("user_id", userId);

      if (countError) {
        throw new Error("Failed to count applications for this cycle");
      }

      // calculate counts
      let applicationCount = 0;
      let oaCount = 0;
      let interviewCount = 0;
      let offerCount = 0;
      let rejectionCount = 0;
      let otherCount = 0;

      applications?.forEach((app) => {
        if (app.application_status === "Applied") {
          applicationCount++;
        } else if (app.application_status === "OA") {
          oaCount++;
        } else if (app.application_status === "Interview") {
          interviewCount++;
        } else if (app.application_status === "Offer") {
          offerCount++;
        } else if (app.application_status === "Rejection") {
          rejectionCount++;
        } else {
          otherCount++;
        }
      });

      // update cycle counts
      const { error: cycleUpdateError } = await supabase
        .from("cycles")
        .update({
          total_application_count: applicationCount,
          total_oa_count: oaCount,
          total_interview_count: interviewCount,
          total_offer_count: offerCount,
          total_rejection_count: rejectionCount,
          total_other_count: otherCount,
        })
        .eq("id", cycleId);

      if (cycleUpdateError) {
        throw new Error("Failed to update cycle statistics");
      }

      // select all applications that have null cycle
      const { error: deleteError } = await supabase
        .from("applications")
        .delete()
        .is("cycle", null)
        .eq("user_id", userId);

      if (deleteError) {
        throw new Error("Failed to delete applications with null cycle");
      }

      onEdit(cycleId);
      onClose();
    } catch (err) {
      console.error("Error updating cycle:", err);
      setError(
        err instanceof Error ? err.message : "An unknown error occurred",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div
      data-cy="edit-cycle-modal"
      className="fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-50"
    >
      <div className="bg-white rounded-lg p-6 w-96 shadow-xl">
        <h2 className="text-xl font-bold mb-4 text-gray-800">Edit Cycle</h2>

        {error && (
          <div className="bg-red-100 text-red-700 p-3 mb-4 rounded-md border border-red-200">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label
            htmlFor="cycle-name"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Cycle Name
          </label>
          <input
            id="cycle-name"
            data-cy="cycle-name"
            type="text"
            placeholder="Cycle Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded"
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="cycle-start-date"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Start Date
          </label>
          <input
            id="cycle-start-date"
            data-cy="cycle-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded"
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="cycle-end-date"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            End Date
          </label>
          <input
            id="cycle-end-date"
            data-cy="cycle-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded"
          />
        </div>

        <div className="bg-blue-50 text-blue-700 p-3 mb-4 rounded-md border border-blue-200 text-sm">
          Updating the date range will reassign all applications created between
          the new start and end dates to this cycle. Applications without a
          cycle will be deleted.
        </div>

        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={onClose}
            className="bg-gray-200 px-4 py-2 rounded-md hover:bg-gray-300 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleEdit}
            className={`px-4 py-2 rounded-md text-white ${
              loading
                ? "bg-blue-400"
                : "bg-blue-600 hover:bg-blue-700 transition-colors"
            } focus:outline-none focus:ring-2 focus:ring-blue-500`}
            disabled={loading}
            data-cy="confirm-edit-cycle-button"
          >
            {loading ? "Updating..." : "Update Cycle"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditCycleModal;
