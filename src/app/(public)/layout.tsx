import type { ReactNode } from "react";
import Footer from "@/components/layout/footer";
import Header from "@/components/layout/header";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      {/* A page whose root sets data-fill-main grows to fill the space above the
          footer, so its background runs down to the footer on short pages. */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 has-[>[data-fill-main]]:flex has-[>[data-fill-main]]:flex-col"
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
