import React, { useState } from "react";
import { JobApplication } from "../types/jobs";
import ApplicationDetailsDialog from "./ApplicationDetailsDialog";
import DeleteApplicationModal from "./DeleteApplicationModal";
import { Eye, Trash2 } from "lucide-react";
import logo from "../assets/logo.png";

interface ApplicationCardProps {
  application: JobApplication;
  onDelete?: (id: string) => void;
  onEditApplication?: (application: JobApplication) => void;
  onDragStart?: (e: React.DragEvent, app: JobApplication) => void;
  onDragEnd?: () => void;
  className?: string;
}

const ApplicationCard: React.FC<ApplicationCardProps> = ({
  application,
  onDelete,
  onEditApplication,
  onDragStart,
  onDragEnd,
  className = "",
}) => {
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleModalClose = () => setShowDeleteModal(false);
  const handleDelete = (id: number) => onDelete?.(id.toString());

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart?.(e, application)}
      onDragEnd={onDragEnd}
      className={`bg-white pt-4 pb-2 px-3 rounded-md shadow mb-3 hover:shadow-md transition-shadow group relative cursor-grab active:cursor-grabbing ${className}`}
    >
      <div className="flex items-center gap-3 mb-2">
        <img
          src={application.logo_url || logo}
          alt={`${application.company_name} logo`}
          className="w-9 h-9 object-contain rounded"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = logo;
          }}
        />
        <h3 className="font-medium text-gray-900 text-sm truncate">
          {application.company_name}
        </h3>
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-sm text-gray-700 truncate">{application.job_name}</p>

        {(application.application_status === "OA" ||
          application.application_status === "Interview") &&
          application.deadline && (
            <span className="text-xs text-red-600">
              Due: {new Date(application.deadline).toLocaleDateString()}
            </span>
          )}

        <div className="mt-2 flex justify-end gap-4 items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-auto">
          <ApplicationDetailsDialog
            application={application}
            trigger={
              <button className="text-gray-500 hover:text-indigo-600">
                <Eye className="w-5 h-5" />
              </button>
            }
            onEditApplication={onEditApplication}
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowDeleteModal(true);
            }}
            className="text-gray-500 hover:text-red-600"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      <DeleteApplicationModal
        application={application}
        isOpen={showDeleteModal}
        onClose={handleModalClose}
        onDelete={handleDelete}
      />
    </div>
  );
};

export default ApplicationCard;
