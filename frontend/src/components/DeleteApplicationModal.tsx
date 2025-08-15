import React, { useState } from "react";
import supabase from "../lib/supabaseClient";
import { JobApplication } from "../types/jobs";

interface DeleteApplicationModalProps {
  application: JobApplication;
  isOpen: boolean;
  onClose: () => void;
  onDelete: (id: number) => void;
}

const DeleteApplicationModal: React.FC<DeleteApplicationModalProps> = ({
  application,
  isOpen,
  onClose,
  onDelete,
}) => {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);

    const { error: deleteError } = await supabase
      .from("applications")
      .delete()
      .eq("id", application.id);

    if (deleteError) {
      console.error("Error deleting application:", deleteError);
      setLoading(false);
      return;
    }

    const { data: cycleData, error: selectError } = await supabase
      .from("cycles")
      .select("*")
      .eq("id", application.cycle)
      .single();

    if (selectError) {
      console.error("Error fetching cycle record:", selectError);
      setLoading(false);
      return;
    }

    const updateObj: {
      total_application_count: number;
      total_interview_count?: number;
      total_offer_count?: number;
      total_rejection_count?: number;
      total_oa_count?: number;
      total_other_count?: number;
    } = {
      total_application_count: cycleData.total_application_count - 1,
    };

    switch (application.application_status) {
      case "Interview":
        updateObj.total_interview_count = cycleData.total_interview_count - 1;
        break;
      case "Offer":
        updateObj.total_offer_count = cycleData.total_offer_count - 1;
        break;
      case "Rejection":
        updateObj.total_rejection_count = cycleData.total_rejection_count - 1;
        break;
      case "OA":
        updateObj.total_oa_count = cycleData.total_oa_count - 1;
        break;
      case "Other":
        updateObj.total_other_count = cycleData.total_other_count - 1;
        break;
      default:
        break;
    }

    const { error: updateError } = await supabase
      .from("cycles")
      .update(updateObj)
      .eq("id", application.cycle);

    setLoading(false);

    if (updateError) {
      console.error("Error updating cycle record:", updateError);
      return;
    }

    onDelete(application.id);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[rgba(0,0,0,0.5)] z-50">
      <div className="bg-white rounded-md p-6 w-full max-w-md mx-4">
        <h2 className="text-lg font-medium text-gray-900">Confirm Deletion</h2>
        <p className="mt-2 text-gray-600">
          Are you sure you want to delete the application for{" "}
          <span className="font-semibold">{application.job_name}</span> at{" "}
          <span className="font-semibold">{application.company_name}</span>?
        </p>
        <div className="flex justify-end mt-6 space-x-4">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-300 hover:bg-gray-400 rounded"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className="px-4 py-2 bg-red-500 hover:bg-red-600 rounded text-white"
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteApplicationModal;
