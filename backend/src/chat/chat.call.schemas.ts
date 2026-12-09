import { z } from "zod";

const callRoomSchema = z.object({
  conversationId: z.string().uuid(),
  callId: z.string().uuid(),
});

export const callInviteSchema = callRoomSchema.extend({
  mode: z.enum(["audio", "video"]),
});

export const callActionSchema = callRoomSchema;

export const callDescriptionSchema = callRoomSchema.extend({
  description: z.object({
    type: z.enum(["offer", "answer"]),
    sdp: z.string().min(1).max(16_000),
  }),
});

export const callIceCandidateSchema = callRoomSchema.extend({
  candidate: z.object({
    candidate: z.string().min(1).max(4_096),
    sdpMid: z.string().max(256).nullable().optional(),
    sdpMLineIndex: z.number().int().min(0).max(1_024).nullable().optional(),
    usernameFragment: z.string().max(256).nullable().optional(),
  }),
});