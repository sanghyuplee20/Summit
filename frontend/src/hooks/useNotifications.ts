import { useContext } from "react";
import { NotificationsContext } from "../context/NotificationsContext";
import { NotificationsContextType } from "../context/NotificationsContextDefinition";

// Custom hook to use the notifications context
export const useNotifications = (): NotificationsContextType => {
  const context = useContext(NotificationsContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationsProvider",
    );
  }
  return context;
};
