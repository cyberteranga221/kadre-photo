"use client";

import { useEffect, useRef, useState } from "react";
import { IClock, IFlip, IX } from "./Icons";

/** Appareil photo du site, avec un repère pour placer le visage. */
export default function Camera({ onShot, onClose, onFail }: { onShot: (f: File) => void; onClose: () => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(true);
  const [ready, setReady] = useState(false);
  const [timer, setTimer] = useState(false);
  const [left, setLeft] = useState(0);
  const [flash, setFlash] = useState(false);
  const fail = useRef(onFail);
  fail.current = onFail;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let off = false;
    setReady(false);
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: front ? "user" : "environment", width: { ideal: 2560 }, height: { ideal: 1920 } } });
        if (off) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.current!.srcObject = s;
        await video.current!.play();
      } catch {
        if (!off) fail.current(); // refusé ou indisponible : on passe par l'appareil du téléphone
      }
    })();
    return () => { off = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [front]);

  useEffect(() => {
    box.current?.focus();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  function shoot() {
    const v = video.current!;
    // Image entière, non inversée : le recadrage se fait ensuite.
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setFlash(true);
    c.toBlob((b) => b && onShot(new File([b], "photo.jpg", { type: "image/jpeg" })), "image/jpeg", 0.95);
  }

  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => { if (left === 1) shoot(); setLeft(left - 1); }, 1000);
    return () => clearTimeout(t);
  }, [left]);

  const round = "grid h-13 w-13 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25";
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Prendre une photo" tabIndex={-1} onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="animate-fade fixed inset-0 z-50 flex flex-col bg-[#0b1020] text-white outline-none">
      <div className="flex items-center justify-between p-3 pl-5">
        <p className="font-semibold">Placez votre visage dans l&apos;ovale</p>
        <button type="button" onClick={onClose} aria-label="Fermer l'appareil photo" className={round}><IX /></button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} playsInline muted onPlaying={() => setReady(true)} className={`h-full w-full object-cover transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"} ${front ? "-scale-x-100" : ""}`} />
        <svg viewBox="0 0 100 130" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs><mask id="oval"><rect x="-500" y="-500" width="1100" height="1130" fill="#fff" /><ellipse cx="50" cy="56" rx="25" ry="33" fill="#000" /></mask></defs>
          <rect x="-500" y="-500" width="1100" height="1130" fill="#0b1020" opacity=".55" mask="url(#oval)" />
          <ellipse cx="50" cy="56" rx="25" ry="33" fill="none" stroke="#fff" strokeWidth=".7" strokeDasharray="2.500 1.800" />
        </svg>
        {!ready ? <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><span className="spinner block !h-8 !w-8" /></span> : null}
        {left ? <span key={left} aria-live="assertive" className="count absolute inset-0 grid place-items-center text-[7rem] font-extrabold">{left}</span> : null}
        {flash ? <span className="flash absolute inset-0 bg-white" /> : null}
      </div>
      <div className="grid grid-cols-3 items-center p-5 pb-[max(1.250rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => setTimer(!timer)} aria-pressed={timer} aria-label="Retardateur de 3 secondes" className={`${round} justify-self-center ${timer ? "!bg-white !text-ink" : ""}`}><IClock /></button>
        <button type="button" disabled={!ready || left > 0} onClick={() => (timer ? setLeft(3) : shoot())} aria-label="Prendre la photo"
          className="h-19 w-19 justify-self-center rounded-full border-4 border-white bg-white bg-clip-content p-1 transition active:scale-95 disabled:opacity-40" />
        <button type="button" onClick={() => setFront(!front)} aria-label="Changer de caméra" className={`${round} justify-self-center`}><IFlip /></button>
      </div>
    </div>
  );
}
