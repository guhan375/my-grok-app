import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Clapperboard, Download, ImagePlus, LoaderCircle, ShieldCheck, Users } from "lucide-react";

export const Route = createFileRoute("/")({ component: Home });

const SLOTS = [
  { key: "photo0", title: "இடது ஆள்", hint: "Video-ல இடது பக்கம்" },
  { key: "photo1", title: "நடு ஆள்", hint: "நடுவில் இருந்தால்" },
  { key: "photo2", title: "வலது ஆள்", hint: "வலது பக்கம்" },
] as const;

type SlotKey = (typeof SLOTS)[number]["key"];
type Phase = "idle" | "working" | "done" | "error";

function Home() {
  const [video, setVideo] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [meta, setMeta] = useState({ duration: 0, width: 0, height: 0 });
  const [photos, setPhotos] = useState<Partial<Record<SlotKey, File>>>({});
  const [previews, setPreviews] = useState<Partial<Record<SlotKey, string>>>({});
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [note, setNote] = useState("");
  const [resultUrl, setResultUrl] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const photoCount = Object.keys(photos).length;
  const tooLong = meta.duration > 8.7;
  const ready = Boolean(video) && photoCount > 0 && consent && !tooLong && phase !== "working";

  const localUrl = useMemo(() => videoUrl, [videoUrl]);

  function takeVideo(file: File | undefined) {
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideo(file);
    setVideoUrl(url);
    setResultUrl("");
    setPhase("idle");
    setNote("");
    const el = document.createElement("video");
    el.preload = "metadata";
    el.src = url;
    el.onloadedmetadata = () => {
      setMeta({
        duration: el.duration || 0,
        width: el.videoWidth || 0,
        height: el.videoHeight || 0,
      });
    };
  }

  function takePhoto(key: SlotKey, file: File | undefined) {
    setPhotos((prev) => {
      const next = { ...prev };
      if (!file) delete next[key];
      else next[key] = file;
      return next;
    });
    setPreviews((prev) => {
      if (prev[key]) URL.revokeObjectURL(prev[key]);
      const next = { ...prev };
      if (!file) delete next[key];
      else next[key] = URL.createObjectURL(file);
      return next;
    });
    setPhase("idle");
  }

  async function grabFrame(at: number) {
    if (!video) throw new Error("video");
    const url = URL.createObjectURL(video);
    try {
      const el = document.createElement("video");
      el.muted = true;
      el.playsInline = true;
      el.preload = "auto";
      el.src = url;
      await new Promise<void>((resolve, reject) => {
        el.onloadeddata = () => resolve();
        el.onerror = () => reject(new Error("frame"));
      });
      const time = Math.min(Math.max(at, 0), Math.max(0, (el.duration || 0) - 0.05));
      el.currentTime = time;
      await new Promise<void>((resolve) => {
        el.onseeked = () => resolve();
      });
      const scale = Math.min(1, 720 / (el.videoWidth || 720));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(2, Math.round((el.videoWidth || 720) * scale));
      canvas.height = Math.max(2, Math.round((el.videoHeight || 1280) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.72);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function recast() {
    if (!video || !ready) return;
    setPhase("working");
    setNote("Video-ஐ படிச்சு, ஆட்களை மாத்திக் கொண்டிருக்கிறது. ஒரு நிமிடம் ஆகலாம்.");
    setResultUrl("");
    try {
      const firstFrame = await grabFrame(0.05);
      const lastFrame = await grabFrame(Math.max(0.1, meta.duration - 0.12));
      const body = new FormData();
      body.set("video", video);
      body.set("consent", "yes");
      body.set("duration", String(meta.duration || 6));
      body.set("width", String(meta.width));
      body.set("height", String(meta.height));
      body.set("firstFrame", firstFrame);
      body.set("lastFrame", lastFrame);
      for (const slot of SLOTS) {
        const file = photos[slot.key];
        if (file) body.set(slot.key, file);
      }
      const started = await fetch("/api/recast", { method: "POST", body });
      let payload = (await started.json()) as {
        ok: boolean;
        error?: string;
        status?: string;
        url?: string;
        requestId?: string;
      };
      if (!payload.ok) throw new Error(payload.error || "மாற்ற முடியல.");
      const deadline = Date.now() + 180_000;
      while (payload.status === "pending" && payload.requestId && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 4000));
        const polled = await fetch(`/api/recast?id=${encodeURIComponent(payload.requestId)}`);
        payload = (await polled.json()) as typeof payload;
        if (!payload.ok) throw new Error(payload.error || "மாற்ற முடியல.");
      }
      if (payload.status !== "done" || !payload.url) {
        throw new Error("நேரம் முடிந்தது. சிறிய clip-ஆக மறுபடி முயற்சிக்கவும்.");
      }
      setResultUrl(payload.url);
      setPhase("done");
      setNote("தயார். இந்த இணைப்பு கொஞ்ச நேரத்தில் மறையும். இப்போதே பார்த்து சேமிங்க.");
    } catch (error) {
      setPhase("error");
      setNote(error instanceof Error ? error.message : "ஏதோ தடை.");
    }
  }

  return (
    <main className="min-h-dvh bg-bg text-fg">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 md:py-12">
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium tracking-wide text-accent">மாற்று</p>
            <h1 className="mt-2 font-display text-4xl leading-tight text-fg md:text-5xl">
              Video-ல இருக்க ஆளை, உங்க படத்து ஆளா மாத்துங்க
            </h1>
            <p className="mt-3 text-base text-muted">
              ஒரு clip-ஐ போடுங்க. அதில் மூன்று பேர் வரை இருக்கலாம். ஒவ்வொருவருக்கும் ஒரு JPG.
              நடை, கை அசைவு, சிரிப்பு அப்படியே இருக்கும். படம் அட்டையா ஒட்டாது. AI ஒவ்வொரு
              காட்சியையும் புதுசா வரையும்.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs text-muted md:max-w-xs">
            <Fact icon={<Clapperboard size={16} />} label="8 வினாடி" />
            <Fact icon={<Users size={16} />} label="3 ஆள்" />
            <Fact icon={<ShieldCheck size={16} />} label="அனுமதி" />
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-card border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">1. Reference video</h2>
              <span className="text-xs text-muted">MP4 · 8.7 வினாடி வரை</span>
            </div>
            <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg px-4 py-6 text-center">
              {mounted ? (
                <input
                  className="sr-only"
                  type="file"
                  accept="video/mp4,video/quicktime"
                  onChange={(event) => takeVideo(event.target.files?.[0])}
                />
              ) : null}
              {localUrl ? (
                <video className="max-h-72 w-full rounded-lg" src={localUrl} controls playsInline />
              ) : (
                <>
                  <Clapperboard className="text-accent" />
                  <span className="mt-3 text-sm">Video-ஐ இங்கே தேர்வு செய்யுங்க</span>
                  <span className="mt-1 text-xs text-muted">முகம் தெளிவா இருக்கும் குறும்படம்</span>
                </>
              )}
            </label>
            {video && (
              <p className={`mt-3 text-sm ${tooLong ? "text-danger" : "text-muted"}`}>
                {tooLong
                  ? "இந்த clip 8.7 வினாடியை தாண்டுது. அதை வெட்டி சிறிய MP4 ஆக போடுங்க."
                  : meta.duration
                    ? `${meta.duration.toFixed(1)} வினாடி · ${meta.width}×${meta.height}`
                    : "நீளம் படிக்கிறது…"}
              </p>
            )}
          </article>

          <article className="rounded-card border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">2. புதிய ஆட்கள்</h2>
              <span className="text-xs text-muted">நேர்முக JPG</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SLOTS.map((slot) => (
                <label
                  key={slot.key}
                  className="flex min-h-40 cursor-pointer flex-col overflow-hidden rounded-xl border border-dashed border-line bg-bg"
                >
                  {mounted ? (
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => takePhoto(slot.key, event.target.files?.[0])}
                    />
                  ) : null}
                  {previews[slot.key] ? (
                    <img
                      src={previews[slot.key]}
                      alt={slot.title}
                      className="h-32 w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-32 items-center justify-center text-accent">
                      <ImagePlus size={18} />
                    </span>
                  )}
                  <span className="px-2 py-2 text-xs">
                    <span className="block font-medium text-fg">{slot.title}</span>
                    <span className="text-muted">{slot.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">
              ஒரு ஆள் மட்டும்னா இடது இடம் போதும். மூன்று பேர்னா மூன்று படம். ஒவ்வொரு படத்திலும் ஒரு
              முகம், முழு உடல் தெரிஞ்சா இன்னும் நல்லது.
            </p>
          </article>
        </section>

        <section className="rounded-card border border-line bg-surface p-4">
          <label className="flex items-start gap-3 text-sm">
            {mounted ? (
              <input
                type="checkbox"
                className="mt-1 size-5 accent-accent"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
            ) : (
              <span className="mt-1 size-5 rounded border border-line" />
            )}
            <span>
              இந்த video-லும் JPG-லும் இருக்கிறவர்கள் நானோ, எனக்கு அனுமதி கொடுத்தவரோ தான். வேற
              ஒருவரை அவங்க சம்மதம் இல்லாம மாத்த மாட்டேன்.
            </span>
          </label>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={!ready}
              onClick={recast}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-medium text-accent-fg disabled:opacity-40"
            >
              {phase === "working" ? <LoaderCircle className="animate-spin" size={18} /> : null}
              ஆட்களை மாற்று
            </button>
            <p className="text-sm text-muted">
              ஒரு முறை அழுத்தினால் மட்டும் AI ஓடும். முடிவு கொஞ்ச நேரம் கழித்து மறையும்.
            </p>
          </div>
          {note && (
            <p className={`mt-4 text-sm ${phase === "error" ? "text-danger" : "text-fg"}`}>{note}</p>
          )}
        </section>

        {resultUrl && (
          <section className="rounded-card border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">முடிவு</h2>
              <a
                href={resultUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm text-fg"
              >
                <Download size={16} />
                திறக்க
              </a>
            </div>
            <video className="max-h-[70dvh] w-full rounded-xl bg-bg" src={resultUrl} controls playsInline />
          </section>
        )}

        <section className="grid gap-3 md:grid-cols-3">
          <Step n="01" title="அசைவு video-ல இருந்து">
            கால், கை, முக பாவனை எண்களா எடுக்கப்படும். பழைய ஆளின் உடல் வைக்கப்படாது.
          </Step>
          <Step n="02" title="முகம் JPG-ல இருந்து">
            உங்க படம் யார் என்று மட்டும் சொல்லும். அதை காகிதமா மடிக்காது.
          </Step>
          <Step n="03" title="ஒவ்வொரு frame-ும் புதுசு">
            அந்த போஸ்ல, அந்த வெளிச்சத்துல, புது ஆள் வரையப்படுவார்.
          </Step>
        </section>
      </div>
    </main>
  );
}

function Fact({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-2 py-3">
      <div className="mx-auto mb-1 flex justify-center text-accent">{icon}</div>
      {label}
    </div>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: string }) {
  return (
    <article className="rounded-card border border-line bg-surface p-4">
      <p className="font-display text-2xl text-accent">{n}</p>
      <h3 className="mt-2 text-base font-medium">{title}</h3>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </article>
  );
}
