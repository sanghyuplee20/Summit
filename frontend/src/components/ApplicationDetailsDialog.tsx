import React, { useState, useEffect } from "react";
import supabase from "../lib/supabaseClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "./ui/dialog";
import { JobApplication, Company } from "../types/jobs";
import { Button } from "./ui/button";
import EditApplicationModal from "./EditApplicationModal";

interface ApplicationDetailsDialogProps {
  application: JobApplication;
  trigger?: React.ReactNode;
  onEditApplication?: (application: JobApplication) => void;
  onSuccessfulEdit?: () => void;
}

const ApplicationDetailsDialog: React.FC<ApplicationDetailsDialogProps> = ({
  application,
  trigger,
  onEditApplication,
  onSuccessfulEdit,
}) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<Company | null>(null);

  const handleEditClick = () => {
    if (onEditApplication) {
      onEditApplication(application);
      setIsDialogOpen(false);
    } else {
      setIsDialogOpen(false);
      setShowEditModal(true);
    }
  };

  const handleInternalUpdate = () => {
    setShowEditModal(false);
    if (onSuccessfulEdit) {
      onSuccessfulEdit();
    }
  };

  useEffect(() => {
    const fetchCompanyInfo = async () => {
      if (!application.company_name) return;

      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .eq("name", application.company_name);

      if (!error && data && data.length > 0) {
        setCompanyInfo(data[0]);
      } else {
        setCompanyInfo(null);
      }
    };

    fetchCompanyInfo();
  }, [application.company_name]);

  return (
    <>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          {trigger || <Button variant="outline">View Details</Button>}
        </DialogTrigger>

        <DialogContent className="sm:max-w-[425px] max-h-[80vh] flex flex-col">
          <DialogHeader className="pr-6 shrink-0">
            <DialogTitle className="text-xl flex items-center gap-2">
              {companyInfo?.logo_url && (
                <img
                  src={companyInfo.logo_url}
                  alt={`${application.company_name} logo`}
                  className="w-10 h-10 rounded object-contain"
                />
              )}
              <span
                className="truncate max-w-[300px] overflow-hidden whitespace-nowrap"
                title={application.company_name}
              >
                {application.company_name}
              </span>
            </DialogTitle>

            <DialogDescription>{application.job_name}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4 flex-1 overflow-y-auto">
            <div className="flex items-center gap-2">
              <span className="font-medium">Status:</span>
              <span>{application.application_status}</span>
            </div>
            {application.job_id && (
              <div className="flex items-center gap-2">
                <span className="font-medium">Job ID:</span>
                <span>{application.job_id}</span>
              </div>
            )}
            {application.deadline && (
              <div className="flex items-center gap-2">
                <span className="font-medium">Deadline:</span>
                <span>
                  {new Date(application.deadline).toLocaleDateString("en-US", {
                    timeZone: "UTC",
                  })}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="font-medium">Created:</span>
              <span>
                {new Date(application.created_at).toLocaleDateString("en-US", {
                  timeZone: "UTC",
                })}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-medium">Updated:</span>
              <span>
                {new Date(application.updated_at).toLocaleDateString("en-US", {
                  timeZone: "UTC",
                })}
              </span>
            </div>
            {application.sender_name || application.sender_email ? (
              <div className="border-t pt-4">
                <h3 className="font-medium mb-2">Recruiter Information</h3>
                <div className="flex items-center gap-2">
                  <span className="font-medium">Name:</span>
                  <span>{application.sender_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">Email:</span>
                  <span>{application.sender_email}</span>
                </div>
              </div>
            ) : (
              ""
            )}
            {application.additional_info && (
              <div className="border-t pt-4">
                <h3 className="font-medium mb-2">Additional Information</h3>
                <p className="text-sm text-gray-600">
                  {application.additional_info}
                </p>
              </div>
            )}

            {companyInfo && (
              <div className="border-t pt-4">
                <h3 className="font-medium mb-2">
                  About {application.company_name}
                </h3>

                <div className="flex items-center gap-2">
                  <span className="font-medium">Industry:</span>
                  <span>{companyInfo.industry || "N/A"}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-medium">Website:</span>
                  <a
                    href={companyInfo.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 underline"
                  >
                    {companyInfo.website}
                  </a>
                </div>

                {companyInfo.description && (
                  <div className="mt-2">
                    <span className="font-medium block mb-1">Description:</span>
                    <p className="text-sm text-gray-600">
                      {companyInfo.description}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 flex justify-end gap-4 shrink-0">
            <Button variant="outline" onClick={handleEditClick}>
              Edit Application
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {!onEditApplication && showEditModal && (
        <EditApplicationModal
          show={showEditModal}
          onClose={() => setShowEditModal(false)}
          application={application}
          onUpdate={handleInternalUpdate}
        />
      )}
    </>
  );
};

export default ApplicationDetailsDialog;
