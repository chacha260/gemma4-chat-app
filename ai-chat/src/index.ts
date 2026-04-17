// src/index.ts
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import ollama from 'ollama'
import { db, messages, threads } from './db'
import { eq, asc, desc } from 'drizzle-orm'

const app = new Hono()
app.use('/api/*', cors())

// 会話一覧の取得（サイドバー用）
app.get('/api/threads', async (c) => {
  const allThreads = await db.select().from(threads).orderBy(desc(threads.updatedAt))
  return c.json(allThreads)
})

// 新しい会話スレッドを作成
app.post('/api/threads', async (c) => {
  const result = await db.insert(threads).values({ title: '新しい会話' }).returning()
  return c.json(result[0])
})

// 特定のスレッドの履歴を取得
app.get('/api/threads/:id/messages', async (c) => {
  const threadId = parseInt(c.req.param('id'))
  const history = await db.select().from(messages).where(eq(messages.threadId, threadId)).orderBy(asc(messages.id))
  return c.json(history)
})

// 特定のスレッドでチャット
app.post('/api/threads/:id/chat', async (c) => {
  const threadId = parseInt(c.req.param('id'))
  const { message: userContent } = await c.req.json()

  // 1. ユーザー発言保存
  await db.insert(messages).values({ threadId, role: 'user', content: userContent })
  
  // 2. 最初の発言ならスレッド名を自動更新（UX向上！）
  if (userContent.length < 20) {
    await db.update(threads).set({ title: userContent }).where(eq(threads.id, threadId))
  }

  // 3. そのスレッドの文脈のみを取得
  const history = await db.select().from(messages).where(eq(messages.threadId, threadId)).orderBy(asc(messages.id))
  const chatContext = history.map(m => ({ role: m.role, content: m.content }))

  // 4. Ollamaに投げる
  const response = await ollama.chat({ model: 'gemma4', messages: chatContext })
  const aiContent = response.message.content

  // 5. AI発言保存
  await db.insert(messages).values({ threadId, role: 'ai', content: aiContent })
  await db.update(threads).set({ updatedAt: new Date() }).where(eq(threads.id, threadId))

  return c.json({ reply: aiContent })
})

serve({ fetch: app.fetch, port: 3000 })
