import { NregaSubNav } from "@/components/nrega/NregaSubNav";

export default function NregaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <NregaSubNav />
      {children}
    </div>
  );
}
