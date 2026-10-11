import { handler } from "../../netlify/functions/create-audit-upload.mjs";

export async function onRequest(context) {
  try {
    const request = context.request;
    const headers = Object.fromEntries(request.headers.entries());
    const url = new URL(request.url);
    headers.host = headers.host || url.host;
    const event = {
      httpMethod: request.method,
      headers,
      body: await request.text(),
      rawUrl: request.url,
      environment: context.env
    };
    const result = await handler(event);
    return new Response(result.body ?? "", {
      status: result.statusCode || 500,
      headers: result.headers || { "Content-Type": "application/json; charset=utf-8" }
    });
  } catch (error) {
    console.error("Cloudflare upload adapter failed", error?.name || "Error");
    return Response.json({ error: "The upload request could not be processed." }, { status: 500 });
  }
}
