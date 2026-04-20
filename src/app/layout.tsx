import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { AlertProvider } from "@/lib/contexts/AlertContext";
import PremiumAlert from "@/components/common/PremiumAlert";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "전주관광호텔 | HARMONY",
  description: "전주관광호텔 자격 및 매출 통합 관리 시스템 (HARMONY GROUP)",
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <AlertProvider>
            {children}
            <PremiumAlert />
          </AlertProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
