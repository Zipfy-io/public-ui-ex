import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

/**
 * [SHELL-001] The `(auth)` layout (verbatim upstream
 * `app/(auth)/layout.tsx`, pin `ed19717` — the `next-auth`
 * SessionProvider severs; the auth surfaces talk to the mock sign-in seam
 * and the session store directly, so only ThemeProvider + Toaster wrap the
 * group).
 */
export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <main>
        <Toaster closeButton richColors theme="system" />
        <div>{children}</div>
      </main>
    </ThemeProvider>
  );
}
