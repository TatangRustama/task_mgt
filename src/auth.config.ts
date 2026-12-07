import type { NextAuthConfig } from "next-auth";

function stripLoopbackAuthUrl() {
  for (const key of ["AUTH_URL", "NEXTAUTH_URL"] as const) {
    const value = process.env[key];
    if (!value) continue;
    try {
      const host = new URL(value).hostname;
      if (host === "localhost" || host === "127.0.0.1") delete process.env[key];
    } catch {
      /* keep malformed values */
    }
  }
}

stripLoopbackAuthUrl();

export const authConfig = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.opdAdmin = Boolean(user.opdAdmin);
        token.superAdmin = Boolean(user.superAdmin);
        token.verifikatorBkd = Boolean(user.verifikatorBkd);
        token.jabatan = user.jabatan;
        token.unitId = user.unitId;
        token.nip = user.nip;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as typeof session.user.role;
        session.user.opdAdmin = Boolean(token.opdAdmin);
        session.user.superAdmin = Boolean(token.superAdmin);
        session.user.verifikatorBkd = Boolean(token.verifikatorBkd);
        session.user.jabatan = (token.jabatan as typeof session.user.jabatan) ?? null;
        session.user.unitId = (token.unitId as string | null) ?? null;
        session.user.nip = token.nip as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
