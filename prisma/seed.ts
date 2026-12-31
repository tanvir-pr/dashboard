import {
  ActorType,
  CadenceMode,
  IdeaStatus,
  LicenseType,
  NodeKind,
  PackagingStatus,
  Platform,
  QcStatus,
  RenderJobStatus,
  Role,
  SoundType,
  AssetType,
  UserStatus,
  VideoStatus,
  ReviewDecision,
  SpecSource,
  PublishMethod,
  PostStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/db";
import { putObject } from "../src/lib/storage";
import { sha256Hex } from "../src/lib/hash";
import { generateApiKey, hashApiKey } from "../src/lib/agent-auth";
import { generateCadenceSlots } from "../src/lib/cadence";
import bcrypt from "bcryptjs";
import { execSync } from "child_process";
import { readFileSync, mkdirSync } from "fs";
import os from "os";
import path from "path";

const OWNER_EMAIL = (process.env.OWNER_EMAIL ?? "owner@example.test").toLowerCase();

async function main() {
  mkdirSync(path.join(process.env.STORAGE_LOCAL_PATH ?? "./storage"), { recursive: true });

  await prisma.auditLog.deleteMany();
  await prisma.metricSnapshot.deleteMany();
  await prisma.platformPost.deleteMany();
  await prisma.publishConfirmation.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.render.deleteMany();
  await prisma.renderJob.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.package.deleteMany();
  await prisma.sceneSpec.deleteMany();
  await prisma.beatSheet.deleteMany();
  await prisma.statusChange.deleteMany();
  await prisma.calendarSlot.deleteMany();
  await prisma.video.deleteMany();
  await prisma.idea.deleteMany();
  await prisma.pageMember.deleteMany();
  await prisma.platformAccount.deleteMany();
  await prisma.page.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.renderNode.deleteMany();
  await prisma.sound.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.license.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.invite.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  const owner = await prisma.user.create({
    data: {
      email: OWNER_EMAIL,
      name: "Tanvir Hasan (Owner)",
      role: Role.OWNER,
      status: UserStatus.ACTIVE,
      lastAuthAt: new Date(),
    },
  });

  const users = await Promise.all(
    [
      ["admin@example.test", Role.ADMIN, "Admin User"],
      ["editor@example.test", Role.EDITOR, "Editor"],
      ["reviewer@example.test", Role.REVIEWER, "Reviewer"],
      ["viewer@example.test", Role.VIEWER, "Viewer"],
    ].map(([email, role, name]) =>
      prisma.user.create({
        data: { email, name, role: role as Role, status: UserStatus.ACTIVE, lastAuthAt: new Date() },
      }),
    ),
  );

  const devPassword = "password123";
  for (const u of [owner, ...users]) {
    await prisma.setting.create({
      data: {
        key: `dev_password:${u.email}`,
        value: { hash: bcrypt.hashSync(devPassword, 10) },
      },
    });
  }

  const pageDefs = [
    { slug: "mothers-warmth", name: "Mother's Warmth", nameBn: "মায়ের উষ্ণতা" },
    { slug: "two-little-steps", name: "Two Little Steps", nameBn: "দুইটা ছোট পা" },
    { slug: "one-more-step", name: "One More Step", nameBn: "আরেক পা" },
  ];

  for (const def of pageDefs) {
    const page = await prisma.page.create({
      data: {
        slug: def.slug,
        name: def.name,
        nameBn: def.nameBn,
        niche: "Voiceless 2D minimal stories",
        cadenceMode: CadenceMode.EVERY_N_DAYS,
        cadenceIntervalDays: 10,
        cadenceAnchorDate: new Date("2026-01-01"),
        platforms: [Platform.YOUTUBE_SHORTS, Platform.FACEBOOK_REELS, Platform.INSTAGRAM_REELS, Platform.TIKTOK],
        assignedAgent: "Love Story",
      },
    });
    for (const platform of page.platforms) {
      await prisma.platformAccount.create({
        data: { pageId: page.id, platform, handle: `@${def.slug}`, apiEnabled: false },
      });
    }
    const slots = generateCadenceSlots(page, 4);
    for (const plannedAt of slots.slice(0, 3)) {
      await prisma.calendarSlot.create({
        data: { pageId: page.id, plannedAt, generatedBy: "cadence" },
      });
    }
    if (def.slug === "mothers-warmth") {
      const idea = await prisma.idea.create({
        data: {
          pageId: page.id,
          title: "One Umbrella",
          titleBn: "একটিই ছাতা",
          summary: "Sharing one umbrella in the rain",
          status: IdeaStatus.ASSIGNED,
          source: "Love Story",
          createdByType: ActorType.AGENT,
        },
      });
      const video = await prisma.video.create({
        data: {
          code: "MW-2027-001",
          pageId: page.id,
          ideaId: idea.id,
          title: "One Umbrella",
          status: VideoStatus.IN_REVIEW,
          plannedPublishAt: new Date("2027-01-15T18:00:00Z"),
        },
      });

      const license = await prisma.license.create({
        data: { type: LicenseType.ORIGINAL, notes: "SEED — not for production" },
      });
      await prisma.asset.create({
        data: {
          key: "stickman-default",
          name: "Default stickman",
          type: AssetType.CHARACTER,
          storageKey: "assets/stickman.svg",
          licenseId: license.id,
          uploadedByType: ActorType.SYSTEM,
        },
      });
      await prisma.sound.create({
        data: {
          key: "tone-soft-pad",
          name: "Soft pad",
          type: SoundType.TONE,
          storageKey: "sounds/tone.mp3",
          licenseId: license.id,
        },
      });

      const specContent = sampleSpec(video.code, page.slug);
      const specSha = sha256Hex(JSON.stringify(specContent));
      const spec = await prisma.sceneSpec.create({
        data: {
          videoId: video.id,
          version: 1,
          content: specContent as object,
          specSha256: specSha,
          isValid: true,
          source: SpecSource.DASHBOARD,
          authorType: ActorType.USER,
          authorId: users[1].id,
        },
      });

      const mp4Path = path.join(os.tmpdir(), "seed-test.mp4");
      execSync(
        `ffmpeg -y -f lavfi -i color=c=black:s=1080x1920:d=5 -r 30 -c:v libx264 -pix_fmt yuv420p -an "${mp4Path}"`,
        { stdio: "ignore" },
      );
      const mp4 = readFileSync(mp4Path);
      const storageKey = `renders/${video.code}/v1/final.mp4`;
      await putObject(storageKey, mp4);
      const fileHash = sha256Hex(mp4);

      const job = await prisma.renderJob.create({
        data: {
          videoId: video.id,
          specId: spec.id,
          status: RenderJobStatus.SUCCEEDED,
          requestedByType: ActorType.USER,
          requestedById: users[1].id,
        },
      });

      const render = await prisma.render.create({
        data: {
          videoId: video.id,
          specId: spec.id,
          jobId: job.id,
          nodeKind: NodeKind.MANUAL_UPLOAD,
          storageKey,
          fileName: "final.mp4",
          fileSizeBytes: BigInt(mp4.length),
          sha256: fileHash,
          durationSec: 5,
          width: 1080,
          height: 1920,
          fps: 30,
          videoCodec: "h264",
          hasAudio: false,
          qcStatus: QcStatus.PASSED,
        },
      });

      await prisma.video.update({
        where: { id: video.id },
        data: { currentSpecId: spec.id, candidateRenderId: render.id },
      });

      const ytAccount = await prisma.platformAccount.findFirst({
        where: { pageId: page.id, platform: Platform.YOUTUBE_SHORTS },
      });
      if (ytAccount) {
        await prisma.platformPost.create({
          data: {
            videoId: video.id,
            accountId: ytAccount.id,
            platform: Platform.YOUTUBE_SHORTS,
            method: PublishMethod.MANUAL,
            status: PostStatus.MANUAL_PENDING,
          },
        });
      }

      for (const platform of page.platforms) {
        await prisma.package.create({
          data: {
            videoId: video.id,
            platform,
            status: PackagingStatus.READY,
            title: "One Umbrella #Shorts",
            caption: "A quiet story about sharing.",
            hashtags: ["#Shorts", "#story"],
            updatedByType: ActorType.USER,
            updatedById: users[1].id,
          },
        });
      }

      const approvedVideo = await prisma.video.create({
        data: {
          code: "MW-2027-002",
          pageId: page.id,
          title: "Ready to publish",
          status: VideoStatus.PACKAGED,
          candidateRenderId: render.id,
        },
      });
      await prisma.approval.create({
        data: {
          videoId: approvedVideo.id,
          renderId: render.id,
          decision: ReviewDecision.APPROVED,
          fileSha256: fileHash,
          specSha256: specSha,
          decidedById: owner.id,
        },
      });
      for (const platform of page.platforms) {
        const pkg = await prisma.package.create({
          data: {
            videoId: approvedVideo.id,
            platform,
            status: PackagingStatus.READY,
            title: "Ready story",
            caption: "Packaged",
            hashtags: ["#Shorts"],
            updatedByType: ActorType.USER,
          },
        });
        void pkg;
      }
    }
  }

  const nodeToken = `vk_node_${randomNode()}`;
  const nodePrefix = nodeToken.split("_")[2];
  await prisma.renderNode.create({
    data: {
      name: "tanvir-laptop",
      kind: NodeKind.LAPTOP,
      tokenPrefix: nodePrefix,
      tokenHash: hashApiKey(nodeToken),
    },
  });

  const agent = generateApiKey();
  await prisma.apiKey.create({
    data: {
      name: "Love Story Agent",
      agentLabel: "Love Story",
      prefix: agent.prefix,
      keyHash: hashApiKey(agent.full),
      scopes: ["ideas:write", "specs:write", "packaging:write", "renders:request", "videos:read"],
      pageIds: [],
      createdById: owner.id,
    },
  });

  console.log("\n=== Seed complete ===");
  console.log(`Owner login (${OWNER_EMAIL}) / password: ${devPassword}  (ALLOW_DEV_CREDENTIALS=true)`);
  console.log(`Agent API key (save now): ${agent.full}`);
  console.log(`Node token (save now): ${nodeToken}`);
}

function randomNode() {
  return Math.random().toString(16).slice(2, 10);
}

function sampleSpec(videoId: string, page: string) {
  const shots = [];
  for (let i = 0; i < 8; i++) {
    const start = i * 0.625;
    const end = (i + 1) * 0.625;
    shots.push({
      id: `s${i + 1}`,
      startSec: start,
      endSec: end,
      beat: i === 0 ? "hook" : i === 7 ? "loop-ending" : "setup",
      actors: [{ asset: "stickman-default", x: 0.5, y: 0.6, motion: "idle" }],
    });
  }
  return {
    schemaVersion: "1.0",
    videoId,
    page,
    version: 1,
    fps: 30,
    width: 1080,
    height: 1920,
    durationSec: 5,
    background: "#000000",
    language: "bn",
    shots,
    audio: { targetLufs: -14, truePeakDb: -2, musicBed: { asset: "tone-soft-pad" } },
    cover: { atSec: 1 },
  };
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });