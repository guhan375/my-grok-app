const ASPECTS = ["16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3"] as const;
export type Aspect = (typeof ASPECTS)[number];

const MAX_VIDEO_BYTES = 7_000_000;
const MAX_PHOTO_BYTES = 3_500_000;

type Start =
  | { kind: "done"; url: string }
  | { kind: "pending"; requestId: string }
  | { kind: "error"; status: number; message: string };

export type RecastStart =
  | { ok: true; status: "done"; url: string; mode: "edit" | "keyframes" }
  | { ok: true; status: "pending"; requestId: string; mode: "edit" | "keyframes" }
  | { ok: false; error: string };

function apiKey() {
  return process.env.XAI_API_KEY ?? "";
}

function asFile(value: FormDataEntryValue | null): File | null {
  if (!value || typeof value === "string") return null;
  if (value.size <= 0) return null;
  return value;
}

async function toDataUri(file: File, fallbackMime: string) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = file.type || fallbackMime;
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

function nearestAspect(width: number, height: number): Aspect {
  const ratio = width > 0 && height > 0 ? width / height : 16 / 9;
  let best: Aspect = "16:9";
  let bestDiff = Infinity;
  for (const aspect of ASPECTS) {
    const [w, h] = aspect.split(":").map(Number);
    const diff = Math.abs(ratio - w / h);
    if (diff < bestDiff) {
      best = aspect;
      bestDiff = diff;
    }
  }
  return best;
}

function parseStart(status: number, text: string): Start {
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (status < 200 || status >= 300) {
    const err = body.error;
    const message =
      (typeof err === "object" && err && "message" in err && String((err as { message: unknown }).message)) ||
      (typeof err === "string" && err) ||
      (typeof body.message === "string" && body.message) ||
      text.slice(0, 360) ||
      `AI error ${status}`;
    return { kind: "error", status, message };
  }
  const video = body.video as { url?: string } | undefined;
  const data = body.data as { url?: string }[] | undefined;
  const url = video?.url || (typeof body.url === "string" ? body.url : "") || data?.[0]?.url || "";
  if (url) return { kind: "done", url };
  const requestId =
    (typeof body.request_id === "string" && body.request_id) ||
    (typeof body.id === "string" && body.id) ||
    "";
  if (requestId) return { kind: "pending", requestId };
  return { kind: "error", status: 502, message: "AI பதில் புரியவில்லை." };
}

async function xai(path: string, payload: unknown): Promise<Start> {
  const key = apiKey();
  if (!key) return { kind: "error", status: 503, message: "AI இப்போ இந்த சூழலில் இல்லை." };
  const res = await fetch(`https://api.x.ai${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await res.text();
  return parseStart(res.status, text);
}

function swapPrompt(count: number) {
  const who = [
    "Reference image 1 replaces the leftmost person.",
    "Reference image 2 replaces the center person.",
    "Reference image 3 replaces the rightmost person.",
  ].slice(0, count);
  return [
    "Replace only the people in this clip with the people from the reference images.",
    ...who,
    "Keep the original body motion, gestures, timing, and facial expressions: eyes, mouth, blinks, and reactions.",
    "Keep the camera, background, lighting, framing, and length unchanged.",
    "Redraw each person naturally in the scene. Do not paste the photo as a flat card. The photo must not fold, tear, or stretch.",
    "Match face, hair, and clothing from each reference photo.",
    "Do not add or remove people. Do not sexualize anyone. Do not depict minors. Keep clothing on.",
  ].join(" ");
}

function rejectsReferences(message: string) {
  return /reference|unknown|unexpected|additional|unrecognized|extra|not allowed|invalid_request|images/i.test(
    message,
  );
}

async function editWithReferences(videoUri: string, photos: string[], prompt: string): Promise<Start> {
  return xai("/v1/videos/edits", {
    model: "grok-imagine-video",
    prompt,
    video: { url: videoUri },
    reference_images: photos.map((url) => ({ url })),
  });
}

async function editImage(frameUri: string, photos: string[], aspect: Aspect, count: number) {
  const started = await xai("/v1/images/edits", {
    model: "grok-imagine-image-2.0",
    prompt: [
      "The first image is one frame of a video.",
      swapPrompt(count),
      "Keep this exact pose, camera, and background. Output one photoreal still.",
    ].join(" "),
    images: [frameUri, ...photos].map((url) => ({ type: "image_url", url })),
    aspect_ratio: aspect,
    response_format: "url",
  });
  if (started.kind !== "done") {
    throw new Error(started.kind === "error" ? started.message : "படம் தயாராகவில்லை.");
  }
  return started.url;
}

async function keyframeVideo(input: {
  first: string;
  last: string;
  photos: string[];
  aspect: Aspect;
  duration: number;
  prompt: string;
}): Promise<Start> {
  const first = await editImage(input.first, input.photos, input.aspect, input.photos.length);
  const last = await editImage(input.last, input.photos, input.aspect, input.photos.length);
  return xai("/v1/videos/generations", {
    model: "grok-imagine-video-1.5",
    prompt: [
      input.prompt,
      "The clip starts on the first still and ends on the last still.",
      "Move the bodies and faces smoothly between those two poses. Do not change identity halfway.",
    ].join(" "),
    image: { url: first },
    last_frame: { url: last },
    duration: input.duration,
    aspect_ratio: input.aspect,
    resolution: "480p",
  });
}

export async function startRecast(form: FormData): Promise<RecastStart> {
  if (form.get("consent") !== "yes") {
    return { ok: false, error: "இந்த video-வும் புகைப்படங்களும் உங்களுடையது, அல்லது அனுமதி வாங்கியது என்று உறுதி செய்யுங்க." };
  }

  const video = asFile(form.get("video"));
  if (!video) return { ok: false, error: "ஒரு video தேர்வு செய்யுங்க." };
  if (video.size > MAX_VIDEO_BYTES) {
    return { ok: false, error: "Video மிகப் பெரிதாக இருக்கு. 8 வினாடி, சிறிய MP4 ஆக export பண்ணுங்க." };
  }
  if (!/mp4|quicktime/i.test(video.type) && !video.name.toLowerCase().endsWith(".mp4")) {
    return { ok: false, error: "MP4 video மட்டும்." };
  }

  const photos: string[] = [];
  for (const key of ["photo0", "photo1", "photo2"]) {
    const file = asFile(form.get(key));
    if (!file) continue;
    if (file.size > MAX_PHOTO_BYTES) return { ok: false, error: "ஒரு JPG 3.5 MB-க்குள் இருக்கணும்." };
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      return { ok: false, error: "புகைப்படம் JPG, PNG அல்லது WebP ஆக இருக்கணும்." };
    }
    photos.push(await toDataUri(file, "image/jpeg"));
  }
  if (photos.length === 0) return { ok: false, error: "குறைந்தது ஒரு ஆளின் JPG போடுங்க." };

  const width = Number(form.get("width") || 0);
  const height = Number(form.get("height") || 0);
  const duration = Math.min(8, Math.max(2, Math.round(Number(form.get("duration") || 6))));
  const aspect = nearestAspect(width, height);
  const prompt = swapPrompt(photos.length);
  const videoUri = await toDataUri(video, "video/mp4");

  const edited = await editWithReferences(videoUri, photos, prompt);
  if (edited.kind === "done") return { ok: true, status: "done", url: edited.url, mode: "edit" };
  if (edited.kind === "pending") return { ok: true, status: "pending", requestId: edited.requestId, mode: "edit" };

  if (!rejectsReferences(edited.message) && edited.status !== 400 && edited.status !== 422) {
    return { ok: false, error: edited.message };
  }

  const first = String(form.get("firstFrame") || "");
  const last = String(form.get("lastFrame") || "");
  if (!first.startsWith("data:image/") || !last.startsWith("data:image/")) {
    return {
      ok: false,
      error: "Video-ல புகைப்படத்தை நேரடியாக சேர்க்க முடியல. மறுபடி முயற்சிக்கவும்.",
    };
  }

  try {
    const generated = await keyframeVideo({ first, last, photos, aspect, duration, prompt });
    if (generated.kind === "done") return { ok: true, status: "done", url: generated.url, mode: "keyframes" };
    if (generated.kind === "pending") {
      return { ok: true, status: "pending", requestId: generated.requestId, mode: "keyframes" };
    }
    return { ok: false, error: generated.message };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "மாற்ற முடியல." };
  }
}

export async function pollRecast(requestId: string): Promise<RecastStart> {
  if (!/^[a-zA-Z0-9_-]{8,}$/.test(requestId)) return { ok: false, error: "தவறான வேலை எண்." };
  const key = apiKey();
  if (!key) return { ok: false, error: "AI இப்போ இந்த சூழலில் இல்லை." };
  const res = await fetch(`https://api.x.ai/v1/videos/${requestId}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  const parsed = parseStart(res.status, text);
  if (parsed.kind === "done") return { ok: true, status: "done", url: parsed.url, mode: "edit" };
  if (parsed.kind === "pending" || (res.ok && parsed.kind === "error")) {
    let status = "pending";
    try {
      status = String((JSON.parse(text) as { status?: string }).status || "pending");
    } catch {
      status = "pending";
    }
    if (status === "failed" || status === "expired") {
      return { ok: false, error: status === "expired" ? "நேரம் முடிந்தது. மறுபடி செய்யுங்க." : "மாற்ற முடியல." };
    }
    return { ok: true, status: "pending", requestId, mode: "edit" };
  }
  if (parsed.kind === "error" && res.ok) {
    return { ok: true, status: "pending", requestId, mode: "edit" };
  }
  return { ok: false, error: parsed.kind === "error" ? parsed.message : "நிலை தெரியல." };
}
