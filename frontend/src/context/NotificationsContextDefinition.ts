import { JobApplication } from "../types/jobs";

export interface NotificationsContextType {
  notifications: JobApplication[];
  hasUnreadNotifications: boolean;
  markAllAsRead: () => void;
  refreshNotifications: () => Promise<void>;
  loading: boolean;
}
