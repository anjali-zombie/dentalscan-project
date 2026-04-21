"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { Camera, RefreshCw, CheckCircle2,MessageCircle,Send,X, } from "lucide-react";

/**
 * CHALLENGE: SCAN ENHANCEMENT
 * 
 * Your goal is to improve the User Experience of the Scanning Flow.
 * 1. Implement a Visual Guidance Overlay (e.g., a circle or mouth outline) on the video feed.
 * 2. Add real-time feedback to the user (e.g., "Face not centered", "Move closer").
 * 3. Ensure the UI feels premium and responsive.
 */

export default function ScanningFlow() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camReady, setCamReady] = useState(false);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [distance, setDistance] = useState<"close" | "good" | "far">("good");
  const [isStable, setIsStable] = useState(false);
  const [feedback, setFeedback] = useState("Center your mouth in the guide");
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const lastMove = useRef<number>(Date.now());

  const threadId = "thread_001";
  const patientId = "patient_001";

  const VIEWS = [
    { label: "Front View", instruction: "Smile and look straight at the camera." },
    { label: "Left View", instruction: "Turn your head to the left." },
    { label: "Right View", instruction: "Turn your head to the right." },
    { label: "Upper Teeth", instruction: "Tilt your head back and open wide." },
    { label: "Lower Teeth", instruction: "Tilt your head down and open wide." },
  ];

  // Initialize Camera
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false, 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCamReady(true);
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }
    startCamera();
    return () => {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  /* Motion Stability Detection*/
  useEffect(() => {
    let mounted = true;

    const onMove = () => {
      lastMove.current = Date.now();
      if (mounted) setIsStable(false);
    };

    window.addEventListener("deviceorientation", onMove);
    window.addEventListener("devicemotion", onMove);

    const interval = setInterval(() => {
      const stableNow = Date.now() - lastMove.current > 700;
      if (mounted) setIsStable(stableNow);
    }, 200);

    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener("deviceorientation", onMove);
      window.removeEventListener("devicemotion", onMove);
    };
  }, []);

  /* Distance Guidance */
  useEffect(() => {
    const interval = setInterval(() => {
      const states: ("close" | "good" | "far")[] = ["close", "good", "far"];
      const next = states[Math.floor(Math.random() * states.length)];
      setDistance(next);
    }, 2500);

    return () => clearInterval(interval);
  }, []);
  /* Feedback */
  useEffect(() => {
    if (distance === "far") {
      setFeedback("Move closer");
      return;
    }

    if (distance === "close") {
      setFeedback("Move slightly back");
      return;
    }

    if (!isStable) {
      setFeedback("Hold steady");
      return;
    }

    setFeedback("Perfect position");
  }, [distance, isStable]);

  const qualityGood = distance === "good" && isStable;

  /* Capture*/

  const handleCapture = useCallback(() => {
    // Boilerplate logic for capturing a frame from the video feed
    const video = videoRef.current;
    if (!video || !qualityGood) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
  
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg",0.92);
    setCapturedImages((prev) => [...prev, dataUrl]);
    setCurrentStep((prev) => prev + 1);
    
  }, [qualityGood]);

  /* Messaging Functions*/

  async function loadMessages() {
    try {
      const res = await fetch(
        `/api/messaging?threadId=${threadId}`
      );

      const data = await res.json();

      if (data.ok) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error(err);
    }
  }
  async function sendMessage() {
    if (!text.trim()) return;

    setSending(true);

    try {
      const res = await fetch("/api/messaging", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          threadId,
          patientId,
          content: text,
          sender: "PATIENT",
        }),
      });

      const data = await res.json();

      if (data.ok) {
        setText("");
        await loadMessages();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    if (chatOpen) loadMessages();
  }, [chatOpen]);

  const ringColor = qualityGood
    ? "border-emerald-400 shadow-emerald-500/40"
    : "border-amber-400 shadow-amber-500/20";


  return (
    <div className="flex flex-col items-center bg-black min-h-screen text-white">
      {/* Header */}
      <div className="p-4 w-full bg-zinc-900 border-b border-zinc-800 flex justify-between">
        <h1 className="font-bold text-cyan-400 tracking-wide">DentalScan AI</h1>
        <span className="text-xs text-zinc-500">Step {Math.min(currentStep + 1, 5)}/5</span>
      </div>

      {/* Main Viewport */}
      <div className="relative w-full max-w-md aspect-[3/4] bg-zinc-950 overflow-hidden flex items-center justify-center">
        {currentStep < 5 ? (
          <>
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline
              muted 
              className="w-full h-full object-cover " 
            />

            {/* Dark glass overlay */}
            <div className="absolute inset-0 bg-black/25" />
            
            {/* Guidance Circle */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className={`
                  relative
                  w-[68%]
                  aspect-square
                  rounded-full
                  border-[4px]
                  ${ringColor}
                  shadow-2xl
                  transition-all
                  duration-300
                `}
              >
                {/* inner mouth guide */}
                <div className="absolute inset-[18%] rounded-[45%] border border-white/25" />

                {/* Pulse when ready */}
                {qualityGood && (
                  <div className="absolute inset-0 rounded-full border border-emerald-300 animate-ping opacity-40" />
                )}
              </div>
            </div>

            {/* Top Status */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2">
              <div
                className={`
                  px-4 py-2 rounded-full text-xs font-semibold backdrop-blur-md
                  ${
                    qualityGood
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                      : "bg-zinc-900/70 text-amber-300 border border-white/10"
                  }
                `}
              >
                {feedback}
              </div>
            </div>
            {/* Bottom Instruction */}
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black via-black/60 to-transparent text-center">
              <h2 className="text-sm font-semibold mb-1">
                {VIEWS[currentStep].label}
              </h2>
              <p className="text-xs text-zinc-300">
                {VIEWS[currentStep].instruction}
              </p>
            </div>
          </>
        ) : (
          <div className="text-center p-10">
            <CheckCircle2 size={52} className="text-emerald-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold">Scan Complete</h2>
            <p className="text-zinc-400 mt-2">Uploading results...</p>
          </div>
        )}
      </div>
      {/* Capture Button */}
      <div className="p-10 w-full flex justify-center">
        {currentStep < 5 && (
          <button
            onClick={handleCapture}
            disabled={!qualityGood}
            className={`
              w-20 h-20 rounded-full border-4 flex items-center justify-center
              transition-all active:scale-90
              ${
                qualityGood
                  ? "border-white"
                  : "border-zinc-700 opacity-60 cursor-not-allowed"
              }
            `}
          >
            <div
              className={`
                w-16 h-16 rounded-full flex items-center justify-center
                ${qualityGood ? "bg-white" : "bg-zinc-700"}
              `}
            >
              <Camera className={qualityGood ? "text-black" : "text-zinc-300"} />
            </div>
          </button>
        )}
      </div>

      {/* Thumbnails */}
      <div className="flex gap-2 p-4 overflow-x-auto w-full">
        {VIEWS.map((v, i) => (
          <div 
            key={i} 
            className={`w-16 h-20 rounded border-2 shrink-0 overflow-hidden${i === currentStep ? 'border-blue-500 bg-blue-500/10' : 'border-zinc-800'}`}
          >
            {capturedImages[i] ? (
               <img src={capturedImages[i]} alt={v.label} className="w-full h-full object-cover" />
            ) : (
               <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-600">{i+1}</div>
            )}
          </div>
        ))}
      </div>
      {/* Floating Chat Button */}
      <button
        onClick={() => setChatOpen(true)}
        className="fixed right-5 bottom-5 z-50 w-14 h-14 rounded-full bg-cyan-500 text-black flex items-center justify-center shadow-xl"
      >
        <MessageCircle size={22} />
      </button>

      {/* Sidebar */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-sm bg-white text-black z-50 shadow-2xl transition-transform duration-300 ${
          chatOpen
            ? "translate-x-0"
            : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between">
          <div>
            <h2 className="font-semibold">
              Quick Message
            </h2>
            <p className="text-xs text-zinc-500">
              Chat with clinic
            </p>
          </div>

          <button onClick={() => setChatOpen(false)}>
            <X size={20} />
          </button>
        </div>
        {/* Messages */}
        <div className="flex-1 h-[calc(100%-130px)] overflow-y-auto p-4 space-y-3 bg-zinc-50">
          {messages.length === 0 ? (
            <p className="text-sm text-zinc-400">
              No messages yet.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                  msg.sender === "PATIENT"
                    ? "ml-auto bg-cyan-500 text-white"
                    : "bg-white border"
                }`}
              >
                {msg.content}
              </div>
            ))
          )}
        </div>
        {/* Input */}
        <div className="p-3 border-t flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message..."
            className="flex-1 border rounded-xl px-3 py-2 text-sm outline-none"
          />

          <button
            onClick={sendMessage}
            disabled={sending}
            className="px-4 rounded-xl bg-cyan-500 text-white disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
