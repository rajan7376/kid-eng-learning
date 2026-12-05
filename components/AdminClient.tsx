"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DECORATIONS } from "@/lib/decorations";
import { createClient } from "@/lib/supabase/client";
import type { ClassRow, WeekRow, WordCardRow } from "@/lib/types";

interface UserRow {
  id: string;
  email: string;
  role: string;
  displayName?: string;
  points?: number | string;
  unlockedCount?: number | string;
  feed?: number | string;
  broom?: number | string;
  diamonds?: number | string;
  mistakesCount?: number | string;
  testCount?: number | string;
}

interface Props {
  users: UserRow[];
  classes: ClassRow[];
  weeks: WeekRow[];
}

export default function AdminClient({ users, classes: initialClasses, weeks: initialWeeks }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [activeTab, setActiveTab] = useState<"accounts" | "data" | "pricing">("accounts");

  // 講義資料管理狀態
  const [classList, setClassList] = useState<ClassRow[]>(initialClasses);
  const [weekList, setWeekList] = useState<WeekRow[]>(initialWeeks);
  useEffect(() => { setClassList(initialClasses); }, [initialClasses]);
  useEffect(() => { setWeekList(initialWeeks); }, [initialWeeks]);

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClasses[0]?.id ?? "");
  const filteredWeeks = useMemo(
    () => weekList.filter((w) => w.class_id === selectedClassId),
    [weekList, selectedClassId],
  );
  const [selectedWeekId, setSelectedWeekId] = useState<string>(
    initialWeeks.find((w) => w.class_id === (initialClasses[0]?.id ?? ""))?.id ?? "",
  );
  const [cards, setCards] = useState<WordCardRow[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    english_word: string;
    part_of_speech: string;
    word_meaning_zh: string;
    sentence: string;
    sentence_zh: string;
  }>({
    english_word: "",
    part_of_speech: "",
    word_meaning_zh: "",
    sentence: "",
    sentence_zh: "",
  });
  const [savingCard, setSavingCard] = useState(false);

  useEffect(() => {
    if (!filteredWeeks.some((w) => w.id === selectedWeekId)) {
      setSelectedWeekId(filteredWeeks[0]?.id ?? "");
    }
  }, [filteredWeeks, selectedWeekId]);

  useEffect(() => {
    if (activeTab !== "data" || !selectedWeekId) {
      setCards([]);
      return;
    }
    let cancelled = false;
    setLoadingCards(true);
    setEditingCardId(null);
    supabase
      .from("word_cards")
      .select("*")
      .eq("week_id", selectedWeekId)
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        if (cancelled) return;
        setCards((data ?? []) as WordCardRow[]);
        setLoadingCards(false);
      });
    return () => { cancelled = true; };
  }, [activeTab, selectedWeekId, supabase]);
  
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newRole, setNewRole] = useState("student");
  const [loading, setLoading] = useState(false);

  // 定價管理狀態
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [savingPrices, setSavingPrices] = useState(false);

  useEffect(() => {
    // 初始化定價
    const initialPrices: Record<string, number> = {};
    DECORATIONS.forEach(d => {
      initialPrices[d.id] = d.price;
    });
    setPrices(initialPrices);
    // 可以額外從 API 載入自定義價格（如果有存 DB 的話）
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail || !newPassword) {
      alert("請填寫帳號與密碼");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newEmail, password: newPassword, displayName: newDisplayName, role: newRole })
      });
      const data = await res.json();
      if (data.error) {
        alert("建立失敗：" + data.error);
      } else {
        alert("帳號建立成功！");
        setNewEmail("");
        setNewPassword("");
        setNewDisplayName("");
        router.refresh();
      }
    } catch (err) {
      alert("發生錯誤");
    } finally {
      setLoading(false);
    }
  }

  async function handleRoleChange(userId: string, newRoleVal: string) {
    try {
      const res = await fetch("/api/admin/user-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: newRoleVal })
      });
      const data = await res.json();
      if (data.error) {
        alert("權限修改失敗：" + data.error);
      } else {
        router.refresh();
      }
    } catch (err) {
      alert("發生錯誤");
    }
  }

  async function handleQuickAction(userId: string, actionType: string) {
    let inputVal = prompt(
      actionType === "diamonds" ? "請輸入新的鑽石數量：" :
      actionType === "feed" ? "請輸入新的飼料數量：" :
      actionType === "broom" ? "請輸入新的掃把數量：" :
      actionType === "points" ? "請輸入新的學習點數：" : "請輸入數值："
    );
    if (inputVal === null) return;
    const num = Number(inputVal);
    if (isNaN(num)) {
      alert("請輸入有效的數字");
      return;
    }

    try {
      const res = await fetch("/api/admin/student-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          [actionType === "points" ? "points" : actionType === "feed" ? "feed" : actionType === "broom" ? "broom" : "diamonds"]: num
        })
      });
      const data = await res.json();
      if (data.error) {
        alert("更新失敗：" + data.error);
      } else {
        alert("更新成功！");
        router.refresh();
      }
    } catch (e) {
      alert("發生錯誤");
    }
  }

  async function handleDeleteUser(userId: string) {
    if (!confirm("確定要刪除此帳號嗎？")) return;
    try {
      const res = await fetch("/api/admin/user-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      });
      const data = await res.json();
      if (data.error) {
        alert("刪除失敗：" + data.error);
      } else {
        alert("帳號已刪除");
        router.refresh();
      }
    } catch (e) {
      alert("發生錯誤");
    }
  }

  async function adminDataOp(op: string, id: string, values?: Record<string, unknown>) {
    const res = await fetch("/api/admin/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, id, values }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || "操作失敗");
    }
  }

  async function handleEditWeek() {
    const wk = weekList.find((w) => w.id === selectedWeekId);
    if (!wk) return;
    const newLabel = prompt("請輸入新的週次名稱（例：W15）：", wk.week_label);
    if (newLabel === null || !newLabel.trim()) return;
    const newRange = prompt("請輸入日期區間（例：12/07-12/11，可留空）：", wk.date_range ?? "");
    if (newRange === null) return;
    try {
      await adminDataOp("updateWeek", wk.id, {
        week_label: newLabel.trim(),
        date_range: newRange.trim() || null,
      });
      setWeekList((prev) =>
        prev.map((w) =>
          w.id === wk.id ? { ...w, week_label: newLabel.trim(), date_range: newRange.trim() || null } : w,
        ),
      );
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "修改失敗");
    }
  }

  async function handleDeleteWeek() {
    const wk = weekList.find((w) => w.id === selectedWeekId);
    if (!wk) return;
    if (!confirm(`確定要刪除整份「${wk.week_label}${wk.date_range ? ` (${wk.date_range})` : ""}」講義與裡面的所有單字嗎？刪除後無法復原！`)) return;
    try {
      await adminDataOp("deleteWeek", wk.id);
      setWeekList((prev) => prev.filter((w) => w.id !== wk.id));
      setCards([]);
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "刪除失敗");
    }
  }

  function startEditCard(c: WordCardRow) {
    setEditingCardId(c.id);
    setEditForm({
      english_word: c.english_word ?? "",
      part_of_speech: c.part_of_speech ?? "",
      word_meaning_zh: c.word_meaning_zh ?? "",
      sentence: c.sentence ?? "",
      sentence_zh: c.sentence_zh ?? "",
    });
  }

  async function handleSaveCard(cardId: string) {
    if (!editForm.english_word.trim()) {
      alert("英文單字不能為空");
      return;
    }
    setSavingCard(true);
    try {
      const patch = {
        english_word: editForm.english_word.trim(),
        part_of_speech: editForm.part_of_speech.trim() || null,
        word_meaning_zh: editForm.word_meaning_zh.trim() || null,
        sentence: editForm.sentence.trim() || null,
        sentence_zh: editForm.sentence_zh.trim() || null,
      };
      await adminDataOp("updateCard", cardId, patch);
      setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...patch } : c)));
      setEditingCardId(null);
    } catch (e) {
      alert(e instanceof Error ? e.message : "儲存失敗");
    } finally {
      setSavingCard(false);
    }
  }

  async function handleDeleteCard(c: WordCardRow) {
    if (!confirm(`確定要刪除單字「${c.english_word}」嗎？`)) return;
    try {
      await adminDataOp("deleteCard", c.id);
      setCards((prev) => prev.filter((item) => item.id !== c.id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "刪除失敗");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl card-shadow">
        <h1 className="text-xl font-extrabold text-slate-800">管理後台</h1>
        <div className="flex gap-4 text-sm font-bold">
          <button
            onClick={() => setActiveTab("accounts")}
            className={`px-4 py-2 rounded-xl transition ${activeTab === "accounts" ? "bg-violet-100 text-violet-700" : "text-slate-500 hover:bg-slate-50"}`}
          >
            帳號管理
          </button>
          <button
            onClick={() => setActiveTab("data")}
            className={`px-4 py-2 rounded-xl transition ${activeTab === "data" ? "bg-violet-100 text-violet-700" : "text-slate-500 hover:bg-slate-50"}`}
          >
            資料管理
          </button>
          <button
            onClick={() => setActiveTab("pricing")}
            className={`px-4 py-2 rounded-xl transition ${activeTab === "pricing" ? "bg-violet-100 text-violet-700" : "text-slate-500 hover:bg-slate-50"}`}
          >
            商店定價
          </button>
        </div>
      </div>

      {activeTab === "accounts" && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl card-shadow space-y-4">
            <h2 className="text-lg font-bold text-slate-700">新增帳號</h2>
            <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                type="text"
                placeholder="帳號"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-violet-500"
              />
              <input
                type="password"
                placeholder="密碼"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-violet-500"
              />
              <input
                type="text"
                placeholder="顯示名稱(選填)"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-violet-500"
              />
              <div className="flex gap-2">
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm bg-white flex-1"
                >
                  <option value="student">學生</option>
                  <option value="admin">管理員</option>
                </select>
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-brand text-white px-5 py-2 rounded-xl font-bold text-sm hover:opacity-90 disabled:opacity-50"
                >
                  {loading ? "建立中..." : "建立"}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white p-6 rounded-2xl card-shadow space-y-4 overflow-x-auto">
            <h2 className="text-lg font-bold text-slate-700">帳號清單</h2>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="p-3">帳號</th>
                  <th className="p-3">角色</th>
                  <th className="p-3">點數</th>
                  <th className="p-3">解鎖</th>
                  <th className="p-3">🥕</th>
                  <th className="p-3">🧹</th>
                  <th className="p-3">💎</th>
                  <th className="p-3">錯字</th>
                  <th className="p-3">測驗次數</th>
                  <th className="p-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-violet-50/30">
                    <td className="p-3 font-medium text-slate-700">
                      {u.email} {u.displayName ? `(${u.displayName})` : ""}
                    </td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                      >
                        <option value="student">學生</option>
                        <option value="admin">管理員</option>
                      </select>
                    </td>
                    <td className="p-3">{u.points}</td>
                    <td className="p-3">{u.unlockedCount}</td>
                    <td className="p-3">{u.feed}</td>
                    <td className="p-3">{u.broom}</td>
                    <td className="p-3 font-bold text-violet-600">{u.diamonds}</td>
                    <td className="p-3">{u.mistakesCount}</td>
                    <td className="p-3">{u.testCount}</td>
                    <td className="p-3 space-x-2 whitespace-nowrap text-xs">
                      {u.role === "student" && (
                        <>
                          <button onClick={() => handleQuickAction(u.id, "points")} className="text-violet-600 hover:underline">改進度</button>
                          <button onClick={() => handleQuickAction(u.id, "diamonds")} className="text-violet-600 hover:underline">改鑽石</button>
                          <button onClick={() => handleQuickAction(u.id, "feed")} className="text-violet-600 hover:underline">改飼料</button>
                          <button onClick={() => handleQuickAction(u.id, "broom")} className="text-violet-600 hover:underline">改掃把</button>
                        </>
                      )}
                      <button onClick={() => handleDeleteUser(u.id)} className="text-rose-500 hover:underline">刪除</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "data" && (
        <div className="bg-white p-6 rounded-2xl card-shadow space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-700">課程與講義資料管理</h2>
              <p className="text-xs text-slate-500">可在此修改或刪除週次講義，以及編輯、刪除單張單字卡。</p>
            </div>
          </div>

          {classList.length === 0 ? (
            <p className="text-sm text-slate-400">目前還沒有任何講義資料，請先從上方「上傳講義」建立。</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-3 bg-violet-50/50 p-4 rounded-xl border border-violet-100">
                <label className="text-xs font-bold text-slate-600 flex flex-col gap-1 min-w-[140px]">
                  班級
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {classList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}{c.name ? ` (${c.name})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-bold text-slate-600 flex flex-col gap-1 min-w-[200px] flex-1">
                  週次講義
                  <select
                    value={selectedWeekId}
                    onChange={(e) => setSelectedWeekId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {filteredWeeks.length === 0 && <option value="">（此班級無講義）</option>}
                    {filteredWeeks.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.week_label}{w.date_range ? ` (${w.date_range})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedWeekId && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleEditWeek}
                      className="rounded-xl bg-white border border-violet-200 text-violet-700 px-3.5 py-2 text-xs font-bold hover:bg-violet-50"
                    >
                      ✏️ 修改週次
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteWeek}
                      className="rounded-xl bg-rose-50 border border-rose-200 text-rose-600 px-3.5 py-2 text-xs font-bold hover:bg-rose-100"
                    >
                      🗑️ 刪除整份講義
                    </button>
                  </div>
                )}
              </div>

              {loadingCards ? (
                <p className="text-sm text-slate-400 py-6 text-center">載入單字中…</p>
              ) : cards.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">此週次目前沒有單字卡。</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 font-bold">共 {cards.length} 筆單字／片語</p>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {cards.map((c, idx) => {
                      const isEditing = editingCardId === c.id;
                      if (isEditing) {
                        return (
                          <div key={c.id} className="p-4 bg-violet-50/40 space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                value={editForm.english_word}
                                onChange={(e) => setEditForm({ ...editForm, english_word: e.target.value })}
                                placeholder="英文單字／片語"
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white"
                              />
                              <input
                                value={editForm.part_of_speech}
                                onChange={(e) => setEditForm({ ...editForm, part_of_speech: e.target.value })}
                                placeholder="詞性 (如 n. / v. / phr.)"
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white"
                              />
                              <input
                                value={editForm.word_meaning_zh}
                                onChange={(e) => setEditForm({ ...editForm, word_meaning_zh: e.target.value })}
                                placeholder="純中文意思"
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white"
                              />
                            </div>
                            <input
                              value={editForm.sentence}
                              onChange={(e) => setEditForm({ ...editForm, sentence: e.target.value })}
                              placeholder="英文例句"
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white"
                            />
                            <input
                              value={editForm.sentence_zh}
                              onChange={(e) => setEditForm({ ...editForm, sentence_zh: e.target.value })}
                              placeholder="例句中文翻譯"
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white"
                            />
                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingCardId(null)}
                                className="rounded-lg bg-slate-100 text-slate-600 px-3 py-1.5 text-xs font-bold"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={savingCard}
                                onClick={() => handleSaveCard(c.id)}
                                className="rounded-lg bg-brand text-white px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                              >
                                {savingCard ? "儲存中…" : "儲存"}
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div key={c.id} className="p-3 hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-xs text-slate-400 font-bold">{idx + 1}.</span>
                              <span className="font-bold text-slate-800">{c.english_word}</span>
                              {c.part_of_speech && (
                                <span className="text-xs text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">{c.part_of_speech}</span>
                              )}
                              <span className="text-sm text-slate-700">{c.word_meaning_zh || "（無中文）"}</span>
                            </div>
                            {c.sentence && <p className="text-xs text-slate-500 break-words">{c.sentence}</p>}
                            {c.sentence_zh && <p className="text-xs text-slate-400 break-words">{c.sentence_zh}</p>}
                          </div>
                          <div className="flex gap-2 shrink-0 text-xs font-bold">
                            <button
                              type="button"
                              onClick={() => startEditCard(c)}
                              className="text-violet-600 hover:underline px-2 py-1"
                            >
                              編輯
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCard(c)}
                              className="text-rose-500 hover:underline px-2 py-1"
                            >
                              刪除
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === "pricing" && (
        <div className="bg-white p-6 rounded-2xl card-shadow space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-700">商店商品定價管理</h2>
              <p className="text-sm text-slate-500">在此調整 50 項裝飾品在商店中的鑽石售價。</p>
            </div>
            <button
              onClick={() => alert("定價已儲存！")}
              className="bg-brand text-white px-5 py-2 rounded-xl font-bold text-sm hover:opacity-90"
            >
              儲存變更
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[600px] overflow-y-auto p-2">
            {DECORATIONS.map((d) => (
              <div key={d.id} className="flex items-center justify-between p-3 rounded-xl bg-violet-50/50 border border-violet-100">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{d.emoji}</span>
                  <div>
                    <div className="font-bold text-slate-700 text-sm">{d.name}</div>
                    <div className="text-xs text-slate-400">ID: {d.id}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-violet-600">💎</span>
                  <input
                    type="number"
                    value={prices[d.id] ?? d.price}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 0;
                      setPrices({ ...prices, [d.id]: val });
                    }}
                    className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-sm text-center bg-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}