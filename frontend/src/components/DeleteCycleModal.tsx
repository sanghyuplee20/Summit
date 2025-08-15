import React, { useState } from "react";
import supabase from "../lib/supabaseClient";

interface Props {
  show: boolean;
  onClose: () => void;
  cycleId: string;
  cycleName: string;
  onDelete: (cycleId: string) => void;
}

const DeleteCycleModal: React.FC<Props> = ({
  show,
  onClose,
  cycleId,
  cycleName,
  onDelete,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  const handleDelete = async () => {
    setLoading(true);
    setError("");

    try {
      const { data: applications, error: appError } = await supabase
        .from("applications")
        .select("id")
        .eq("cycle", cycleId);

      if (appError) {
        throw new Error("Failed to check for applications in this cycle");
      }

      if (applications && applications.length > 0) {
        const { error: updateError } = await supabase
          .from("applications")
          .delete()
          .eq("cycle", cycleId);

        if (updateError) {
          throw new Error("Failed to delete applications");
        }
      }

      const { error: deleteError } = await supabase
        .from("cycles")
        .delete()
        .eq("id", cycleId);

      if (deleteError) {
        throw new Error("Failed to delete cycle");
      }

      onDelete(cycleId);
      onClose();
    } catch (err) {
      console.error("Error deleting cycle:", err);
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
      data-cy="delete-cycle-modal"
      className="fixed inset-0 bg-[rgba(0,0,0,0.5)] flex items-center justify-center z-50"
    >
      <div className="bg-white rounded-lg p-6 w-96 shadow-xl">
        <h2 className="text-xl font-bold mb-4 text-gray-800">Delete Cycle</h2>

        <div className="bg-amber-50 text-amber-700 p-4 mb-4 rounded-md border border-amber-200">
          <p className="font-medium">
            Are you sure you want to delete "{cycleName}"?
          </p>
          <p className="mt-2 text-sm">
            This will remove the cycle and delete all applications associated
            with it. This action cannot be undone.
          </p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-3 mb-4 rounded-md border border-red-200">
            {error}
          </div>
        )}

        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={onClose}
            className="bg-gray-200 px-4 py-2 rounded-md hover:bg-gray-300 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            className={`px-4 py-2 rounded-md text-white ${
              loading
                ? "bg-red-400"
                : "bg-red-600 hover:bg-red-700 transition-colors"
            } focus:outline-none focus:ring-2 focus:ring-red-500`}
            disabled={loading}
            data-cy="confirm-delete-cycle-button"
          >
            {loading ? "Deleting..." : "Delete Cycle"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteCycleModal;
