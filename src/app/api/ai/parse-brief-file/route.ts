import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import {
  extractClientIp,
  sanitizeBriefText,
  stripEmailHeadersAndHtml,
} from "@/lib/utils/security";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_BRIEF_CHARS = 20_000;

async function extractTextByExtension(
  fileName: string,
  buffer: Buffer
): Promise<{ raw: string; fileType: string }> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { raw: buffer.toString("utf8"), fileType: lower.endsWith(".md") ? "md" : "txt" };
  }

  if (lower.endsWith(".eml")) {
    return {
      raw: stripEmailHeadersAndHtml(buffer.toString("utf8")),
      fileType: "eml",
    };
  }

  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const result = await Promise.race([
      extractText(pdf, { mergePages: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("PDF parsing timed out")), 12_000)
      ),
    ]);
    return { raw: result.text, fileType: "pdf" };
  }

  if (lower.endsWith(".docx")) {
    const res = await mammoth.extractRawText({ buffer });
    return { raw: res.value, fileType: "docx" };
  }

  throw new Error(
    "Unsupported file format. Upload a PDF, DOCX, TXT, MD, or EML file."
  );
}

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);
  const rate = checkRateLimit(`parse:${ip}`, 25, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many file parse requests. Please retry shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No brief file uploaded." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Uploaded file must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    let extracted: { raw: string; fileType: string };
    try {
      extracted = await extractTextByExtension(
        file.name,
        Buffer.from(arrayBuffer)
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to parse brief file.";
      const status = message.startsWith("Unsupported") ? 400 : 422;
      return NextResponse.json({ error: message }, { status });
    }

    const sanitized = sanitizeBriefText(extracted.raw, MAX_BRIEF_CHARS);
    if (sanitized.text.length < 10) {
      return NextResponse.json(
        {
          error:
            "No readable text could be extracted. Scanned image-only PDFs are not supported; please paste the brief text or upload a text-based PDF, DOCX, TXT, or EML file.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fileName: file.name,
      fileType: extracted.fileType,
      text: sanitized.text,
      charCount: sanitized.text.length,
      originalLength: sanitized.originalLength,
      truncated: sanitized.truncated,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart upload payload." },
      { status: 400 }
    );
  }
}
