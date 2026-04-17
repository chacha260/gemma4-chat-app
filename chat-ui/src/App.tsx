import { useState, useRef, useEffect } from 'react';

// --- 型定義 ---
type Thread = {
  id: number;
  title: string;
  updatedAt: string;
};

type Message = {
  id?: number;
  role: 'user' | 'ai';
  content: string;
};

const API_BASE = 'http://localhost:3000/api';

export default function App() {
  // --- 状態管理 ---
  const [threads, setThreads] = useState<Thread[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // --- 副作用 (useEffect) ---
  
  // 1. アプリ起動時にスレッド一覧を取得
  useEffect(() => {
    fetchThreads();
  }, []);

  // 2. 選択中のスレッドが変わったらメッセージ履歴を取得
  useEffect(() => {
    if (currentThreadId !== null) {
      fetchMessages(currentThreadId);
    } else {
      setMessages([]); // 選択解除時はクリア
    }
  }, [currentThreadId]);

  // 3. メッセージ追加時やローディング時に一番下へスクロール
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // --- API通信メソッド ---

  // スレッド一覧を取得
  const fetchThreads = async () => {
    try {
      const res = await fetch(`${API_BASE}/threads`);
      if (res.ok) {
        const data = await res.json();
        setThreads(data);
      }
    } catch (error) {
      console.error('スレッドの取得に失敗しました:', error);
    }
  };

  // メッセージ履歴を取得
  const fetchMessages = async (threadId: number) => {
    try {
      const res = await fetch(`${API_BASE}/threads/${threadId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (error) {
      console.error('メッセージの取得に失敗しました:', error);
    }
  };

  // 新しいスレッドを作成
  const createNewThread = async () => {
    try {
      const res = await fetch(`${API_BASE}/threads`, { method: 'POST' });
      if (res.ok) {
        const newThread = await res.json();
        setThreads((prev) => [newThread, ...prev]); // リストの先頭に追加
        setCurrentThreadId(newThread.id); // 作成したスレッドをアクティブに
      }
    } catch (error) {
      console.error('スレッドの作成に失敗しました:', error);
    }
  };

  // メッセージを送信
  const sendMessage = async () => {
    if (!input.trim() || isLoading || currentThreadId === null) return;

    const userText = input;
    const userMessage: Message = { role: 'user', content: userText };
    
    // UIを先に更新（オプティミスティックUI）
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/threads/${currentThreadId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
      });

      if (!response.ok) throw new Error('通信エラー');

      const data = await response.json();
      const aiMessage: Message = { role: 'ai', content: data.reply };
      setMessages((prev) => [...prev, aiMessage]);

      // 最初の発言でタイトルが更新される可能性があるため、裏でスレッド一覧を再取得
      fetchThreads();
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        { role: 'ai', content: '⚠️ エラーが発生しました。バックエンドを確認してください。' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // --- イベントハンドラ ---
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return; // IME変換中のEnterを無視
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 日付フォーマットのヘルパー
  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex h-screen bg-[#fbf1c7] text-[#3c3836] font-sans">
      
      {/* --- サイドバー --- */}
      <aside className="w-64 bg-[#ebdbb2] border-r border-[#d5c4a1] flex flex-col flex-shrink-0">
        {/* ヘッダー＆新規作成ボタン */}
        <div className="p-4 border-b border-[#d5c4a1]">
          <h1 className="text-lg font-bold tracking-tight text-[#b57614] mb-4">Gemma 4 Chat</h1>
          <button 
            onClick={createNewThread}
            className="w-full py-2.5 px-4 bg-[#fbf1c7] border-2 border-[#b57614] text-[#b57614] rounded-xl hover:bg-[#d5c4a1] transition-colors font-bold flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            新しいチャット
          </button>
        </div>

        {/* スレッド一覧 */}
        <nav className="flex-1 overflow-y-auto">
          {threads.map((thread) => (
            <div 
              key={thread.id}
              onClick={() => setCurrentThreadId(thread.id)}
              className={`p-4 cursor-pointer border-b border-[#d5c4a1]/50 transition-colors ${
                currentThreadId === thread.id 
                  ? 'bg-[#fbf1c7] border-l-4 border-l-[#8ec07c]' 
                  : 'hover:bg-[#d5c4a1] border-l-4 border-l-transparent'
              }`}
            >
              <div className="font-semibold truncate text-[#3c3836]">{thread.title}</div>
              <div className="text-xs text-[#928374] mt-1">{formatDate(thread.updatedAt)}</div>
            </div>
          ))}
        </nav>
      </aside>

      {/* --- メインチャットエリア --- */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* スレッドが選択されていない場合 */}
        {currentThreadId === null ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[#928374] p-8 text-center">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-16 h-16 mb-4 text-[#d5c4a1]">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
            </svg>
            <h2 className="text-xl font-bold mb-2 text-[#7c6f64]">会話を始めましょう</h2>
            <p>左側のメニューから「新しいチャット」を作成するか、<br/>過去の会話を選択してください。</p>
          </div>
        ) : (
          <>
            {/* メッセージ一覧 */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[#928374]">
                  Gemma 4 にメッセージを送信してみましょう。
                </div>
              ) : (
                messages.map((msg, index) => (
                  <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-5 py-3 shadow-sm whitespace-pre-wrap leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#689d6a] text-white rounded-br-none'
                        : 'bg-[#f2e5bc] text-[#3c3836] border border-[#d5c4a1] rounded-bl-none'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))
              )}

              {/* ローディング */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-[#f2e5bc] border border-[#d5c4a1] text-[#928374] rounded-2xl rounded-bl-none px-5 py-4 shadow-sm flex items-center space-x-2">
                    <div className="w-2 h-2 bg-[#b57614] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-[#b57614] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-[#b57614] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* 入力エリア */}
            <footer className="p-4 bg-[#ebdbb2] border-t border-[#d5c4a1]">
              <div className="max-w-4xl mx-auto relative flex items-end bg-[#fbf1c7] rounded-xl border border-[#d5c4a1] shadow-inner focus-within:ring-2 focus-within:ring-[#8ec07c] transition-all">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isLoading}
                  placeholder="メッセージを入力 (Enterで送信, Shift+Enterで改行)"
                  className="w-full max-h-48 p-4 bg-transparent resize-none outline-none disabled:opacity-50"
                  rows={1}
                  style={{ minHeight: '56px' }}
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || isLoading}
                  className="m-2 p-2 bg-[#8ec07c] hover:bg-[#689d6a] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                    <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
                  </svg>
                </button>
              </div>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
