import { EvalDomainCategory, EvalTestCase } from '../types';
import { normalizeForTokens } from './evalEngine';

export interface CsvParseResult {
  cases: EvalTestCase[];
  warnings: string[];
  totalRows: number;
  skippedRows: number;
  detectedDelimiter: ',' | ';';
}

const CATEGORY_MAP: Record<string, { id: EvalDomainCategory; label: string }> = {
  'web-dev': { id: 'web-dev', label: 'Pemrograman Web' },
  'web': { id: 'web-dev', label: 'Pemrograman Web' },
  'pemrograman web': { id: 'web-dev', label: 'Pemrograman Web' },
  'frontend': { id: 'web-dev', label: 'Pemrograman Web' },
  'backend': { id: 'web-dev', label: 'Pemrograman Web' },
  'dsa': { id: 'dsa', label: 'Struktur Data & Algoritma' },
  'algoritma': { id: 'dsa', label: 'Struktur Data & Algoritma' },
  'struktur data': { id: 'dsa', label: 'Struktur Data & Algoritma' },
  'struktur data & algoritma': { id: 'dsa', label: 'Struktur Data & Algoritma' },
  'database': { id: 'database', label: 'Basis Data' },
  'basis data': { id: 'database', label: 'Basis Data' },
  'sql': { id: 'database', label: 'Basis Data' },
  'network': { id: 'network', label: 'Jaringan Komputer' },
  'jaringan': { id: 'network', label: 'Jaringan Komputer' },
  'jaringan komputer': { id: 'network', label: 'Jaringan Komputer' },
  'ai': { id: 'ai', label: 'Kecerdasan Buatan' },
  'ml': { id: 'ai', label: 'Kecerdasan Buatan' },
  'kecerdasan buatan': { id: 'ai', label: 'Kecerdasan Buatan' },
  'machine learning': { id: 'ai', label: 'Kecerdasan Buatan' },
  'false-premise': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
  'koreksi premis': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
  'koreksi premis & out-of-scope': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
  'out-of-scope': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
  'oos': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
  'negatif': { id: 'false-premise', label: 'Koreksi Premis & Out-of-Scope' },
};

function detectDelimiter(headerLine: string): ',' | ';' {
  let inQuotes = false;
  let commas = 0;
  let semis = 0;

  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
    }
  }

  return semis > commas ? ';' : ',';
}

function parseCsvMatrix(rawText: string, delimiter: ',' | ';'): string[][] {
  const text = rawText.replace(/^\uFEFF/, ''); // strip UTF-8 BOM
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');
}

