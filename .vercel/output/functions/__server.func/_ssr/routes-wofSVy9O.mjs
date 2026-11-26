import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as ImagePlus, i as LoaderCircle, o as Download, r as ShieldCheck, s as Clapperboard, t as Users } from "../_libs/lucide-react.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-wofSVy9O.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var SLOTS = [
	{
		key: "photo0",
		title: "இடது ஆள்",
		hint: "Video-ல இடது பக்கம்"
	},
	{
		key: "photo1",
		title: "நடு ஆள்",
		hint: "நடுவில் இருந்தால்"
	},
	{
		key: "photo2",
		title: "வலது ஆள்",
		hint: "வலது பக்கம்"
	}
];
function Home() {
	const [video, setVideo] = (0, import_react.useState)(null);
	const [videoUrl, setVideoUrl] = (0, import_react.useState)("");
	const [meta, setMeta] = (0, import_react.useState)({
		duration: 0,
		width: 0,
		height: 0
	});
	const [photos, setPhotos] = (0, import_react.useState)({});
	const [previews, setPreviews] = (0, import_react.useState)({});
	const [consent, setConsent] = (0, import_react.useState)(false);
	const [phase, setPhase] = (0, import_react.useState)("idle");
	const [note, setNote] = (0, import_react.useState)("");
	const [resultUrl, setResultUrl] = (0, import_react.useState)("");
	const [mounted, setMounted] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		setMounted(true);
	}, []);
	const photoCount = Object.keys(photos).length;
	const tooLong = meta.duration > 8.7;
	const ready = Boolean(video) && photoCount > 0 && consent && !tooLong && phase !== "working";
	const localUrl = (0, import_react.useMemo)(() => videoUrl, [videoUrl]);
	function takeVideo(file) {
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
				height: el.videoHeight || 0
			});
		};
	}
	function takePhoto(key, file) {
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
	async function grabFrame(at) {
		if (!video) throw new Error("video");
		const url = URL.createObjectURL(video);
		try {
			const el = document.createElement("video");
			el.muted = true;
			el.playsInline = true;
			el.preload = "auto";
			el.src = url;
			await new Promise((resolve, reject) => {
				el.onloadeddata = () => resolve();
				el.onerror = () => reject(/* @__PURE__ */ new Error("frame"));
			});
			el.currentTime = Math.min(Math.max(at, 0), Math.max(0, (el.duration || 0) - .05));
			await new Promise((resolve) => {
				el.onseeked = () => resolve();
			});
			const scale = Math.min(1, 720 / (el.videoWidth || 720));
			const canvas = document.createElement("canvas");
			canvas.width = Math.max(2, Math.round((el.videoWidth || 720) * scale));
			canvas.height = Math.max(2, Math.round((el.videoHeight || 1280) * scale));
			const ctx = canvas.getContext("2d");
			if (!ctx) throw new Error("canvas");
			ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
			return canvas.toDataURL("image/jpeg", .72);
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
			const firstFrame = await grabFrame(.05);
			const lastFrame = await grabFrame(Math.max(.1, meta.duration - .12));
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
			let payload = await (await fetch("/api/recast", {
				method: "POST",
				body
			})).json();
			if (!payload.ok) throw new Error(payload.error || "மாற்ற முடியல.");
			const deadline = Date.now() + 18e4;
			while (payload.status === "pending" && payload.requestId && Date.now() < deadline) {
				await new Promise((r) => setTimeout(r, 4e3));
				payload = await (await fetch(`/api/recast?id=${encodeURIComponent(payload.requestId)}`)).json();
				if (!payload.ok) throw new Error(payload.error || "மாற்ற முடியல.");
			}
			if (payload.status !== "done" || !payload.url) throw new Error("நேரம் முடிந்தது. சிறிய clip-ஆக மறுபடி முயற்சிக்கவும்.");
			setResultUrl(payload.url);
			setPhase("done");
			setNote("தயார். இந்த இணைப்பு கொஞ்ச நேரத்தில் மறையும். இப்போதே பார்த்து சேமிங்க.");
		} catch (error) {
			setPhase("error");
			setNote(error instanceof Error ? error.message : "ஏதோ தடை.");
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "min-h-dvh bg-bg text-fg",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 md:py-12",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
					className: "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "max-w-xl",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm font-medium tracking-wide text-accent",
								children: "மாற்று"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
								className: "mt-2 font-display text-4xl leading-tight text-fg md:text-5xl",
								children: "Video-ல இருக்க ஆளை, உங்க படத்து ஆளா மாத்துங்க"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-3 text-base text-muted",
								children: "ஒரு clip-ஐ போடுங்க. அதில் மூன்று பேர் வரை இருக்கலாம். ஒவ்வொருவருக்கும் ஒரு JPG. நடை, கை அசைவு, சிரிப்பு அப்படியே இருக்கும். படம் அட்டையா ஒட்டாது. AI ஒவ்வொரு காட்சியையும் புதுசா வரையும்."
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-3 gap-2 text-center text-xs text-muted md:max-w-xs",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fact, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clapperboard, { size: 16 }),
								label: "8 வினாடி"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fact, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { size: 16 }),
								label: "3 ஆள்"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fact, {
								icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { size: 16 }),
								label: "அனுமதி"
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid gap-4 md:grid-cols-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "rounded-card border border-line bg-surface p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-3 flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-lg font-medium",
									children: "1. Reference video"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-muted",
									children: "MP4 · 8.7 வினாடி வரை"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg px-4 py-6 text-center",
								children: [mounted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									className: "sr-only",
									type: "file",
									accept: "video/mp4,video/quicktime",
									onChange: (event) => takeVideo(event.target.files?.[0])
								}) : null, localUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
									className: "max-h-72 w-full rounded-lg",
									src: localUrl,
									controls: true,
									playsInline: true
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clapperboard, { className: "text-accent" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "mt-3 text-sm",
										children: "Video-ஐ இங்கே தேர்வு செய்யுங்க"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "mt-1 text-xs text-muted",
										children: "முகம் தெளிவா இருக்கும் குறும்படம்"
									})
								] })]
							}),
							video && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: `mt-3 text-sm ${tooLong ? "text-danger" : "text-muted"}`,
								children: tooLong ? "இந்த clip 8.7 வினாடியை தாண்டுது. அதை வெட்டி சிறிய MP4 ஆக போடுங்க." : meta.duration ? `${meta.duration.toFixed(1)} வினாடி · ${meta.width}×${meta.height}` : "நீளம் படிக்கிறது…"
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
						className: "rounded-card border border-line bg-surface p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-3 flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "text-lg font-medium",
									children: "2. புதிய ஆட்கள்"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-muted",
									children: "நேர்முக JPG"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-3 gap-2",
								children: SLOTS.map((slot) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
									className: "flex min-h-40 cursor-pointer flex-col overflow-hidden rounded-xl border border-dashed border-line bg-bg",
									children: [
										mounted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											className: "sr-only",
											type: "file",
											accept: "image/jpeg,image/png,image/webp",
											onChange: (event) => takePhoto(slot.key, event.target.files?.[0])
										}) : null,
										previews[slot.key] ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: previews[slot.key],
											alt: slot.title,
											className: "h-32 w-full object-cover"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "flex h-32 items-center justify-center text-accent",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ImagePlus, { size: 18 })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "px-2 py-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "block font-medium text-fg",
												children: slot.title
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-muted",
												children: slot.hint
											})]
										})
									]
								}, slot.key))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-3 text-sm text-muted",
								children: "ஒரு ஆள் மட்டும்னா இடது இடம் போதும். மூன்று பேர்னா மூன்று படம். ஒவ்வொரு படத்திலும் ஒரு முகம், முழு உடல் தெரிஞ்சா இன்னும் நல்லது."
							})
						]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-card border border-line bg-surface p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "flex items-start gap-3 text-sm",
							children: [mounted ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "checkbox",
								className: "mt-1 size-5 accent-accent",
								checked: consent,
								onChange: (event) => setConsent(event.target.checked)
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "mt-1 size-5 rounded border border-line" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "இந்த video-லும் JPG-லும் இருக்கிறவர்கள் நானோ, எனக்கு அனுமதி கொடுத்தவரோ தான். வேற ஒருவரை அவங்க சம்மதம் இல்லாம மாத்த மாட்டேன்." })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-4 flex flex-col gap-3 sm:flex-row sm:items-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								disabled: !ready,
								onClick: recast,
								className: "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-medium text-accent-fg disabled:opacity-40",
								children: [phase === "working" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
									className: "animate-spin",
									size: 18
								}) : null, "ஆட்களை மாற்று"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm text-muted",
								children: "ஒரு முறை அழுத்தினால் மட்டும் AI ஓடும். முடிவு கொஞ்ச நேரம் கழித்து மறையும்."
							})]
						}),
						note && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: `mt-4 text-sm ${phase === "error" ? "text-danger" : "text-fg"}`,
							children: note
						})
					]
				}),
				resultUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-card border border-line bg-surface p-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-3 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-lg font-medium",
							children: "முடிவு"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href: resultUrl,
							target: "_blank",
							rel: "noreferrer",
							className: "inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm text-fg",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { size: 16 }), "திறக்க"]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
						className: "max-h-[70dvh] w-full rounded-xl bg-bg",
						src: resultUrl,
						controls: true,
						playsInline: true
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid gap-3 md:grid-cols-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Step, {
							n: "01",
							title: "அசைவு video-ல இருந்து",
							children: "கால், கை, முக பாவனை எண்களா எடுக்கப்படும். பழைய ஆளின் உடல் வைக்கப்படாது."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Step, {
							n: "02",
							title: "முகம் JPG-ல இருந்து",
							children: "உங்க படம் யார் என்று மட்டும் சொல்லும். அதை காகிதமா மடிக்காது."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Step, {
							n: "03",
							title: "ஒவ்வொரு frame-ும் புதுசு",
							children: "அந்த போஸ்ல, அந்த வெளிச்சத்துல, புது ஆள் வரையப்படுவார்."
						})
					]
				})
			]
		})
	});
}
function Fact({ icon, label }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-2xl border border-line bg-surface px-2 py-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "mx-auto mb-1 flex justify-center text-accent",
			children: icon
		}), label]
	});
}
function Step({ n, title, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-card border border-line bg-surface p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-2xl text-accent",
				children: n
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				className: "mt-2 text-base font-medium",
				children: title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-sm text-muted",
				children
			})
		]
	});
}
//#endregion
export { Home as component };
