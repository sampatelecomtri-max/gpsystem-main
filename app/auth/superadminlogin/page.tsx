import LoginForm from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default function SuperAdminLoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50 relative">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px]" />
      <div className="relative min-h-screen flex items-center justify-center p-4">
        <LoginForm defaultMode="superadmin" />
      </div>
    </div>
  );
}
