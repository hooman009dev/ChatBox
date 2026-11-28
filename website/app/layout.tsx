import "../packages/chatbox-client/styles";
import {vividThemeCss} from './vivid-themes';
import {MediaRuntime} from './MediaRuntime';
import Script from "next/script";
import type { Metadata, Viewport } from "next";
import {FirstVisitIntro} from "./FirstVisitIntro";
import BrandIntro from "./BrandIntro";
import { ScrollEffects } from "./ScrollEffects";
import { SiteContextMenu } from "./SiteContextMenu";
import { RenderRuntime } from "./RenderRuntime";
import {DisclosureMotion} from './DisclosureMotion';


export const metadata: Metadata = {
  title: "CupTalk",
  description: "CupTalk — stay close with messages, voice calls and shared movie nights.",
  icons: {
    icon: [{ url: "/icons/cuptalk-mark.png", type: "image/png" }],
    shortcut: [{ url: "/icons/cuptalk-mark.png", type: "image/png" }],
    apple: [{ url: "/icons/cuptalk-mark.png", type: "image/png" }]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-color-theme="amethyst" data-theme-edition="modern" data-render-quality="low" data-render-safe-tier="low" suppressHydrationWarning>
      <head><style data-chatbox-theme-palette="modern" dangerouslySetInnerHTML={{__html:vividThemeCss()}}/></head>
      <body>
        <RenderRuntime /><DisclosureMotion /><MediaRuntime/>{children}<FirstVisitIntro/><BrandIntro /><ScrollEffects /><SiteContextMenu />
        <Script src="https://hooman009.ir/api/observatory/tracker.js" data-site="d749853c-1535-4f03-b3b5-b6d491856df0" strategy="afterInteractive" />
      </body>
    </html>
  );
}
