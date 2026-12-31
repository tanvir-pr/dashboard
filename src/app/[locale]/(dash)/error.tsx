"use client";

import { useEffect } from "react";
import { AccessRequired } from "@/components/access-required";

export default function DashError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const reason = error.digest ? `error_digest_${error.digest}` : "server_error";

  return (
    <div className="space-y-4">
      <AccessRequired reason={reason} />
      <p className="text-center">
        <button
          type="button"
          className="text-sm text-sky-400 hover:underline"
          onClick={() => reset()}
        >
          Try again
        </button>
      </p>
    </div>
  );
}