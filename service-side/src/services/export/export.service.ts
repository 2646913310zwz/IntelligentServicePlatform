/**
 * 导出服务 - 支持对话/消息导出为多种文档格式
 * 安装依赖: npm install pdfkit xlsx docx && npm install -D @types/pdfkit
 */

import PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { logger } from '../../middlewares/logger.js';

export type ExportFormat = 'pdf' | 'markdown' | 'excel' | 'word' | 'json' | 'txt';

export interface ExportMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

export interface ExportContext {
  title: string;
  messages: ExportMessage[];
  format: ExportFormat;
}

/** 格式化时间 */
function formatTime(ts?: string): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

// ===================== Markdown 导出 =====================
function exportMarkdown(ctx: ExportContext): Buffer {
  const lines: string[] = [
    `# ${ctx.title}`,
    '',
    `> 导出时间: ${new Date().toLocaleString('zh-CN')}`,
    `> 消息数: ${ctx.messages.length}`,
    '',
    '---',
    '',
  ];

  for (const msg of ctx.messages) {
    const roleLabel = msg.role === 'user' ? '**👤 用户**' : '**🤖 AI 助手**';
    const time = formatTime(msg.timestamp);
    lines.push(`#### ${roleLabel}  ${time ? `_(${time})_` : ''}`);
    lines.push('');
    lines.push(msg.content);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return Buffer.from(lines.join('\n'), 'utf-8');
}

// ===================== PDF 导出 =====================
function exportPdf(ctx: ExportContext): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      margin: 50,
      size: 'A4',
      info: {
        Title: ctx.title,
        Author: 'ISP 智能对话助手',
        Creator: 'IntelligentServicePlatform',
      },
    });

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // 中文字体设置（使用内置 Helvetica，中文会显示为方块）
    // 生产环境可注册中文字体: doc.registerFont('SimSun', 'path/to/simsun.ttf')

    // 标题
    doc.fontSize(20).text(ctx.title, { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(10)
      .fillColor('#888')
      .text(
        `导出时间: ${new Date().toLocaleString('zh-CN')}  |  消息数: ${ctx.messages.length}`,
        { align: 'center' },
      );
    doc.moveDown(1);

    // 分隔线
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#ddd').stroke();
    doc.moveDown(0.5);

    for (const msg of ctx.messages) {
      // 检查是否需要新页
      if (doc.y > 700) doc.addPage();

      const roleLabel = msg.role === 'user' ? 'User' : 'AI Assistant';
      const time = formatTime(msg.timestamp);

      // 角色标签
      doc
        .fontSize(11)
        .fillColor(msg.role === 'user' ? '#7c3aed' : '#059669')
        .text(`${roleLabel}  ${time}`, { continued: false });
      doc.moveDown(0.3);

      // 内容
      doc.fontSize(10).fillColor('#333');
      // 按段落分割以保持可读性
      const paragraphs = msg.content.split('\n');
      for (const p of paragraphs) {
        if (doc.y > 760) doc.addPage();
        doc.text(p || ' ', { width: 495 });
      }

      doc.moveDown(0.5);

      // 分隔线
      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#eee').stroke();
      doc.moveDown(0.5);
    }

    // 页脚
    const totalPages = doc.bufferedPageRange().count;
    for (let i = 0; i < totalPages; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(8)
        .fillColor('#aaa')
        .text(`ISP 智能对话助手 - 第 ${i + 1}/${totalPages} 页`, 50, 800, {
          align: 'center',
          width: 495,
        });
    }

    doc.end();
  });
}

// ===================== Excel/CSV 导出 =====================
function exportExcel(ctx: ExportContext): Buffer {
  const data: Record<string, string>[] = [];

  for (let i = 0; i < ctx.messages.length; i++) {
    const msg = ctx.messages[i]!;
    data.push({
      '序号': String(i + 1),
      '角色': msg.role === 'user' ? '用户' : 'AI 助手',
      '内容': msg.content,
      '时间': formatTime(msg.timestamp),
    });
  }

  const worksheet = XLSX.utils.json_to_sheet(data);

  // 调整列宽
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 80 },
    { wch: 20 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, ctx.title.slice(0, 31));

  return Buffer.from(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
}

