import axios from "axios";

interface ApiResponse {
  message: string;
}

export interface Application {
  id: number;
  company_name: string;
  job_name: string;
  job_id: string;
  application_status: string;
  deadline: string;
  created_at: string;
  updated_at: string;
  user_id: string;
}

const API_URL = import.meta.env.VITE_API_URL;

const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

export const fetchData = async (): Promise<ApiResponse | null> => {
  try {
    const response = await apiClient.get("/");
    return response.data;
  } catch (error) {
    console.error("Error fetching data:", error);
    return null;
  }
};

// Function for fetching update pairs
export const fetchUpdatePairs = async () => {
  try {
    const response = await apiClient.get("/applications/updates");
    return response.data;
  } catch (error) {
    console.error("Error fetching update pairs:", error);
    throw error;
  }
};

// Function for sending confirmed updates to the update API
export const confirmApplicationUpdates = async (payload: {
  updates: Application[];
}) => {
  try {
    const response = await apiClient.post("/applications/update", payload);
    return response.data;
  } catch (error) {
    console.error("Error updating applications:", error);
    throw error;
  }
};
