import LoginForm from "@/components/auth/LoginForm";
import { getActiveGPProfile, getAllActiveGPProfiles } from "@/lib/gp-context";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const [activeGp, gpProfiles] = await Promise.all([
    getActiveGPProfile(),
    getAllActiveGPProfiles(),
  ]);

  const initialGp = gpProfiles.length > 0 && activeGp.id ? activeGp : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50 relative">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px]" />

      {/* Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-orange-500 to-orange-500 opacity-20" />
      <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-orange-500 to-orange-500 opacity-20" />

      {/* Main Content */}
      <div className="relative min-h-screen flex items-center justify-center p-4">
        <LoginForm initialGp={initialGp} gpProfiles={gpProfiles} />
      </div>
    </div>
  );
}
