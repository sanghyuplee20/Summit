import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import Navbar from "@/components/Navbar";
import { Switch } from "@/components/ui/switch";

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [emailParsingEnabled, setEmailParsingEnabled] = useState<boolean>(true);
  const [calendarIntegrationEnabled, setCalendarIntegrationEnabled] =
    useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>("");
  const [isEditing, setIsEditing] = useState<boolean>(false);

  useEffect(() => {
    const fetchProfile = async () => {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session) {
        return navigate("/");
      }

      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError || !userData?.user?.email) {
        console.error("Error fetching user:", userError);
        return navigate("/");
      }

      const email = userData.user.email;
      setUserEmail(email);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("username, email_parsing_enabled, calendar_integration_enabled")
        .eq("email", email)
        .maybeSingle();

      if (profileError) {
        console.error("Error fetching profile:", profileError);
        return navigate("/");
      }
      if (!profileData) {
        return navigate("/");
      }

      setDisplayName(profileData.username || "");
      setEmailParsingEnabled(profileData.email_parsing_enabled ?? true);
      setCalendarIntegrationEnabled(
        profileData.email_parsing_enabled === false
          ? false
          : (profileData.calendar_integration_enabled ?? true),
      );
    };

    fetchProfile();
  }, [navigate]);

  const handleEmailParsingChange = (enabled: boolean) => {
    setEmailParsingEnabled(enabled);
    if (!enabled) {
      setCalendarIntegrationEnabled(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) return;
    setLoading(true);
    setMessage("");

    const updatedCalendarIntegration = emailParsingEnabled
      ? calendarIntegrationEnabled
      : false;

    const { error } = await supabase
      .from("profiles")
      .update({
        username: displayName,
        email_parsing_enabled: emailParsingEnabled,
        calendar_integration_enabled: updatedCalendarIntegration,
        updated_at: new Date().toISOString(),
      })
      .eq("email", userEmail)
      .select();

    if (error) {
      console.error("Error updating profile:", error);
      setMessage("Error updating profile");
    } else {
      setMessage("Profile updated successfully!");
      setIsEditing(false);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#684313] to-[#EAD898]">
      <Navbar />

      <div className="max-w-3xl mx-auto pb-8 px-4">
        <h1 className="text-3xl font-bold pt-6 mb-4 text-white">
          User Preference
        </h1>
        <p className="mb-8 text-white">
          Manage your profile, account settings, and preferences.
        </p>

        {!isEditing ? (
          <div className="bg-white rounded shadow p-6 space-y-4">
            <p className="text-gray-600">
              <strong>Email:</strong> {userEmail}
            </p>
            <p className="text-gray-600">
              <strong>Display Name:</strong> {displayName}
            </p>
            <p className="text-gray-600">
              <strong>Email Parsing:</strong>{" "}
              {emailParsingEnabled ? "Enabled" : "Disabled"}
            </p>
            <p className="text-gray-600">
              <strong>Calendar Integration:</strong>{" "}
              {calendarIntegrationEnabled ? "Enabled" : "Disabled"}
              {!emailParsingEnabled &&
                " (Requires Email Parsing to be enabled)"}
            </p>

            <div className="mt-6">
              <button
                onClick={() => setIsEditing(true)}
                className="py-2 px-4 bg-black text-white rounded transition-colors"
              >
                Edit Profile
              </button>
            </div>
            {message && (
              <div className="text-center text-green-600">{message}</div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleUpdate}
            className="bg-white rounded shadow p-6 space-y-6"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Email
              </label>
              <input
                type="email"
                value={userEmail || ""}
                disabled
                className="mt-1 block w-full rounded border-gray-300 shadow-sm bg-gray-100 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 block w-full rounded border-gray-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center">
              <Switch
                checked={emailParsingEnabled}
                onCheckedChange={handleEmailParsingChange}
              />
              <span className="ml-2 text-gray-700">
                Email Parsing - {emailParsingEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            <div className="flex items-center">
              <Switch
                checked={calendarIntegrationEnabled}
                onCheckedChange={setCalendarIntegrationEnabled}
                disabled={!emailParsingEnabled}
              />
              <span
                className={`ml-2 ${!emailParsingEnabled ? "text-gray-400" : "text-gray-700"}`}
              >
                Calendar Integration -{" "}
                {calendarIntegrationEnabled ? "Enabled" : "Disabled"}
                {!emailParsingEnabled && " (Requires Email Parsing)"}
              </span>
            </div>

            <div className="flex space-x-4">
              <button
                type="submit"
                disabled={loading}
                className="py-2 px-4 bg-black text-white rounded transition-colors disabled:opacity-60"
              >
                {loading ? "Updating..." : "Update Profile"}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="py-2 px-4 bg-gray-300 text-black rounded hover:bg-gray-400 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Profile;
