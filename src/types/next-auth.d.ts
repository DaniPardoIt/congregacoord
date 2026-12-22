import type { DefaultSession } from "next-auth";
import type { Rol } from "@/db/schema";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      congregacionId: number | null;
      rol: Rol;
      debeCambiarPassword: boolean;
    } & DefaultSession["user"];
  }
}
