import { Noto_Sans_Sinhala, Inter } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "../context/LanguageContext";

const notoSinhala = Noto_Sans_Sinhala({
  subsets: ["sinhala"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sinhala",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata = {
  title: "Gonagala Cricket Club — GCC Members Portal",
  description: "ගොනගල ක්‍රිකට් සමාජය — සාමාජික ද්වාරය",
  manifest: "/manifest.json",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="si" className={`${notoSinhala.variable} ${inter.variable}`}>
      <body className="overflow-x-hidden bg-gcc-bg font-sans text-gcc-text antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}