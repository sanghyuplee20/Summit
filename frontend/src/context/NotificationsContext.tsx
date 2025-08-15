import React, { createContext, useContext, useState, useEffect } from "react";
import supabase from "../lib/supabaseClient";
import { JobApplication } from "../types/jobs";
import { NotificationsContextType } from "./NotificationsContextDefinition";

export const NotificationsContext = createContext<
  NotificationsContextType | undefined
>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationsContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationsProvider",
    );
  }
  return context;
};

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [notifications, setNotifications] = useState<JobApplication[]>([]);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchUpcomingDeadlines = async () => {
    setLoading(true);

    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;

      const userId = session.session.user.id;
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const todayStr = new Date().toISOString().split("T")[0];
      const futureStr = sevenDaysFromNow.toISOString().split("T")[0];

      const { data, error } = await supabase
        .from("applications")
        .select("*")
        .eq("user_id", userId)
        .gte("deadline", todayStr)
        .lte("deadline", futureStr)
        .order("deadline", { ascending: true });

      if (error) {
        console.error("Error fetching notifications:", error);
        return;
      }

      setNotifications(data || []);

      // Check if we have new notifications
      const storedNotificationIds = JSON.parse(
        localStorage.getItem("readNotifications") || "[]",
      );
      const hasUnread = data.some(
        (notification) => !storedNotificationIds.includes(notification.id),
      );
      setHasUnreadNotifications(hasUnread);
    } catch (error) {
      console.error("Error in notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  const markAllAsRead = () => {
    const notificationIds = notifications.map(
      (notification) => notification.id,
    );
    localStorage.setItem("readNotifications", JSON.stringify(notificationIds));
    setHasUnreadNotifications(false);
  };

  const refreshNotifications = async () => {
    await fetchUpcomingDeadlines();
  };

  useEffect(() => {
    fetchUpcomingDeadlines();

    // Set up auth subscription to refresh notifications when user logs in
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        fetchUpcomingDeadlines();
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        hasUnreadNotifications,
        markAllAsRead,
        refreshNotifications,
        loading,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
};
