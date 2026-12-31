import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import EmailProvider from "next-auth/providers/email";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./db";
import { Role, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as NextAuthOptions["adapter"],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
    EmailProvider({
      server: process.env.EMAIL_SERVER,
      from: process.env.EMAIL_FROM,
    }),
    ...(process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_CREDENTIALS === "true"
      ? [
          CredentialsProvider({
            id: "dev-credentials",
            name: "Dev login",
            credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
            async authorize(credentials) {
              const email = credentials?.email?.toLowerCase();
              if (!email || !credentials?.password) return null;
              const user = await prisma.user.findUnique({ where: { email } });
              if (!user || user.status === UserStatus.DISABLED) return null;
              const setting = await prisma.setting.findUnique({ where: { key: `dev_password:${email}` } });
              if (!setting) return null;
              const hash = (setting.value as { hash: string }).hash;
              if (!bcrypt.compareSync(credentials.password, hash)) return null;
              return { id: user.id, email: user.email, name: user.name };
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!email) return false;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (!existing) return "/login?error=NotInvited";
      if (existing.status === UserStatus.DISABLED) return "/login?error=Disabled";
      if (existing.status === UserStatus.INVITED) {
        await prisma.user.update({ where: { id: existing.id }, data: { status: UserStatus.ACTIVE } });
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user?.id) {
        token.userId = user.id;
        token.authAt = Date.now();
      }
      if (trigger === "update") token.authAt = Date.now();
      if (token.userId) {
        const dbUser = await prisma.user.findUnique({ where: { id: token.userId as string } });
        if (dbUser) {
          token.role = dbUser.role;
          token.canApprove = dbUser.role === Role.OWNER || dbUser.canApprove;
          token.canPublish = dbUser.role === Role.OWNER || dbUser.canPublish;
          token.locale = dbUser.locale;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.userId) {
        (session.user as { id?: string }).id = token.userId as string;
        (session as { role?: Role }).role = token.role as Role;
        (session as { canApprove?: boolean }).canApprove = Boolean(token.canApprove);
        (session as { canPublish?: boolean }).canPublish = Boolean(token.canPublish);
        (session as { locale?: string }).locale = token.locale as string;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (user.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date(), lastAuthAt: new Date() },
        });
      }
    },
  },
};