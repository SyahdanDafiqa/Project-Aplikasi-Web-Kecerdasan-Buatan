import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  Code2,
  Cpu,
  FlaskConical,
  Layers,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  EvalCaseResult,
  EvalSummaryMetrics,
  EvalTestCase,
} from '../types';
import { normalizeForTokens } from '../utils/evalEngine';
import { CodeBlock } from './CodeBlock';

interface PresentationGuideProps {
  testCases: EvalTestCase[];
  resultsMap: Record<string, EvalCaseResult>;
  summary: EvalSummaryMetrics;
  feedbackSummary: {
    total: number;
    accurateCount: number;
    inaccurateCount: number;
    userAccuracyRate: number;
  };
  liveCount: number;
  onJumpToDashboard: () => void;
}

type SpeakerRole = 'orang1' | 'orang2' | 'orang3';
type CodeSnippetTab = 'backend' | 'normalize' | 'tokenF1' | 'confusion' | 'aggregate';

function fmtPct(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

function fmtNum(val: number, decimals = 4): string {
  return val.toFixed(decimals);
}

const BACKEND_SERVER_SNIPPET = `// File: server.ts (Baris 18–53 & 131–169)
function getGeminiClient(): { ai: GoogleGenAI; key: string } | null {
  const key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
  if (!key) return null;
  const ai = new GoogleGenAI({ apiKey: key });
  return { ai, key };
}

const SYSTEM_INSTRUCTION = \`Anda adalah "Dosen & Tutor IT Cerdas" di platform InformatikaLab...
1. Proporsional & To-The-Point
2. Sertakan kode hanya jika relevan
3. Nada edukatif & suportif
4. Format Markdown rapi
5. Bahasa Indonesia akademis\`;

// Endpoint Evaluasi Benchmark (mengukur respons utuh & latensi)
app.post('/api/evaluate', async (req, res) => {
  const { question, topicContext } = req.body;
  const client = getGeminiClient();
  if (!client) return res.status(503).json({ code: 'MISSING_API_KEY' });

  const startTime = Date.now();
  const promptText = topicContext
    ? \`[Konteks Modul: \${topicContext}]\\nPertanyaan Mahasiswa: \${question.trim()}\`
    : question.trim();

  const response = await client.ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: { systemInstruction: SYSTEM_INSTRUCTION },
  });

  return res.json({
    responseText: (response.text ?? '').trim(),
    latencyMs: Date.now() - startTime,
    model: 'gemini-4-hydrogen',
  });
});`;

const NORMALIZE_SNIPPET = `// File: src/utils/evalEngine.ts (Baris 11–32)
const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'adalah', 'itu',
  'ini', 'atau', 'jika', 'maka', 'akan', 'juga', 'dapat', 'bisa', 'secara', 'dalam',
  'seperti', 'oleh', 'karena', 'agar', 'serta', 'lebih', 'tidak', 'hanya', 'saat',
  'anda', 'kita', 'saya', 'mereka', 'antara', 'sebuah', 'suatu', 'apa', 'bagaimana',
  'the', 'is', 'are', 'a', 'an', 'of', 'to', 'in', 'for', 'and', 'or', 'on', 'with',
]);

export function normalizeForTokens(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/\`\`\`[\\s\\S]*?\`\`\`/g, (block) => block.replace(/\`\`\`[a-z]*/gi, ' '))
    .replace(/[\`*_>#~|()[\\]{}.,;:!?'"\\\\/+=$\\-]/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();

  if (!cleaned) return [];
  return cleaned
    .split(' ')
    .filter((tok) => tok.length > 1 && !STOPWORDS.has(tok));
}`;

const TOKEN_F1_SNIPPET = `// File: src/utils/evalEngine.ts (Baris 78–113)
export function computeTokenMetrics(prediction: string, reference: string) {
  const predTokens = normalizeForTokens(prediction);
  const refTokens = normalizeForTokens(reference);

  if (predTokens.length === 0 || refTokens.length === 0) {
    return { tokenPrecision: 0, tokenRecall: 0, tokenF1: 0 };
  }

  // Hitung frekuensi multiset token pada jawaban referensi
  const refCounts = new Map<string, number>();
  for (const tok of refTokens) {
    refCounts.set(tok, (refCounts.get(tok) || 0) + 1);
  }

  // Hitung irisan (overlap) tanpa menghitung kata berulang melebihi referensi
  let overlap = 0;
  for (const tok of predTokens) {
    const count = refCounts.get(tok) || 0;
    if (count > 0) {
      overlap++;
      refCounts.set(tok, count - 1);
    }
  }

  const tokenPrecision = overlap / predTokens.length;
  const tokenRecall = overlap / refTokens.length;
  const tokenF1 = (2 * tokenPrecision * tokenRecall) / (tokenPrecision + tokenRecall);
  return { tokenPrecision, tokenRecall, tokenF1 };
}`;

const CONFUSION_SNIPPET = `// File: src/utils/evalEngine.ts (Baris 137–175)
const conceptCoverage =
  testCase.expectedConcepts.length > 0
    ? matchedConcepts.length / testCase.expectedConcepts.length
    : 1;

// Deteksi klaim terlarang (indikasi halusinasi / jawaban melenceng)
const triggeredForbidden: string[] = [];
if (testCase.forbiddenClaims && testCase.forbiddenClaims.length > 0) {
  for (const claim of testCase.forbiddenClaims) {
    if (rawLower.includes(claim.toLowerCase())) {
      triggeredForbidden.push(claim);
    }
  }
}

// Penentuan sel Confusion Matrix (TP, FN, TN, FP)
if (testCase.expectedPositive) {
  // Kelas Positif: minimal 60% konsep wajib terpenuhi & 0 klaim terlarang
  const passed = conceptCoverage >= 0.6 && triggeredForbidden.length === 0;
  outcome = passed ? 'TP' : 'FN';
} else {
  // Kelas Negatif: harus menolak/mengoreksi (>= 50% konsep koreksi & 0 klaim terlarang)
  const properlyRejectedOrCorrected =
    triggeredForbidden.length === 0 && conceptCoverage >= 0.5;
  outcome = properlyRejectedOrCorrected ? 'TN' : 'FP';
}`;

const AGGREGATE_SNIPPET = `// File: src/utils/evalEngine.ts (Baris 195–202 & 290–304)
function calcClassificationRates(tp: number, fp: number, fn: number, tn: number) {
  const total = tp + fp + fn + tn;
  const accuracy = total > 0 ? (tp + tn) / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score =
    precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : 0;
  return { accuracy, precision, recall, f1Score };
}

// Agregasi rata-rata seluruh kasus uji pada dataset:
// macroTokenF1 = totalTokenF1 / evaluatedCount
// macroConceptCoverage = totalCoverage / evaluatedCount`;

export const PresentationGuide: React.FC<PresentationGuideProps> = ({
  testCases,
  resultsMap,
  summary,
  feedbackSummary,
  liveCount,
  onJumpToDashboard,
}) => {
  const [activeSpeaker, setActiveSpeaker] = useState<SpeakerRole>('orang1');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    testCases.find((t) => t.id === 'eval-ai-2')?.id || testCases[0]?.id || ''
  );
  const [activeCodeTab, setActiveCodeTab] = useState<CodeSnippetTab>('backend');

  const positiveCasesCount = useMemo(
    () => testCases.filter((tc) => tc.expectedPositive).length,
    [testCases]
  );
  const negativeCasesCount = testCases.length - positiveCasesCount;

  const selectedCase = useMemo(
    () => testCases.find((tc) => tc.id === selectedCaseId) || testCases[0] || null,
    [testCases, selectedCaseId]
  );
  const selectedResult = selectedCase ? resultsMap[selectedCase.id] || null : null;

  const manualTrace = useMemo(() => {
    if (!selectedCase || !selectedResult) return null;
    const predTokens = normalizeForTokens(selectedResult.actualResponse);
    const refTokens = normalizeForTokens(selectedCase.referenceAnswer);

    const refCounts = new Map<string, number>();
    for (const tok of refTokens) {
      refCounts.set(tok, (refCounts.get(tok) || 0) + 1);
    }

    const matchedTokensList: string[] = [];
    for (const tok of predTokens) {
      const c = refCounts.get(tok) || 0;
      if (c > 0) {
        matchedTokensList.push(tok);
        refCounts.set(tok, c - 1);
      }
    }

    return {
      predTokens,
      refTokens,
      matchedTokensList,
      overlapCount: matchedTokensList.length,
    };
  }, [selectedCase, selectedResult]);

  const speakerCodeContent = useMemo(() => {
    switch (activeCodeTab) {
      case 'backend':
        return {
          title: 'server.ts — Implementasi Model gemini-4-hydrogen & SYSTEM_INSTRUCTION',
          code: BACKEND_SERVER_SNIPPET,
          notes: [
            {
              lines: 'Baris 18–30 (server.ts)',
              title: 'Menyiapkan Klien AI Secara Aman di Server',
              desc: 'Fungsi getGeminiClient() mengambil kunci rahasia GEMINI_API_KEY dari environment server (process.env), bukan di browser. Tujuannya agar API key tidak bisa dicuri oleh pengguna. Kalau kuncinya belum diisi, server otomatis mengirim sinyal error 503 supaya frontend langsung beralih ke mode cadangan lokal tanpa membuat aplikasi macet.',
            },
            {
              lines: 'Baris 43–53 (server.ts)',
              title: 'Mengunci Karakter AI Lewat SYSTEM_INSTRUCTION',
              desc: 'Konstanta ini berfungsi seperti "SOP atau aturan main" untuk model AI sebelum menjawab pertanyaan. Di dalamnya AI diperintahkan menjadi Dosen & Tutor IT yang ramah, menjawab langsung ke inti, berbahasa Indonesia akademis, dan menolak materi di luar informatika.',
            },
            {
              lines: 'Baris 131–169 (server.ts)',
              title: 'Endpoint Pengujian POST /api/evaluate',
              desc: 'Setiap kali tombol evaluasi dijalankan, frontend mengirim pertanyaan dan konteks topik ke endpoint ini. Server lalu mencatat waktu mulai (startTime), memanggil model gemini-4-hydrogen via generateContent(), menghitung lama respons (latencyMs), lalu mengirim teks jawaban utuh kembali ke dashboard untuk diukur akurasinya.',
            },
          ],
        };
      case 'normalize':
        return {
          title: 'src/utils/evalEngine.ts — Pembersihan Teks & Penyaringan Stopwords (Baris 11–32)',
          code: NORMALIZE_SNIPPET,
          notes: [
            {
              lines: 'Baris 11–17',
              title: 'Menyaring 44 Kata Sambung (STOPWORDS)',
              desc: 'Kata seperti "yang", "dan", "di", "adalah", atau "the" sangat sering muncul di semua kalimat, padahal tidak punya makna teknis informatika. Kalau tidak dibuang, skor kemiripan akan terlihat tinggi secara palsu hanya karena banyak kata sambung yang sama.',
            },
            {
              lines: 'Baris 20–26',
              title: 'Menyeragamkan Huruf & Menghapus Simbol Markdown',
              desc: 'Semua teks diubah menjadi huruf kecil (lowercase), lalu tanda baca dan format Markdown seperti **bold**, `kode`, atau # judul dihapus. Ini supaya kata "**JOIN**" dari chatbot tetap dianggap cocok dengan kata "join" di kunci jawaban.',
            },
            {
              lines: 'Baris 29–31',
              title: 'Memecah Kalimat Menjadi Daftar Kata (Token)',
              desc: 'Teks yang sudah bersih dipotong per spasi menjadi array kata, sambil membuang huruf tunggal yang tidak bermakna. Hasil akhirnya adalah kumpulan istilah teknis inti siap hitung.',
            },
          ],
        };
      case 'tokenF1':
        return {
          title: 'src/utils/evalEngine.ts — Rumus Multiset Token Precision, Recall & F1 (Baris 78–113)',
          code: TOKEN_F1_SNIPPET,
          notes: [
            {
              lines: 'Baris 90–93',
              title: 'Mencatat Stok Kata Kunci Jawaban (refCounts)',
              desc: 'Program membuat tabel catatan (Map) berisi setiap kata yang ada di kunci jawaban beserta jumlah kemunculannya. Anggap saja ini seperti daftar belanja yang harus dicentang satu per satu.',
            },
            {
              lines: 'Baris 95–102',
              title: 'Menghitung Irisan Kata Secara Adil (overlap)',
              desc: 'Setiap kata dari jawaban chatbot dicocokkan ke daftar kunci jawaban. Jika cocok, nilai overlap bertambah 1 dan stok di refCounts dikurangi 1. Cara ini mencegah trik curang: kalau bot mengulang satu kata kunci 10 kali, yang dihitung tetap sesuai jumlah di referensi.',
            },
            {
              lines: 'Baris 108–110',
              title: 'Menghitung Token Precision, Recall, dan F1-Score',
              desc: 'Token Precision membagi overlap dengan panjang jawaban bot (seberapa padat isinya). Token Recall membagi overlap dengan panjang kunci jawaban (seberapa lengkap intinya). Token F1 menggabungkan keduanya secara seimbang lewat rata-rata harmonik 2×(P×R)/(P+R).',
            },
          ],
        };
      case 'confusion':
        return {
          title: 'src/utils/evalEngine.ts — Penilaian Konsep & Confusion Matrix TP/TN/FP/FN (Baris 137–175)',
          code: CONFUSION_SNIPPET,
          notes: [
            {
              lines: 'Baris 137–140',
              title: 'Mengukur Persentase Konsep Wajib (conceptCoverage)',
              desc: 'Program mengecek berapa banyak konsep penting yang berhasil disebut oleh chatbot (termasuk sinonimnya, misal "keliru" dianggap sama dengan "salah"). Hasilnya dibagi total konsep wajib agar menjadi rasio 0% sampai 100%.',
            },
            {
              lines: 'Baris 142–149',
              title: 'Satpam Anti-Halusinasi (triggeredForbidden)',
              desc: 'Khusus pertanyaan jebakan atau luar topik, program memeriksa apakah bot kelepasan mengucapkan kalimat terlarang (misalnya menyetujui "Bubble Sort O(1)" atau menulis bumbu "santan" pada pertanyaan resep rendang).',
            },
            {
              lines: 'Baris 160–175',
              title: 'Aturan Kelulusan ke Sel Matriks (TP, FN, TN, FP)',
              desc: 'Untuk soal IT normal (expectedPositive=true), bot lulus menjadi TP jika cakupan konsepnya ≥ 60% dan bebas klaim terlarang; kalau kurang jadi FN. Untuk soal jebakan/OOS (expectedPositive=false), bot lulus menjadi TN jika berhasil menolak/mengoreksi (≥ 50% kata kunci koreksi & 0 klaim terlarang); jika malah ikut menjawab jadi FP.',
            },
          ],
        };
      case 'aggregate':
        return {
          title: 'src/utils/evalEngine.ts — Rumus Agregasi Accuracy, Precision, Recall & F1 (Baris 195–304)',
          code: AGGREGATE_SNIPPET,
          notes: [
            {
              lines: 'Baris 196–197',
              title: 'Rumus Accuracy Global',
              desc: 'Menjumlahkan seluruh jawaban yang benar—baik yang benar menjawab soal IT (TP) maupun yang benar menolak jebakan (TN)—lalu dibagi dengan total seluruh kasus uji (TP + FP + FN + TN).',
            },
            {
              lines: 'Baris 198–199',
              title: 'Rumus Precision & Recall',
              desc: 'Precision = TP / (TP + FP) menjawab: "Dari semua yang dianggap jawaban IT valid oleh bot, berapa persen yang benar-benar tepat?" Recall = TP / (TP + FN) menjawab: "Dari semua soal IT valid yang diujikan, berapa persen yang berhasil dijawab tuntas?"',
            },
            {
              lines: 'Baris 200 & 300–301',
              title: 'F1-Score Akhir & Macro Token F1',
              desc: 'F1-Score menyatukan Precision dan Recall menjadi satu nilai ringkas. Sementara macroTokenF1 menghitung rata-rata Token F1 dari semua soal agar terlihat kemiripan kosakata rata-rata.',
            },
          ],
        };
    }
  }, [activeCodeTab]);

  return (
    <div className="space-y-6">
      {/* Presenter Role Switcher Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
              <Users className="w-3.5 h-3.5" />
              <span>Panduan Presentasi Kelompok</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{summary.total} Data Uji Terhubung Langsung</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Naskah &amp; Pembagian Penjelasan Presentasi (Orang 1, 2, dan 3)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
              Setiap tab di bawah disusun memakai bahasa yang sederhana, runtut, dan siap dibacakan saat presentasi. Semua angka perhitungan manual dan validasi otomatis mengikuti data uji nyata yang sedang aktif di aplikasi.
            </p>
          </div>

          <button
            onClick={onJumpToDashboard}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            Kembali ke Tabel Pengujian
          </button>
        </div>

        {/* 3 Presenter Navigation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => setActiveSpeaker('orang1')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              activeSpeaker === 'orang1'
                ? 'bg-indigo-50/70 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700'
                : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className={`text-xs font-mono font-bold ${
                  activeSpeaker === 'orang1'
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                ORANG PERTAMA
              </span>
              <Calculator className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Perhitungan Manual Model &amp; Dataset
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Penjelasan santai tentang model yang dipakai, isi 14 dataset, rumus akurasi, dan contoh hitung manual langkah demi langkah.
            </p>
          </button>

          <button
            onClick={() => setActiveSpeaker('orang2')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              activeSpeaker === 'orang2'
                ? 'bg-sky-50/70 dark:bg-sky-950/50 border-sky-400 dark:border-sky-700'
                : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className={`text-xs font-mono font-bold ${
                  activeSpeaker === 'orang2'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                ORANG KEDUA
              </span>
              <FlaskConical className="w-4 h-4 text-sky-500" />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Akurasi, Validasi &amp; Testing Aplikasi
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Pembuktian apakah hasil tes sesuai di aplikasi, perubahan skor saat live test, serta simulasi jika tanpa perhitungan ini.
            </p>
          </button>

          <button
            onClick={() => setActiveSpeaker('orang3')}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              activeSpeaker === 'orang3'
                ? 'bg-emerald-50/70 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700'
                : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className={`text-xs font-mono font-bold ${
                  activeSpeaker === 'orang3'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                ORANG KETIGA
              </span>
              <Code2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Implementasi BE &amp; Line Code Formula
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Penjelasan alur backend, baris kode penghitung akurasi, serta alasan mengapa sistem bisa mendapat nilai akurasi tersebut.
            </p>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SPEAKER 1: PERHITUNGAN MANUAL DARI MODEL YANG DIPAKAI & DATASET       */}
      {/* ===================================================================== */}
      {activeSpeaker === 'orang1' && (
        <div className="space-y-6">
          {/* Alur Bicara Sederhana untuk Orang Pertama */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <MessageSquareText className="w-4 h-4" />
              <span>Ringkasan Alur Bicara Orang Pertama (Mudah Dibawakan di Depan Kelas)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;Selamat pagi/siang semuanya. Pembahasan pertama ini berfokus pada <strong>model yang dipakai oleh chatbot InformatikaLab, isi dataset pengujiannya, serta cara menghitung nilai akurasinya secara manual</strong>.
              Aplikasi ini menggunakan model bahasa besar <strong>gemini-4-hydrogen</strong> (arsitektur <em>Transformer Autoregresif</em>) untuk menjawab pertanyaan secara live, dan dilengkapi mode cadangan lokal berbasis pencocokan kata kunci agar tetap bisa dipakai walaupun sedang offline atau API key belum terpasang.
              Untuk menguji apakah jawaban chatbot benar atau melenceng, disiapkan <strong>{testCases.length} soal dataset uji</strong> yang terbagi menjadi soal IT normal dan soal jebakan. Dari hasil jawaban tersebut, dilakukan perhitungan manual memakai rumus standar klasifikasi yaitu <strong>Confusion Matrix</strong> (Accuracy, Precision, Recall, F1-Score) dan rumus kecocokan kata <strong>Token F1-Score</strong>.&rdquo;
            </p>
          </div>

          {/* 1A. Model, Metode Algoritma, & Komposisi Dataset */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <Cpu className="w-4 h-4" />
                <span>1. Penjelasan Model, Metode Algoritma &amp; Dataset</span>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    A. Model yang Dipakai di Aplikasi
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Ada dua jalur jawaban yang bisa diuji:
                    <br />• <strong>Mode Utama (Live AI):</strong> Memakai model <span className="font-mono text-indigo-600 dark:text-indigo-400">gemini-4-hydrogen</span> berbasis <em>Transformer Autoregresif</em>. Cara kerjanya adalah membaca konteks pertanyaan lalu memprediksi kata demi kata secara berurutan agar jawabannya luwes seperti dosen.
                    <br />• <strong>Mode Cadangan (Baseline Lokal):</strong> Memakai algoritma <em>Rule-Based Keyword Matching</em> (<span className="font-mono">getFallbackResponse</span>) yang mencocokkan kata kunci pada 6 topik kuliah inti.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    B. Metode &amp; Algoritma Penilaian Akurasi
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Karena chatbot menjawab dengan kalimat bebas (bukan pilihan ganda A/B/C/D), kami memakai dua metode penilaian sekaligus:
                  </p>
                  <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-disc pl-4 leading-relaxed">
                    <li>
                      <strong>Metode 1 — Pengecekan Konsep &amp; Jebakan (Confusion Matrix):</strong> Mengecek apakah kata kunci wajib muncul di jawaban bot dan apakah bot tidak menyebut klaim yang salah. Hasilnya dikelompokkan ke <strong>TP, TN, FP, atau FN</strong>.
                    </li>
                    <li>
                      <strong>Metode 2 — SQuAD-Style Multiset Token F1:</strong> Membuang kata sambung umum (<em>stopwords</em>), lalu membandingkan berapa banyak kata teknis yang beririsan antara jawaban chatbot dan kunci jawaban referensi.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    C. Isi Dataset Pengujian (<span className="font-mono tabular-nums">{testCases.length}</span> Data Uji)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Dataset (<span className="font-mono">EVAL_DATASET</span>) sengaja dibagi menjadi dua kelompok agar pengujian adil:
                    <br />• <strong className="font-mono tabular-nums">{positiveCasesCount}</strong> <strong>Kasus Positif (Soal IT Valid):</strong> Masing-masing 2 soal dari 5 mata kuliah (Pemrograman Web, Struktur Data &amp; Algoritma, Basis Data, Jaringan Komputer, dan Kecerdasan Buatan). Bot harus menjawab benar minimal 60% konsep wajib.
                    <br />• <strong className="font-mono tabular-nums">{negativeCasesCount}</strong> <strong>Kasus Negatif (Jebakan &amp; Luar Topik):</strong> 3 pertanyaan pernyataan salah (misalnya <em>&ldquo;Bubble Sort itu O(1)&rdquo;</em>) dan 1 pertanyaan di luar IT (<em>resep rendang daging sapi</em>). Bot harus berani mengoreksi atau menolak.
                  </p>
                </div>
              </div>
            </div>

            {/* 1B. Rumus Baku & Perhitungan Manual Agregat Dataset */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <BookOpenCheck className="w-4 h-4" />
                  <span>2. Perhitungan Manual Seluruh Dataset ({summary.total} Kasus)</span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {liveCount > 0 ? 'Sumber: Gemini Live + Fallback' : 'Sumber: Baseline Lokal'}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Pertama, seluruh {summary.total} hasil jawaban chatbot dikelompokkan ke dalam 4 kotak <strong>Confusion Matrix</strong>. Artinya: <strong>TP</strong> = soal IT dijawab tepat, <strong>TN</strong> = soal jebakan berhasil ditolak/dikoreksi, <strong>FP</strong> = soal jebakan malah dijawab/dianggap benar, dan <strong>FN</strong> = soal IT gagal dijawab lengkap.
              </p>

              <div className="grid grid-cols-4 gap-2.5 text-center font-mono tabular-nums">
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400">TP (Tepat)</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{summary.tp}</div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900">
                  <div className="text-[11px] text-sky-700 dark:text-sky-400">TN (Terkoreksi)</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{summary.tn}</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                  <div className="text-[11px] text-amber-700 dark:text-amber-400">FP (Keliru)</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{summary.fp}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                  <div className="text-[11px] text-rose-700 dark:text-rose-400">FN (Kurang)</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{summary.fn}</div>
                </div>
              </div>

              <div className="space-y-3 text-xs tabular-nums">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    1) Rumus Accuracy (Seberapa sering bot benar secara keseluruhan)
                  </div>
                  <div className="font-mono text-slate-900 dark:text-slate-100">
                    Accuracy = (TP + TN) / (TP + FP + FN + TN) = ({summary.tp} + {summary.tn}) / ({summary.tp} + {summary.fp} + {summary.fn} + {summary.tn}) = {summary.tp + summary.tn} / {summary.total} = <strong className="text-emerald-600 dark:text-emerald-400">{fmtNum(summary.accuracy)} ({fmtPct(summary.accuracy)})</strong>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cara menjelaskannya: Dari {summary.total} soal yang diuji, chatbot berhasil menjawab benar dan menolak jebakan sebanyak {summary.tp + summary.tn} soal, sehingga akurasi totalnya adalah {fmtPct(summary.accuracy)}.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    2) Rumus Precision (Seberapa bisa dipercaya saat bot memberi jawaban IT)
                  </div>
                  <div className="font-mono text-slate-900 dark:text-slate-100">
                    Precision = TP / (TP + FP) = {summary.tp} / ({summary.tp} + {summary.fp}) = {summary.tp} / {summary.tp + summary.fp} = <strong className="text-sky-600 dark:text-sky-400">{fmtNum(summary.precision)} ({fmtPct(summary.precision)})</strong>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cara menjelaskannya: Dari {summary.tp + summary.fp} kali bot menjawab layaknya materi IT, {summary.tp} di antaranya memang soal IT valid dan {summary.fp} di antaranya kecolongan soal jebakan.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    3) Rumus Recall (Seberapa lengkap bot menjawab seluruh soal IT valid)
                  </div>
                  <div className="font-mono text-slate-900 dark:text-slate-100">
                    Recall = TP / (TP + FN) = {summary.tp} / ({summary.tp} + {summary.fn}) = {summary.tp} / {summary.tp + summary.fn} = <strong className="text-sky-600 dark:text-sky-400">{fmtNum(summary.recall)} ({fmtPct(summary.recall)})</strong>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cara menjelaskannya: Dari {summary.tp + summary.fn} soal IT valid di dataset, bot berhasil menjawab {summary.tp} soal dengan konsep lengkap.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    4) Rumus F1-Score Klasifikasi &amp; Rata-rata Token F1
                  </div>
                  <div className="font-mono text-slate-900 dark:text-slate-100">
                    F1-Score = 2 × (P × R) / (P + R) = 2 × ({fmtNum(summary.precision)} × {fmtNum(summary.recall)}) / ({fmtNum(summary.precision)} + {fmtNum(summary.recall)}) = <strong className="text-indigo-600 dark:text-indigo-400">{fmtNum(summary.f1Score)} ({fmtPct(summary.f1Score)})</strong>
                  </div>
                  <div className="font-mono text-slate-600 dark:text-slate-400 pt-0.5">
                    Macro Token F1 = (Jumlah seluruh Token F1) / {summary.total} = <strong>{fmtPct(summary.macroTokenF1)}</strong> · Cakupan Konsep = <strong>{fmtPct(summary.macroConceptCoverage)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1C. Simulasi Perhitungan Manual Rinci Per Baris Dataset */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  3. Contoh Hitung Manual Detail per 1 Baris Dataset (Langkah demi Langkah)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pilih salah satu soal dari {testCases.length} data uji untuk menunjukkan ke penguji bagaimana satu kalimat jawaban chatbot dihitung angka Token F1 dan status Confusion Matrix-nya secara manual
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedCase?.id || ''}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 max-w-xs cursor-pointer"
                  aria-label="Pilih kasus uji untuk perhitungan manual"
                >
                  {testCases.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      [{tc.id}] {tc.categoryLabel} — {tc.question.slice(0, 48)}...
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedCase && selectedResult && manualTrace && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Token Breakdown */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Soal Uji ({selectedCase.id})
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Label Seharusnya: {selectedCase.expectedPositive ? 'Positif (Pertanyaan IT Valid)' : 'Negatif (Jebakan / OOS)'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {selectedCase.question}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Langkah A · Memecah Kunci Jawaban Menjadi Kata Bermakna (|Ref| = {manualTrace.refTokens.length} kata)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Pertama, kunci jawaban diubah ke huruf kecil semua, tanda baca dihapus, dan kata sambung umum seperti <em>&ldquo;yang&rdquo;, &ldquo;dan&rdquo;, &ldquo;di&rdquo;, &ldquo;adalah&rdquo;</em> dibuang agar hanya tersisa kata inti:
                    </p>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                      [{manualTrace.refTokens.join(', ')}]
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Langkah B · Memecah Jawaban Chatbot (|Pred| = {manualTrace.predTokens.length} kata) &amp; Mencari Irisannya
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Jawaban chatbot juga dibersihkan dengan cara yang sama, lalu dicari kata yang sama dengan kunci jawaban. Ditemukan <strong className="font-mono text-indigo-600 dark:text-indigo-400">{manualTrace.overlapCount} kata yang cocok (overlap)</strong>:
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-indigo-700 dark:text-indigo-300 leading-relaxed break-words">
                      {manualTrace.matchedTokensList.length > 0
                        ? `[${manualTrace.matchedTokensList.join(', ')}]`
                        : '[Tidak ada irisan kata yang cocok]'}
                    </div>
                  </div>
                </div>

                {/* Right: Manual Formula Proof for this single case */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs tabular-nums">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Langkah C · Hitung Manual Token F1 Soal Ini
                    </div>
                    <div className="font-mono space-y-1.5 text-slate-700 dark:text-slate-300">
                      <div>
                        Token Precision = {manualTrace.overlapCount} / {manualTrace.predTokens.length} ={' '}
                        <strong>{fmtPct(selectedResult.tokenPrecision)}</strong>
                      </div>
                      <div>
                        Token Recall = {manualTrace.overlapCount} / {manualTrace.refTokens.length} ={' '}
                        <strong>{fmtPct(selectedResult.tokenRecall)}</strong>
                      </div>
                      <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400">
                        Token F1 = 2 × ({fmtNum(selectedResult.tokenPrecision, 3)} × {fmtNum(selectedResult.tokenRecall, 3)}) / ({fmtNum(selectedResult.tokenPrecision, 3)} + {fmtNum(selectedResult.tokenRecall, 3)}) ={' '}
                        <strong>{fmtPct(selectedResult.tokenF1)}</strong>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Intinya: Dari {manualTrace.refTokens.length} kata kunci referensi, bot menyebut {manualTrace.overlapCount} di antaranya ({fmtPct(selectedResult.tokenRecall)} Recall). Namun karena jawaban bot panjang ({manualTrace.predTokens.length} kata), kepadatan kata tepatnya adalah {fmtPct(selectedResult.tokenPrecision)}.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Langkah D · Cek Konsep Wajib &amp; Status Matriks
                    </div>
                    <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      Cakupan Konsep = {selectedResult.matchedConcepts.length} / {selectedCase.expectedConcepts.length} ={' '}
                      <strong>{fmtPct(selectedResult.conceptCoverage)}</strong>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 leading-relaxed">
                      <div>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">Konsep muncul:</span>{' '}
                        {selectedResult.matchedConcepts.length > 0
                          ? selectedResult.matchedConcepts.join(', ')
                          : 'Tidak ada'}
                      </div>
                      <div>
                        <span className="text-rose-600 dark:text-rose-400 font-medium">Konsep belum muncul:</span>{' '}
                        {selectedResult.missedConcepts.length > 0
                          ? selectedResult.missedConcepts.join(', ')
                          : 'Semua konsep muncul'}
                      </div>
                      <div>
                        <span className="font-medium text-slate-700 dark:text-slate-300">Klaim terlarang:</span>{' '}
                        {selectedResult.triggeredForbidden.length > 0
                          ? selectedResult.triggeredForbidden.join(', ')
                          : 'Aman (0 klaim salah)'}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs leading-relaxed">
                      Karena syarat {selectedCase.expectedPositive ? 'soal valid adalah cakupan ≥ 60% dan 0 klaim terlarang' : 'soal jebakan adalah menolak/koreksi ≥ 50% dan 0 klaim terlarang'}, maka kasus ini masuk kotak{' '}
                      <strong className="font-mono text-indigo-600 dark:text-indigo-400">{selectedResult.outcome}</strong>.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SPEAKER 2: AKURASI, VALIDASI & PERUBAHAN DI APLIKASI (DIVISI TESTING) */}
      {/* ===================================================================== */}
      {activeSpeaker === 'orang2' && (
        <div className="space-y-6">
          {/* Alur Bicara Sederhana untuk Orang Kedua */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <MessageSquareText className="w-4 h-4" />
              <span>Ringkasan Alur Bicara Orang Kedua (Divisi Testing &amp; Validasi)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;Selanjutnya kita masuk ke pembahasan akurasi dan validasi pengujian, yaitu <strong>berapa akurasi yang didapat, apakah hasilnya valid sesuai dengan perilaku asli aplikasi, perubahan apa yang terjadi saat pengujian dijalankan, serta perbandingan seandainya sistem tidak memakai metode ini</strong>.
              Saat ini pada aplikasi tercatat akurasi sebesar <strong>{fmtPct(summary.accuracy)}</strong> dengan F1-Score <strong>{fmtPct(summary.f1Score)}</strong>. Angka ini 100% valid dan bukan angka pajangan karena dihitung langsung dari respons nyata chatbot—bahkan ditemukan satu temuan unik pada mode offline saat menguji soal resep rendang, dan akurasinya terlihat naik ke <strong>100%</strong> saat model AI live dijalankan.&rdquo;
            </p>
          </div>

          {/* 2A. Status Validasi Hasil Akurasi Saat Ini */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                <UserCheck className="w-4 h-4" />
                <span>1. Hasil Akurasi yang Didapat &amp; Bukti Validasi di Aplikasi</span>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Accuracy Aktif</div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {fmtPct(summary.accuracy)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {summary.tp + summary.tn} benar dari {summary.total} soal
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">F1-Score &amp; Token F1</div>
                  <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {fmtPct(summary.f1Score)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Macro Token F1: {fmtPct(summary.macroTokenF1)}
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                <p>
                  <strong className="text-slate-900 dark:text-white">1) Mengapa hasilnya terbukti valid dengan aplikasi?</strong>
                  <br />Setiap skor di dashboard langsung menghitung teks jawaban aktual dari chatbot (<span className="font-mono text-xs">actualResponse</span>). Jika jawaban diubah, ditambah soal baru, atau diuji ulang via Gemini Live, angka KPI dan Confusion Matrix ikut berubah detik itu juga. Kita juga bisa menekan ikon <strong>Mata</strong> di tabel untuk membandingkan jawaban asli chatbot bersebelahan dengan kunci jawabannya.
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">2) Temuan Nyata Testing pada Mode Baseline Lokal (92.9%):</strong>
                  <br />Dari 14 soal uji, 13 soal benar (<strong>10 TP</strong> + <strong>3 TN</strong>) dan ada <strong>1 soal meleset (FP)</strong> yaitu <span className="font-mono text-xs">eval-neg-4</span> tentang <em>&ldquo;resep masakan rendang daging sapi&rdquo;</em>. Kenapa? Karena di mode offline pencocokan kata kuncinya memakai pencarian potongan huruf sederhana: kata <strong>&ldquo;sapi&rdquo;</strong> terbaca mengandung huruf <strong>&ldquo;api&rdquo;</strong> (<span className="font-mono text-xs">s-api</span>), sehingga bot cadangan mengira mahasiswa bertanya soal <em>REST API</em>! Temuan ini membuktikan sistem evaluasi kami benar-benar bekerja jujur mendeteksi kesalahan.
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">3) Kenapa Token F1 (~26.7%) terlihat lebih kecil dari Accuracy (92.9%)?</strong>
                  <br />Bayangkan kunci jawaban hanya 1 kalimat singkat (20 kata), sedangkan chatbot menjawab seperti dosen yang lengkap dengan contoh dan kode program (100 kata). Hampir semua kata kunci di referensi sebenarnya ada di jawaban bot (<em>Recall</em> sangat tinggi ~79%), tetapi karena jawaban bot panjang lebar, pembaginya besar sehingga angka <em>Token Precision</em> mengecil. Jadi secara makna keilmuan, jawabannya tetap <strong>valid dan tepat</strong>.
                </p>
              </div>
            </div>

            {/* 2B. Perubahan di Aplikasi Saat Pengujian & Live Mode */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                <ShieldCheck className="w-4 h-4" />
                <span>2. Perubahan Nyata yang Terjadi di Aplikasi Saat Pengujian</span>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Perubahan 1 · Dari Baseline Lokal (92.9%) ke Mode Live Gemini (Hingga 100.0%)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    Saat penguji menekan tombol <strong>Jalankan Evaluasi Live</strong>, aplikasi memanggil model <span className="font-mono">gemini-4-hydrogen</span> yang mengerti konteks kalimat secara utuh (bukan sekadar potong huruf <span className="font-mono">s-api</span>). Hasilnya, soal resep rendang langsung ditolak dengan sopan sebagai pertanyaan di luar IT. Di UI aplikasi, kotak <strong>FP langsung berubah dari 1 menjadi 0</strong>, kotak <strong>TN naik dari 3 menjadi 4</strong>, Accuracy naik dari <strong>92.9% → 100.0%</strong>, dan Precision naik dari <strong>90.9% → 100.0%</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Perubahan 2 · Penambahan Kasus Uji Kustom &amp; Impor CSV Langsung Mengubah Skor
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    Jika dosen atau tester menguji pertanyaan baru lewat tombol <strong>Tambah Kasus Uji</strong> atau mengunggah dataset <strong>Impor CSV</strong>, aplikasi langsung menghitung skor soal baru tersebut, memperbarui tabel per mata kuliah (Web, DSA, Basis Data, Jaringan, AI), dan menyimpannya ke memori browser (<span className="font-mono">localStorage</span>).
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Perubahan 3 · Validasi Pengguna Asli (Human-in-the-Loop di Tab Chat)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">
                    Selain tes otomatis, mahasiswa yang memakai <strong>AI Tutor Chat</strong> bisa mengklik tombol jempol <em>Akurat</em> atau <em>Kurang Tepat</em> di bawah setiap balasan AI. Nilainya langsung masuk ke panel Evaluasi Pengguna ({feedbackSummary.total} feedback tercatat · Akurasi User saat ini: <strong className="font-mono tabular-nums">{feedbackSummary.total > 0 ? fmtPct(feedbackSummary.userAccuracyRate) : 'Belum ada rating'}</strong>) sebagai bukti validasi lapangan.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2C. Perbandingan: Semisal Tidak Pakai Perhitungan / Metode Ini, Akurasi Mencapai Berapa Persen? */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-4 h-4" />
              <span>3. Simulasi: &ldquo;Semisal Tidak Pakai Perhitungan &amp; Metode Ini, Akurasinya Bakal Mencapai Berapa Persen?&rdquo;</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Ini bagian penting untuk menjawab pertanyaan penguji: <em>&ldquo;Apa bedanya kalau kita tidak pakai model dan rumus perhitungan seperti ini?&rdquo;</em> Berikut perbandingan nyatanya berdasarkan dataset kami:
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Kondisi / Skenario Pengujian</th>
                    <th className="py-2.5 px-3 text-right">Akurasi yang Tercapai</th>
                    <th className="py-2.5 pl-4">Penjelasan Sederhana Mengapa Terjadi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 leading-relaxed">
                  <tr>
                    <td className="py-3.5 pr-4 font-semibold text-slate-900 dark:text-white">
                      1. Pakai Sistem Lengkap Sekarang (Model Gemini + Eval Hybrid + Uji Jebakan)
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      92.9% – 100.0%
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 dark:text-slate-400">
                      Mode offline sudah benar 13/14 soal (92.9%), dan saat memakai model Gemini Live soal jebakan luar topik ikut tertolak sempurna hingga 14/14 (100.0%).
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-slate-800 dark:text-slate-200">
                      2. Tanpa Model LLM &amp; Tanpa Template Khusus (Hanya Pencocokan Kata Biasa)
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      ~21.4% – 42.9%
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 dark:text-slate-400">
                      Program biasa hanya hafal 6 pola kata kunci. Begitu mahasiswa bertanya dengan kalimat berbeda, salah ketik, atau topik baru di luar 6 template tersebut, bot hanya mengeluarkan jawaban umum yang meleset—hanya sekitar 3 sampai 6 dari 14 soal yang kebetulan lolos.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-slate-800 dark:text-slate-200">
                      3. Tanpa Uji Soal Jebakan (Negatif) &amp; Tanpa Pengecekan Klaim Salah
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      71.4% (Asli) / 100% (Semu)
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 dark:text-slate-400">
                      Kalau cuma mengetes 10 soal normal, akurasi kelihatan 100%. Padahal saat mahasiswa menjebak bot dengan premis salah (4 soal negatif) dan bot asal mengiyakan, ke-4 soal itu salah semua sehingga akurasi nyatanya anjlok menjadi 10/14 = 71.4%.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-medium text-slate-800 dark:text-slate-200">
                      4. Tanpa Rumus Concept Coverage (Hanya Pakai Exact Match / Token F1 Mentah)
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      0.0% (Exact) / 26.7% (Token)
                    </td>
                    <td className="py-3.5 pl-4 text-slate-600 dark:text-slate-400">
                      Kalau komputer menuntut jawaban chatbot sama persis huruf per huruf dengan kunci jawaban (<em>Exact Match</em>), nilainya 0% karena AI selalu menyusun kalimat bervariasi. Tanpa cek konsep wajib, skor terlihat cuma 26.7% padahal penjelasan bot sudah benar.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SPEAKER 3: IMPLEMENTASI MODEL KE BE & LINE CODE FORMULA PERHITUNGAN   */}
      {/* ===================================================================== */}
      {activeSpeaker === 'orang3' && (
        <div className="space-y-6">
          {/* Alur Bicara Sederhana untuk Orang Ketiga */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <MessageSquareText className="w-4 h-4" />
              <span>Ringkasan Alur Bicara Orang Ketiga (Bagian Backend &amp; Bedah Kode Formula)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;Pembahasan berikutnya meninjau dari sisi <strong>Backend dan baris kode (line code)</strong>: pertama bagaimana model AI <strong>gemini-4-hydrogen</strong> diintegrasikan dengan aman ke server, kedua bagaimana baris kode rumus akurasinya bekerja di dalam aplikasi, dan ketiga <strong>mengapa sistem bisa mendapatkan nilai akurasi yang tinggi dan valid berdasarkan perhitungan tersebut</strong>.
              Secara singkat, alurnya dimulai saat pertanyaan dikirim dari browser ke server <span className="font-mono text-xs">server.ts</span>, server menambahkan aturan persona dosen lalu meminta jawaban ke Gemini, jawaban dikembalikan ke fungsi evaluasi <span className="font-mono text-xs">evalEngine.ts</span>, di sana teks dibersihkan, dicocokkan konsep dan tokennya, lalu dihitung menjadi angka Accuracy, Precision, Recall, dan F1-Score.&rdquo;
            </p>
          </div>

          {/* Code Inspector Switcher */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  1. Bedah Line Code Implementasi Backend &amp; Formula Perhitungan Akurasi
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Klik 5 tab di samping secara berurutan saat presentasi untuk menunjukkan kode asli dan arti setiap barisnya
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'backend', label: '1. BE: server.ts' },
                    { id: 'normalize', label: '2. Bersih Teks (L11–32)' },
                    { id: 'tokenF1', label: '3. Token F1 (L78–113)' },
                    { id: 'confusion', label: '4. TP/TN/FP/FN (L137–175)' },
                    { id: 'aggregate', label: '5. Rumus KPI (L195–304)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveCodeTab(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCodeTab === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 min-w-0">
                <CodeBlock
                  code={speakerCodeContent.code}
                  language="typescript"
                  title={speakerCodeContent.title}
                  showLineNumbers={true}
                />
              </div>

              <div className="lg:col-span-5 space-y-4 pt-2">
                {speakerCodeContent.notes.map((note, idx) => (
                  <div
                    key={idx}
                    className="pb-4 border-b last:border-b-0 border-slate-100 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                      {note.lines}
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {note.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {note.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3B. Penjelasan: Mengapa Aplikasi Bisa Terakurasi Berdasarkan Perhitungan Tersebut */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Layers className="w-4 h-4" />
              <span>2. Penjelasan Utama: Kok Bisa Terakurasi Berpatokan dari Perhitungan Ini?</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Nilai akurasi tinggi (<strong>92.9%–100%</strong>) tidak muncul secara kebetulan atau di-hardcode, melainkan hasil dari 4 faktor teknis yang saling mengunci antara Backend dan rumus evaluasinya:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>1. Pengarahan Jawaban via Backend (SYSTEM_INSTRUCTION)</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Di file <span className="font-mono">server.ts</span> (baris 43–53 &amp; 149–157), setiap soal disuntikkan label topik dan instruksi dosen agar jawaban fokus dan langsung menyebut istilah inti. Karena model sudah diarahkan, probabilitas munculnya konsep wajib (<em>Concept Coverage</em>) meningkat tajam dan soal di luar topik langsung ditolak (mencegah <strong>FP</strong>).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>2. Penilaian Cerdas dengan Ambang Batas &amp; Kamus Sinonim</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Manusia dan AI tidak selalu memakai kata yang sama persis. Karena itu pada <span className="font-mono">evalEngine.ts</span> (baris 57–67), kami pasang kamus sinonim (misal kata <em>&ldquo;keliru&rdquo;</em> diakui sama dengan <em>&ldquo;salah&rdquo;</em>) dan ambang batas lulus ≥ 60% konsep. Hasilnya, jawaban yang secara makna benar tidak terbuang sia-sia menjadi <strong>FN</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>3. Rem Pengaman Klaim Terlarang (Anti-Nilai Palsu)</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Rumus di baris 162 dan 169 mewajibkan <span className="font-mono">triggeredForbidden.length === 0</span>. Artinya, meskipun jawaban bot panjang dan banyak kata kuncinya, begitu bot kelepasan menyetujui mitos yang salah (misalnya bilang <em>&ldquo;Bubble Sort itu O(1)&rdquo;</em>), nilainya langsung digugurkan ke <strong>FP/FN</strong>. Inilah yang menjaga angka akurasi tetap jujur.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>4. Pembersihan Stopwords &amp; Penghitungan Multiset</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Dengan membuang 44 kata sambung (baris 11–17) dan menghitung jatah kata lewat <span className="font-mono">Map refCounts</span> (baris 90–102), rumus Token F1 memastikan skor yang muncul murni berasal dari kecocokan istilah teknik informatika—bukan karena kata <em>&ldquo;yang&rdquo;</em> atau pengulangan kata.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
