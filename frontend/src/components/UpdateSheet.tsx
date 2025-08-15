import React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SheetType, TempApplication, Application } from "../pages/Updates";

interface UpdateSheetProps {
  activeRecord: TempApplication;
  originalApp?: Application;
  sheetType: SheetType;
  formData: {
    company_name: string;
    job_name: string;
  };
  setFormData: (data: { company_name: string; job_name: string }) => void;
  onConfirm: (
    record: TempApplication,
    updatedData: { company_name: string; job_name: string },
  ) => void;
  onClose: () => void;
  formError: string | null;
  loading: boolean;
}

const UpdateSheet: React.FC<UpdateSheetProps> = ({
  activeRecord,
  originalApp,
  sheetType,
  formData,
  setFormData,
  onConfirm,
  onClose,
  formError,
  loading,
}) => {
  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent side="left" className="w-full max-w-md bg-white">
        <SheetHeader>
          <SheetTitle>
            {sheetType === "incomplete"
              ? "Complete Missing Information"
              : "Edit Key Fields"}
          </SheetTitle>
          <SheetDescription>
            {sheetType === "notSame" && originalApp ? (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-gray-700">
                  Original vs Updated
                </h4>
                <div className="flex gap-2">
                  <div className="flex-1 border p-2 rounded">
                    <p className="text-xs text-gray-600">Original</p>
                    <p className="text-sm font-semibold">
                      {originalApp.company_name}
                    </p>
                    <p className="text-sm">{originalApp.job_name}</p>
                  </div>
                  <div className="flex-1 border p-2 rounded">
                    <p className="text-xs text-gray-600">Updated</p>
                    <p className="text-sm font-semibold">
                      {formData.company_name}
                    </p>
                    <p className="text-sm">{formData.job_name}</p>
                  </div>
                </div>
              </div>
            ) : (
              "Please fill in the key fields. All fields are required and cannot be empty or only spaces."
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label
              htmlFor="company_name"
              className="block text-sm font-medium text-gray-700"
            >
              Company Name
            </Label>
            <Input
              id="company_name"
              value={formData.company_name}
              onChange={(e) =>
                setFormData({ ...formData, company_name: e.target.value })
              }
              className="mt-1 block w-full"
            />
          </div>
          <div>
            <Label
              htmlFor="job_name"
              className="block text-sm font-medium text-gray-700"
            >
              Job Name
            </Label>
            <Input
              id="job_name"
              value={formData.job_name}
              onChange={(e) =>
                setFormData({ ...formData, job_name: e.target.value })
              }
              className="mt-1 block w-full"
            />
          </div>
          {formError && <p className="text-red-600 text-sm">{formError}</p>}
        </div>
        <SheetFooter>
          <button
            disabled={loading}
            className={`w-full px-4 py-2 bg-gray-900 text-white rounded-md transition ${
              loading ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-700"
            }`}
            onClick={() => {
              const updated = {
                company_name: formData.company_name.trim(),
                job_name: formData.job_name.trim(),
              };
              onConfirm(activeRecord, updated);
            }}
            data-cy="change-button"
          >
            {loading ? "Processing..." : "Confirm Changes"}
          </button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default UpdateSheet;
