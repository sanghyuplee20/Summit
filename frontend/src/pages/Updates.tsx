import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import Navbar from "../components/Navbar";
import ModificationCard from "@/components/ModificationCard";
import UpdateSheet from "@/components/UpdateSheet";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Session } from "@supabase/supabase-js";
import Chatbot from "@/components/ChatBot";

export interface TempApplication {
  id: number;
  company_name: string | null;
  job_name: string | null;
  job_id: string | null;
  application_status: string;
  deadline: string | null;
  sender_name: string;
  sender_email: string;
  additional_info: string | null;
  created_at: string;
  user_id: string;
  origin_id: number | null;
}

export interface Application {
  id: number;
  company_name: string;
  job_name: string;
  job_id: string;
  application_status: string;
  deadline: string | null;
  sender_name: string;
  sender_email: string;
  additional_info: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  cycle?: number;
}

export type SheetType = "incomplete" | "notSame" | null;

interface PendingOverwrite {
  record: TempApplication;
  updated: { company_name: string; job_name: string };
  overlappingId: number;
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
  if (fetchError || !cycleData) return;
  const current = Number(cycleData[field as keyof typeof cycleData] || 0);
  await supabase
    .from("cycles")
    .update({ [field]: current + increment })
    .eq("id", cycleId);
};

const updateCycleCounts = async (
  userId: string,
  cycleId: number | undefined,
  existingApp: { application_status: string } | null,
  newValues: { status: string },
) => {
  if (!cycleId) return;

  const map: Record<string, string> = {
    Applied: "total_application_count",
    Interview: "total_interview_count",
    Offer: "total_offer_count",
    Rejection: "total_rejection_count",
    OA: "total_oa_count",
    Other: "total_other_count",
  };

  if (existingApp === null) {
    const newField = map[newValues.status];
    if (newField) {
      await incrementCycleField(cycleId, newField, 1);
    }
    return;
  }

  if (existingApp.application_status !== newValues.status) {
    const prevField = map[existingApp.application_status];
    if (prevField) {
      await incrementCycleField(cycleId, prevField, -1);
    }
    const newField = map[newValues.status];
    if (newField) {
      await incrementCycleField(cycleId, newField, 1);
    }
  }
};

const getCycleIdForDate = async (
  userId: string,
  targetDateISO: string,
): Promise<number | null> => {
  const { data: cycles, error } = await supabase
    .from("cycles")
    .select("id, start_date, end_date")
    .eq("user_id", userId);

  if (error || !cycles || cycles.length === 0) {
    console.warn("No cycles found for user", userId);
    return null;
  }

  const targetTime = new Date(targetDateISO).getTime();

  const match = cycles.find((c) => {
    const start = new Date(c.start_date).getTime();
    const end = new Date(c.end_date).getTime();
    return start <= targetTime && targetTime <= end;
  });

  if (match) {
    return match.id;
  }

  console.warn(
    `No matching cycle for ${targetDateISO}, defaulting to first cycle id=${cycles[0].id}`,
  );
  return cycles[0].id;
};

