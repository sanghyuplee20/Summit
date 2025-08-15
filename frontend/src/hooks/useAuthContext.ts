import { useContext } from "react";
import {
  AuthContext,
  type AuthContextType,
} from "../context/AuthContextDefinition";

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthContext must be used inside an <AuthProvider/>");
  }
  return context;
}
