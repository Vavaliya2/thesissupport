import {
  getSupabase,
  json,
  assertSameOrigin,
  claimAuditSlot,
  auditEnabled,
  auditConfigurationIssues,
  cleanupExpiredAuditData
} from "../../netlify/functions/lib/security.mjs";

function toResponse(result) {
  return new Response(result.body ?? "", {
    status: result.statusCode || 500,
    headers: result.headers || { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequest(context) {
  const request = context.request;
  if (request.method !== "POST") {
    return toResponse(json(405, { error: "Use POST to submit a quote request." }));
  }

  const env = context.env;
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers.entries());
  headers.host = headers.host || url.host;
  const event = { httpMethod: request.method, headers, rawUrl: request.url };

  try {
    assertSameOrigin(event);
    if (!auditEnabled(env)) {
      const issues = auditConfigurationIssues(env);
      console.error("quote-request: service configuration incomplete", issues.join(", "));
      return toResponse(json(503, { error: "The quote form is not configured yet. Please contact us directly." }));
    }

    let body;
    try { body = await request.json(); }
    catch { return toResponse(json(400, { error: "The request was not valid JSON." })); }

    // Quietly discard honeypot submissions without storing them.
    if (String(body["bot-field"] || "").trim()) {
      return toResponse(json(200, { message: "Your request has been received." }));
    }

    const name = String(body.name || "").trim().slice(0, 120);
    const email = String(body.email || "").trim().slice(0, 254);
    const university = String(body.university || "").trim().slice(0, 160);
    const studyLevel = String(body["study-level"] || "").trim().slice(0, 80);
    const service = String(body.service || "").trim().slice(0, 120);
    const deadlineRaw = String(body.deadline || "").trim();
    const documentLength = String(body.length || "").trim().slice(0, 120);
    const projectDetails = String(body["project-details"] || "").trim().slice(0, 4000);
    const consent = String(body["contact-consent"] || "").trim() === "Yes";

    if (name.length < 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        service.length < 1 || projectDetails.length < 1 || !consent) {
      return toResponse(json(400, { error: "Please complete the required fields and consent checkbox." }));
    }
    if (deadlineRaw && !/^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw)) {
      return toResponse(json(400, { error: "Please choose a valid target deadline." }));
    }

    const { supabase, bucket } = getSupabase(env);
    try {
      await claimAuditSlot(supabase, event, "quote", 4, env);
    } catch (error) {
      const limited = String(error?.message || "").includes("Daily audit limit");
      return toResponse(json(limited ? 429 : 503, {
        error: limited
          ? "The daily quote-request limit has been reached. Please try tomorrow or contact us directly."
          : "The quote request could not be verified. Please try again later."
      }));
    }

    await cleanupExpiredAuditData(supabase, bucket);
    const { error } = await supabase.from("quote_requests").insert({
      name,
      email,
      university: university || null,
      study_level: studyLevel || null,
      service,
      deadline: deadlineRaw || null,
      document_length: documentLength || null,
      project_details: projectDetails,
      contact_consent: consent
    });
    if (error) {
      console.error("quote-request: database insert failed", error.code || error.name || "Error");
      return toResponse(json(503, { error: "Your request could not be saved right now. Please contact us directly." }));
    }

    return toResponse(json(200, { message: "Your quote request has been received." }));
  } catch (error) {
    console.error("quote-request: request failed", error?.name || "Error");
    const status = String(error?.message || "").includes("only accepts requests") ? 403 : 500;
    return toResponse(json(status, { error: status === 403 ? "This request could not be verified." : "The quote request could not be processed." }));
  }
}
