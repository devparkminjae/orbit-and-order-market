import { createFileRoute } from "@tanstack/react-router";
import { handlePayAppFeedback } from '@/lib/payapp-feedback.server';

export const Route = createFileRoute("/api/payapp/feedback")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: ({ request }) => handlePayAppFeedback(request),
    },
  },
});
