import { Logo } from "@/components/logo";

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Logo className="mb-8 justify-center" />
        {children}
      </div>
      <p className="mt-10 text-center text-xs text-muted-foreground">Usage interne réservé à l&apos;équipe.</p>
    </main>
  );
}
