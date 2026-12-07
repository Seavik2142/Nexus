import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth/AuthScreen";

export const metadata: Metadata = {
  title: "Create account — Nexus",
  description: "Create a Nexus account to launch your workspace dashboard.",
};

export default function SignUpPage() {
  return <AuthScreen initialMode="register" />;
}
