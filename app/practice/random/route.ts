import { redirect } from "next/navigation";
import { randomPracticeDay } from "@/lib/practice";

export const dynamic = "force-dynamic";

export function GET() {
  const d = randomPracticeDay();
  redirect(d ? `/practice/${d}` : "/practice");
}
