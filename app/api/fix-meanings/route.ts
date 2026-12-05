import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/authServer";
import { cleanChineseMeaning } from "@/lib/rules";
import { fillMissingMeanings } from "@/lib/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const { weekId } = (await req.json().catch(() => ({}))) as { weekId?: string };
  if (!weekId) return NextResponse.json({ error: "缺少 weekId" }, { status: 400 });

  const admin = createAdminClient();
  const { data: cards } = await admin
    .from("word_cards")
    .select("id, english_word, word_meaning_zh, sentence")
    .eq("week_id", weekId);

  if (!cards?.length) return NextResponse.json({ updated: {} });

  const missing = cards.filter((c) => !cleanChineseMeaning(c.word_meaning_zh));
  if (missing.length === 0) return NextResponse.json({ updated: {} });

  try {
    const rawMap = await fillMissingMeanings(missing);
    const updated: Record<string, string> = {};
    for (const c of missing) {
      const cleaned = cleanChineseMeaning(rawMap[c.id]);
      if (!cleaned) continue;
      updated[c.id] = cleaned;
      await admin
        .from("word_cards")
        .update({ word_meaning_zh: cleaned })
        .eq("id", c.id);
    }
    return NextResponse.json({ updated });
  } catch {
    return NextResponse.json({ updated: {} });
  }
}