// ===================== Word/DOCX 导出 =====================
function exportWord(ctx: ExportContext): Promise<Buffer> {
  const children: Paragraph[] = [];

  // 标题
  children.push(
    new Paragraph({
      text: ctx.title,
      heading: HeadingLevel.TITLE,
      alignment: 'center',
    }),
    new Paragraph({
      text: `导出时间: ${new Date().toLocaleString('zh-CN')}  |  消息数: ${ctx.messages.length}`,
      spacing: { after: 300 },
    }),
  );

  for (const msg of ctx.messages) {
    const time = formatTime(msg.timestamp);

    // 角色
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: msg.role === 'user' ? '用户' : 'AI 助手',
            bold: true,
            color: msg.role === 'user' ? '7c3aed' : '059669',
            size: 24,
          }),
          new TextRun({
            text: time ? `  ${time}` : '',
            color: '888888',
            size: 20,
          }),
        ],
        spacing: { before: 200, after: 100 },
      }),
    );

    // 内容（按段落分割）
    const paragraphs = msg.content.split('\n');
    for (const p of paragraphs) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: p || ' ', size: 22 })],
          spacing: { after: 60 },
        }),
      );
    }

    // 分隔
    children.push(
      new Paragraph({
        children: [new TextRun({ text: '───', color: 'cccccc', size: 18 })],
        spacing: { before: 100, after: 100 },
      }),
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

// ===================== JSON 导出 =====================
function exportJson(ctx: ExportContext): Buffer {
  const data = {
    title: ctx.title,
    exported_at: new Date().toISOString(),
    message_count: ctx.messages.length,
    messages: ctx.messages.map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
    })),
  };
  return Buffer.from(JSON.stringify(data, null, 2), 'utf-8');
}

// ===================== TXT 纯文本导出 =====================
function exportTxt(ctx: ExportContext): Buffer {
  const lines: string[] = [ctx.title, '', `导出时间: ${new Date().toLocaleString('zh-CN')}`, `消息数: ${ctx.messages.length}`, '=' .repeat(50), ''];

  for (const msg of ctx.messages) {
    const roleLabel = msg.role === 'user' ? '[用户]' : '[AI助手]';
    const time = formatTime(msg.timestamp);
    lines.push(`${roleLabel} ${time}`);
    lines.push(msg.content);
    lines.push('');
    lines.push('-'.repeat(40));
    lines.push('');
  }

  return Buffer.from(lines.join('\n'), 'utf-8');
}

// ===================== 统一导出入口 =====================
export async function exportChat(
  ctx: ExportContext,
): Promise<{ buffer: Buffer; filename: string; contentType: string }> {
  const safeTitle = ctx.title.replace(/[<>:"/\\|?*]/g, '_');
  const timestamp = new Date().toISOString().slice(0, 10);

  const configs: Record<ExportFormat, { fn: () => Promise<Buffer> | Buffer; ext: string; mime: string }> = {
    markdown: { fn: () => exportMarkdown(ctx), ext: 'md', mime: 'text/markdown; charset=utf-8' },
    pdf: { fn: () => exportPdf(ctx), ext: 'pdf', mime: 'application/pdf' },
    excel: { fn: () => exportExcel(ctx), ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    word: { fn: () => exportWord(ctx), ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    json: { fn: () => exportJson(ctx), ext: 'json', mime: 'application/json; charset=utf-8' },
    txt: { fn: () => exportTxt(ctx), ext: 'txt', mime: 'text/plain; charset=utf-8' },
  };

  const config = configs[ctx.format];
  if (!config) {
    throw new Error(`不支持的导出格式: ${ctx.format}`);
  }

  const buffer = await config.fn();
  const filename = `${safeTitle}_${timestamp}.${config.ext}`;

  logger.info(`导出对话 "${ctx.title}" 为 ${ctx.format} 格式, ${ctx.messages.length} 条消息`);

  return { buffer, filename, contentType: config.mime + '; charset=utf-8' };
}
