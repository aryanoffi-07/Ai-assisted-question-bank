import "./globals.css";

export const metadata = {
  title: {
    default: "LPU QBank — Institutional Question Bank & Assessment Platform",
    template: "%s | LPU QBank",
  },
  description:
    "Institutional Question Bank, Blueprint-Driven Examination Paper Generation and Online Assessment Platform for Lovely Professional University.",
  keywords: [
    "Question Bank",
    "Blueprint Paper Generation",
    "Online Assessment",
    "Outcome Based Education",
    "Bloom Taxonomy",
    "LPU INT257",
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen text-[#0F172A] antialiased relative selection:bg-blue-500/20">
        {/* Ambient Spatial Light Layer */}
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 overflow-hidden pointer-events-none no-print"
        >
          <div className="absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-blue-400/15 blur-3xl" />
          <div className="absolute top-1/4 -right-24 w-[28rem] h-[28rem] rounded-full bg-indigo-400/15 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 w-[34rem] h-[34rem] rounded-full bg-sky-300/15 blur-3xl" />
        </div>
        {children}
      </body>
    </html>
  );
}
