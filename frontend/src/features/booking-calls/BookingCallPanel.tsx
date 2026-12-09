"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

type CallMode = "audio" | "video";
type CallState =
  | { phase: "idle" }
  | { phase: "outgoing"; callId: string; mode: CallMode }
  | { phase: "incoming"; callId: string; mode: CallMode; fromUserId: string }
  | { phase: "active"; callId: string; mode: CallMode };

type CallEvent = {
  conversationId: string;
  callId: string;
  fromUserId: string;
};

type CallInvite = CallEvent & { mode: CallMode };
type CallDescription = CallEvent & { description: RTCSessionDescriptionInit };
type CallIce = CallEvent & { candidate: RTCIceCandidateInit };

const IDLE_CALL: CallState = { phase: "idle" };

export default function BookingCallPanel({
  socket,
  conversationId,
  remoteName,
  enabled,
}: {
  socket: Socket | null;
  conversationId: string;
  remoteName: string;
  enabled: boolean;
}) {
  const [call, setCall] = useState<CallState>(IDLE_CALL);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const callRef = useRef<CallState>(IDLE_CALL);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const timeoutRef = useRef<number | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  function updateCall(nextCall: CallState) {
    callRef.current = nextCall;
    setCall(nextCall);
  }

  const closeCall = useCallback(() => {
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setStatus("");
    updateCall(IDLE_CALL);
  }, []);

  const createPeerConnection = useCallback((callId: string) => {
    const stream = localStreamRef.current;
    if (!socket || !stream) throw new Error("Media is not ready for this call.");

    const peer = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    peerRef.current = peer;
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("call:ice", {
          conversationId,
          callId,
          candidate: event.candidate.toJSON(),
        });
      }
    };
    peer.ontrack = (event) => {
      let remote = remoteStreamRef.current;
      if (!remote) {
        remote = new MediaStream();
        remoteStreamRef.current = remote;
      }
      if (!remote.getTracks().some((track) => track.id === event.track.id)) {
        remote.addTrack(event.track);
      }
      setRemoteStream(remote);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") setStatus("Connected");
      if (peer.connectionState === "failed") {
        setError("Call connection failed. Check your network and try again.");
        closeCall();
      }
    };
    return peer;
  }, [closeCall, conversationId, socket]);

  const startCall = useCallback(async (mode: CallMode) => {
    if (!enabled || !socket?.connected || callRef.current.phase !== "idle") return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Calls require a secure connection and a browser with media support.");
      return;
    }

    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === "video",
      });
      const callId = crypto.randomUUID();
      localStreamRef.current = stream;
      setLocalStream(stream);
      updateCall({ phase: "outgoing", callId, mode });
      setStatus(`Calling ${remoteName}…`);
      socket.emit("call:invite", { conversationId, callId, mode });
      timeoutRef.current = window.setTimeout(() => {
        if (callRef.current.phase === "outgoing" && callRef.current.callId === callId) {
          setError("No answer. You can try calling again.");
          closeCall();
        }
      }, 30_000);
    } catch (caughtError) {
      closeCall();
      setError(caughtError instanceof Error ? caughtError.message : "Unable to access your microphone or camera.");
    }
  }, [closeCall, conversationId, enabled, remoteName, socket]);

  const acceptCall = useCallback(async () => {
    const incoming = callRef.current;
    if (incoming.phase !== "incoming" || !socket?.connected) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Calls require a secure connection and a browser with media support.");
      return;
    }

    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: incoming.mode === "video",
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      createPeerConnection(incoming.callId);
      updateCall({ phase: "active", callId: incoming.callId, mode: incoming.mode });
      setStatus("Connecting…");
      socket.emit("call:accept", { conversationId, callId: incoming.callId });
    } catch (caughtError) {
      socket.emit("call:reject", { conversationId, callId: incoming.callId });
      closeCall();
      setError(caughtError instanceof Error ? caughtError.message : "Unable to access your microphone or camera.");
    }
  }, [closeCall, conversationId, createPeerConnection, socket]);

  useEffect(() => {
    if (!socket || !enabled) return;

    const matchesCall = (event: CallEvent) => {
      const current = callRef.current;
      return event.conversationId === conversationId
        && event.fromUserId !== ""
        && current.phase !== "idle"
        && event.callId === current.callId;
    };

    const onInvite = (event: CallInvite) => {
      if (event.conversationId !== conversationId) return;
      if (callRef.current.phase !== "idle") {
        socket.emit("call:reject", { conversationId, callId: event.callId });
        return;
      }
      setError("");
      updateCall({ phase: "incoming", callId: event.callId, mode: event.mode, fromUserId: event.fromUserId });
    };

    const onAccept = async (event: CallEvent) => {
      const current = callRef.current;
      if (!matchesCall(event) || current.phase !== "outgoing") return;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      try {
        const peer = createPeerConnection(current.callId);
        updateCall({ phase: "active", callId: current.callId, mode: current.mode });
        setStatus("Connecting…");
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        socket.emit("call:description", {
          conversationId,
          callId: current.callId,
          description: peer.localDescription,
        });
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Unable to start the call.");
        socket.emit("call:end", { conversationId, callId: current.callId });
        closeCall();
      }
    };

    const onDescription = async (event: CallDescription) => {
      if (!matchesCall(event)) return;
      const peer = peerRef.current;
      if (!peer) return;
      try {
        await peer.setRemoteDescription(event.description);
        for (const candidate of pendingIceRef.current.splice(0)) {
          await peer.addIceCandidate(candidate);
        }
        if (event.description.type === "offer") {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          socket.emit("call:description", {
            conversationId,
            callId: event.callId,
            description: peer.localDescription,
          });
        }
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Unable to establish the call.");
        socket.emit("call:end", { conversationId, callId: event.callId });
        closeCall();
      }
    };

    const onIce = async (event: CallIce) => {
      if (!matchesCall(event)) return;
      const peer = peerRef.current;
      if (!peer || !peer.remoteDescription) {
        pendingIceRef.current.push(event.candidate);
        return;
      }
      try {
        await peer.addIceCandidate(event.candidate);
      } catch {
        setError("A network connection candidate could not be added.");
      }
    };

    const onReject = (event: CallEvent) => {
      if (!matchesCall(event)) return;
      closeCall();
      setError("The call was declined.");
    };
    const onEnd = (event: CallEvent) => {
      if (!matchesCall(event)) return;
      closeCall();
      setStatus("Call ended");
    };
    const onDisconnect = () => {
      if (callRef.current.phase !== "idle") {
        closeCall();
        setError("Chat disconnected, so the call ended.");
      }
    };

    socket.on("call:invite", onInvite);
    socket.on("call:accept", onAccept);
    socket.on("call:description", onDescription);
    socket.on("call:ice", onIce);
    socket.on("call:reject", onReject);
    socket.on("call:end", onEnd);
    socket.on("disconnect", onDisconnect);
    return () => {
      socket.off("call:invite", onInvite);
      socket.off("call:accept", onAccept);
      socket.off("call:description", onDescription);
      socket.off("call:ice", onIce);
      socket.off("call:reject", onReject);
      socket.off("call:end", onEnd);
      socket.off("disconnect", onDisconnect);
      closeCall();
    };
  }, [closeCall, conversationId, createPeerConnection, enabled, socket]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  function declineCall() {
    if (call.phase !== "incoming") return;
    socket?.emit("call:reject", { conversationId, callId: call.callId });
    closeCall();
  }

  function endCall() {
    if (call.phase === "idle") return;
    socket?.emit("call:end", { conversationId, callId: call.callId });
    closeCall();
  }

  function toggleMute() {
    const nextMuted = !muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !nextMuted; });
    setMuted(nextMuted);
  }

  function toggleCamera() {
    const nextCameraOff = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = !nextCameraOff; });
    setCameraOff(nextCameraOff);
  }

  const isIdle = call.phase === "idle";
  const callMode = call.phase === "idle" ? null : call.mode;

  return (
    <section className="border-b border-[#e9e5dc] bg-[#fdfbf7] px-4 py-4 sm:px-6" aria-label="Audio and video calls">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#123b35]">Call {remoteName}</p>
          <p className="mt-1 text-xs text-[#68756f]">
            {!enabled && isIdle ? "Calls are available while the booking chat is connected." : status || "Start an audio or video call."}
          </p>
        </div>
        {isIdle ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => void startCall("audio")} disabled={!enabled} className="rounded-xl bg-[#123b35] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
              Audio call
            </button>
            <button type="button" onClick={() => void startCall("video")} disabled={!enabled} className="rounded-xl bg-[#245c4c] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
              Video call
            </button>
          </div>
        ) : call.phase === "incoming" ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => void acceptCall()} className="rounded-xl bg-[#245c4c] px-4 py-2.5 text-sm font-semibold text-white">Accept</button>
            <button type="button" onClick={declineCall} className="rounded-xl bg-[#943d22] px-4 py-2.5 text-sm font-semibold text-white">Decline</button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={toggleMute} className="rounded-xl border border-[#d6dcd5] px-3 py-2 text-sm font-semibold text-[#245c4c]" aria-pressed={muted}>
              {muted ? "Unmute" : "Mute"}
            </button>
            {callMode === "video" && (
              <button type="button" onClick={toggleCamera} className="rounded-xl border border-[#d6dcd5] px-3 py-2 text-sm font-semibold text-[#245c4c]" aria-pressed={cameraOff}>
                {cameraOff ? "Turn camera on" : "Turn camera off"}
              </button>
            )}
            <button type="button" onClick={endCall} className="rounded-xl bg-[#943d22] px-4 py-2 text-sm font-semibold text-white">End call</button>
          </div>
        )}
      </div>

      {!isIdle && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {callMode === "video" && (
            <video ref={remoteVideoRef} autoPlay playsInline className="aspect-video w-full rounded-xl bg-[#18211f] object-cover" aria-label={`${remoteName}'s video`} />
          )}
          <audio ref={remoteAudioRef} autoPlay />
          {callMode === "video" && localStream && (
            <video ref={localVideoRef} autoPlay muted playsInline className="aspect-video w-full rounded-xl bg-[#18211f] object-cover" aria-label="Your video preview" />
          )}
          {call.phase === "incoming" && (
            <p role="status" className="rounded-xl bg-[#fff3d6] p-4 text-sm font-semibold text-[#76571b]">
              Incoming {call.mode} call from {remoteName}.
            </p>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
  );
}