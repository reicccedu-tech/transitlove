import type { Metadata } from "next";
import "./globals.css";
import StorageErrorToast from "@/components/StorageErrorToast";

export const metadata: Metadata = {
  title: "换乘恋爱 | Transit Love",
  description: "沉浸式恋爱真人秀互动游戏的开场报名流程。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <StorageErrorToast />
      </body>
    </html>
  );
}
