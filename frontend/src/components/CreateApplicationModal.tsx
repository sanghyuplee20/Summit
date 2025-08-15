import React, { useState } from "react";
import supabase from "../lib/supabaseClient";
import { JobApplication } from "../types/jobs";

interface CreateApplicationModalProps {
  show: boolean;
  onClose: () => void;
  onCreateApplication: (newApplication: JobApplication) => void;
  userId: string;
  cycleId?: number;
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
  existingApp: {
    application_status: string;
    deadline?: string | null;
  } | null,
  newValues: { deadline?: string; status: string },
) => {
  if (!cycleId) return;

  const statusCountMap: Record<string, string> = {
    Applied: "total_application_count",
    Interview: "total_interview_count",
    Offer: "total_offer_count",
    Rejection: "total_rejection_count",
    OA: "total_oa_count",
    Other: "total_other_count",
  };

  const fieldToUpdate = statusCountMap[newValues.status];
  if (!fieldToUpdate) return;

  if (existingApp && existingApp.application_status !== newValues.status) {
    const prevField = statusCountMap[existingApp.application_status];
    if (prevField) {
      await incrementCycleField(cycleId, prevField, -1);
    }
  }
  await incrementCycleField(cycleId, fieldToUpdate, 1);
};

const upsertApplication = async (payload: ApplicationPayload) => {
  const {
    company,
    position,
    jobId,
    status,
    deadline,
    userId,
    cycleId,
    sender_name,
    sender_email,
  } = payload;
  const currentTime = new Date().toISOString();

  const { data: existingApps, error: selectError } = await supabase
    .from("applications")
    .select("*")
    .eq("user_id", userId)
    .eq("company_name", company)
    //.eq("job_id", jobId)
    .eq("job_name", position);

  if (selectError) {
    console.error("Error checking for existing application:", selectError);
    return { error: selectError };
  }

  if (existingApps && existingApps.length > 0) {
    const existingApp = existingApps[0];
    if (
      existingApp.deadline === deadline &&
      existingApp.application_status === status
    ) {
      return { message: "An application with these details already exists." };
    } else {
      const confirmUpdate = window.confirm(
        "An application with similar Company, Job ID, and Position exists but with a different deadline or status. Would you like to update it with the new details?",
      );
      if (confirmUpdate) {
        const { data: updatedData, error: updateError } = await supabase
          .from("applications")
          .update({
            job_id: jobId || null,
            deadline: deadline || null,
            application_status: status,
            updated_at: currentTime,
            sender_name: sender_name,
            sender_email: sender_email,
          })
          .select()
          .single();

        if (updateError) {
          console.error("Error updating application:", updateError);
          return { error: updateError };
        }
        await updateCycleCounts(userId, cycleId, existingApp, {
          deadline,
          status,
        });
        return updatedData;
      } else {
        return { message: "Application update canceled by user." };
      }
    }
  } else {
    const { data, error: insertError } = await supabase
      .from("applications")
      .insert([
        {
          company_name: company,
          job_name: position,
          job_id: jobId || null,
          application_status: status,
          deadline: deadline || null,
          created_at: currentTime,
          updated_at: currentTime,
          user_id: userId,
          cycle: cycleId,
          sender_name: sender_name,
          sender_email: sender_email,
        },
      ])
      .select()
      .single();

    if (insertError) {
      console.error("Error creating application:", insertError);
      return { error: insertError };
    }
    await updateCycleCounts(userId, cycleId, null, { status });
    return data;
  }
};

const CreateApplicationModal: React.FC<CreateApplicationModalProps> = ({
  show,
  onClose,
  onCreateApplication,
  userId,
  cycleId,
}) => {
  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");
  const [jobId, setJobId] = useState("");
  const [status, setStatus] = useState("Applied");
  const [deadline, setDeadline] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!company || !position) {
      setError("Please fill in Company and Position.");
      return;
    }

    setLoading(true);

    const payload: ApplicationPayload = {
      company,
      position,
      jobId,
      status,
      deadline,
      userId,
      cycleId,
      sender_name: senderName,
      sender_email: senderEmail,
    };

    const result = await upsertApplication(payload);

    if (!result) {
      setError("Something went wrong. Please try again.");
    } else if (result.error) {
      setError(result.error.message || "An error occurred.");
    } else {
      if (result.message) {
        alert(result.message);
      } else {
        onCreateApplication(result);
      }
      // Always reset fields and close the modal
      setCompany("");
      setPosition("");
      setJobId("");
      setStatus("Applied");
      setDeadline("");
      setSenderName("");
      setSenderEmail("");
      onClose();
    }

    setLoading(false);
  };

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 bg-[rgba(0,0,0,0.5)]"
      data-testid="create-app-modal"
    >
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6">
        <h2 className="text-xl font-bold mb-4">Create New Application</h2>
        {error && <div className="mb-4 text-red-500">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Company *
            </label>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              placeholder="Company Name"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Position *
            </label>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              placeholder="Position"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Job ID
            </label>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              placeholder="Job ID"
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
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
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Deadline
            </label>
            <input
              type="date"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Recruiter Name
            </label>
            <input
              type="text"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              placeholder="Sender Name"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Recruiter Email
            </label>
            <input
              type="email"
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700"
              placeholder="Sender Email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              className="mr-4 px-4 py-2 bg-gray-300 rounded hover:bg-gray-400 transition-colors duration-200"
              onClick={() => {
                onClose();
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-gray-900 text-white rounded hover:bg-gray-700 transition-colors duration-200"
            >
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateApplicationModal;
