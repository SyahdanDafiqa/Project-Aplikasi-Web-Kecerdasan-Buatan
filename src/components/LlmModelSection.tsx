import React, { useState } from 'react';
import {
  Bot,
  Cpu,
  Code2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Layers,
  Terminal,
  MessageSquare,
  BarChart3,
  CheckCircle2,
  Server,
  GitBranch,
  AlertCircle,
  BrainCircuit,
  RotateCcw,
  ChevronRight,
} from 'lucide-react';
import { CodeBlock } from './CodeBlock';

interface LlmModelSectionProps {
  onOpenChat?: () => void;
  onOpenEval?: () => void;
  standalone?: boolean;
}

const PART_1_CODE = `import { GoogleGenAI } from '@google/genai';

// Inisialisasi klien Gemini secara dinamis di sisi server (server.ts)
function getGeminiClient(): { ai: GoogleGenAI; key: string } | null {
  const key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
  if (!key) return null;

  const ai = new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, key };
}

// System Instruction untuk membentuk persona & gaya mengajar model LLM
const SYSTEM_INSTRUCTION = \`Anda adalah "Dosen & Tutor IT Cerdas" di platform InformatikaLab untuk mahasiswa Teknik Informatika.

Pedoman Komunikasi & Karakter Dosen:
1. Proporsional & To-The-Point: Jawab langsung inti pertanyaan dengan analogi sederhana dan contoh ringkas. JANGAN membanjiri dengan rumus rumit jika tidak diminta.
2. Kapan Menggunakan Kode Program: Sertakan cuplikan kode hanya jika relevan dengan koding, algoritma praktis, atau diminta mahasiswa.
3. Nada Komunikasi: Ramah, hangat, edukatif, dan suportif seperti dosen pembimbing.
4. Format Jawaban Rapi: Gunakan Markdown bersih (bullet points, bold pada kata kunci, dan spasi paragraf).
5. Bahasa: Bahasa Indonesia yang baik, santai namun tetap berbobot akademis.\`;`;

const PART_2_BACKEND_STREAM_CODE = `// Endpoint streaming AI Tutor Chat menggunakan Server-Sent Events (server.ts)
app.post('/api/chat', async (req, res) => {
  const { messages, topicContext, codeSnippet } = req.body;
  const client = getGeminiClient();
  if (!client) return res.status(503).json({ code: 'MISSING_API_KEY' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    // 1. Memetakan riwayat pesan ke format role 'user' dan 'model'
    const contents = messages.map((m: { role: string; content: string }) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    // 2. Context injection pada pesan terakhir agar fokus Self-Attention ke modul aktif
    if (topicContext || codeSnippet) {
      const lastMsg = contents[contents.length - 1];
      lastMsg.parts[0].text = \`[Konteks Modul: \${topicContext ?? 'Umum'}]\\n\${
        codeSnippet ? \`[Kode:\\n\${codeSnippet}\\n]\\n\` : ''
      }Pertanyaan Mahasiswa: \${lastMsg.parts[0].text}\`;
    }

    // 3. Memanggil model LLM gemini-4-hydrogen dalam mode streaming autoregresif
    const responseStream = await client.ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: { systemInstruction: SYSTEM_INSTRUCTION },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        res.write(\`data: \${JSON.stringify({ text: chunk.text })}\\n\\n\`);
      }
    }
    res.write('data: [DONE]\\n\\n');
    res.end();
  } catch (error: any) {
    res.write(\`data: \${JSON.stringify({ error: error?.message })}\\n\\n\`);
    res.write('data: [DONE]\\n\\n');
    res.end();
  }
});`;

const PART_2_FRONTEND_READER_CODE = `// Membaca aliran SSE dari server di sisi browser (src/services/geminiService.ts)
const response = await fetch('/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages, topicContext, codeSnippet }),
});

if (response.ok && response.body) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    // stream: true mencegah karakter UTF-8 terpotong antar paket jaringan
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\\n');
    buffer = lines.pop() || ''; // Simpan sisa baris yang belum lengkap

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;

      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') return onFinish();

      const parsed = JSON.parse(dataStr);
      if (parsed.error) return onError(parsed.error);
      if (parsed.text) onChunk(parsed.text); // Render token bertahap di UI
    }
  }
}`;

