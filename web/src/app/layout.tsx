import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matcher · 订单匹配与实时派单",
  description: "体验骑手实时派单，运行匹配实验，分析吞吐、延迟与负载公平性。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
