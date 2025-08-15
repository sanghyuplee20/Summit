import React, { useState } from "react";
import supabase from "../lib/supabaseClient";

interface Props {
  show: boolean;
  onClose: () => void;
  userId: string;
  onCreateCycle: (cycle: {
    label: string;
    value: string;
    startDate: string;
    endDate: string;
    total_application_count: number;
    total_oa_count: number;
    total_interview_count: number;
    total_offer_count: number;
    total_rejection_count: number;
    total_other_count: number;
  }) => void;
}

const DEFAULT_CYCLES = {
  Fall: { start: "09-01", end: "12-15", name: "Fall" },
  Spring: { start: "01-10", end: "03-28", name: "Spring" },
  Summer: { start: "06-01", end: "08-15", name: "Summer" },
};

const CreateCycleModal: React.FC<Props> = ({
  show,
  onClose,
  userId,
  onCreateCycle,
}) => {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  // Function to check for overlapping cycles
  const checkOverlap = async (): Promise<boolean> => {
    const { data, error } = await supabase
      .from("cycles")
      .select("start_date, end_date")
      .eq("user_id", userId);

    if (error) {
      console.error("Error fetching existing cycles:", error);
      return false;
    }

    if (data) {
      for (const cycle of data) {
        const existingStart = new Date(cycle.start_date);
        const existingEnd = new Date(cycle.end_date);
        const newStart = new Date(startDate);
        const newEnd = new Date(endDate);

        // Check for overlap
        if (
          (newStart <= existingEnd && newEnd >= existingStart) ||
          (newStart >= existingStart && newStart <= existingEnd) ||
          (newEnd >= existingStart && newEnd <= existingEnd)
        ) {
          setError("Cycle dates overlap with an existing cycle.");
          return true;
        }
      }
    }

    setError("");
    return false;
  };

  const computeApplicationCounts = async () => {
    const { data, error } = await supabase
      .from("applications")
      .select("application_status")
      .eq("user_id", userId)
      .gte("created_at", startDate)
      .lte("created_at", endDate);

    if (error) {
      console.error("Error fetching applications:", error);
      setError("Failed to compute application counts.");
      return {
        applicationCount: 0,
        oaCount: 0,
        interviewCount: 0,
        offerCount: 0,
        rejectionCount: 0,
        otherCount: 0,
      };
    }

    let applicationCount = 0;
    let oaCount = 0;
    let interviewCount = 0;
    let offerCount = 0;
    let rejectionCount = 0;
    let otherCount = 0;

    data.forEach((application) => {
      if (application.application_status === "Applied") {
        applicationCount++;
      } else if (application.application_status === "OA") {
        oaCount++;
      } else if (application.application_status === "Interview") {
        interviewCount++;
      } else if (application.application_status === "Offer") {
        offerCount++;
      } else if (application.application_status === "Rejection") {
        rejectionCount++;
      } else {
        otherCount++;
      }
    });

    return {
      applicationCount,
      interviewCount,
      oaCount,
      offerCount,
      rejectionCount,
      otherCount,
    };
  };

  const handleCreate = async () => {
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

    // Check for overlapping cycles
    const isOverlap = await checkOverlap();
    if (isOverlap) {
      setLoading(false);
      return;
    }

    const {
      applicationCount,
      oaCount,
      interviewCount,
      offerCount,
      rejectionCount,
      otherCount,
    } = await computeApplicationCounts();

    // Insert new cycle into the "cycles" table
    const { data, error } = await supabase
      .from("cycles")
      .insert([
        {
          name,
          start_date: startDate,
          end_date: endDate,
          user_id: userId,
          total_application_count: applicationCount,
          total_oa_count: oaCount,
          total_interview_count: interviewCount,
          total_offer_count: offerCount,
          total_rejection_count: rejectionCount,
          total_other_count: otherCount,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Error creating cycle:", error);
      setError("Failed to create cycle.");
      setLoading(false);
      return;
    }

    if (data) {
      const newCycle = {
        label: data.id,
        value: data.name,
        startDate: data.start_date,
        endDate: data.end_date,
        total_application_count: data.total_application_count || 0,
        total_interview_count: data.total_interview_count || 0,
        total_offer_count: data.total_offer_count || 0,
        total_oa_count: data.total_oa_count || 0,
        total_rejection_count: data.total_rejection_count || 0,
        total_other_count: data.total_other_count || 0,
      };

      const { error: updateError } = await supabase
        .from("applications")
        .update({ cycle: data.id })
        .eq("user_id", userId)
        .gte("created_at", startDate)
        .lte("created_at", endDate);

      if (updateError) {
        console.error("Error updating applications:", updateError);
        setError("Failed to update applications with cycle ID.");
        setLoading(false);
        return;
      }

      onCreateCycle(newCycle);
      onClose();
    }

    setLoading(false);
  };

  const handleSetDefaultDates = (type: keyof typeof DEFAULT_CYCLES) => {
    const { start, end, name } = DEFAULT_CYCLES[type];
    setStartDate(`2025-${start}`);
    setEndDate(`2025-${end}T23:59:59`);
    setName(`${name} 2025`);
  };

  if (!show) return null;

  return (
    <div
      data-cy="create-cycle-modal"
      className="fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center"
    >
      <div className="bg-white rounded-lg p-6 w-96">
        <h2 className="text-xl font-bold mb-4">Create New Cycle</h2>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 text-red-700 p-2 mb-4 rounded">
            {error}
          </div>
        )}

        {/* Cycle Name */}
        <input
          data-cy="cycle-name"
          type="text"
          placeholder="Cycle Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded mb-4"
        />

        {/* Start Date */}
        <input
          data-cy="cycle-start-date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded mb-4"
        />

        {/* End Date */}
        <input
          data-cy="cycle-end-date"
          type="date"
          value={endDate.split("T")[0]}
          onChange={(e) => setEndDate(`${e.target.value}T23:59:59`)}
          className="w-full p-2 border border-gray-300 rounded mb-4"
        />

        {/* Default Cycles */}
        <div className="flex space-x-2 mb-4">
          {Object.keys(DEFAULT_CYCLES).map((type) => (
            <button
              key={type}
              onClick={() =>
                handleSetDefaultDates(type as keyof typeof DEFAULT_CYCLES)
              }
              className="bg-gray-200 px-3 py-1 rounded hover:bg-gray-300"
            >
              {type}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="bg-gray-300 px-3 py-1 rounded hover:bg-gray-400"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            className={`px-3 py-1 rounded ${
              loading
                ? "bg-blue-300"
                : "bg-blue-500 hover:bg-blue-600 text-white"
            }`}
            disabled={loading}
            data-cy="create-cycle-button"
          >
            {loading ? "Creating..." : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateCycleModal;
