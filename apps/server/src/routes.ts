import { Router } from "express";
import { z } from "zod";
import { db, FieldValue } from "./firebase.js";
import { requireAuth } from "./middleware/auth.js";
import { runCouncil } from "./ai/orchestrator.js";
import type { CouncilInput, Provider, Mode } from "./ai/types.js";

export const api = Router();
api.use(requireAuth);
const providers = ["openai", "gemini", "claude"] as const;
const runSchema = z.object({
  prompt: z.string().trim().min(2).max(12000),
  mode: z.enum(["collaborative", "debate", "delegation"]).default("collaborative"),
  providers: z.array(z.enum(providers)).min(1).max(3).default([...providers]),
  projectId: z.string().optional(),
  conversationId: z.string().optional(),
  rounds: z.number().int().min(0).max(3).optional(),
  maxTokens: z.number().int().min(256).max(4000).optional()
});
const owner = (req: any) => req.user.uid;

api.get("/conversations", async (req, res, next) => {
  try {
    const snap = await db.collection("conversations").where("ownerId", "==", owner(req)).orderBy("updatedAt", "desc").limit(50).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e) { next(e); }
});
api.post("/conversations", async (req, res, next) => {
  try {
    const title = String(req.body?.title || "New council session").slice(0, 120);
    const ref = await db.collection("conversations").add({
      ownerId: owner(req), title, mode: "collaborative", status: "active",
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
    });
    res.status(201).json({ id: ref.id, title });
  } catch (e) { next(e); }
});
api.get("/conversations/:id", async (req, res, next) => {
  try {
    const ref = db.collection("conversations").doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Conversation not found." }); return; }
    const messages = await ref.collection("messages").orderBy("createdAt", "asc").limit(100).get();
    res.json({ id: doc.id, ...doc.data(), messages: messages.docs.map(d => ({ id: d.id, ...d.data() })) });
  } catch (e) { next(e); }
});

api.get("/projects", async (req, res, next) => {
  try {
    const snap = await db.collection("projects").where("ownerId", "==", owner(req)).orderBy("updatedAt", "desc").limit(50).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e) { next(e); }
});
api.post("/projects", async (req, res, next) => {
  try {
    const name = z.string().trim().min(1).max(100).parse(req.body?.name);
    const ref = await db.collection("projects").add({
      ownerId: owner(req), name, description: String(req.body?.description || "").slice(0, 1000),
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
    });
    res.status(201).json({ id: ref.id, name });
  } catch (e) { next(e); }
});
api.get("/projects/:id/memory", async (req, res, next) => {
  try {
    const project = await db.collection("projects").doc(req.params.id).get();
    if (!project.exists || project.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Project not found." }); return; }
    const snap = await project.ref.collection("memory").orderBy("createdAt", "desc").limit(100).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e) { next(e); }
});
api.post("/projects/:id/memory", async (req, res, next) => {
  try {
    const project = await db.collection("projects").doc(req.params.id).get();
    if (!project.exists || project.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Project not found." }); return; }
    const body = z.object({ title: z.string().trim().min(1).max(160), content: z.string().trim().min(1).max(8000), source: z.string().max(80).default("user"), verified: z.boolean().default(false) }).parse(req.body);
    const ref = await project.ref.collection("memory").add({ ...body, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    res.status(201).json({ id: ref.id, ...body });
  } catch (e) { next(e); }
});
api.delete("/projects/:id/memory/:memoryId", async (req, res, next) => {
  try {
    const project = await db.collection("projects").doc(req.params.id).get();
    if (!project.exists || project.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Project not found." }); return; }
    await project.ref.collection("memory").doc(req.params.memoryId).delete();
    res.status(204).end();
  } catch (e) { next(e); }
});
api.post("/projects/:id/decisions", async (req, res, next) => {
  try {
    const project = await db.collection("projects").doc(req.params.id).get();
    if (!project.exists || project.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Project not found." }); return; }
    const body = z.object({ title: z.string().trim().min(1).max(160), decision: z.string().trim().min(1).max(8000), rationale: z.string().max(4000).default(""), status: z.enum(["proposed", "accepted", "rejected"]).default("proposed") }).parse(req.body);
    const ref = await project.ref.collection("decisions").add({ ...body, createdAt: FieldValue.serverTimestamp() });
    res.status(201).json({ id: ref.id, ...body });
  } catch (e) { next(e); }
});

api.post("/council/run", async (req, res, next) => {
  try {
    const input = runSchema.parse(req.body) as CouncilInput;
    let projectContext = "";
    if (input.projectId) {
      const project = await db.collection("projects").doc(input.projectId).get();
      if (!project.exists || project.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Project not found." }); return; }
      const memories = await project.ref.collection("memory").orderBy("createdAt", "desc").limit(30).get();
      projectContext = memories.docs.map(d => {
        const m = d.data(); return `- [${m.verified ? "verified" : "unverified"}] ${m.title}: ${m.content}`;
      }).join("\n");
    }
    let conversationRef;
    if (input.conversationId) {
      conversationRef = db.collection("conversations").doc(input.conversationId);
      const doc = await conversationRef.get();
      if (!doc.exists || doc.data()?.ownerId !== owner(req)) { res.status(404).json({ error: "Conversation not found." }); return; }
    } else {
      conversationRef = await db.collection("conversations").add({
        ownerId: owner(req), title: input.prompt.slice(0, 80), mode: input.mode, status: "running",
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
      });
    }
    const runRef = await conversationRef.collection("runs").add({
      ownerId: owner(req), mode: input.mode, status: "running", prompt: input.prompt,
      createdAt: FieldValue.serverTimestamp()
    });
    await conversationRef.collection("messages").add({
      ownerId: owner(req), role: "user", content: input.prompt, createdAt: FieldValue.serverTimestamp()
    });
    const result = await runCouncil(input, projectContext);
    const runStatus = result.finalStatus === "success" ? "completed" : "partial";
    await runRef.set({ status: runStatus, agents: result.agents, rounds: result.rounds,
      finalAnswer: result.finalAnswer, finalError: result.finalError || null,
      completedAt: FieldValue.serverTimestamp() }, { merge: true });
    await conversationRef.collection("messages").add({
      ownerId: owner(req), role: "assistant", content: result.finalAnswer || "The council could not produce a final synthesis.",
      runId: runRef.id, createdAt: FieldValue.serverTimestamp()
    });
    await conversationRef.set({ status: "active", mode: input.mode, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    res.json({ conversationId: conversationRef.id, runId: runRef.id, ...result });
  } catch (e) { next(e); }
});
