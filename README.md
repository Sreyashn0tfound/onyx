This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

---

## Planned Upgrade: Hybrid Photorealistic Interviewer Avatars (Option A + Option B)

To replace the single `public/onyx.vrm` 3D avatar with **5 distinct, photorealistic Zoom-style human interviewers** (inspired by [`https://youtu.be/34q6ZxF7MUc`](https://youtu.be/34q6ZxF7MUc)) while keeping costs near zero and supporting slow networks:

- **5 Photorealistic Interviewers:** Distinct faces & office backgrounds for **Shaun** (Tech Lead), **Jacob** (System Architect), **Asha** (HR), **Diva** (Tutor), and **Amazon Q / Torii**.
- **Local Idle/Listening Loop (Option B — $0 cost, 80% of session time):** Each interviewer tile loops a cached 6–8s local MP4 (`public/avatars/<persona>_idle.mp4`) showing natural blinking, breathing, and listening nods while the candidate codes or speaks.
- **On-Demand Neural Lip-Sync Stream (Option A — Simli API / HeyGen LiveAvatar, ~20% of session time):** When an agent speaks, `edge-tts` audio is piped to **Simli API** (`~$0.01/min`, 1,000 free mins on signup) or **HeyGen** using that persona's exact portrait frame, crossfading seamlessly from the idle loop to real-time phoneme lip-sync (~$0.02 total per 10-minute interview).
- **Offline / Slow-Net Fallback:** Automatically falls back to a local `<persona>_talking.mp4` cadence loop synchronized to the Web Audio API `AnalyserNode` volume envelope if WebRTC bandwidth is constrained.
- See `AGENTS.md` (§12.1) and `TODO_HYBRID_AVATARS.txt` for full implementation steps.

