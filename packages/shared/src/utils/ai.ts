import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { decryptKey } from './crypto';

export async function generateText(prompt: string, userContext: any): Promise<string> {
  const { provider, key } = detectProvider(userContext.geminiKeyEnc || userContext.geminiKey || userContext.aiKeyEnc);

  if (provider === 'gemini') {
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  }

  if (provider === 'openai') {
    const client = new OpenAI({ apiKey: key });
    const res = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
    });
    return res.choices[0].message.content!;
  }

  if (provider === 'claude') {
    const client = new Anthropic({ apiKey: key });
    const res = await client.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    });
    // @ts-ignore
    return res.content[0].text;
  }
  
  throw new Error('Unknown AI provider');
}

export async function generateEmbedding(text: string, userContext: any): Promise<number[]> {
  const { provider, key } = detectProvider(userContext.geminiKeyEnc || userContext.geminiKey || userContext.aiKeyEnc);

  if (provider === 'gemini') {
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await model.embedContent(text);
    return result.embedding.values;
  }

  if (provider === 'openai') {
    const client = new OpenAI({ apiKey: key });
    const res = await client.embeddings.create({
      model: 'text-embedding-3-small', input: text,
    });
    return res.data[0].embedding;
  }
  
  throw new Error(`Embeddings not supported for provider: ${provider}`);
}

function detectProvider(encryptedKey?: string) {
  if (!encryptedKey) {
    throw new Error('No AI key provided');
  }
  let key = encryptedKey;
  try {
    key = decryptKey(encryptedKey) || encryptedKey;
  } catch (err) {
    // maybe it's not encrypted
  }
  
  if (key.startsWith('AIza'))  return { provider: 'gemini', key };
  if (key.startsWith('sk-ant')) return { provider: 'claude', key };
  if (key.startsWith('sk-'))   return { provider: 'openai', key };
  throw new Error('Unknown AI provider key format');
}
