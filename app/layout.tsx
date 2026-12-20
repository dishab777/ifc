import "./globals.css";
import type { Metadata as NextMetadata } from "next";
import { PageTransition } from "@/components/PageTransition";
import { SelectionProvider } from "@/components/SelectionProvider";

export const metadata: NextMetadata = {
  title: "India Forms Centre | Corporate Gifting",
  description: "Premium corporate gifts, customised merchandise and curated gifting solutions.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('ifc-theme');var d=t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light'}catch(e){}})()`,
          }}
        />
      </head>
      <body><SelectionProvider><PageTransition>{children}</PageTransition></SelectionProvider></body>
    </html>
  );
}
