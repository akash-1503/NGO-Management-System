
import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import ClientErrorMonitor from "../components/system-errors/ClientErrorMonitor";
import { ThemeProvider } from "../components/providers/ThemeProvider";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nishkamsamarpan.org"),

  title: "Nishkam Samarpan Foundation | Empower Lives",

  description:
    "Serve Selflessly, Empower Lives. Join Nishkam Samarpan Foundation in making a difference.",

  icons: {
    icon: [
      {
        url: "/icon.png",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${outfit.variable} scroll-smooth`}>
      <body className="antialiased min-h-screen flex flex-col font-sans">
        <ThemeProvider>
          <ClientErrorMonitor />
          <main className="flex-grow">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