const PART_2_EVAL_CODE = `// Endpoint Evaluasi Benchmark untuk mengukur akurasi, F1-Score, dan latensi (server.ts)
app.post('/api/evaluate', async (req, res) => {
  const { question, topicContext } = req.body;
  const client = getGeminiClient();
  if (!client) return res.status(503).json({ code: 'MISSING_API_KEY' });

  const startTime = Date.now();
  const promptText = topicContext
    ? \`[Konteks Modul: \${topicContext}]\\nPertanyaan Mahasiswa: \${question.trim()}\`
    : question.trim();

  // Inferensi non-streaming untuk pengukuran latensi penuh & evaluasi metrik
  const response = await client.ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
    },
  });

  const latencyMs = Date.now() - startTime;
  return res.json({
    responseText: (response.text ?? '').trim(),
    latencyMs,
    model: 'gemini-4-hydrogen',
  });
});`;

type PartFilter = 'all' | 'part1' | 'part2';
type Part2Tab = 'stream' | 'client' | 'evaluate';

interface AutoregressiveDemoCase {
  id: string;
  label: string;
  contextLabel: string;
  inputTokens: { text: string; id: number; source: 'system' | 'context' | 'user'; pos: number }[];
  generatedTokens: {
    token: string;
    probability: string;
    attentionFocus: string;
    alternatives: { word: string; prob: string }[];
  }[];
}

const AUTOREGRESSIVE_DEMOS: AutoregressiveDemoCase[] = [
  {
    id: 'bigo',
    label: 'Analisis Big-O',
    contextLabel: 'Struktur Data & Algoritma',
    inputTokens: [
      { text: '[Dosen IT]', id: 1024, source: 'system', pos: 0 },
      { text: '[Modul: DSA]', id: 2410, source: 'context', pos: 1 },
      { text: 'Kenapa', id: 5120, source: 'user', pos: 2 },
      { text: 'Binary', id: 8831, source: 'user', pos: 3 },
      { text: 'Search', id: 6102, source: 'user', pos: 4 },
      { text: 'O(log n)?', id: 9943, source: 'user', pos: 5 },
    ],
    generatedTokens: [
      {
        token: 'Karena ',
        probability: '94.2%',
        attentionFocus: 'Self-Attention mengaitkan "Kenapa" dengan aturan To-The-Point',
        alternatives: [
          { word: 'Karena', prob: '94.2%' },
          { word: 'Binary', prob: '4.1%' },
          { word: 'Hal', prob: '1.7%' },
        ],
      },
      {
        token: 'setiap ',
        probability: '88.6%',
        attentionFocus: 'Fokus pada pola iterasi algoritma pencarian',
        alternatives: [
          { word: 'setiap', prob: '88.6%' },
          { word: 'pada', prob: '7.8%' },
          { word: 'dalam', prob: '3.6%' },
        ],
      },
      {
        token: 'langkah ',
        probability: '91.4%',
        attentionFocus: 'Bahasa sederhana sesuai persona Dosen IT',
        alternatives: [
          { word: 'langkah', prob: '91.4%' },
          { word: 'iterasi', prob: '6.9%' },
          { word: 'proses', prob: '1.7%' },
        ],
      },
      {
        token: '**membagi dua** ',
        probability: '85.9%',
        attentionFocus: 'Aturan Markdown bold + konsep inti Binary Search',
        alternatives: [
          { word: '**membagi dua**', prob: '85.9%' },
          { word: 'memotong', prob: '9.4%' },
          { word: 'memeriksa', prob: '4.7%' },
        ],
      },
      {
        token: 'ruang pencarian ',
        probability: '92.1%',
        attentionFocus: 'Relasi semantik dengan token "Search" dan "n"',
        alternatives: [
          { word: 'ruang pencarian', prob: '92.1%' },
          { word: 'ukuran array', prob: '5.5%' },
          { word: 'jumlah data', prob: '2.4%' },
        ],
      },
      {
        token: 'dari n menjadi n/2.',
        probability: '89.7%',
        attentionFocus: 'Menghubungkan pembagian dua ke notasi matematis O(log n)',
        alternatives: [
          { word: 'dari n menjadi n/2.', prob: '89.7%' },
          { word: 'secara logaritmik.', prob: '7.2%' },
          { word: 'hingga ketemu.', prob: '3.1%' },
        ],
      },
    ],
  },
  {
    id: 'sql',
    label: 'SQL JOIN',
    contextLabel: 'Basis Data Relasional',
    inputTokens: [
      { text: '[Dosen IT]', id: 1024, source: 'system', pos: 0 },
      { text: '[Modul: SQL]', id: 3180, source: 'context', pos: 1 },
      { text: 'Kapan', id: 4401, source: 'user', pos: 2 },
      { text: 'pakai', id: 5219, source: 'user', pos: 3 },
      { text: 'LEFT', id: 7710, source: 'user', pos: 4 },
      { text: 'JOIN?', id: 7715, source: 'user', pos: 5 },
    ],
    generatedTokens: [
      {
        token: 'Gunakan ',
        probability: '90.8%',
        attentionFocus: 'Menjawab langsung kata tanya "Kapan"',
        alternatives: [
          { word: 'Gunakan', prob: '90.8%' },
          { word: 'Anda', prob: '5.4%' },
          { word: 'LEFT', prob: '3.8%' },
        ],
      },
      {
        token: '**LEFT JOIN** ',
        probability: '96.5%',
        attentionFocus: 'Menyoroti kata kunci penting dengan bold Markdown',
        alternatives: [
          { word: '**LEFT JOIN**', prob: '96.5%' },
          { word: 'fungsi ini', prob: '2.3%' },
          { word: 'query tersebut', prob: '1.2%' },
        ],
      },
      {
        token: 'saat ingin ',
        probability: '87.4%',
        attentionFocus: 'Menjelaskan kondisi penggunaan praktis',
        alternatives: [
          { word: 'saat ingin', prob: '87.4%' },
          { word: 'ketika Anda', prob: '8.9%' },
          { word: 'apabila', prob: '3.7%' },
        ],
      },
      {
        token: 'menampilkan semua ',
        probability: '93.1%',
        attentionFocus: 'Relasi semantik dengan sifat outer join tabel kiri',
        alternatives: [
          { word: 'menampilkan semua', prob: '93.1%' },
          { word: 'mengambil seluruh', prob: '5.1%' },
          { word: 'menggabungkan', prob: '1.8%' },
        ],
      },
      {
        token: 'baris tabel kiri ',
        probability: '91.0%',
        attentionFocus: 'Kontras antara tabel kiri dan kanan di relasi SQL',
        alternatives: [
          { word: 'baris tabel kiri', prob: '91.0%' },
          { word: 'data utama', prob: '6.2%' },
          { word: 'entitas awal', prob: '2.8%' },
        ],
      },
      {
        token: 'meski pasangannya NULL.',
        probability: '88.3%',
        attentionFocus: 'Menutup konsep inti ketidakcocokan baris relasi',
        alternatives: [
          { word: 'meski pasangannya NULL.', prob: '88.3%' },
          { word: 'walau belum cocok.', prob: '8.1%' },
          { word: 'tanpa filter.', prob: '3.6%' },
        ],
      },
    ],
  },
];