const Updates: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [tempApps, setTempApps] = useState<TempApplication[]>([]);
  const [originalApps, setOriginalApps] = useState<Record<number, Application>>(
    {},
  );
  const [activeRecord, setActiveRecord] = useState<TempApplication | null>(
    null,
  );
  const [sheetType, setSheetType] = useState<SheetType>(null);
  const [formData, setFormData] = useState({
    company_name: "",
    job_name: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingOverwrite, setPendingOverwrite] =
    useState<PendingOverwrite | null>(null);
  const navigate = useNavigate();

  // Session handling
  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        navigate("/");
      }
      setSession(session);
    };
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        if (event === "SIGNED_OUT") {
          navigate("/");
        }
      },
    );
    return () => authListener.subscription.unsubscribe();
  }, [navigate]);

  // Fetch temporary applications
  useEffect(() => {
    const fetchTempApplications = async () => {
      if (!session?.user?.id) return;
      const { data, error } = await supabase
        .from("temp_applications")
        .select("*")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Error fetching temp applications:", error);
      } else {
        setTempApps(data || []);
      }
    };
    fetchTempApplications();
  }, [session]);

  // Fetch original applications for records with origin_id
  useEffect(() => {
    const fetchOriginalApps = async () => {
      const uniqueOriginIds = Array.from(
        new Set(
          tempApps
            .filter((app) => app.origin_id !== null)
            .map((app) => app.origin_id),
        ),
      ) as number[];

      const originals: Record<number, Application> = {};

      await Promise.all(
        uniqueOriginIds.map(async (originId) => {
          const { data, error } = await supabase
            .from("applications")
            .select("*")
            .eq("id", originId)
            .single();
          if (!error && data) {
            originals[originId] = data;
          } else {
            console.error(
              `Error fetching original app for id ${originId}:`,
              error,
            );
          }
        }),
      );
      setOriginalApps(originals);
    };

    if (tempApps.length > 0) {
      fetchOriginalApps();
    }
  }, [tempApps]);

  const handleCreateNewFromOriginal = async (
    record: TempApplication,
    updated: { company_name: string; job_name: string },
  ) => {
    if (!session?.user?.id || !record.origin_id) return;
    setLoading(true);
    try {
      const { data: overlapping, error: checkError } = await supabase
        .from("applications")
        .select("*")
        .match({
          company_name: updated.company_name,
          job_name: updated.job_name,
        })
        .neq("id", record.origin_id)
        .limit(1)
        .maybeSingle();

      if (checkError) {
        console.error("Error checking for duplicate application:", checkError);
      }

      // If we found an overlapping record, show the modal to confirm overwrite
      if (overlapping) {
        setPendingOverwrite({
          record,
          updated,
          overlappingId: overlapping.id,
        });
        setLoading(false);
        return;
      }

      // If no overlapping record, proceed with creating a new record
      let targetDateISO = record.created_at;
      const { data: orig, error: origErr } = await supabase
        .from("applications")
        .select("created_at")
        .eq("id", record.origin_id)
        .single();
      if (!origErr && orig?.created_at) {
        targetDateISO = orig.created_at;
      }

      const cycleId = await getCycleIdForDate(session.user.id, targetDateISO);

      // Create new application record instead of updating the original
      const newRecord = {
        company_name: updated.company_name,
        job_name: updated.job_name,
        job_id: record.job_id || "",
        application_status: record.application_status,
        deadline: record.deadline,
        sender_name: record.sender_name,
        sender_email: record.sender_email,
        additional_info: record.additional_info,
        user_id: session.user.id,
        cycle: cycleId,
      };

      if (!newRecord.company_name.trim() || !newRecord.job_name.trim()) {
        setFormError("Company name and Job name cannot be empty.");
        return;
      }

      // Insert new record instead of updating original
      const { error: insertError } = await supabase
        .from("applications")
        .insert(newRecord);

      if (insertError) {
        console.error("Error inserting new application:", insertError);
        return;
      }

      // Update cycle counts for the new record
      await updateCycleCounts(session.user.id, cycleId ?? undefined, null, {
        status: record.application_status,
      });

      // Delete the temp record after successful creation
      const { error: deleteError } = await supabase
        .from("temp_applications")
        .delete()
        .eq("id", record.id);

      if (!deleteError) {
        setTempApps((prev) => prev.filter((app) => app.id !== record.id));
        setActiveRecord(null);
        setSheetType(null);
        setFormError(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmChanges = async (
    record: TempApplication,
    updated: { company_name: string; job_name: string },
  ) => {
    if (record.origin_id) {
      // Use the new function that creates a new record while preserving the original
      await handleCreateNewFromOriginal(record, updated);
      return;
    }

    setLoading(true);
    try {
      const { data: overlapping, error } = await supabase
        .from("applications")
        .select("*")
        .match({
          company_name: updated.company_name,
          job_name: updated.job_name,
        })
        .limit(1)
        .maybeSingle();
      if (error) {
        console.error("Error checking for duplicate application:", error);
      }

      if (overlapping) {
        setPendingOverwrite({ record, updated, overlappingId: overlapping.id });
        setLoading(false);
        return;
      } else {
        if (sheetType === "incomplete") {
          await handleFinishChangeForIncomplete(record, updated);
        } else {
          await handleMakeChangesForDifferentJob(record, updated);
        }
      }
    } catch (err) {
      console.error("Error in handleConfirmChanges:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleMakeChangesForDifferentJob = async (
    record: TempApplication,
    updatedData: Partial<TempApplication>,
  ) => {
    if (!session?.user.id) return;
    setLoading(true);
    try {
      let targetDateISO = record.created_at;
      if (record.origin_id) {
        const { data: orig, error: origErr } = await supabase
          .from("applications")
          .select("created_at")
          .eq("id", record.origin_id)
          .single();
        if (!origErr && orig?.created_at) {
          targetDateISO = orig.created_at;
        }
      }
      const cycleId = await getCycleIdForDate(session.user.id, targetDateISO);

      const newRecord = {
        company_name: updatedData.company_name!,
        job_name: updatedData.job_name!,
        job_id: record.job_id || "",
        application_status:
          updatedData.application_status || record.application_status,
        deadline: updatedData.deadline || record.deadline,
        sender_name: record.sender_name,
        sender_email: record.sender_email,
        additional_info: updatedData.additional_info || record.additional_info,
        user_id: session.user.id,
        cycle: cycleId,
      };

      if (!newRecord.company_name.trim() || !newRecord.job_name.trim()) {
        setFormError("Company name and Job name cannot be empty.");
        return;
      }

      const { error: insertError } = await supabase
        .from("applications")
        .insert(newRecord);
      if (insertError) {
        console.error("Error inserting new application:", insertError);
        return;
      }

      await updateCycleCounts(session.user.id, cycleId ?? undefined, null, {
        status: newRecord.application_status,
      });

      const { error: deleteError } = await supabase
        .from("temp_applications")
        .delete()
        .eq("id", record.id);
      if (deleteError) {
        console.error("Error deleting temp application:", deleteError);
      } else {
        setTempApps((prev) => prev.filter((app) => app.id !== record.id));
        setActiveRecord(null);
        setSheetType(null);
        setFormError(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFinishChangeForIncomplete = async (
    record: TempApplication,
    updatedData: Partial<TempApplication>,
  ) => {
    if (!session?.user.id) return;
    setLoading(true);
    try {
      let targetDateISO = record.created_at;
      if (record.origin_id) {
        const { data: orig, error: origErr } = await supabase
          .from("applications")
          .select("created_at")
          .eq("id", record.origin_id)
          .single();
        if (!origErr && orig?.created_at) {
          targetDateISO = orig.created_at;
        }
      }
      const cycleId = await getCycleIdForDate(session.user.id, targetDateISO);

      const newRecord = {
        company_name: record.company_name || updatedData.company_name!,
        job_name: record.job_name || updatedData.job_name!,
        job_id: record.job_id || "",
        application_status:
          updatedData.application_status || record.application_status,
        deadline: updatedData.deadline || record.deadline,
        sender_name: record.sender_name,
        sender_email: record.sender_email,
        additional_info: updatedData.additional_info || record.additional_info,
        user_id: session.user.id,
        cycle: cycleId,
      };

      if (!newRecord.company_name.trim() || !newRecord.job_name.trim()) {
        setFormError("Company name and Job name cannot be empty.");
        return;
      }

      const { error: insertError } = await supabase
        .from("applications")
        .insert(newRecord);
      if (insertError) {
        console.error("Error inserting new application:", insertError);
        return;
      }

      await updateCycleCounts(session.user.id, cycleId ?? undefined, null, {
        status: newRecord.application_status,
      });

      const { error: deleteError } = await supabase
        .from("temp_applications")
        .delete()
        .eq("id", record.id);
      if (deleteError) {
        console.error("Error deleting temp application:", deleteError);
      } else {
        setTempApps((prev) => prev.filter((app) => app.id !== record.id));
        setActiveRecord(null);
        setSheetType(null);
        setFormError(null);
      }
    } finally {
      setLoading(false);
    }
  };

  // This function now keeps the original record and just updates status info
  const handleOverwriteSameJob = async (record: TempApplication) => {
    if (!session?.user.id) return;
    if (!record.origin_id) return;
    setLoading(true);
    try {
      let targetDateISO = record.created_at;
      {
        const { data: orig, error: origErr } = await supabase
          .from("applications")
          .select("created_at")
          .eq("id", record.origin_id)
          .single();
        if (!origErr && orig?.created_at) {
          targetDateISO = orig.created_at;
        }
      }
      const cycleId = await getCycleIdForDate(session.user.id, targetDateISO);

      const { data: prevApp, error: prevErr } = await supabase
        .from("applications")
        .select("application_status")
        .eq("id", record.origin_id)
        .single();
      const oldStatus = !prevErr && prevApp ? prevApp.application_status : null;

      const updatedData = {
        application_status: record.application_status,
        deadline: record.deadline,
        sender_name: record.sender_name,
        sender_email: record.sender_email,
        additional_info: record.additional_info,
      };
      const { error: updateError } = await supabase
        .from("applications")
        .update(updatedData)
        .eq("id", record.origin_id);

      if (updateError) {
        console.error("Error updating original application:", updateError);
      } else {
        if (oldStatus) {
          await updateCycleCounts(
            session.user.id,
            cycleId ?? undefined,
            { application_status: oldStatus },
            { status: record.application_status },
          );
        }

        const { error: deleteError } = await supabase
          .from("temp_applications")
          .delete()
          .eq("id", record.id);
        if (deleteError) {
          console.error("Error deleting temp application:", deleteError);
        } else {
          setTempApps((prev) => prev.filter((app) => app.id !== record.id));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTempApplication = async (record: TempApplication) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("temp_applications")
        .delete()
        .eq("id", record.id);
      if (error) {
        console.error("Error deleting temp application:", error);
      } else {
        setTempApps((prev) => prev.filter((app) => app.id !== record.id));
      }
    } finally {
      setLoading(false);
    }
  };

  const openSheetForRecord = (record: TempApplication, type: SheetType) => {
    setActiveRecord(record);
    setSheetType(type);
    setFormData({
      company_name: record.company_name?.trim() || "",
      job_name: record.job_name?.trim() || "",
    });
    setFormError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#684313] to-[#EAD898] overflow-y-auto">
      <Navbar />
      <div className="p-6 max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-white">
          Review Updated Applications
        </h1>
        {tempApps.length === 0 ? (
          <p className="text-gray-800 text-lg">
            No updated applications to review.
          </p>
        ) : (
          tempApps.map((tempApp) => (
            <ModificationCard
              key={tempApp.id}
              app={tempApp}
              originalApp={
                tempApp.origin_id ? originalApps[tempApp.origin_id] : undefined
              }
              onOverwrite={handleOverwriteSameJob}
              onMakeChanges={openSheetForRecord}
              onDelete={handleDeleteTempApplication}
              loading={loading}
            />
          ))
        )}
      </div>

      {activeRecord && sheetType && (
        <UpdateSheet
          activeRecord={activeRecord}
          originalApp={
            activeRecord.origin_id
              ? originalApps[activeRecord.origin_id]
              : undefined
          }
          sheetType={sheetType}
          formData={formData}
          setFormData={setFormData}
          onConfirm={handleConfirmChanges}
          onClose={() => {
            setActiveRecord(null);
            setSheetType(null);
            setFormError(null);
          }}
          formError={formError}
          loading={loading}
        />
      )}

      {pendingOverwrite && (
        <AlertDialog open onOpenChange={() => setPendingOverwrite(null)}>
          <AlertDialogContent className="bg-white p-6 rounded-lg shadow-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>Overwrite Confirmation</AlertDialogTitle>
              <AlertDialogDescription>
                A record with the same key information already exists and will
                be overwritten. Do you want to proceed?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setPendingOverwrite(null)}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={async () => {
                  if (!pendingOverwrite) return;
                  setLoading(true);

                  let targetDateISO = pendingOverwrite.record.created_at;
                  if (pendingOverwrite.record.origin_id) {
                    const { data: orig, error: origErr } = await supabase
                      .from("applications")
                      .select("created_at")
                      .eq("id", pendingOverwrite.record.origin_id)
                      .single();
                    if (!origErr && orig?.created_at) {
                      targetDateISO = orig.created_at;
                    }
                  }
                  const cycleId = await getCycleIdForDate(
                    session!.user.id,
                    targetDateISO,
                  );

                  const { data: prevApp, error: prevErr } = await supabase
                    .from("applications")
                    .select("application_status")
                    .eq("id", pendingOverwrite.overlappingId)
                    .single();
                  const oldStatus =
                    !prevErr && prevApp ? prevApp.application_status : null;

                  const updatedData = {
                    company_name: pendingOverwrite.updated.company_name,
                    job_name: pendingOverwrite.updated.job_name,
                    job_id: pendingOverwrite.record.job_id,
                    application_status:
                      pendingOverwrite.record.application_status,
                    deadline: pendingOverwrite.record.deadline,
                    sender_name: pendingOverwrite.record.sender_name,
                    sender_email: pendingOverwrite.record.sender_email,
                    additional_info: pendingOverwrite.record.additional_info,
                  };
                  const { error: updateError } = await supabase
                    .from("applications")
                    .update(updatedData)
                    .eq("id", pendingOverwrite.overlappingId);

                  if (updateError) {
                    console.error(
                      "Error overwriting existing record:",
                      updateError,
                    );
                  } else {
                    if (oldStatus) {
                      await updateCycleCounts(
                        session!.user.id,
                        cycleId ?? undefined,
                        { application_status: oldStatus },
                        { status: pendingOverwrite.record.application_status },
                      );
                    }

                    const { error: deleteError } = await supabase
                      .from("temp_applications")
                      .delete()
                      .eq("id", pendingOverwrite.record.id);
                    if (deleteError) {
                      console.error(
                        "Error deleting temp application:",
                        deleteError,
                      );
                    } else {
                      setTempApps((prev) =>
                        prev.filter(
                          (app) => app.id !== pendingOverwrite.record.id,
                        ),
                      );
                      setActiveRecord(null);
                      setSheetType(null);
                      setFormError(null);
                    }
                  }

                  setPendingOverwrite(null);
                  setLoading(false);
                }}
                className="bg-red-500 text-white rounded-md px-4 py-2 hover:bg-red-600"
                data-cy="confirm-overwrite"
              >
                Yes, overwrite it
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {loading && (
        <div className="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-[#684313] to-[#EAD898] bg-opacity-70 backdrop-blur-sm z-50">
          <div className="border-0 rounded-lg p-6 flex flex-col items-center">
            <svg
              className="animate-spin h-10 w-10 text-white mb-3"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <div className="text-white text-lg font-medium">Processing...</div>
          </div>
        </div>
      )}

      <Chatbot />
    </div>
  );
};

export default Updates;