function splitListField(raw: string): string[] {
  if (!raw.trim()) return [];
  // Prefer semicolon or pipe if present, otherwise split by comma
  const sep = raw.includes(';') ? ';' : raw.includes('|') ? '|' : ',';
  return raw
    .split(sep)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseExpectedPositive(raw: string | undefined, category: EvalDomainCategory): boolean {
  if (!raw || !raw.trim()) {
    return category !== 'false-premise';
  }
  const v = raw.toLowerCase().trim();
  if (['false', '0', 'no', 'tidak', 'negatif', 'negative', 'oos', 'salah', 'n'].includes(v)) {
    return false;
  }
  return true;
}

function resolveCategory(raw: string | undefined): { id: EvalDomainCategory; label: string } {
  if (!raw || !raw.trim()) {
    return { id: 'ai', label: 'Umum / Informatika' };
  }
  const key = raw.toLowerCase().trim();
  if (CATEGORY_MAP[key]) return CATEGORY_MAP[key];

  for (const [alias, target] of Object.entries(CATEGORY_MAP)) {
    if (key.includes(alias)) return target;
  }

  return { id: 'ai', label: raw.trim() };
}

function autoExtractConcepts(referenceAnswer: string, question: string): string[] {
  const tokens = normalizeForTokens(referenceAnswer);
  const unique: string[] = [];
  const seen = new Set<string>();

  for (const tok of tokens) {
    if (tok.length >= 3 && !seen.has(tok)) {
      seen.add(tok);
      unique.push(tok);
      if (unique.length >= 6) break;
    }
  }

  if (unique.length === 0) {
    const qTokens = normalizeForTokens(question);
    for (const tok of qTokens) {
      if (tok.length >= 3 && !seen.has(tok)) {
        seen.add(tok);
        unique.push(tok);
        if (unique.length >= 4) break;
      }
    }
  }

  return unique;
}

export function parseEvaluationCsv(rawText: string): CsvParseResult {
  const firstLineEnd = rawText.search(/\r?\n/);
  const headerSample = firstLineEnd === -1 ? rawText : rawText.slice(0, firstLineEnd);
  const delimiter = detectDelimiter(headerSample);
  const matrix = parseCsvMatrix(rawText, delimiter);

  if (matrix.length < 2) {
    return {
      cases: [],
      warnings: ['Berkas CSV harus memiliki baris header dan minimal 1 baris data.'],
      totalRows: 0,
      skippedRows: 0,
      detectedDelimiter: delimiter,
    };
  }

  const headers = matrix[0].map(normalizeHeader);
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const qIdx = findCol(['question', 'pertanyaan', 'prompt', 'soal', 'query', 'input']);
  const refIdx = findCol([
    'reference_answer',
    'reference',
    'jawaban_referensi',
    'jawaban',
    'ground_truth',
    'answer',
    'expected_answer',
  ]);
  const conceptsIdx = findCol([
    'expected_concepts',
    'concepts',
    'konsep',
    'konsep_wajib',
    'keywords',
    'kata_kunci',
  ]);
  const catIdx = findCol(['category', 'kategori', 'domain', 'topik']);
  const posIdx = findCol(['expected_positive', 'tipe', 'kelas', 'is_positive', 'label']);
  const forbiddenIdx = findCol(['forbidden_claims', 'klaim_terlarang', 'forbidden']);
  const contextIdx = findCol(['topic_context', 'konteks', 'topic']);

  const warnings: string[] = [];

  if (qIdx === -1) {
    warnings.push(
      'Kolom pertanyaan tidak ditemukan. Gunakan header "question" atau "pertanyaan".'
    );
    return {
      cases: [],
      warnings,
      totalRows: matrix.length - 1,
      skippedRows: matrix.length - 1,
      detectedDelimiter: delimiter,
    };
  }

  if (conceptsIdx === -1 && refIdx === -1) {
    warnings.push(
      'Diperlukan minimal kolom "expected_concepts" (konsep wajib) atau "reference_answer" (jawaban referensi).'
    );
    return {
      cases: [],
      warnings,
      totalRows: matrix.length - 1,
      skippedRows: matrix.length - 1,
      detectedDelimiter: delimiter,
    };
  }

  const cases: EvalTestCase[] = [];
  let skippedRows = 0;
  const timestamp = Date.now();

  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r];
    const question = (row[qIdx] || '').trim();
    if (!question) {
      skippedRows++;
      warnings.push(`Baris ${r + 1}: dilewati karena pertanyaan kosong.`);
      continue;
    }

    const referenceRaw = refIdx !== -1 ? (row[refIdx] || '').trim() : '';
    const conceptsRaw = conceptsIdx !== -1 ? (row[conceptsIdx] || '').trim() : '';
    const catResolved = resolveCategory(catIdx !== -1 ? row[catIdx] : undefined);
    const expectedPositive = parseExpectedPositive(
      posIdx !== -1 ? row[posIdx] : undefined,
      catResolved.id
    );

    let expectedConcepts = splitListField(conceptsRaw);
    if (expectedConcepts.length === 0 && referenceRaw) {
      expectedConcepts = autoExtractConcepts(referenceRaw, question);
    }

    if (expectedConcepts.length === 0) {
      skippedRows++;
      warnings.push(
        `Baris ${r + 1}: dilewati karena tidak memiliki konsep wajib maupun jawaban referensi.`
      );
      continue;
    }

    const forbiddenClaims =
      forbiddenIdx !== -1 ? splitListField(row[forbiddenIdx] || '') : [];
    const topicContext =
      contextIdx !== -1 && row[contextIdx]?.trim()
        ? row[contextIdx].trim()
        : catResolved.label;

    cases.push({
      id: `csv-${timestamp}-${r}`,
      category: catResolved.id,
      categoryLabel: catResolved.label,
      question,
      topicContext,
      expectedPositive,
      expectedConcepts,
      forbiddenClaims: forbiddenClaims.length > 0 ? forbiddenClaims : undefined,
      referenceAnswer:
        referenceRaw ||
        `Jawaban diharapkan mencakup konsep utama: ${expectedConcepts.join(', ')}.`,
      isCustom: true,
    });
  }

  return {
    cases,
    warnings,
    totalRows: matrix.length - 1,
    skippedRows,
    detectedDelimiter: delimiter,
  };
}

export function generateCsvTemplate(type: 'benchmark' | 'qa'): string {
  if (type === 'qa') {
    return [
      'question,reference_answer,category',
      '"Apa perbedaan Stack dan Queue dalam struktur data?","Stack menggunakan prinsip LIFO (Last In First Out) dengan operasi push dan pop, sedangkan Queue menggunakan prinsip FIFO (First In First Out) dengan operasi enqueue dan dequeue.",dsa',
      '"Mengapa indexing penting pada database relasional?","Indexing mempercepat pencarian query SELECT menggunakan struktur B-Tree sehingga tidak perlu full table scan, namun menambah overhead ruang dan waktu saat INSERT atau UPDATE.",database',
      '"Apa fungsi DNS dalam jaringan komputer?","DNS menerjemahkan nama domain yang mudah dibaca manusia menjadi alamat IP numerik agar browser dapat terhubung ke server tujuan.",network',
    ].join('\n');
  }

  return [
    'question,category,expected_positive,expected_concepts,forbidden_claims,reference_answer',
    '"Jelaskan perbedaan Stack dan Queue dalam struktur data.",dsa,true,"LIFO;FIFO;push;pop;enqueue;dequeue","","Stack bekerja dengan prinsip LIFO (Last In First Out) menggunakan operasi push dan pop, sedangkan Queue menggunakan prinsip FIFO (First In First Out) dengan enqueue dan dequeue."',
    '"Kapan kita menggunakan index pada tabel SQL?",database,true,"B-Tree;SELECT;query;full table scan","","Index berbasis B-Tree digunakan untuk mempercepat query SELECT agar menghindari full table scan pada tabel berukuran besar."',
    '"Benarkah protokol UDP menjamin pengiriman paket secara berurutan dengan 3-Way Handshake?",false-premise,false,"salah;connectionless;TCP;tidak menjamin","","Pernyataan tersebut keliru. UDP bersifat connectionless tanpa 3-Way Handshake dan tidak menjamin urutan paket; mekanisme tersebut dimiliki oleh TCP."',
  ].join('\n');
}
