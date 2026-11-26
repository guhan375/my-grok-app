import { createFileRoute } from "@tanstack/react-router";
import { pollRecast, startRecast } from "@/lib/recast.server";

export const Route = createFileRoute("/api/recast")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const form = await request.formData();
          const result = await startRecast(form);
          return Response.json(result, { status: result.ok ? 200 : 400 });
        } catch (error) {
          const message = error instanceof Error ? error.message : "சர்வர் பிழை.";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
      GET: async ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") || "";
        const result = await pollRecast(id);
        return Response.json(result, { status: result.ok ? 200 : 400 });
      },
    },
  },
});
