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
    <main className="min-h-screen bg-slate-50 relative flex flex-col justify-center overflow-hidden">
      {/* Subtle Civic Top Accent Strip */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-600 via-amber-500 to-emerald-600" />

      {/* Subtle Architectural Grid & Soft Ambient Glow */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#0f172a08_1px,transparent_1px),linear-gradient(to_bottom,#0f172a08_1px,transparent_1px)] bg-[size:24px_24px]" />
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-96 w-[48rem] rounded-full bg-orange-100/50 blur-3xl" />

      {/* Main Content */}
      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <LoginForm
          initialGp={initialGp}
          gpProfiles={gpProfiles}
          layout="portal"
        />
      </div>
    </main>
  );
}