const PIPELINE_STEPS = [
  {
    id: 1,
    step: '01',
    title: 'Inisialisasi & Persona',
    detail: 'Server memuat GEMINI_API_KEY aman dan menyematkan SYSTEM_INSTRUCTION.',
    file: 'Bagian 1 · server.ts',
    inputDesc: 'Variabel lingkungan GEMINI_API_KEY dan konstanta SYSTEM_INSTRUCTION (5 pedoman Dosen IT).',
    processDesc: 'getGeminiClient() mengautentikasi SDK @google/genai di server tanpa mengekspos kunci ke browser.',
    outputDesc: 'Klien model siap menerima input dengan batas perilaku yang konsisten.',
  },
  {
    id: 2,
    step: '02',
    title: 'Tokenisasi & Embedding',
    detail: 'Teks instruksi, riwayat, dan pertanyaan dipecah menjadi token ID dan vektor makna.',
    file: 'Bagian 1 · Input LLM',
    inputDesc: 'Gabungan string SYSTEM_INSTRUCTION, konteks modul aktif, dan prompt mahasiswa.',
    processDesc: 'Tokenizer memecah teks menjadi subword token ID, lalu Embedding + Positional Encoding mengubahnya menjadi vektor berdimensi tinggi beserta urutan posisinya.',
    outputDesc: 'Matriks vektor input X = Embedding(ID) + PositionalEncoding siap diolah Transformer.',
  },
  {
    id: 3,
    step: '03',
    title: 'Self-Attention & Prediksi',
    detail: 'Transformer menimbang konteks lewat Q·K·V lalu memprediksi token autoregresif.',
    file: 'Bagian 2 · gemini-4-hydrogen',
    inputDesc: 'Matriks vektor input dari seluruh riwayat percakapan (contents) dan konteks modul.',
    processDesc: 'Multi-Head Self-Attention mengaitkan pertanyaan ke konteks relevan, lalu Softmax memilih token berikutnya satu per satu dengan dukungan KV Cache.',
    outputDesc: 'Aliran potongan token (chunk) secara berurutan hingga mencapai token selesai.',
  },
  {
    id: 4,
    step: '04',
    title: 'SSE Stream & Evaluasi',
    detail: 'Token dikirim real-time ke React via Event Stream atau diuji di benchmark F1.',
    file: 'Bagian 2 · geminiService.ts',
    inputDesc: 'Async iterator chunk dari generateContentStream() atau jawaban penuh dari generateContent().',
    processDesc: 'ReadableStream + TextDecoder merangkai buffer JSON per baris untuk dirender Markdown, sementara evalEngine.ts mengukur Confusion Matrix dan Token F1.',
    outputDesc: 'Penjelasan tampil kata demi kata di layar dan metrik akurasi tercatat objektif.',
  },
];

