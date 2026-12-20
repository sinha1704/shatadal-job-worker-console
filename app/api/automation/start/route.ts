import { NextResponse } from 'next/server';
import { automationManager } from '../manager';
import Groq from 'groq-sdk';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;

async function runCloudAutomationCycle() {
  const stats = { fetched: 0, matched: 0, emailed: 0, skippedBlocked: 0, errors: [] as string[] };
  const leads: Array<{ email: string; company: string; title: string; url: string; description: string }> = [];

  // 1. Fetch fresh jobs from Arbeitnow & Remotive (browserless, fast)
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const json = await res.json();
      const jobs = Array.isArray(json.data) ? json.data.slice(0, 30) : [];
      stats.fetched += jobs.length;
      for (const job of jobs) {
        const text = `${job.title || ''} ${job.company_name || ''} ${job.description || ''}`;
        if (/webskitters?|klizo/i.test(text)) {
          stats.skippedBlocked++;
          continue;
        }
        const isRelevant = /react|next\.?js|frontend|front-end|full.?stack|technical lead|tech lead|node\.?js|typescript/i.test(text);
        if (!isRelevant) continue;
        const emails = (job.description || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        for (const email of emails) {
          const clean = email.toLowerCase();
          if (/noreply|no-reply|example\.com|sentry|wixpress/i.test(clean)) continue;
          leads.push({
            email: clean,
            company: job.company_name || 'Hiring Company',
            title: job.title || 'Software Engineer',
            url: job.url || '',
            description: (job.description || '').replace(/<[^>]+>/g, ' ').slice(0, 600),
          });
        }
      }
    }
  } catch (e: any) {
    stats.errors.push(`Arbeitnow: ${e.message}`);
  }

  stats.matched = leads.length;

  // 2. Load email credentials (env vars on Vercel, or email_config.json)
  let emailUser = process.env.EMAIL_USER || process.env.GMAIL_USER || '';
  let emailPass = process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD || '';
  if (!emailUser || !emailPass) {
    try {
      const cfgPath = path.join(process.cwd(), 'data', 'email_config.json');
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        emailUser = emailUser || cfg.username || '';
        emailPass = emailPass || cfg.password || '';
      }
    } catch { /* ignore */ }
  }

  if (leads.length === 0) {
    return {
      success: true,
      mode: 'cloud',
      message: `Cloud Scout completed: scanned ${stats.fetched} jobs, 0 new direct-email leads found this cycle.`,
      stats,
    };
  }

  if (!emailUser || !emailPass) {
    return {
      success: true,
      mode: 'cloud',
      message: `Cloud Scout found ${leads.length} lead(s), but EMAIL_USER / EMAIL_PASS are not set in Vercel Environment Variables.`,
      stats,
    };
  }

  const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: emailUser, pass: emailPass },
  });

  // Send up to 5 emails per cloud trigger to stay well within Vercel 60s limit
  for (const lead of leads.slice(0, 5)) {
    try {
      let body = `Hi ${lead.company} Team,\n\nI am Shatadal Sundar Sinha, a Technical Team Lead with ~5 years of experience in React.js, Next.js, TypeScript, Node.js, Fastify, MongoDB, and AI Agents. I would love to be considered for the ${lead.title} role.\n\nBest regards,\nShatadal Sundar Sinha\n+91 70636 44658 | shatadal17@gmail.com`;
      if (groq) {
        const ai = await groq.chat.completions.create({
          model: 'qwen/qwen3.8-27b',
          max_tokens: 300,
          messages: [
            {
              role: 'user',
              content: `Write a concise, professional 120-word cold application email from Shatadal Sundar Sinha (Technical Team Lead, ~5 yrs exp in React, Next.js, TypeScript, Node.js, AI Agents) for the role "${lead.title}" at "${lead.company}". Context: ${lead.description}`,
            },
          ],
        });
        body = ai.choices[0]?.message?.content?.trim() || body;
      }

      await transporter.sendMail({
        from: `"Shatadal Sundar Sinha" <${emailUser}>`,
        to: lead.email,
        subject: `Application for ${lead.title} at ${lead.company} - Shatadal Sundar Sinha (Technical Team Lead)`,
        text: body,
      });
      stats.emailed++;
    } catch (e: any) {
      stats.errors.push(`${lead.email}: ${e.message}`);
    }
  }

  return {
    success: true,
    mode: 'cloud',
    message: `Cloud Automation completed: scanned ${stats.fetched} jobs, matched ${stats.matched} leads, sent ${stats.emailed} email(s).`,
    stats,
  };
}

export async function GET() {
  return NextResponse.json({
    status: 'ready',
    isRunning: automationManager.isRunning(),
    cloudSupported: !!process.env.VERCEL,
  });
}

export async function POST(request: Request) {
  try {
    if (process.env.VERCEL) {
      const result = await runCloudAutomationCycle();
      return NextResponse.json(result);
    }
    const body = await request.json().catch(() => ({}));
    const portals = body.portals || [];
    const success = automationManager.start(portals);
    return NextResponse.json({ success, message: success ? 'Automation started' : 'Automation already running' });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 400 });
  }
}
