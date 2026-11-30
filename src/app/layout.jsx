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
      <body className="min-h-screen bg-[#F7F4EE] text-[#111827] antialiased">
        {children}
      </body>
    </html>
  );
}