export const LlmModelSection: React.FC<LlmModelSectionProps> = ({
  onOpenChat,
  onOpenEval,
  standalone = false,
}) => {
  const [partFilter, setPartFilter] = useState<PartFilter>('all');
  const [part2Tab, setPart2Tab] = useState<Part2Tab>('stream');
  const [activePipelineStep, setActivePipelineStep] = useState<number>(1);
  const [part1InputMode, setPart1InputMode] = useState<'tokenization' | 'embedding'>('tokenization');
  const [selectedDemoId, setSelectedDemoId] = useState<string>('bigo');
  const [generatedStepCount, setGeneratedStepCount] = useState<number>(3);

  const part2ActiveCode =
    part2Tab === 'stream'
      ? PART_2_BACKEND_STREAM_CODE
      : part2Tab === 'client'
      ? PART_2_FRONTEND_READER_CODE
      : PART_2_EVAL_CODE;

  const part2Title =
    part2Tab === 'stream'
      ? 'server.ts — Streaming API (/api/chat)'
      : part2Tab === 'client'
      ? 'src/services/geminiService.ts — SSE Stream Consumer'
      : 'server.ts — Evaluasi Benchmark (/api/evaluate)';

  const currentStepData =
    PIPELINE_STEPS.find((s) => s.id === activePipelineStep) || PIPELINE_STEPS[0];

  const currentDemo =
    AUTOREGRESSIVE_DEMOS.find((d) => d.id === selectedDemoId) || AUTOREGRESSIVE_DEMOS[0];

  const activeTokenPreview =
    currentDemo.generatedTokens[
      Math.max(0, Math.min(generatedStepCount - 1, currentDemo.generatedTokens.length - 1))
    ];

  return (
    <section
      id="model-llm-section"
      className={
        standalone
          ? 'max-w-7xl mx-auto py-4 space-y-8 pb-16'
          : 'pt-8 border-t border-slate-200 dark:border-slate-800 space-y-8'
      }
    >
      {/* Header & Balanced 2-Part Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Arsitektur &amp; Cara Kerja Model AI</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-indigo-600 dark:text-indigo-400">
              gemini-4-hydrogen
            </span>
            <span aria-hidden="true">·</span>
            <span>@google/genai SDK</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Model LLM yang Digunakan &amp; Penjelasan Kode
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Penjelasan menyeluruh mengenai implementasi dan cara kerja internal Large Language Model (<span className="font-mono text-xs text-slate-800 dark:text-slate-200">gemini-4-hydrogen</span>) pada InformatikaLab—disusun mengalir dalam <strong>dua bagian seimbang</strong> dari persiapan input hingga pengiriman respons streaming.
          </p>
        </div>

        {/* Segmented View Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl self-start lg:self-auto shrink-0">
          <button
            onClick={() => setPartFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              partFilter === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Semua Bagian (1 &amp; 2)
          </button>
          <button
            onClick={() => setPartFilter('part1')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              partFilter === 'part1'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Bagian 1 · Input &amp; Konfigurasi
          </button>
          <button
            onClick={() => setPartFilter('part2')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              partFilter === 'part2'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Bagian 2 · Penalaran &amp; Streaming
          </button>
        </div>
      </div>

      {/* 4-Column Specification Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Model &amp; Arsitektur</span>
            <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
            gemini-4-hydrogen
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Transformer Autoregresif
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pustaka &amp; Runtime</span>
            <Server className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
            @google/genai
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Node.js + Express Server Proxy
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Protokol Output</span>
            <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
            SSE Streaming
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Token dikirim bertahap real-time
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Keamanan &amp; Fallback</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white">
            Server-Side Key
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            API Key tersimpan aman di .env
          </div>
        </div>
      </div>

      {/* Unified End-to-End Pipeline Connecting Part 1 & Part 2 */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              Alur Terpadu Cara Kerja &amp; Eksekusi Model LLM
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tahap 01–02 dibahas pada Bagian 1, sedangkan Tahap 03–04 dibahas pada Bagian 2
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Tahap {activePipelineStep} dari 4
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PIPELINE_STEPS.map((item) => {
            const isSelected = activePipelineStep === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePipelineStep(item.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700'
                    : 'bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-xs font-mono font-bold tabular-nums ${
                      isSelected
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.step}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {item.file}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {item.detail}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Input Masuk ({currentStepData.step})
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentStepData.inputDesc}
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              2. Proses Internal ({currentStepData.file})
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentStepData.processDesc}
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              3. Output ke Tahap Berikutnya
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentStepData.outputDesc}
            </p>
          </div>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* BAGIAN 1: Persiapan Server, Persona Sistem & Cara LLM Memahami Input     */}
      {/* ======================================================================== */}
      {(partFilter === 'all' || partFilter === 'part1') && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                <span>Bagian 1</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">server.ts (Baris 5–53)</span>
                <span aria-hidden="true">·</span>
                <span>Tahap 01–02</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                01. Inisialisasi Server, System Instruction &amp; Cara LLM Memahami Input
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Alur: Kredensial → Prompt Sistem → Tokenisasi → Embedding
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Code + Interactive Input Representation (Tokenisasi & Embedding) */}
            <div className="lg:col-span-7 min-w-0 space-y-5">
              <CodeBlock
                code={PART_1_CODE}
                language="typescript"
                title="server.ts — Inisialisasi Gemini & System Instruction"
                showLineNumbers={true}
              />

              {/* Interactive Input Encoding Explorer integrated directly into Part 1 */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BrainCircuit className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Proses Internal Input: Dari Teks ke Vektor Numerik</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Bagaimana gabungan <span className="font-mono">SYSTEM_INSTRUCTION</span> dan pertanyaan dibaca oleh model
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
                    <button
                      onClick={() => setPart1InputMode('tokenization')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        part1InputMode === 'tokenization'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      1. Tokenisasi Subword
                    </button>
                    <button
                      onClick={() => setPart1InputMode('embedding')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        part1InputMode === 'embedding'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      2. Embedding &amp; Posisi
                    </button>
                  </div>
                </div>

                {part1InputMode === 'tokenization' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {currentDemo.inputTokens.map((tok, idx) => (
                        <div
                          key={idx}
                          className={`px-2.5 py-1.5 rounded-md border text-[11px] font-mono ${
                            tok.source === 'system'
                              ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800 text-violet-800 dark:text-violet-300'
                              : tok.source === 'context'
                              ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div>{tok.text}</div>
                          <div className="text-[10px] opacity-65 tabular-nums">ID: {tok.id}</div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Model tidak membaca kata utuh secara harfiah. Teks dari <span className="font-mono text-violet-700 dark:text-violet-300">SYSTEM_INSTRUCTION</span>, konteks modul, dan pertanyaan dipecah oleh <em>subword tokenizer</em> (seperti Byte-Pair Encoding) menjadi angka Token ID sebelum memasuki lapisan saraf.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-950 text-slate-100 border border-slate-800 font-mono text-[11px] space-y-1.5 overflow-x-auto">
                      <div className="text-slate-400">Vektor Input = Embedding(TokenID) + PositionalEncoding(pos)</div>
                      {currentDemo.inputTokens.slice(0, 4).map((tok, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-4">
                          <span className="text-cyan-300 shrink-0">
                            pos={tok.pos} · {tok.text}
                          </span>
                          <span className="text-slate-400 truncate">
                            [{((tok.id % 97) / 100).toFixed(2)}, {(((tok.id * 3) % 89) / 100).toFixed(2)}, -0.41, ..., 0.78]
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Setiap ID dipetakan ke vektor makna berdimensi tinggi (<strong>Embedding</strong>) sehingga istilah yang berdekatan secara semantik (misal <em>SQL</em> dan <em>JOIN</em>) berada dekat di ruang vektor. <strong>Positional Encoding</strong> memberi tahu urutan pesan agar model membedakan konteks lama vs pertanyaan terbaru.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Flowing 4-Step Narrative for Part 1 */}
            <div className="lg:col-span-5 space-y-5 pt-1">
              <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  <Code2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Langkah 1 · getGeminiClient() (Baris 1–17)</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Isolasi Kredensial &amp; Penyiapan Gerbang Server
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Komunikasi ke model <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">gemini-4-hydrogen</code> selalu melewati server Express menggunakan SDK resmi <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">@google/genai</code>. Dengan membaca <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">GEMINI_API_KEY</code> lewat <span className="font-mono text-xs">process.env</span> di dalam fungsi dinamis, kunci rahasia aman dari browser dan sistem siap beralih ke fallback lokal (HTTP <span className="font-mono text-xs tabular-nums">503</span>) jika kunci belum tersedia.
                </p>
              </div>

              <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>Langkah 2 · SYSTEM_INSTRUCTION (Baris 20–28)</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Mengunci Persona Dosen Lewat Aturan Sistem
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Sebelum pertanyaan mahasiswa diproses, server menyertakan 5 pedoman karakter pada <span className="font-mono text-xs">SYSTEM_INSTRUCTION</span>: jawaban harus proporsional dan <em>to-the-point</em>, hanya menyertakan kode saat relevan, bersikap suportif, terformat rapi dalam Markdown, serta berbahasa Indonesia akademis.
                </p>
              </div>

              <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>Langkah 3 · Cara Kerja LLM: Tokenisasi Subword</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Mengubah Kalimat Menjadi Deretan Token ID
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Saat teks instruksi sistem dan pertanyaan tiba di <span className="font-mono text-xs">gemini-4-hydrogen</span>, lapisan awal model memecah teks menjadi potongan sub-kata (<em>tokens</em>) dan mengonversinya menjadi angka indeks kosakata. Kata yang sering muncul menjadi satu token, sedangkan sintaks kode atau istilah kompleks dipecah menjadi beberapa unit kecil.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Langkah 4 · Cara Kerja LLM: Embedding &amp; Posisi</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Representasi Makna Semantik &amp; Urutan Konteks
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Setiap Token ID selanjutnya diubah menjadi vektor <strong>Embedding</strong> yang menangkap hubungan makna antar-konsep Informatika, lalu digabungkan dengan <strong>Positional Encoding</strong>. Hasil tahap inilah—yakni matriks vektor bermakna yang membawa urutan percakapan dan aturan dosen—yang diteruskan ke tahap penalaran Transformer di Bagian 2.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* BAGIAN 2: Penalaran Transformer, Generasi Autoregresif & Streaming SSE   */}
      {/* ======================================================================== */}
      {(partFilter === 'all' || partFilter === 'part2') && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                <span>Bagian 2</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">server.ts, geminiService.ts &amp; evalEngine.ts</span>
                <span aria-hidden="true">·</span>
                <span>Tahap 03–04</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                02. Penalaran Transformer, Generasi Autoregresif &amp; Streaming ke Antarmuka
              </h3>
            </div>

            {/* Sub-tabs for inspecting Backend Stream, Client Stream Reader, and Benchmark Evaluation */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start lg:self-auto shrink-0 overflow-x-auto max-w-full">
              <button
                onClick={() => setPart2Tab('stream')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  part2Tab === 'stream'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Backend Streaming
              </button>
              <button
                onClick={() => setPart2Tab('client')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  part2Tab === 'client'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Frontend Reader
              </button>
              <button
                onClick={() => setPart2Tab('evaluate')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  part2Tab === 'evaluate'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Evaluasi Benchmark
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Code + Interactive Autoregressive & Attention Stepper */}
            <div className="lg:col-span-7 min-w-0 space-y-5">
              <CodeBlock
                code={part2ActiveCode}
                language="typescript"
                title={part2Title}
                showLineNumbers={true}
              />

              {/* Interactive Autoregressive Generation Stepper integrated directly into Part 2 */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Penelusuran Siklus Autoregresif &amp; Probabilitas Token</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cara model memprediksi token satu per satu dan langsung mengirimkannya sebagai chunk SSE
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
                    {AUTOREGRESSIVE_DEMOS.map((demo) => (
                      <button
                        key={demo.id}
                        onClick={() => {
                          setSelectedDemoId(demo.id);
                          setGeneratedStepCount(1);
                        }}
                        className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedDemoId === demo.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {demo.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generated Output Sequence */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>
                      Keluaran Streaming ({generatedStepCount}/{currentDemo.generatedTokens.length} langkah):
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                      Softmax Terpilih: {activeTokenPreview.probability}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-sans text-slate-800 dark:text-slate-100 min-h-[54px] leading-relaxed">
                    {currentDemo.generatedTokens
                      .slice(0, generatedStepCount)
                      .map((t, i) => (
                        <span
                          key={i}
                          className={
                            i === generatedStepCount - 1
                              ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-900 dark:text-indigo-200 px-1 rounded'
                              : ''
                          }
                        >
                          {t.token}
                        </span>
                      ))}
                  </div>
                </div>

                {/* Attention Focus & Softmax Candidate Probabilities */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Fokus Self-Attention (Q · Kᵀ)
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeTokenPreview.attentionFocus}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Kandidat Probabilitas Softmax
                    </div>
                    <div className="space-y-0.5">
                      {activeTokenPreview.alternatives.map((alt, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[11px] font-mono">
                          <span
                            className={
                              idx === 0
                                ? 'font-bold text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {idx === 0 ? '→ ' : '  '}
                            {alt.word}
                          </span>
                          <span className="tabular-nums text-slate-600 dark:text-slate-300">{alt.prob}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => setGeneratedStepCount(1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Ulang</span>
                  </button>
                  <button
                    onClick={() =>
                      setGeneratedStepCount((c) =>
                        c < currentDemo.generatedTokens.length ? c + 1 : 1
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      {generatedStepCount < currentDemo.generatedTokens.length
                        ? 'Prediksi Token Berikutnya'
                        : 'Putar Ulang'}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Flowing Narrative Blending LLM Internals + Active Code Tab */}
            <div className="lg:col-span-5 space-y-5 pt-1">
              {part2Tab === 'stream' && (
                <>
                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <BrainCircuit className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 1 · Cara Kerja LLM: Multi-Head Self-Attention</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Menghubungkan Riwayat <span className="font-mono">contents</span> &amp; Konteks Modul
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Melanjutkan vektor input dari Bagian 1, lapisan Transformer menjalankan <strong>Multi-Head Self-Attention</strong> (<span className="font-mono text-xs">Softmax((Q·Kᵀ)/√dₖ)·V</span>) untuk mengukur keterkaitan antar-token. Karena kode menyuntikkan <span className="font-mono text-xs">topicContext</span> dan <span className="font-mono text-xs">codeSnippet</span> pada pesan terakhir serta memetakan peran <span className="font-mono text-xs">user/model</span> di <span className="font-mono text-xs">contents</span>, perhatian model langsung terkunci ke materi kuliah yang sedang dipelajari.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <Cpu className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 2 · Probabilitas Softmax &amp; Generasi Autoregresif</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Prediksi Satu Token per Langkah dengan KV Cache
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Jaringan <em>Feed-Forward</em> dan fungsi <strong>Softmax</strong> menghitung probabilitas kandidat token berikutnya. Model bekerja secara <strong>autoregresif</strong>: satu token terpilih digabungkan kembali ke input (dengan <strong>KV Cache</strong> menyimpan hitungan token sebelumnya agar efisien), lalu memprediksi token berikutnya hingga selesai.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 3 · generateContentStream() (Baris 28–37)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mengalirkan Token Autoregresif Langsung ke SSE
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Sifat autoregresif itulah yang dimanfaatkan metode <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">generateContentStream</code> pada <span className="font-mono text-xs">gemini-4-hydrogen</span>. Begitu setiap potongan token dihasilkan, loop <span className="font-mono text-xs">for await</span> langsung mengirimkannya melalui saluran <span className="font-mono text-xs">text/event-stream</span> tanpa menunggu seluruh paragraf rampung.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono text-amber-600 dark:text-amber-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 4 · Penanda Akhir &amp; Error Mid-Stream (Baris 38–44)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Menjaga Stream Tetap Aman Hingga Token Penutup
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Ketika model mengeluarkan token berhenti (<em>End-of-Sequence</em>), server mengirim frame <span className="font-mono text-xs">[DONE]</span> dan menutup koneksi. Jika gangguan terjadi di tengah generasi setelah header terkirim, blok <span className="font-mono text-xs">try/catch</span> tetap mengemas pesan galat ke dalam event SSE agar antarmuka tidak menggantung.
                    </p>
                  </div>
                </>
              )}

              {part2Tab === 'client' && (
                <>
                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <Terminal className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 1 · Permintaan POST /api/chat (Baris 2–6)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mengirim Riwayat &amp; Konteks dari Browser
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Komponen <span className="font-mono text-xs">ChatTutor.tsx</span> memanggil <span className="font-mono text-xs">sendChatMessageStream</span> untuk mengirim pertanyaan, riwayat pesan, dan konteks modul ke server Express tanpa menyentuh API Key di sisi klien.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 2 · ReadableStream &amp; Buffer (Baris 9–20)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Merangkai Token Streaming yang Tiba Bertahap
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Setiap token hasil generasi autoregresif model diterima sebagai byte stream lewat <span className="font-mono text-xs">response.body.getReader()</span>. Opsi <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">{'{ stream: true }'}</code> pada <span className="font-mono text-xs">TextDecoder</span> menjaga karakter multi-byte UTF-8 tetap utuh, sementara <span className="font-mono text-xs">lines.pop()</span> menampung baris terpotong sebelum di-parse.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 3 · Pembaruan State React (Baris 22–33)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Render Markdown &amp; Syntax Highlighting Real-Time
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Potongan teks yang telah valid diteruskan ke <span className="font-mono text-xs">onChunk(parsed.text)</span> sehingga gelembung chat Dosen IT bertambah kata demi kata secara mulus dan langsung dirender dengan format Markdown serta blok kode interaktif.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 4 · Fallback Lokal Otomatis</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Menjaga Pengalaman Belajar Tetap Berjalan
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Jika server merespons status <span className="font-mono text-xs">503</span> atau koneksi terputus, klien otomatis mengalihkan alur ke <span className="font-mono text-xs">simulateSmartFallback()</span> dengan pola pemanggilan <span className="font-mono text-xs">onChunk</span> yang identik.
                    </p>
                  </div>
                </>
              )}

              {part2Tab === 'evaluate' && (
                <>
                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 1 · generateContent() Non-Streaming (Baris 12–19)</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mengukur Keluaran Utuh &amp; Total Waktu Inferensi
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Pada endpoint <span className="font-mono text-xs">/api/evaluate</span>, model <span className="font-mono text-xs">gemini-4-hydrogen</span> tetap melalui siklus Transformer dan generasi autoregresif yang sama, namun server memakai <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">generateContent()</code> agar seluruh teks jawaban dan total latensi (<span className="font-mono text-xs tabular-nums">latencyMs</span>) terkumpul dalam satu respons JSON.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-indigo-600 dark:text-indigo-400">
                      <GitBranch className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 2 · Validasi Konsep &amp; Confusion Matrix</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Menguji Ketepatan Penalaran Model Terhadap Ground Truth
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Jawaban lengkap dari model dievaluasi oleh <span className="font-mono text-xs">evalEngine.ts</span> dengan menormalisasi Markdown dan stopword, lalu mencocokkan konsep wajib (<span className="font-mono text-xs">expectedConcepts</span>) serta mendeteksi klaim keliru (<span className="font-mono text-xs">forbiddenClaims</span>) untuk mengklasifikasikan hasil ke <strong>TP</strong>, <strong>TN</strong>, <strong>FP</strong>, atau <strong>FN</strong>.
                    </p>
                  </div>

                  <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-mono text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 3 · SQuAD-Style Token F1-Score</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Menghitung Precision &amp; Recall Tingkat Token
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Mesin evaluasi menghitung irisan multiset token antara jawaban model dan jawaban referensi guna menghasilkan skor Precision, Recall, serta Token F1-Score yang terukur di dashboard Evaluasi AI.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span>Langkah 4 · Human-in-the-Loop Feedback</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Validasi Langsung oleh Mahasiswa di Sesi Chat
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Selain benchmark otomatis, mahasiswa dapat menilai setiap respons AI Tutor (<em>Akurat</em> atau <em>Kurang Tepat</em>) sehingga kualitas jawaban model terpantau baik secara metrik maupun persepsi pengguna.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detailed Execution Mode Comparison Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              Perbandingan Mode Eksekusi LLM dalam Aplikasi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ringkasan teknis bagaimana model yang sama disesuaikan untuk kebutuhan chat real-time, pengujian benchmark, dan kondisi offline
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            3 Jalur Eksekusi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Jalur / Endpoint</th>
                <th className="py-3 px-4">Metode / Model</th>
                <th className="py-3 px-4">Pola Pengiriman</th>
                <th className="py-3 px-4">Penanganan Konteks</th>
                <th className="py-3 px-5">Tujuan Utama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <tr>
                <td className="py-3.5 px-5 font-mono font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                  POST /api/chat
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  generateContentStream · gemini-4-hydrogen
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  SSE (<span className="font-mono">text/event-stream</span>)
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  Riwayat multi-turn + modul aktif + cuplikan kode
                </td>
                <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                  Tanya-jawab interaktif dengan latensi persepsi serendah mungkin
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                  POST /api/evaluate
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  generateContent · gemini-4-hydrogen
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  JSON tunggal + <span className="font-mono">latencyMs</span>
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  Pertanyaan uji tunggal + konteks topik terisolasi
                </td>
                <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                  Mengukur akurasi, cakupan konsep, Confusion Matrix, &amp; Token F1
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  Fallback Lokal
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  getFallbackResponse · Knowledge Base
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  Simulasi stream per kata (<span className="font-mono">25 ms</span>)
                </td>
                <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                  Pencocokan kata kunci topik Informatika
                </td>
                <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                  Menjaga aplikasi tetap berfungsi saat API Key server belum dikonfigurasi
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary Parameter Footer + Direct Navigation Actions */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8 flex-1">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Identifier Model</div>
            <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              gemini-4-hydrogen
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Endpoint Chat</div>
            <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              POST /api/chat
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Endpoint Evaluasi</div>
            <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              POST /api/evaluate
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Format Pertukaran</div>
            <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              JSON &amp; SSE Stream
            </div>
          </div>
        </div>

        {(onOpenChat || onOpenEval) && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenEval && (
              <button
                onClick={onOpenEval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-sky-500" />
                <span>Uji Akurasi &amp; F1</span>
              </button>
            )}
            {onOpenChat && (
              <button
                onClick={onOpenChat}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Coba di AI Tutor Chat</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
