import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZY CRM",
  description: "Workspace CRM",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" data-theme="light" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("zycrm-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch{}})()`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
