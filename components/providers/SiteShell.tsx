"use client";

import type { ReactNode } from "react";
import Footer from "@/components/sections/Footer";
import Intro from "@/components/ui/Intro";
import LanguageNotice from "@/components/ui/LanguageNotice";
import Nav from "@/components/ui/Nav";
import ScrollProgress from "@/components/ui/ScrollProgress";
import TerminalModal, { type TerminalData } from "@/components/ui/Terminal";
import type { Deployment } from "@/lib/deployment";
import SmoothScroll from "./SmoothScroll";

/**
 * Everything every page shares, mounted once and kept across navigations:
 * smooth scrolling, the navigation bar, the footer, the terminal and the
 * first-visit greeting (which only ever plays on the home page; the pre-paint
 * script decides).
 */
export default function SiteShell({
  children,
  terminalData,
  builtAt,
  deploy,
}: {
  children: ReactNode;
  terminalData: TerminalData;
  builtAt: string;
  deploy: Deployment;
}) {
  return (
    <SmoothScroll>
      <Intro />
      <Nav />
      <ScrollProgress />
      <LanguageNotice />
      {children}
      <Footer builtAt={builtAt} deploy={deploy} />
      <TerminalModal data={terminalData} />
    </SmoothScroll>
  );
}
