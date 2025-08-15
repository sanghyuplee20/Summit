import React, { useState } from "react";
import supabase from "../lib/supabaseClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface AgreementDialogProps {
  open: boolean;
  onClose: () => void;
}

const AgreementDialog: React.FC<AgreementDialogProps> = ({ open, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [showConfirmDecline, setShowConfirmDecline] = useState(false);

  // Inserts a profile record with consent: true
  const handleAccept = async () => {
    setLoading(true);
    // Get the current user's session to access the user ID
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.user?.id) {
      console.error(
        "Error getting user session or ID for consent:",
        sessionError,
      );
      setLoading(false);
      return;
    }

    const userId = session.user.id;
    const userEmail = session.user.email; // Get email from session too for safety
    const username = session.user.user_metadata?.full_name || "Anonymous"; // Get username from session

    if (!userEmail) {
      console.error("User email is missing in session.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("profiles").insert({
      id: userId,
      email: userEmail,
      username: username,
      has_consented: true,
    });

    if (error) {
      console.error("Error inserting consent:", error);
      setLoading(false);
      return;
    }
    setLoading(false);
    setConsentRecorded(true);
    onClose();
  };

  const handleDecline = async () => {
    setLoading(true);
    // Get the current user's session to access the user ID
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.user?.id) {
      console.error(
        "Error getting user session or ID for decline:",
        sessionError,
      );
      setLoading(false);
      return;
    }

    const userId = session.user.id;
    const userEmail = session.user.email;
    const username = session.user.user_metadata?.full_name || "Anonymous";

    if (!userEmail) {
      console.error("User email is missing in session.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("profiles").insert({
      id: userId,
      email: userEmail,
      username: username,
      has_consented: false,
    });

    if (error) {
      console.error("Error inserting decline consent:", error);
      setLoading(false);
      return;
    }
    setLoading(false);
    setConsentRecorded(true);
    onClose();
  };

  const ConfirmDeclineDialog = () => (
    <Dialog
      open={!consentRecorded}
      onOpenChange={(isOpen: boolean) => {
        if (!isOpen) setShowConfirmDecline(false);
      }}
    >
      <DialogContent className="bg-white text-black p-8 rounded-lg shadow-lg max-w-md mx-auto">
        <DialogDescription className="hidden">
          User decline confirmation dialog
        </DialogDescription>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-center">
            Confirm Decline
          </DialogTitle>
        </DialogHeader>
        <p className="mt-4 text-gray-600 text-center">
          Are you sure? You will be missing out on our automated email fetching
          system!
        </p>
        <div className="mt-6 flex justify-between space-x-4">
          <button
            onClick={handleDecline}
            disabled={loading}
            className="flex-1 bg-gray-300 text-black py-2 px-4 rounded hover:bg-gray-400 transition-colors disabled:opacity-60"
          >
            {loading ? "Processing..." : "Yes, I'm sure"}
          </button>
          <button
            onClick={() => setShowConfirmDecline(false)}
            disabled={loading}
            className="flex-1 bg-black text-white py-2 px-4 rounded hover:bg-gray-900 transition-colors disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <Dialog
        open={open && !showConfirmDecline}
        onOpenChange={(isOpen: boolean) => {
          if (!isOpen) {
            if (!consentRecorded) {
              setShowConfirmDecline(true);
            } else {
              onClose();
            }
          }
        }}
      >
        <DialogContent className="bg-white text-black p-8 rounded-lg shadow-lg max-w-md mx-auto">
          <DialogDescription className="hidden">
            Agreement Dialog
          </DialogDescription>
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-center">
              User Agreement
            </DialogTitle>
          </DialogHeader>
          <p className="mt-4 text-gray-600 text-center">
            We need your consent to store your email & data. By clicking
            "Accept," you agree to our terms.
          </p>
          <div className="mt-6 space-y-4">
            <button
              onClick={handleAccept}
              disabled={loading}
              className="w-full bg-black text-white py-2 px-4 rounded hover:bg-gray-900 transition-colors disabled:opacity-60"
            >
              {loading ? "Processing..." : "Accept"}
            </button>
            <button
              onClick={() => setShowConfirmDecline(true)}
              disabled={loading}
              className="w-full bg-gray-300 text-black py-2 px-4 rounded hover:bg-gray-400 transition-colors disabled:opacity-60"
            >
              {loading ? "Processing..." : "No, I will fetch my own emails."}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {showConfirmDecline && <ConfirmDeclineDialog />}
    </>
  );
};

export default AgreementDialog;
