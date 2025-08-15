import React, { useState, useEffect } from "react";
import supabase from "../lib/supabaseClient";
import { JobApplication } from "../types/jobs";

interface EditApplicationModalProps {
  show: boolean;
  onClose: () => void;
  application: JobApplication;
  onUpdate: (updatedApplication: JobApplication) => void;
}

interface ApplicationPayload {
  company: string;
  position: string;
  jobId: string;
  status: string;
  deadline: string;
  userId: string;
  cycleId?: number;
  sender_name: string;
  sender_email: string;
}

const incrementCycleField = async (
  cycleId: number,
  field: string,
  increment: number,
) => {
  const { data: cycleData, error: fetchError } = await supabase
    .from("cycles")
    .select(field)
    .eq("id", cycleId)
    .single();

  if (fetchError || !cycleData) {
    console.error("Error fetching cycle field:", fetchError);
    return;
  }

  const currentValue = cycleData[field as keyof typeof cycleData] || 0;
  const newValue = Number(currentValue) + increment;

  const { error: updateError } = await supabase
    .from("cycles")
    .update({ [field]: newValue })
    .eq("id", cycleId);
  if (updateError) {
    console.error("Error updating cycle field:", updateError);
  }
};

const updateCycleCounts = async (
  userId: string,
  cycleId: number | undefined,
  existingStatus: string,
  newStatus: string,
) => {
  if (!cycleId) return;

  if (existingStatus === newStatus) {
    return;
  }

  const statusCountMap: Record<string, string> = {
    Applied: "total_application_count",
    Interview: "total_interview_count",
    Offer: "total_offer_count",
    Rejection: "total_rejection_count",
    OA: "total_oa_count",
    Other: "total_other_count",
  };

  const fieldToUpdate = statusCountMap[newStatus];
  if (!fieldToUpdate) return;

  const prevField = statusCountMap[existingStatus];
  if (prevField) {
    await incrementCycleField(cycleId, prevField, -1);
  }
  await incrementCycleField(cycleId, fieldToUpdate, 1);
};

const EditApplicationModal: React.FC<EditApplicationModalProps> = ({
  show,
  onClose,
  application,
  onUpdate,
}) => {
  const [company, setCompany] = useState(application.company_name);
  const [position, setPosition] = useState(application.job_name);
  const [jobId, setJobId] = useState(application.job_id);
  const [status, setStatus] = useState(application.application_status);
  const [deadline, setDeadline] = useState(
    application.deadline ? application.deadline.split("T")[0] : "",
  );
  const [senderName, setSenderName] = useState(application.sender_name || "");
  const [senderEmail, setSenderEmail] = useState(
    application.sender_email || "",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setCompany(application.company_name);
    setPosition(application.job_name);
    setJobId(application.job_id);
    setStatus(application.application_status);
    setDeadline(application.deadline ? application.deadline.split("T")[0] : "");
    setSenderName(application.sender_name);
    setSenderEmail(application.sender_email);
  }, [application]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const updatedAt = new Date().toISOString();

    const payload: ApplicationPayload = {
      company,
      position,
      jobId,
      status,
      deadline,
      userId: application.user_id,
      cycleId: application.cycle ? Number(application.cycle) : undefined,
      sender_name: senderName,
      sender_email: senderEmail,
    };

    const { data, error: updateError } = await supabase
      .from("applications")
      .update({
        company_name: payload.company,
        job_name: payload.position,
        job_id: payload.jobId || null,
        application_status: payload.status,
        deadline: payload.deadline || null,
        sender_name: payload.sender_name,
        sender_email: payload.sender_email,
        updated_at: updatedAt,
      })
      .eq("id", application.id)
      .select()
      .single();

    if (updateError) {
      setError(updateError.message);
    } else if (data) {
      await updateCycleCounts(
        application.user_id,
        application.cycle ? Number(application.cycle) : undefined,
        application.application_status,
        payload.status,
      );
      onUpdate(data);
      onClose();
    }

    setLoading(false);
  };

  const handleOverlayClick = (
    e: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!show) return null;

  return (
    <div
      data-testid="edit-app-modal"
      className="fixed inset-0 flex items-center justify-center z-50 bg-[rgba(0,0,0,0.5)]"
      onClick={handleOverlayClick}
    >
      <div
        className="bg-white rounded-lg shadow-lg w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold mb-4">Edit Application</h2>
        {error && <div className="mb-4 text-red-500">{error}</div>}
        <form onSubmit={handleUpdate}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Company</label>
            <input
              type="text"
              className="w-full border rounded px-3 py-2"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Position</label>
            <input
              type="text"
              className="w-full border rounded px-3 py-2"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Job ID</label>
            <input
              type="text"
              className="w-full border rounded px-3 py-2"
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Status</label>
            <select
              className="w-full border rounded px-3 py-2"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="Applied">Applied</option>
              <option value="OA">OA</option>
              <option value="Interview">Interview</option>
              <option value="Offer">Offer</option>
              <option value="Rejection">Rejection</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Deadline</label>
            <input
              type="date"
              className="w-full border rounded px-3 py-2"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">
              Recruiter Name
            </label>
            <input
              type="text"
              className="w-full border rounded px-3 py-2"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">
              Recruiter Email
            </label>
            <input
              type="email"
              className="w-full border rounded px-3 py-2"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400 transition-colors duration-200"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-gray-900 text-white rounded hover:bg-gray-700 transition-colors duration-200"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditApplicationModal;
