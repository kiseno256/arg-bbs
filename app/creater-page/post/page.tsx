'use client'

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase"
import Link from "next/link"
import { RadioOption } from "@/components/RadioOption"
import { useRouter } from "next/navigation"

type KisonThreadItem = {
  id: string;
  title: string;
}

export default function Home() {
  const [publishedAtLocal, setPublishedAtLocal] = useState('');
  const [kisonArg, setKisonArg] = useState<KisonThreadItem[]>([]);
  const [selectedArgId, setSelectedArgId] = useState<string>('');
  const [selected, setSelected] = useState<"true" | "false">("true");
  const [selected2, setSelected2] = useState<"true" | "false">("true");
  const [content, setContent] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const isContentEmpty = content.trim() === '';
  const isSenderNameEmpty = senderName.trim() === '';
  const isDisabled = submitting || isContentEmpty || isSenderNameEmpty || !selectedArgId;

  const router = useRouter();

  const yoyaku = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value === "true" || value === "false") {
      setSelected(value);
    }
  };

  const gmOrAnon = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value === "true" || value === "false") {
      setSelected2(value);
    }
  };

  const reset = () => {
    setPublishedAtLocal('');
    setSelected('true');
    setSelected2('true');
    setContent('');
    setSenderName('');
    setErrorMsg('');
  };

  const handleSend = async () => {
    if (isDisabled) return;
    setSubmitting(true);
    setErrorMsg('');

    const supabase = createClient();
    const insertPayload: {
      thread_id: string;
      author_name: string;
      content: string;
      role: 'GM' | 'anon';
      published_at?: string;
    } = {
      thread_id: selectedArgId,
      author_name: senderName.trim(),
      content: content.trim(),
      role: selected2 === "true" ? 'GM' : 'anon',
    };

    if (selected === "true") {
      if (!publishedAtLocal) {
        setErrorMsg('予約日時を指定してください。');
        setSubmitting(false);
        return;
      }
      const parsedDate = new Date(publishedAtLocal);
      if (Number.isNaN(parsedDate.getTime())) {
        setErrorMsg('日時の形式が不正です。');
        setSubmitting(false);
        return;
      }
      insertPayload.published_at = parsedDate.toISOString();
    }

    const { error } = await supabase.from('posts').insert(insertPayload);

    if (error) {
      console.error(error.message);
      setErrorMsg(`送信に失敗しました: ${error.message}`);
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    reset()
    alert('送信しました')
    router.push('/');
    router.refresh();
  };

  useEffect(() => {
    const checkUser = async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      const currentUser = data.user;
      setLoading(false);
      if (!currentUser) return;

      const { data: data2, error } = await supabase
        .from("threads")
        .select(`
          *,
          args!inner (
            id,
            owner_id
          )
        `)
        .eq("args.owner_id", currentUser.id);

      if (error) {
        console.error('取得エラー:', error.message);
        return;
      }

      const list: KisonThreadItem[] = (data2 ?? []).map((item) => ({
        id: String(item.id),
        title: String(item.title ?? ''),
      }));
      setKisonArg(list);
      if (list.length > 0) {
        setSelectedArgId(String(list[0].id));
      }
    };
    checkUser();
  }, []);

  if (loading) {
    return <main><p>確認中...</p></main>;
  }

  return (
    <main className="p-3 space-y-6">
      <h1 className="text-2xl">投稿する</h1>

      {kisonArg.length === 0 ? (
        <div>
          <p>あなたはまだこの掲示板でスレッドを作っていません。新しいスレッドを作ってください</p>
          <Link href='/creater-page/make-thread' className="underline text-blue-400">
            新しいスレッドを作る
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <section>
            <p>どのスレッドに投稿しますか？</p>
            <select
              className="border-2"
              name="args"
              value={selectedArgId}
              onChange={(e) => setSelectedArgId(e.target.value)}
            >
              {kisonArg.map((arg) => (
                <option key={arg.id} value={arg.id}>
                  {arg.title}
                </option>
              ))}
            </select>
          </section>

          <section>
            <p>予約投稿しますか？</p>
            <RadioOption
              name="yoyaku"
              value="true"
              checked={"true" === selected}
              onChange={yoyaku}
              label="予約投稿する"
            />
            <RadioOption
              name="yoyaku"
              value="false"
              checked={"false" === selected}
              onChange={yoyaku}
              label="すぐプレイヤーに見られるようにする"
            />
            {selected === "true" && (
              <div>
                <input
                  type="datetime-local"
                  className="border-2"
                  value={publishedAtLocal}
                  onChange={(e) => setPublishedAtLocal(e.target.value)}
                />
              </div>
            )}
          </section>

          <section>
            <p>誰として投稿しますか？</p>
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="border-2"
            />
          </section>

          <section>
            <p>ゲームマスターの発言は、背景に色をつけて分かりやすくすることができます。</p>
            <RadioOption
              name="gm-or-anon"
              value="true"
              checked={"true" === selected2}
              onChange={gmOrAnon}
              label="背景に色をつける"
            />
            <RadioOption
              name="gm-or-anon"
              value="false"
              checked={"false" === selected2}
              onChange={gmOrAnon}
              label="背景に色をつけない（一般プレイヤーの発言と同じ見た目）"
            />
          </section>

          <section>
            <p>投稿内容を入力</p>
            <textarea
              className="border-2"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </section>

          {errorMsg && <p className="text-red-500">{errorMsg}</p>}

          <button
            className="border-2 px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            onClick={handleSend}
            disabled={isDisabled}
          >
            {submitting ? '送信中...' : '送信'}
          </button>
        </div>
      )}
    </main>
  );
}