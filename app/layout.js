import Script from "next/script";
import "./globals.css";

export const metadata = {
  title: "PingPulse",
  description: "A browser-tab reminder app for intervals and deadlines.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#0f172a" />
        <Script src="https://cdn.tailwindcss.com" strategy="beforeInteractive" />
      </head>
      <body>{children}</body>
    </html>
  );
}
