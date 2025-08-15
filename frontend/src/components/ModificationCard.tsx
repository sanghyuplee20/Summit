import React from "react";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Application, TempApplication } from "../pages/Updates";

interface ModificationCardProps {
  app: TempApplication;
  originalApp?: Application;
  onOverwrite: (app: TempApplication) => void;
  onMakeChanges: (
    app: TempApplication,
    sheetType: "incomplete" | "notSame",
  ) => void;
  onDelete: (app: TempApplication) => void;
  loading: boolean;
}

const ModificationCard: React.FC<ModificationCardProps> = ({
  app,
  originalApp,
  onOverwrite,
  onMakeChanges,
  onDelete,
  loading,
}) => {
  return (
    <div className="relative bg-white rounded-xl shadow-md p-6 mb-6 transition transform hover:scale-105">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <div className="absolute top-2 right-2 text-red  px-2 py-1 cursor-pointer">
            ❌
          </div>
        </AlertDialogTrigger>
        <AlertDialogContent className="bg-white p-6 rounded-lg shadow-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This application will be removed. Is that ok with you?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => onDelete(app)}
              className="bg-red-500 text-white rounded-md px-4 py-2 hover:bg-red-600"
            >
              Yes, delete it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <h2 className="text-2xl font-semibold mb-2">
        {app.job_name || "Untitled Job"}
      </h2>
      <p className="mb-1">
        <span className="font-medium">Company:</span>{" "}
        {app.company_name || (
          <span className="italic text-red-500">Missing</span>
        )}
      </p>
      <p className="mb-1">
        <span className="font-medium">Job ID:</span> {app.job_id || "N/A"}{" "}
      </p>
      <p className="mb-1">
        <span className="font-medium">Status:</span> {app.application_status}
      </p>
      <p className="mb-1">
        <span className="font-medium">Deadline:</span> {app.deadline || "N/A"}
      </p>
      <p className="mb-1">
        <span className="font-medium">Sender:</span>{" "}
        {app.sender_name || app.sender_email
          ? `${app.sender_name || "N/A"} (${app.sender_email || "N/A"})`
          : "N/A"}
      </p>
      <p className="mb-1">
        <span className="font-medium">Additional Info:</span>{" "}
        {app.additional_info || "None"}
      </p>

      {app.origin_id ? (
        <div className="mt-4 flex gap-4">
          <button
            disabled={loading}
            className={`px-5 py-2 bg-gray-900 text-white rounded-md transition ${
              loading ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-700"
            }`}
            onClick={() => onOverwrite(app)}
            data-cy="overwrite-button"
          >
            {loading ? "Processing..." : "Overwrite"}
          </button>
          <button
            disabled={loading}
            className={`px-5 py-2 bg-red-500 text-white rounded-md transition ${
              loading ? "opacity-50 cursor-not-allowed" : "hover:bg-red-600"
            }`}
            onClick={() => onMakeChanges(app, "notSame")}
            data-cy="make-change-button"
          >
            Make Changes
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <button
            disabled={loading}
            className={`px-5 py-2 bg-gray-900 text-white rounded-md transition ${
              loading ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-700"
            }`}
            onClick={() => onMakeChanges(app, "incomplete")}
            data-cy="make-change-button"
          >
            Make Changes
          </button>
        </div>
      )}

      {app.origin_id && originalApp && (
        <div className="mt-6">
          <h3 className="text-xl font-semibold mb-3">Comparison</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-gray-300 rounded-lg p-4">
              <h4 className="font-medium mb-2">Original Application</h4>
              <p className="text-sm">
                <span className="font-medium">Job Name:</span>{" "}
                {originalApp.job_name}
              </p>
              <p className="text-sm">
                <span className="font-medium">Company:</span>{" "}
                {originalApp.company_name}
              </p>
              <p className="text-sm">
                <span className="font-medium">Job ID:</span>{" "}
                {originalApp.job_id}
              </p>
              <p className="text-sm">
                <span className="font-medium">Status:</span>{" "}
                {originalApp.application_status}
              </p>
              <p className="text-sm">
                <span className="font-medium">Deadline:</span>{" "}
                {originalApp.deadline || "N/A"}
              </p>
              <p className="text-sm">
                <span className="font-medium">Additional Info:</span>{" "}
                {originalApp.additional_info || "None"}
              </p>
            </div>
            <div className="border border-gray-300 rounded-lg p-4">
              <h4 className="font-medium mb-2">Updated Application</h4>
              <p className="text-sm">
                <span className="font-medium">Job Name:</span> {app.job_name}
              </p>
              <p className="text-sm">
                <span className="font-medium">Company:</span> {app.company_name}
              </p>
              <p className="text-sm">
                <span className="font-medium">Job ID:</span> {app.job_id}
              </p>
              <p className="text-sm">
                <span className="font-medium">Status:</span>{" "}
                {app.application_status}
              </p>
              <p className="text-sm">
                <span className="font-medium">Deadline:</span>{" "}
                {app.deadline || "N/A"}
              </p>
              <p className="text-sm">
                <span className="font-medium">Additional Info:</span>{" "}
                {app.additional_info || "None"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModificationCard;
