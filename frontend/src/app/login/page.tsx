import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth/AuthScreen";

export const metadata: Metadata = {
  title: "Sign in — Nexus",
  description: "Sign in to access your Nexus workspace dashboard and projects.",
};

export default function LoginPage() {
  return <AuthScreen initialMode="login" />;
}
