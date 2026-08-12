import { Suspense } from "react";
import ScreenerPage from "./ScreenerClient";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="panel p-8">
          <div className="skeleton h-8 w-48 mb-4" />
          <div className="skeleton h-40 w-full" />
        </div>
      }
    >
      <ScreenerPage />
    </Suspense>
  );
}
