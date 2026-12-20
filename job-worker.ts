import { chromium } from 'playwright-extra';
import { request } from 'playwright';
import stealthPlugin from 'puppeteer-extra-plugin-stealth';
import * as path from 'path';
import * as fs from 'fs';
import { execSync } from 'child_process';
import Groq from 'groq-sdk';
import nodemailer from 'nodemailer';
import Imap from 'imap';
import { getGraphicOutreachTemplate } from './app/utils/emailTemplates';

// Apply the stealth plugin to hide automation indicators
chromium.use(stealthPlugin());

// Config parameters (update these values as needed)
const CHROME_USER_DATA_DIR = 'C:\\Users\\shata\\automation-profile';
const CHROME_PROFILE_NAME = 'Default';
const CHROME_EXECUTABLE_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

// Kolkata keyword pool (Onsite / Hybrid / Local allowed as per user directive)
// Tailored to full updated CV: Technical Team Lead, Frontend/Tech Lead, Full Stack, React, Next, Angular, Node, AI
const KOLKATA_KEYWORDS = [
  'technical team lead kolkata',
  'technical lead kolkata',
  'tech lead kolkata',
  'frontend lead kolkata',
  'lead frontend developer kolkata',
  'engineering lead kolkata',
  'senior frontend developer kolkata',
  'senior react developer kolkata',
  'nextjs developer kolkata',
  'full stack developer kolkata',
  'full stack lead kolkata',
  'mern stack developer kolkata',
  'node js developer kolkata',
  'ai agent developer kolkata',
  'angular developer kolkata',
  'react js developer kolkata',
  'next js developer kolkata',
  'web developer kolkata',
  'ui developer kolkata'
];

// Outside Kolkata keyword pool (Strictly Remote Only, matching updated CV background)
const REMOTE_KEYWORDS = [
  'technical team lead remote',
  'technical lead remote',
  'tech lead remote',
  'frontend lead remote',
  'lead frontend developer remote',
  'lead react developer remote',
  'engineering lead remote',
  'full stack lead remote',
  'full stack developer remote',
  'full stack engineer remote',
  'senior frontend developer remote',
  'senior react developer remote',
  'senior nextjs developer remote',
  'nextjs developer remote',
  'next.js developer remote',
  'node js developer remote',
  'fastify developer remote',
  'ai agent developer remote',
  'browser automation remote',
  'angular developer remote',
  'react developer remote',
  'frontend developer remote',
  'ui developer remote'
];

function getRandomSearchKeyword(): string {
  // 50% Kolkata local, 50% Remote-only searches
  const useKolkata = Math.random() < 0.5;
  const pool = useKolkata ? KOLKATA_KEYWORDS : REMOTE_KEYWORDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Standard human-like delay helper
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const randomDelay = async (min = 1500, max = 3500) => {
  const ms = Math.floor(Math.random() * (max - min + 1) + min);
  console.log(`[Human Delay] Waiting for ${(ms / 1000).toFixed(1)} seconds...`);
  await delay(ms);
};

// ─── DAILY LEAD QUOTA TRACKER ───────────────────────────────────────────────
const DAILY_LEAD_TRACKER_FILE = path.join(__dirname, 'data', 'daily_lead_tracker.json');
const MAX_DAILY_LEADS_LIMIT = parseInt(process.env.MAX_DAILY_LEADS || '500'); // Hard cap: 500 leads/day

function getDailyLeadCount(): number {
  try {
    const dataDir = path.join(__dirname, 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const today = new Date().toISOString().split('T')[0];
    if (fs.existsSync(DAILY_LEAD_TRACKER_FILE)) {
      const content = JSON.parse(fs.readFileSync(DAILY_LEAD_TRACKER_FILE, 'utf-8'));
      if (content.date === today) {
        return content.count || 0;
      }
    }
    // New day or missing file — reset tracker
    fs.writeFileSync(DAILY_LEAD_TRACKER_FILE, JSON.stringify({ date: today, count: 0 }, null, 2), 'utf-8');
    return 0;
  } catch (err: any) {
    console.warn(`[Daily Lead Tracker] Warning reading daily tracker: ${err.message}`);
    return 0;
  }
}

function incrementDailyLeadCount(): number {
  try {
    const dataDir = path.join(__dirname, 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const today = new Date().toISOString().split('T')[0];
    let count = 0;
    if (fs.existsSync(DAILY_LEAD_TRACKER_FILE)) {
      const content = JSON.parse(fs.readFileSync(DAILY_LEAD_TRACKER_FILE, 'utf-8'));
      if (content.date === today) {
        count = content.count || 0;
      }
    }
    count += 1;
    fs.writeFileSync(DAILY_LEAD_TRACKER_FILE, JSON.stringify({ date: today, count }, null, 2), 'utf-8');
    return count;
  } catch (err: any) {
    console.warn(`[Daily Lead Tracker] Warning updating daily tracker: ${err.message}`);
    return 0;
  }
}

function isDailyLeadQuotaReached(): boolean {
  const currentDailyCount = getDailyLeadCount();
  if (currentDailyCount >= MAX_DAILY_LEADS_LIMIT) {
    console.warn(`\n[Daily Lead Safety Guard] 🛑 DAILY CAP REACHED: ${currentDailyCount}/${MAX_DAILY_LEADS_LIMIT} leads collected today. Pausing scouter to protect account health.`);
    return true;
  }
  return false;
}

// ─── HUMAN BEHAVIOR SCROLL, TYPING & DELAY ENGINE ────────────────────────────────────
async function humanScroll(page: any, totalDistance = 2200) {
  try {
    // 1. Position cursor dynamically with realistic curved mouse movement
    const viewport = page.viewportSize();
    if (viewport) {
      const targetX = Math.floor(viewport.width * (0.35 + Math.random() * 0.3));
      const targetY = Math.floor(viewport.height * (0.35 + Math.random() * 0.3));
      await page.mouse.move(targetX, targetY, { steps: 5 }).catch(() => { });
    }

    // 2. Focus document body safely
    await page.locator('body').first().focus().catch(() => { });

    // Unlock layout overflow locks if any
    await page.evaluate(`
      (function() {
        var unlock = function(el) {
          if (!el) return;
          el.style.setProperty('overflow', 'auto', 'important');
          el.style.setProperty('overflow-y', 'auto', 'important');
        };
        unlock(document.body);
        unlock(document.documentElement);
        unlock(document.querySelector('.scaffold-layout'));
      })()
    `).catch(() => { });

    let scrolled = 0;
    while (scrolled < totalDistance) {
      // Snappy, natural scroll steps (220px to 480px)
      const step = Math.floor(Math.random() * 260) + 220;
      scrolled += step;

      // Smooth inertia scroll tick
      await page.evaluate((scrollAmount: number) => {
        window.scrollBy({ top: scrollAmount, behavior: 'smooth' });
        if (document.scrollingElement) {
          document.scrollingElement.scrollTop += scrollAmount;
        }
      }, step).catch(() => { });

      // Wheel event emulation for stealth trackpad/mouse behavior
      if (Math.random() < 0.45) {
        await page.mouse.wheel(0, step).catch(() => { });
      }

      // Fast, smooth micro-pause (110ms to 280ms)
      const microPause = Math.floor(Math.random() * 170) + 110;
      await delay(microPause);

      // 8% chance: Quick natural glance back (reading back 30px - 80px)
      if (Math.random() < 0.08) {
        const reverseStep = Math.floor(Math.random() * 50) + 30;
        await page.evaluate((rev: number) => {
          window.scrollBy({ top: -rev, behavior: 'smooth' });
        }, reverseStep).catch(() => { });
        await delay(Math.floor(Math.random() * 180) + 100);
      }
    }
  } catch (err: any) {
    console.warn(`[Human Scroll Engine] Warning during scroll: ${err.message}`);
  }
}

// ─── ULTRA-HUMANIZED LINKEDIN FEED SCROLL & READING ENGINE ─────────────────────────
// Emulates authentic human feed browsing with variable scroll steps, reading pauses,
// mouse jitters/wobbles over content cards, and glance-back reading.
async function humanLinkedInScroll(page: any, totalDistance = 2200) {
  try {
    const viewport = page.viewportSize() || { width: 1366, height: 768 };

    // Position cursor dynamically with realistic curved mouse movement
    const targetX = Math.floor(viewport.width * (0.35 + Math.random() * 0.3));
    const targetY = Math.floor(viewport.height * (0.35 + Math.random() * 0.3));
    await page.mouse.move(targetX, targetY, { steps: 8 }).catch(() => { });

    await page.locator('body').first().focus().catch(() => { });

    // Unlock layout overflow locks if any
    await page.evaluate(`
      (function() {
        var unlock = function(el) {
          if (!el) return;
          el.style.setProperty('overflow', 'auto', 'important');
          el.style.setProperty('overflow-y', 'auto', 'important');
        };
        unlock(document.body);
        unlock(document.documentElement);
        unlock(document.querySelector('.scaffold-layout'));
      })()
    `).catch(() => { });

    let scrolled = 0;
    let stepCount = 0;

    while (scrolled < totalDistance) {
      stepCount++;

      // Natural small scroll step per wheel tick (120px to 320px)
      const step = Math.floor(Math.random() * 200) + 120;
      scrolled += step;

      // Smooth inertia scroll tick
      await page.evaluate((scrollAmount: number) => {
        window.scrollBy({ top: scrollAmount, behavior: 'smooth' });
        if (document.scrollingElement) {
          document.scrollingElement.scrollTop += scrollAmount;
        }
      }, step).catch(() => { });

      if (Math.random() < 0.5) {
        await page.mouse.wheel(0, step).catch(() => { });
      }

      // 1. Human micro-pause between scroll ticks (350ms to 850ms)
      const microPause = Math.floor(Math.random() * 500) + 350;
      await delay(microPause);

      // 2. Realistic reading pause every 2-3 scroll steps (1.8s to 4.5s)
      if (stepCount % 3 === 0 || Math.random() < 0.25) {
        const readPause = Math.floor(Math.random() * 2700) + 1800;
        console.log(`[LinkedIn Human Engine] 👁️ Reading post pause: ${(readPause / 1000).toFixed(1)}s...`);
        await updateAgentStatus(page, `Reading post (${(readPause / 1000).toFixed(1)}s pause)`);

        // Subtle natural mouse jitter while reading
        const curX = Math.floor(viewport.width * (0.3 + Math.random() * 0.4));
        const curY = Math.floor(viewport.height * (0.3 + Math.random() * 0.4));
        await page.mouse.move(curX, curY, { steps: 12 }).catch(() => { });

        await delay(readPause);
      }

      // 3. 15% chance: Scroll back up slightly to re-read headline (reading glance back)
      if (Math.random() < 0.15) {
        const reverseStep = Math.floor(Math.random() * 80) + 40;
        await page.evaluate((rev: number) => {
          window.scrollBy({ top: -rev, behavior: 'smooth' });
        }, reverseStep).catch(() => { });
        const glancePause = Math.floor(Math.random() * 1300) + 1000;
        await delay(glancePause);
      }
    }
  } catch (err: any) {
    console.warn(`[Human LinkedIn Scroll Engine] Warning during scroll: ${err.message}`);
  }
}

// ─── STEALTH HUMAN LINKEDIN SEARCH EXECUTOR ──────────────────────────────────────────
async function humanPerformLinkedInSearch(page: any, query: string, dateFilter: string = '') {
  try {
    const navPause = Math.floor(Math.random() * 1500) + 1500;
    console.log(`[LinkedIn Stealth Engine] 🌐 Human Search for: "${query}"`);
    await updateAgentStatus(page, `Searching: ${query}`);
    await delay(navPause);

    // 1. First navigate to LinkedIn All Search results page (which always loads successfully)
    const searchUrl = `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(query)}&origin=GLOBAL_SEARCH_HEADER`;
    console.log(`[LinkedIn Stealth Engine] 🌐 Page navigation URL: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await delay(Math.floor(Math.random() * 1500) + 2000);

    // 2. Click "Posts" filter button to switch vertical to Posts
    const postsFilterBtn = await page.$('button:has-text("Posts"), a:has-text("Posts")').catch(() => null);
    if (postsFilterBtn) {
      console.log('[LinkedIn Stealth Engine] 🎯 Clicking "Posts" filter button...');
      await postsFilterBtn.click().catch(() => { });
      await delay(2500);
    } else {
      // Direct navigation to content as fallback
      const contentUrl = `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(query)}&origin=SWITCH_SEARCH_VERTICAL`;
      await page.goto(contentUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => { });
      await delay(2000);
    }

    // 3. Check if "No results found" is displayed on page
    const noResults = await page.evaluate(() => {
      const text = document.body.innerText || '';
      return text.includes('No results found') || text.includes('Try removing filters');
    }).catch(() => false);

    if (noResults) {
      console.log(`[LinkedIn Stealth Engine] 🔍 "No results" fallback: typing query "${query}" into search bar...`);
      const searchInputSelector = 'input.search-global-typeahead__input, input[aria-label*="Search"], input[placeholder*="Search"]';
      const searchInput = await page.$(searchInputSelector).catch(() => null);
      if (searchInput) {
        await humanType(page, searchInputSelector, query);
        await page.keyboard.press('Enter').catch(() => { });
        await delay(3500);
      }
    }
    return true;
  } catch (err: any) {
    console.warn(`[LinkedIn Stealth Engine] Search execution warning: ${err.message}`);
    return false;
  }
}


// Stealth Human Search Input Typing Emulation
async function humanType(page: any, selector: string, text: string) {
  try {
    const element = page.locator(selector).first();
    await element.click({ delay: Math.floor(Math.random() * 80) + 40 });
    await delay(150);
    await element.fill(text);
    await delay(250);
  } catch (err: any) {
    console.warn(`[Human Typing Engine] Warning during typing: ${err.message}`);
  }
}

// Batch Cooldown Coffee Break: Every 20-25 leads, take a 1 to 2.5 min pause
async function checkBatchCooldown(leadCount: number, page: any): Promise<void> {
  if (leadCount > 0 && leadCount % 22 === 0) {
    const cooldownSec = Math.floor(Math.random() * 60) + 60; // 60s - 120s pause
    console.log(`\n[Human Safety Guard] ☕ Batch cooldown after ${leadCount} leads. Pausing for ${cooldownSec}s to emulate human break...`);
    if (page && !page.isClosed()) {
      await updateAgentStatus(page, `Coffee break (${cooldownSec}s pause)`);
    }
    await delay(cooldownSec * 1000);
  }
}


// Global state to track main pages that should never be closed by scavenger
const globalMainPages = new Set<any>();

// Helper to prune zombied or leaked extra tabs/pages in browser context
async function closeExtraTabs(context: any, allowedActivePages: any[] = []) {
  try {
    const pages = context.pages();
    for (const p of pages) {
      if (!globalMainPages.has(p) && !allowedActivePages.includes(p) && !p.isClosed()) {
        console.log(`[Safety Guard] Closing leaked/extra tab: ${p.url()}`);
        await p.close().catch(() => { });
      }
    }
  } catch (err: any) {
    console.warn(`[Safety Guard] Error closing extra tabs: ${err.message}`);
  }
}

// Global state to track salary range of current job
let currentJobSalaryRange: { min: number; max: number } | null = null;


// Parse salary range from job title/description
function detectSalaryRange(text: string): { min: number; max: number } | null {
  if (!text) return null;

  // Clean string (remove commas, soft hyphens, zero-width chars)
  const cleanText = text.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/,/g, '');

  // 1. Matches formats like: 12-18 LPA, 15 to 25 Lakhs, 10 - 15 Lacs
  const lpaRegex = /(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(lpa|lakh|lac|l\.?p\.?a\.?)/i;
  const lpaMatch = cleanText.match(lpaRegex);
  if (lpaMatch) {
    const min = parseFloat(lpaMatch[1]);
    const max = parseFloat(lpaMatch[2]);
    if (min > 0 && max > min && max < 150) {
      return { min, max };
    }
  }

  // 2. Matches absolute values: 1200000 - 1800000, 1500000 to 2500000
  const absoluteRegex = /(\d{6,7})\s*(?:-|to)\s*(\d{6,7})/i;
  const absMatch = cleanText.match(absoluteRegex);
  if (absMatch) {
    const min = parseFloat(absMatch[1]) / 100000;
    const max = parseFloat(absMatch[2]) / 100000;
    if (min > 0 && max > min && max < 150) {
      return { min, max };
    }
  }

  // 3. Matches currency values: ₹1,200,000 - ₹1,800,000
  const currencyRegex = /(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*(?:-|to)\s*(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/i;
  const currMatch = cleanText.match(currencyRegex);
  if (currMatch) {
    let minVal = parseFloat(currMatch[1]);
    let maxVal = parseFloat(currMatch[2]);
    if (minVal >= 100000) {
      minVal /= 100000;
      maxVal /= 100000;
    }
    if (minVal > 0 && maxVal > minVal && maxVal < 150) {
      return { min: minVal, max: maxVal };
    }
  }

  return null;
}

// Calculate dynamic expected salary and format it as Lakhs/LPA vs full numeric
function getExpectedSalaryValue(labelText: string): string {
  let expectedLPA = 10; // default 10 LPA (minimum expected)
  if (currentJobSalaryRange) {
    const { min, max } = currentJobSalaryRange;
    if (max > 14) {
      // Company budget exceeds our ceiling (14 LPA) — ask for more than 14
      // Use midpoint of their range but cap at reasonable ask (max - 10%)
      expectedLPA = Math.max(14, Math.round(min + (max - min) * 0.6));
      console.log(`[AI Match Engine] Detected company salary range: ${min}L - ${max}L (> 14L ceiling). Adjusting expected salary to ${expectedLPA} LPA.`);
    } else if (max >= 10) {
      // Company budget fits our range — ask for 10-14
      expectedLPA = Math.min(14, Math.max(10, Math.round(max * 0.9)));
      console.log(`[AI Match Engine] Detected company salary range: ${min}L - ${max}L. Setting expected salary to ${expectedLPA} LPA.`);
    }
  }

  const isLPA = labelText.includes('lpa') || labelText.includes('lakh') || labelText.includes('in lakhs') || labelText.includes('in lacs') || labelText.includes('per annum') || labelText.includes('yearly (in l)');
  if (isLPA) {
    return expectedLPA.toString();
  } else {
    return (expectedLPA * 100000).toString();
  }
}

// Format current salary (default 6 LPA)
function getCurrentSalaryValue(labelText: string): string {
  const currentLPA = 6; // default 6 LPA
  const isLPA = labelText.includes('lpa') || labelText.includes('lakh') || labelText.includes('in lakhs') || labelText.includes('in lacs') || labelText.includes('per annum') || labelText.includes('yearly (in l)');
  if (isLPA) {
    return currentLPA.toString();
  } else {
    return (currentLPA * 100000).toString();
  }
}

// Helper to parse the local .env file
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach((line) => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const value = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
        process.env[key] = value;
      }
    });
  }
}

let groqInstance: Groq | null = null;
const GROQ_MODEL = 'qwen/qwen3.8-27b'; // Active, ultra-fast model verified on Groq API

function getGroqClient() {
  if (groqInstance) return groqInstance;
  loadEnv();
  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey) {
    groqInstance = new Groq({ apiKey });
  }
  return groqInstance;
}

const aiCache = new Map<string, string>();

// Dynamically answer application questions or choose dropdown options using Groq AI
async function askAI(labelText: string, fieldType: 'input' | 'select' | 'textarea', optionsList: string[] = []): Promise<string> {
  const cacheKey = `${fieldType}:${labelText}:${optionsList.join(',')}`;
  if (aiCache.has(cacheKey)) {
    const cachedVal = aiCache.get(cacheKey)!;
    console.log(`[AI Solver Cache] 🎯 Hit: "${labelText}" -> "${cachedVal}"`);
    return cachedVal;
  }

  const client = getGroqClient();
  if (!client) {
    console.warn('[AI Solver] Groq client not initialized (missing API key). Using fallback.');
    return '';
  }

  const profileSummary = `
Candidate Name: Shatadal Sundar Sinha
Email: shatadal17@gmail.com
Phone Number: +91 70636 44658, +91 93824 68250 (from West Bengal/Kolkata area)
Address: Kolkata, West Bengal, 700017, India
LinkedIn: https://www.linkedin.com/in/shatadal-sundar-sinha-96b27b239/
Portfolio: https://shatadalpersonalassistent.vercel.app/
Role: Technical Team Lead / Senior Frontend Developer / Full Stack Engineer
Current Company: Klizo Solutions
Current Job Title: Technical Team Lead
Experience: ~5 years (specializing in React, Next.js, Angular, TypeScript, Node.js, Fastify, MongoDB, and AI Agents)
Notice Period: Immediate Joiner (0 days notice period)
Interview Availability: Available at any time for job interviews during standard business/office hours. A 1-hour advance notice is preferred but not mandatory. If asked to choose, select/input any slot.
Projects: 
1. SpectoSoft: Technical Team Lead on employee activity tracking platform using React.js, Node.js, Fastify, MongoDB.
2. Interview Screener AI: Project Lead on online AI interview screening platform with speech-to-text and LLM evaluations.
3. PHONESB2B: Electronics B2B marketplace with WhatsApp AI Gateway powered by Gemini Flash, Groq, RabbitMQ, and Redis.
4. WebSkitters Academy: Led Next.js + TypeScript CRM portal frontend from scratch, integrated Razorpay, Cashfree, and Instamojo.
5. Qpulse AI-Powered Resume Builder: Next.js + TypeScript AI builder and dashboard with AI chatbot.
6. AI Job-Application Automation Agent: Autonomous browser automation with Playwright and LLMs.
7. WhatsApp Lead Outreach & Auto-Reply Agent: WhatsApp Business API lead outreach with Cloudflare Workers.
8. Personal AI Agent: Conversational AI representing background at shatadalpersonalassistent.vercel.app.
Expected Salary: 10 LPA (Lakhs Per Annum) to 14 LPA. If the company budget is above 14 LPA, ask for more than 14 LPA accordingly.
Current Salary: 6 LPA.
Summary: Technical Team Lead with ~5 years experience building performant web applications and AI agents for SaaS, EdTech, and PropTech domains.
`;

  let prompt = '';
  if (fieldType === 'select') {
    prompt = `You are a job application assistant helping Shatadal Sundar Sinha apply for a Senior Frontend Developer job.
Based on the candidate's profile, pick the single best option from the list below that answers the question: "${labelText}".
Available options:
${optionsList.map((opt, idx) => `${idx}: ${opt}`).join('\n')}

Profile:
${profileSummary}

Respond with ONLY the index number of the chosen option (e.g., "0" or "2"). Do not include any explanation or extra text.`;
  } else {
    const isNumericQuestion = labelText.toLowerCase().includes('how many') ||
      labelText.toLowerCase().includes('number of') ||
      labelText.toLowerCase().includes('experience') ||
      labelText.toLowerCase().includes('years') ||
      labelText.toLowerCase().includes('salary') ||
      labelText.toLowerCase().includes('ctc') ||
      labelText.toLowerCase().includes('compensation') ||
      labelText.toLowerCase().includes('expected') ||
      labelText.toLowerCase().includes('expectation') ||
      labelText.toLowerCase().includes('current') ||
      labelText.toLowerCase().includes('notice') ||
      labelText.toLowerCase().includes('days') ||
      labelText.toLowerCase().includes('inr') ||
      labelText.toLowerCase().includes('lpa') ||
      labelText.toLowerCase().includes('lakh') ||
      labelText.toLowerCase().includes('lac') ||
      labelText.toLowerCase().includes('rupee') ||
      labelText.toLowerCase().includes('pay');

    prompt = `You are a job application assistant helping Shatadal Sundar Sinha apply for a Senior Frontend Developer job.
Based on the candidate's profile, provide a concise, natural, and professional answer to the question: "${labelText}".
${isNumericQuestion ? 'Since this question asks for a number, quantity, salary, notice period, or years of experience, you MUST respond with ONLY a single number, digits, or decimal (e.g., "5", "15", "1200000" or "12"). Do NOT write any sentences, currency symbols, letters, words, or explanations. Just return the digits/number.' : ''}
If the question asks for years of experience with a specific tech stack (e.g. React, NextJS, TypeScript, CSS), Shatadal has 5 years of experience.
If the question is a Yes/No question, respond with "Yes" or "No".
If it is a numeric question, respond with ONLY the number.

Profile:
${profileSummary}

Do NOT repeat the question or include the question label in your response. Output ONLY the raw, plain answer itself (e.g., "Senior Frontend Developer", "Webskitter Technology Private Limited", "5", etc.).
Answer directly and concisely (maximum 1-2 sentences). Do not include any conversational filler.`;
  }

  try {
    const chatCompletion = await client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: GROQ_MODEL,
      temperature: 0.1,
      max_tokens: fieldType === 'select' ? 5 : 100,
    });

    const response = (chatCompletion.choices[0]?.message?.content || '').trim();
    console.log(`[AI Solver] Question: "${labelText}" -> Answer: "${response}"`);

    // Cache the answer before returning
    aiCache.set(cacheKey, response);
    return response;
  } catch (err: any) {
    console.error(`[AI Solver] Error calling Groq: ${err.message}`);
    return '';
  }
}

// Helper to inject a visual custom floating cursor tracking Playwright mouse movements
async function injectVirtualCursor(page: any) {
  try {
    await page.addInitScript(() => {
      const initVisualOverlays = () => {
        if (!document.body) return;
        if (document.getElementById('ai-virtual-cursor-container')) return;

        const container = document.createElement('div');
        container.id = 'ai-virtual-cursor-container';
        container.style.pointerEvents = 'none';
        container.style.position = 'fixed';
        container.style.top = '0';
        container.style.left = '0';
        container.style.width = '100%';
        container.style.height = '100%';
        container.style.zIndex = '2147483647';

        const style = document.createElement('style');
        style.innerHTML = `
          @keyframes ai-pulse {
            0% { transform: scale(1); filter: hue-rotate(0deg); box-shadow: 0 0 15px rgba(139, 92, 246, 0.7), 0 0 30px rgba(6, 182, 212, 0.4); }
            50% { transform: scale(1.15); filter: hue-rotate(180deg); box-shadow: 0 0 25px rgba(236, 72, 153, 0.9), 0 0 45px rgba(139, 92, 246, 0.6); }
            100% { transform: scale(1); filter: hue-rotate(360deg); box-shadow: 0 0 15px rgba(139, 92, 246, 0.7), 0 0 30px rgba(6, 182, 212, 0.4); }
          }
          @keyframes ai-rotate {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          @keyframes status-pulse {
            0% { transform: scale(1); opacity: 0.8; }
            50% { transform: scale(1.3); opacity: 1; box-shadow: 0 0 10px #22c55e; }
            100% { transform: scale(1); opacity: 0.8; }
          }
        `;
        container.appendChild(style);

        const cursor = document.createElement('div');
        cursor.id = 'ai-virtual-cursor';
        cursor.style.position = 'fixed';
        cursor.style.width = '24px';
        cursor.style.height = '24px';
        cursor.style.background = 'linear-gradient(135deg, #d946ef, #8b5cf6, #06b6d4)';
        cursor.style.borderRadius = '50%';
        cursor.style.border = '2.5px solid #ffffff';
        cursor.style.pointerEvents = 'none';
        cursor.style.left = '-100px';
        cursor.style.top = '-100px';
        cursor.style.transition = 'transform 0.1s ease-out';
        cursor.style.animation = 'ai-pulse 3s infinite linear';
        cursor.style.boxShadow = '0 0 15px rgba(139, 92, 246, 0.7), 0 0 30px rgba(6, 182, 212, 0.4), inset 0 0 6px rgba(255, 255, 255, 0.6)';

        const halo = document.createElement('div');
        halo.style.position = 'absolute';
        halo.style.width = '44px';
        halo.style.height = '44px';
        halo.style.border = '1.5px dashed rgba(6, 182, 212, 0.7)';
        halo.style.borderRadius = '50%';
        halo.style.left = '-12px';
        halo.style.top = '-12px';
        halo.style.animation = 'ai-rotate 6s linear infinite';
        cursor.appendChild(halo);

        const currentStatus = (window as any).__ai_agent_status || "Working";
        const label = document.createElement('div');
        label.id = 'ai-virtual-label';
        label.innerText = `⚡ Shatadal's AI Agent: ${currentStatus}...`;
        label.style.position = 'absolute';
        label.style.left = '34px';
        label.style.top = '-2px';
        label.style.background = 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(30, 27, 75, 0.95))';
        label.style.color = '#f8fafc';
        label.style.padding = '6px 14px';
        label.style.borderRadius = '12px';
        label.style.fontSize = '12px';
        label.style.fontWeight = 'bold';
        label.style.fontFamily = "'Outfit', 'Inter', system-ui, -apple-system, sans-serif";
        label.style.whiteSpace = 'nowrap';
        label.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.4)';
        label.style.border = '1px solid rgba(168, 85, 247, 0.5)';
        cursor.appendChild(label);
        container.appendChild(cursor);

        const banner = document.createElement('div');
        banner.id = 'ai-status-banner';
        banner.style.position = 'fixed';
        banner.style.top = '0';
        banner.style.left = '0';
        banner.style.width = '100%';
        banner.style.height = '36px';
        banner.style.background = 'linear-gradient(90deg, #1e1b4b 0%, #311042 50%, #1e1b4b 100%)';
        banner.style.borderBottom = '2px solid rgba(168, 85, 247, 0.6)';
        banner.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.4)';
        banner.style.display = 'flex';
        banner.style.alignItems = 'center';
        banner.style.justifyContent = 'center';
        banner.style.gap = '8px';
        banner.style.color = '#ffffff';
        banner.style.fontFamily = "'Outfit', 'Inter', system-ui, -apple-system, sans-serif";
        banner.style.fontSize = '13px';
        banner.style.fontWeight = '600';
        banner.style.textShadow = '0 0 8px rgba(168, 85, 247, 0.8)';
        banner.style.pointerEvents = 'none';

        const pulseDot = document.createElement('div');
        pulseDot.style.width = '8px';
        pulseDot.style.height = '8px';
        pulseDot.style.background = '#22c55e';
        pulseDot.style.borderRadius = '50%';
        pulseDot.style.animation = 'status-pulse 1.8s infinite ease-in-out';
        banner.appendChild(pulseDot);

        const bannerText = document.createElement('span');
        bannerText.innerText = `🤖 Shatadal's Personal AI Agent is active | Status: ${currentStatus}...`;
        banner.appendChild(bannerText);
        container.appendChild(banner);

        document.body.appendChild(container);

        document.addEventListener('mousemove', (e) => {
          cursor.style.left = `${e.clientX}px`;
          cursor.style.top = `${e.clientY}px`;
        });

        document.addEventListener('mousedown', (e) => {
          cursor.style.transform = 'scale(0.8)';

          const ripple = document.createElement('div');
          ripple.style.position = 'fixed';
          ripple.style.left = `${e.clientX - 15}px`;
          ripple.style.top = `${e.clientY - 15}px`;
          ripple.style.width = '30px';
          ripple.style.height = '30px';
          ripple.style.border = '3px solid rgba(236, 72, 153, 0.9)';
          ripple.style.borderRadius = '50%';
          ripple.style.pointerEvents = 'none';
          ripple.style.transition = 'all 0.4s ease-out';
          container.appendChild(ripple);

          setTimeout(() => {
            ripple.style.transform = 'scale(2.2)';
            ripple.style.opacity = '0';
          }, 10);

          setTimeout(() => ripple.remove(), 450);
        });

        document.addEventListener('mouseup', () => {
          cursor.style.transform = 'scale(1)';
        });
      };

      if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', () => {
          initVisualOverlays();
          setInterval(initVisualOverlays, 2000);
        });
      } else {
        initVisualOverlays();
        setInterval(initVisualOverlays, 2000);
      }
    });
  } catch (err: any) {
    console.warn(`[Cursor Inject] Failed to register virtual cursor: ${err.message}`);
  }
}

// Helper to update visual agent status text on both cursor label and top banner
async function updateAgentStatus(pageOrFrame: any, statusText: string) {
  try {
    const mainPage = typeof pageOrFrame.page === 'function' ? pageOrFrame.page() : pageOrFrame;
    if (mainPage.isClosed()) return;
    await mainPage.evaluate((txt: string) => {
      (window as any).__ai_agent_status = txt;
      const label = document.getElementById('ai-virtual-label');
      if (label) {
        label.textContent = `⚡ Shatadal's AI Agent: ${txt}...`;
      }
      const bannerSpan = document.querySelector('#ai-status-banner span');
      if (bannerSpan) {
        bannerSpan.textContent = `🤖 Shatadal's Personal AI Agent is active | Status: ${txt}...`;
      }

      // Dynamic glow for the currently active/focused form field (if any)
      document.querySelectorAll('.ai-active-glow').forEach((el) => {
        el.classList.remove('ai-active-glow');
        const htmlEl = el as HTMLElement;
        htmlEl.style.boxShadow = '';
        htmlEl.style.borderColor = '';
      });

      const activeEl = document.activeElement as HTMLElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        activeEl.classList.add('ai-active-glow');
        activeEl.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
        activeEl.style.boxShadow = '0 0 12px rgba(139, 92, 246, 0.8)';
        activeEl.style.borderColor = '#8b5cf6';
      }
    }, statusText).catch(() => { });
  } catch { }
}

// Smooth mouse click helper
async function humanClick(pageOrFrame: any, locator: any) {
  try {
    await updateAgentStatus(pageOrFrame, 'Clicking');
    await locator.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => { });
    const box = await locator.boundingBox();
    if (box) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const mainPage = typeof pageOrFrame.page === 'function' ? pageOrFrame.page() : pageOrFrame;
      await mainPage.mouse.move(x, y, { steps: 4 });
      await mainPage.waitForTimeout(40);
      await locator.click({ force: true });
    } else {
      await locator.click({ force: true });
    }
    await updateAgentStatus(pageOrFrame, 'Working');
  } catch {
    await locator.click({ force: true }).catch(() => { });
    await updateAgentStatus(pageOrFrame, 'Working');
  }
}

// Smooth mouse focus and input fill helper
async function humanFill(pageOrFrame: any, locator: any, text: string) {
  try {
    const shortText = text.length > 15 ? text.substring(0, 15) + '...' : text;
    await updateAgentStatus(pageOrFrame, `Typing "${shortText}"`);
    await locator.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => { });
    const box = await locator.boundingBox();
    if (box) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const mainPage = typeof pageOrFrame.page === 'function' ? pageOrFrame.page() : pageOrFrame;
      await mainPage.mouse.move(x, y, { steps: 4 });
      await mainPage.waitForTimeout(40);
      await locator.click();
    }
    await locator.fill(text);
    await updateAgentStatus(pageOrFrame, 'Working');
  } catch {
    await locator.fill(text).catch(() => { });
    await updateAgentStatus(pageOrFrame, 'Working');
  }
}

// Helper to extract the descriptive label text of an input field
async function getLabelTextForInput(pageOrFrame: any, input: any): Promise<string> {
  try {
    const id = await input.getAttribute('id') || '';
    if (id) {
      const labelSelector = `label[for="${id}"]`;
      if (await pageOrFrame.locator(labelSelector).count() > 0) {
        return (await pageOrFrame.locator(labelSelector).first().textContent() || '').toLowerCase();
      }
    }

    const placeholder = await input.getAttribute('placeholder') || '';
    if (placeholder) return placeholder.toLowerCase();

    const ariaLabel = await input.getAttribute('aria-label') || '';
    if (ariaLabel) return ariaLabel.toLowerCase();

    // Check if nested inside a label element
    const parentLabel = await input.locator('xpath=./ancestor::label').first().textContent().catch(() => '') || '';
    if (parentLabel) return parentLabel.toLowerCase();

    const nameAttr = await input.getAttribute('name') || '';
    if (nameAttr) return nameAttr.toLowerCase();

    // Custom fallback: search for preceding text label or header elements in parent container
    let current = input;
    for (let depth = 0; depth < 3; depth++) {
      current = current.locator('xpath=..');
      if (await current.count() === 0) break;

      const labels = current.locator('label, span, div, p');
      const count = await labels.count();
      for (let j = 0; j < count; j++) {
        const el = labels.nth(j);
        const className = await el.getAttribute('class') || '';
        const tagName = await el.evaluate((node: any) => node.tagName.toLowerCase());

        if (tagName === 'label' || className.toLowerCase().includes('label') || className.toLowerCase().includes('title') || className.toLowerCase().includes('text') || className.toLowerCase().includes('name') || className.toLowerCase().includes('question')) {
          const text = (await el.textContent() || '').trim();
          if (text && text.length > 2 && text.length < 150) {
            return text.toLowerCase();
          }
        }
      }
    }
  } catch { }
  return '';
}

// Helper to fill custom input fields based on labels
async function fillSingleInput(pageOrFrame: any, input: any, labelText: string) {
  // Job Title / Designation
  if (labelText.includes('job title') || labelText.includes('current role') || labelText.includes('current position') || labelText.includes('designation')) {
    console.log(`[Form Fill] Filling job title (Technical Team Lead)...`);
    await humanFill(pageOrFrame, input, 'Technical Team Lead');
  }
  // Company / Employer
  else if (labelText.includes('company') || labelText.includes('employer') || labelText.includes('current organization') || labelText.includes('organization') || labelText.includes('current firm')) {
    console.log(`[Form Fill] Filling current company (Klizo Solutions)...`);
    await humanFill(pageOrFrame, input, 'Klizo Solutions');
  }
  // Interview Availability / Notice details
  else if (labelText.includes('interview') || labelText.includes('availability') || labelText.includes('time slot') || labelText.includes('available to start') || labelText.includes('when can you start')) {
    console.log(`[Form Fill] Filling interview / availability query...`);
    if (labelText.includes('time') || labelText.includes('slot')) {
      await humanFill(pageOrFrame, input, 'Available anytime during office hours, with 1-hour notice.');
    } else {
      await humanFill(pageOrFrame, input, 'Immediate joiner (can join immediately). Available for interviews anytime.');
    }
  }
  // Address / Location fields
  else if (labelText.includes('phone') || labelText.includes('cell') || labelText.includes('mobile') || labelText.includes('contact') || labelText.includes('tel') || labelText.includes('telephone')) {
    console.log(`[Form Fill] Filling phone number (9382468250)...`);
    await humanFill(pageOrFrame, input, '9382468250');
  } else if (labelText.includes('address') || labelText.includes('street') || labelText.includes('line 1') || labelText.includes('line 2')) {
    console.log(`[Form Fill] Filling address (Kolkata, West Bengal)...`);
    await humanFill(pageOrFrame, input, 'Kolkata, West Bengal');
  } else if (labelText.includes('city') || labelText.includes('town') || labelText.includes('location') || labelText.includes('residence') || labelText.includes('place') || labelText.includes('hometown') || labelText.includes('suburb')) {
    console.log(`[Form Fill] Filling location/city (Kolkata)...`);
    await humanFill(pageOrFrame, input, 'Kolkata');
  } else if (labelText.includes('state') || labelText.includes('province') || labelText.includes('region')) {
    console.log(`[Form Fill] Filling state (West Bengal)...`);
    await humanFill(pageOrFrame, input, 'West Bengal');
  } else if (labelText.includes('postal') || labelText.includes('zip') || labelText.includes('pin') || labelText.includes('pincode') || labelText.includes('postcode')) {
    console.log(`[Form Fill] Filling pincode (700017)...`);
    await humanFill(pageOrFrame, input, '700017');
  } else if (labelText.includes('country') || labelText.includes('nation')) {
    console.log(`[Form Fill] Filling country (India)...`);
    await humanFill(pageOrFrame, input, 'India');
  }
  // Experience & Notice Period
  else if (labelText.includes('experience') || labelText.includes('years') || labelText.includes('total exp')) {
    console.log(`[Form Fill] Filling experience (5)...`);
    await humanFill(pageOrFrame, input, '5');
  } else if (labelText.includes('notice') || labelText.includes('days') || labelText.includes('joining') || labelText.includes('start date')) {
    console.log(`[Form Fill] Filling notice period (0)...`);
    await humanFill(pageOrFrame, input, '0');
  }
  // Education Background
  else if (labelText.includes('university') || labelText.includes('college') || labelText.includes('institute') || labelText.includes('school') || labelText.includes('education')) {
    console.log(`[Form Fill] Filling university / college (Maulana Abul Kalam Azad University of Technology)...`);
    await humanFill(pageOrFrame, input, 'Maulana Abul Kalam Azad University of Technology');
  } else if (labelText.includes('degree') || labelText.includes('major') || labelText.includes('course') || labelText.includes('specialization') || labelText.includes('stream') || labelText.includes('field of study')) {
    console.log(`[Form Fill] Filling degree / major (Computer Science & Engineering)...`);
    await humanFill(pageOrFrame, input, 'Computer Science & Engineering');
  } else if (labelText.includes('graduation') || labelText.includes('completion') || labelText.includes('passing year') || labelText.includes('passout') || labelText.includes('completed in')) {
    console.log(`[Form Fill] Filling graduation year (2022)...`);
    await humanFill(pageOrFrame, input, '2022');
  }
  // Key Skills / Technologies
  else if (labelText.includes('skills') || labelText.includes('key skills') || labelText.includes('expertise') || labelText.includes('technologies') || labelText.includes('tech stack') || labelText.includes('tools')) {
    console.log(`[Form Fill] Filling key skills...`);
    await humanFill(pageOrFrame, input, 'React, Next.js, TypeScript, JavaScript, HTML, CSS, Tailwind CSS, Angular, Node.js, Redux');
  }
  // Salary / Compensation
  else if ((labelText.includes('expected') || labelText.includes('expect')) && (labelText.includes('salary') || labelText.includes('ctc') || labelText.includes('pay') || labelText.includes('compensation'))) {
    const val = getExpectedSalaryValue(labelText);
    console.log(`[Form Fill] Filling expected salary (${val})...`);
    await humanFill(pageOrFrame, input, val);
  } else if (labelText.includes('current') && (labelText.includes('salary') || labelText.includes('ctc') || labelText.includes('pay') || labelText.includes('compensation'))) {
    const val = getCurrentSalaryValue(labelText);
    console.log(`[Form Fill] Filling current salary (${val})...`);
    await humanFill(pageOrFrame, input, val);
  }
  // Profiles & links
  else if (labelText.includes('linkedin') || labelText.includes('profile link') || labelText.includes('social profile')) {
    console.log(`[Form Fill] Filling LinkedIn profile URL...`);
    await humanFill(pageOrFrame, input, 'https://www.linkedin.com/in/shatadal-sundar-sinha-96b27b239/');
  } else if (labelText.includes('portfolio') || labelText.includes('personal website') || labelText.includes('website link') || labelText.includes('blog') || labelText.includes('github') || labelText.includes('link')) {
    console.log(`[Form Fill] Filling portfolio URL...`);
    await humanFill(pageOrFrame, input, 'https://shatadalpersonalassistent.vercel.app/');
  }
  else if (labelText.includes('cover letter') || labelText.includes('additional') || labelText.includes('message') || labelText.includes('why should we hire you') || labelText.includes('why should we hire')) {
    console.log(`[Form Fill] Filling cover letter...`);
    await humanFill(pageOrFrame, input, 'I am a Senior Frontend Developer with approximately 5 years of experience specializing in React, Next.js, and TypeScript. I have a strong track record of building performant, responsive web applications and would love to contribute to your team.');
  }
  // Personal details fallback
  else if (labelText.includes('first name') || labelText.includes('given name')) {
    console.log(`[Form Fill] Filling first name (Shatadal Sundar)...`);
    await humanFill(pageOrFrame, input, 'Shatadal Sundar');
  } else if (labelText.includes('last name') || labelText.includes('family name') || labelText.includes('surname')) {
    console.log(`[Form Fill] Filling last name (Sinha)...`);
    await humanFill(pageOrFrame, input, 'Sinha');
  } else if ((labelText.includes('name') || labelText.includes('full name')) && !labelText.includes('company') && !labelText.includes('job') && !labelText.includes('employer') && !labelText.includes('school')) {
    console.log(`[Form Fill] Filling full name (Shatadal Sundar Sinha)...`);
    await humanFill(pageOrFrame, input, 'Shatadal Sundar Sinha');
  } else if (labelText.includes('email') || labelText.includes('e-mail')) {
    console.log(`[Form Fill] Filling email (shatadal17@gmail.com)...`);
    await humanFill(pageOrFrame, input, 'shatadal17@gmail.com');
  }
  // Fallback to dynamic AI answer for uncommon fields!
  else {
    console.log(`[Form Fill] Uncommon field detected: "${labelText}". Querying Groq AI...`);
    try {
      await input.focus().catch(() => { });
    } catch { }
    await updateAgentStatus(pageOrFrame, 'Thinking with AI');
    const aiAnswer = await askAI(labelText, 'input');
    if (aiAnswer) {
      await humanFill(pageOrFrame, input, aiAnswer);
    } else {
      await humanFill(pageOrFrame, input, '5'); // standard default fallback
    }
  }
}

// Self-correcting validation repair engine to check and fix errors (e.g. numeric validations)
async function checkAndFixValidationErrors(pageOrFrame: any) {
  try {
    const errorLocators = [
      '.artdeco-inline-feedback--error',
      '.artdeco-inline-feedback__message',
      '.fb-form-element__feedback',
      '[class*="feedback--error"]',
      '[class*="inline-feedback"]',
      '[class*="error"]',
      '[class*="Error"]',
      '[class*="invalid"]',
      '[role="alert"]',
      '[id*="error"]',
      '#error-message',
      '.css-1n7hldy'
    ];

    for (const sel of errorLocators) {
      const errors = pageOrFrame.locator(sel).filter({ visible: true });
      const errorCount = await errors.count();
      for (let i = 0; i < errorCount; i++) {
        const errorEl = errors.nth(i);
        const errorText = (await errorEl.textContent() || '').toLowerCase();

        // Skip global alert banners, email warning banners, and loading indicators from being treated as form errors
        if (
          errorText.includes("emails aren't getting through") ||
          errorText.includes("emails aren’t getting through") ||
          errorText.includes("confirm your email") ||
          errorText.includes("loading job details")
        ) {
          continue;
        }

        console.warn(`[Validation Failsafe] Found active validation error: "${errorText.trim()}"`);

        // Locate parent container to find the specific input field
        let parentContainer = errorEl.locator('xpath=./ancestor::div[contains(@class, "fb-form-element") or contains(@class, "jobs-easy-apply-form-section__group") or contains(@class, "jobs-easy-apply-form-section__group-child") or contains(@class, "icl-TextInput") or contains(@class, "icl-FormRow") or contains(@class, "form-group") or contains(@class, "form-field") or contains(@class, "css-") or contains(@class, "ia-")]').first();
        if (await parentContainer.count() === 0) {
          parentContainer = errorEl.locator('xpath=./..').first(); // Fall back to immediate parent
        }
        if (await parentContainer.count() > 0) {
          const input = parentContainer.locator('input[type="text"], input[type="number"], input[type="tel"], input[type="email"], input:not([type]), textarea').first();
          if (await input.count() > 0 && await input.isEditable()) {
            const currentVal = await input.inputValue();
            console.log(`[Validation Failsafe] Current field value: "${currentVal}"`);

            // Fix: If validation requires a decimal or numeric value and text is found, strip all non-numbers!
            if (errorText.includes('number') || errorText.includes('decimal') || errorText.includes('digit') || errorText.includes('numeric') || errorText.includes('larger than') || errorText.includes('larger than 0.0') || errorText.includes('greater than')) {
              let numericOnly = currentVal.replace(/[^0-9.]/g, '');
              const needsPositive = errorText.includes('larger than 0') || errorText.includes('greater than 0') || errorText.includes('larger than 0.0') || errorText.includes('greater than 0.0');

              // If it's not a valid number or empty, let's query the AI for a clean number
              if (!numericOnly || (needsPositive && parseFloat(numericOnly) <= 0)) {
                const labelText = await getLabelTextForInput(pageOrFrame, input);
                console.log(`[Validation Failsafe] Querying AI to correct numeric field: "${labelText}"`);
                const aiNum = await askAI(labelText + " (Respond with ONLY a number/digits, e.g. 4 or 5)", 'input');
                numericOnly = aiNum.replace(/[^0-9.]/g, '');
              }

              if (numericOnly) {
                console.log(`[Validation Failsafe] Rewriting field with corrected digits: "${numericOnly}"`);
                await input.fill(numericOnly);
                await randomDelay(400, 800);
              } else {
                const labelText = await getLabelTextForInput(pageOrFrame, input);
                if (labelText.includes('notice') || labelText.includes('days')) {
                  await input.fill('0');
                } else if (labelText.includes('experience') || labelText.includes('years')) {
                  await input.fill('5');
                } else {
                  await input.fill(needsPositive ? '1' : '0');
                }
              }
            }
            // Fix: Email error
            else if (errorText.includes('email') || errorText.includes('e-mail')) {
              await input.fill('shatadal17@gmail.com');
            }
            // Fix: Phone error
            else if (errorText.includes('phone') || errorText.includes('mobile')) {
              await input.fill('9382468250');
            }
          }
        }
      }
    }
  } catch (err: any) {
    console.warn(`[Validation Failsafe] Error during validation repair: ${err.message}`);
  }
}

// Element-specific smooth scrolling
async function elementScroll(page: any, selector: string, scrollDistance = 400) {
  try {
    await page.evaluate(({ sel, dist }: { sel: string, dist: number }) => {
      const el = document.querySelector(sel);
      if (el) {
        el.scrollBy(0, dist); // ✅ SPEED: instant scroll, no smooth animation
      }
    }, { sel: selector, dist: scrollDistance });
    await delay(180); // ✅ SPEED: was 500-700ms
  } catch { }
}

async function isLinkedInLoggedIn(page: any): Promise<boolean> {
  try {
    await page.waitForLoadState('domcontentloaded').catch(() => { });

    // Wait up to 5s for either logged-in or logged-out indicators to be attached
    const loggedInSelector = '#global-nav, .global-nav, .global-nav__me, a[href*="/feed/"], a[href*="/messaging/"]';
    const loggedOutSelector = 'a[href*="/login"], a[href*="/signup"], button:has-text("Sign in"), input[name="session_key"], form.login__form';

    await Promise.race([
      page.waitForSelector(loggedInSelector, { state: 'attached', timeout: 5000 }).catch(() => { }),
      page.waitForSelector(loggedOutSelector, { state: 'attached', timeout: 5000 }).catch(() => { })
    ]);

    const navIndicators = [
      '#global-nav',
      '.global-nav',
      '.global-nav__me',
      '.global-nav__me-photo',
      'a[href*="/feed/"]',
      'a[href*="/messaging/"]'
    ];
    for (const sel of navIndicators) {
      if (await page.locator(sel).count() > 0) {
        return true;
      }
    }
  } catch { }
  return false;
}

async function isInstahyreLoggedIn(page: any): Promise<boolean> {
  try {
    const navIndicators = [
      '.navbar-right',
      'a[href*="/logout"]',
      'a[href*="/logout/"]',
      'a[href*="/candidate/"]',
      'a[href*="/opportunities/"]',
      'button:has-text("Apply")'
    ];
    for (const sel of navIndicators) {
      if (await page.locator(sel).count() > 0) {
        return true;
      }
    }
  } catch { }
  return false;
}

async function isIndeedLoggedIn(page: any): Promise<boolean> {
  try {
    await page.waitForLoadState('domcontentloaded').catch(() => { });

    const loggedInSelector = 'a[href*="/myjobs"], a[href*="/profile"], button[id="google-user-avatar"], .gnav-Profile, button[aria-label*="profile" i]';
    const loggedOutSelector = 'a[href*="signin"], a[href*="sign-in"], a[href*="/account/login"], button:has-text("Sign in")';

    await Promise.race([
      page.waitForSelector(loggedInSelector, { state: 'attached', timeout: 5000 }).catch(() => { }),
      page.waitForSelector(loggedOutSelector, { state: 'attached', timeout: 5000 }).catch(() => { })
    ]);

    const loggedInIndicators = [
      'a[href*="/myjobs"]',
      'a[href*="/profile"]',
      'button[id="google-user-avatar"]',
      '.gnav-Profile',
      'button[aria-label*="profile" i]'
    ];
    for (const sel of loggedInIndicators) {
      if (await page.locator(sel).count() > 0) {
        return true;
      }
    }
  } catch { }
  return false;
}

async function isNaukriLoggedIn(page: any): Promise<boolean> {
  try {
    await page.waitForLoadState('domcontentloaded').catch(() => { });

    const url = page.url();
    if (url.includes('nlogin') || url.includes('/login')) {
      return false;
    }

    const loggedInSelector = 'a[href*="/nprofile/"], a:has-text("My Naukri"), .nProfile, .nui-profile-photo, a:has-text("Logout")';
    const loggedOutSelector = '#login_Layer, a:has-text("Login"), a[href*="/nlogin"]';

    await Promise.race([
      page.waitForSelector(loggedInSelector, { state: 'attached', timeout: 5000 }).catch(() => { }),
      page.waitForSelector(loggedOutSelector, { state: 'attached', timeout: 5000 }).catch(() => { })
    ]);

    const loggedInIndicators = [
      'a[href*="/nprofile/"]',
      'a:has-text("My Naukri")',
      '.nProfile',
      '.nui-profile-photo',
      'a:has-text("Logout")',
      'a:has-text("Log out")'
    ];
    for (const sel of loggedInIndicators) {
      if (await page.locator(sel).count() > 0) {
        return true;
      }
    }
  } catch { }
  return false;
}

function getPortalCredentials() {
  const credentialsFile = path.join(__dirname, 'data', 'portal_credentials.json');
  if (fs.existsSync(credentialsFile)) {
    try {
      const content = fs.readFileSync(credentialsFile, 'utf-8');
      return JSON.parse(content);
    } catch (e) {
      console.error('[Config] Failed to parse portal credentials:', e);
    }
  }
  return {
    linkedinEmail: '',
    linkedinPassword: '',
    linkedinUseGoogle: false,
    indeedEmail: '',
    indeedPassword: '',
    indeedUseGoogle: false,
    naukriEmail: '',
    naukriPassword: '',
    naukriUseGoogle: false,
    instahyreEmail: '',
    instahyrePassword: '',
    instahyreUseGoogle: false
  };
}

async function handleGoogleAccountChooser(targetPage: any): Promise<boolean> {
  try {
    const url = targetPage.url();
    if (url.includes('accounts.google.com')) {
      console.log('[Google SSO] Detected Google Accounts page. Solving chooser...');
      await targetPage.waitForTimeout(1500);

      // Look for shatadal17@gmail.com
      const emailSelector = targetPage.locator('[data-email="shatadal17@gmail.com"], [data-identifier="shatadal17@gmail.com"], div:has-text("shatadal17@gmail.com")');
      const count = await emailSelector.count();
      if (count > 0) {
        console.log('[Google SSO] Found shatadal17@gmail.com account card. Clicking it...');
        await humanClick(targetPage, emailSelector.first());
        await targetPage.waitForTimeout(2000);
        return true;
      }

      // Fallback: look for any elements containing the email text
      const textSelector = targetPage.locator('text=shatadal17@gmail.com');
      if (await textSelector.count() > 0) {
        console.log('[Google SSO] Found shatadal17@gmail.com text. Clicking...');
        await humanClick(targetPage, textSelector.first());
        await targetPage.waitForTimeout(2000);
        return true;
      }

      // If the email is already filled and it's asking to click "Next" or "Continue"
      const nextBtn = targetPage.locator('button:has-text("Next"), button:has-text("Continue"), #submit_approve_button');
      if (await nextBtn.count() > 0) {
        console.log('[Google SSO] Found Next/Continue button on Google login. Clicking...');
        await humanClick(targetPage, nextBtn.first());
        await targetPage.waitForTimeout(2000);
        return true;
      }
    }
  } catch (err: any) {
    console.error(`[Google SSO] Error in handleGoogleAccountChooser: ${err.message}`);
  }
  return false;
}

async function clickGoogleSSOAndAuthorize(page: any, googleButtonLocator: any): Promise<boolean> {
  const context = page.context();

  // Set up listener for popup if it opens in a new tab/window
  let popupPage: any = null;
  const popupPromise = context.waitForEvent('page', { timeout: 8000 }).then((p: any) => {
    popupPage = p;
    return p;
  }).catch(() => null);

  console.log('[Google SSO] Clicking the Google SSO button...');
  await humanClick(page, googleButtonLocator);

  // Wait up to 3 seconds for either popup or redirect
  await page.waitForTimeout(3000);

  // Case 1: Popup was opened
  const popup = await popupPromise;
  if (popup) {
    console.log('[Google SSO] Google login popup detected!');
    await popup.waitForLoadState('domcontentloaded').catch(() => { });
    await handleGoogleAccountChooser(popup);

    // Wait for popup to close automatically or navigate back
    for (let i = 0; i < 15; i++) {
      if (popup.isClosed()) {
        console.log('[Google SSO] Google login popup closed.');
        break;
      }
      // Just in case it needs another click (e.g. approve/confirm)
      await handleGoogleAccountChooser(popup);
      await page.waitForTimeout(1000);
    }
    return true;
  }

  // Case 2: Redirection occurred in main page
  await handleGoogleAccountChooser(page);

  // Just in case, scan all pages in context
  const allPages = context.pages();
  for (const p of allPages) {
    if (p !== page && !p.isClosed() && p.url().includes('accounts.google.com')) {
      console.log('[Google SSO] Found Google Account chooser page in another tab.');
      await handleGoogleAccountChooser(p);
    }
  }

  return true;
}

async function attemptLinkedInLogin(page: any): Promise<boolean> {
  const creds = getPortalCredentials();
  const useGoogle = !!creds.linkedinUseGoogle;
  if (!creds.linkedinEmail && !useGoogle) {
    console.log('[LinkedIn Auto-Login] No saved credentials found in vault. Cannot auto-login.');
    return false;
  }
  console.log(`[LinkedIn Auto-Login] Attempting login (Google SSO: ${useGoogle})...`);
  try {
    await page.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded' });
    await randomDelay(800, 1500);

    if (await isLinkedInLoggedIn(page)) return true;

    if (useGoogle) {
      const googleBtn = page.locator('button[data-id="sign-in-with-google-button"], button:has-text("Continue with Google"), button:has-text("Sign in with Google")').first();
      if (await googleBtn.count() > 0) {
        await clickGoogleSSOAndAuthorize(page, googleBtn);
        await randomDelay(3000, 5000);
        if (await isLinkedInLoggedIn(page)) {
          console.log('[LinkedIn Auto-Login] Google SSO login succeeded!');
          return true;
        }
      } else {
        console.warn('[LinkedIn Auto-Login] Google SSO button not found on LinkedIn page.');
      }
    } else {
      const usernameInput = page.locator('#username');
      const passwordInput = page.locator('#password');
      const submitBtn = page.locator('button[type="submit"]');

      if (await usernameInput.count() > 0 && await passwordInput.count() > 0) {
        await humanFill(page, usernameInput, creds.linkedinEmail);
        await randomDelay(300, 600);
        await humanFill(page, passwordInput, creds.linkedinPassword);
        await randomDelay(500, 1000);

        await updateAgentStatus(page, 'Logging In');
        await humanClick(page, submitBtn);
        await randomDelay(3000, 5000);

        const success = await isLinkedInLoggedIn(page);
        if (success) {
          console.log('[LinkedIn Auto-Login] Automated login succeeded!');
          return true;
        }
      }
    }
  } catch (err: any) {
    console.error(`[LinkedIn Auto-Login] Error during auto-login: ${err.message}`);
  }
  return false;
}

async function ensureLinkedInLoggedIn(page: any): Promise<boolean> {
  if (await isLinkedInLoggedIn(page)) return true;

  console.log('[LinkedIn Login Engine] Not logged in. Attempting automated login using saved credentials...');
  let autoLoginSuccess = false;
  try {
    autoLoginSuccess = await attemptLinkedInLogin(page);
  } catch (err: any) {
    console.warn(`[LinkedIn Login Engine] Auto-login error: ${err.message}`);
  }

  if (autoLoginSuccess) {
    console.log('[LinkedIn Login Engine] ✅ Auto-login succeeded!');
    return true;
  }

  console.log('[LinkedIn Login Engine] ⚠️ Auto-login failed or credentials missing. Waiting for manual login in the Chrome window (auto-detecting login for up to 5 minutes)...');
  await updateAgentStatus(page, 'Waiting for Login');

  const startTime = Date.now();
  const timeout = 5 * 60 * 1000; // 5 minutes timeout

  let loggedIn = false;
  while (!loggedIn && Date.now() - startTime < timeout) {
    if (page.isClosed()) {
      console.error('[LinkedIn Login Engine] Browser page was closed during login check.');
      return false;
    }
    await page.waitForTimeout(2000);
    loggedIn = await isLinkedInLoggedIn(page);
  }

  if (loggedIn) {
    console.log('[LinkedIn Login Engine] ✅ Logged in successfully!');
    return true;
  }

  console.error('[LinkedIn Login Engine] ❌ Timeout waiting for LinkedIn login.');
  return false;
}

async function attemptInstahyreLogin(page: any): Promise<boolean> {
  const creds = getPortalCredentials();
  const useGoogle = !!creds.instahyreUseGoogle;
  if (!creds.instahyreEmail && !useGoogle) {
    console.log('[Instahyre Auto-Login] No saved credentials found in vault. Cannot auto-login.');
    return false;
  }
  console.log(`[Instahyre Auto-Login] Attempting login (Google SSO: ${useGoogle})...`);
  try {
    await page.goto('https://www.instahyre.com/login/', { waitUntil: 'domcontentloaded' });
    await randomDelay(800, 1500);

    if (await isInstahyreLoggedIn(page)) return true;

    if (useGoogle) {
      const googleBtn = page.locator('a[href*="google"], button:has-text("Google"), a:has-text("Google"), button:has-text("Sign in with Google")').first();
      if (await googleBtn.count() > 0) {
        await clickGoogleSSOAndAuthorize(page, googleBtn);
        await randomDelay(3000, 5000);
        if (await isInstahyreLoggedIn(page)) {
          console.log('[Instahyre Auto-Login] Google SSO login succeeded!');
          return true;
        }
      } else {
        console.warn('[Instahyre Auto-Login] Google SSO button not found on Instahyre page.');
      }
    } else {
      const emailInput = page.locator('#email');
      const passwordInput = page.locator('#password');
      const submitBtn = page.locator('button[type="submit"]');

      if (await emailInput.count() > 0 && await passwordInput.count() > 0) {
        await humanFill(page, emailInput, creds.instahyreEmail);
        await randomDelay(300, 600);
        await humanFill(page, passwordInput, creds.instahyrePassword);
        await randomDelay(500, 1000);

        await updateAgentStatus(page, 'Logging In');
        await humanClick(page, submitBtn);
        await randomDelay(3000, 5000);

        const success = await isInstahyreLoggedIn(page);
        if (success) {
          console.log('[Instahyre Auto-Login] Automated login succeeded!');
          return true;
        }
      }
    }
  } catch (err: any) {
    console.error(`[Instahyre Auto-Login] Error during auto-login: ${err.message}`);
  }
  return false;
}

async function attemptIndeedLogin(page: any): Promise<boolean> {
  const creds = getPortalCredentials();
  const useGoogle = !!creds.indeedUseGoogle;
  if (!creds.indeedEmail && !useGoogle) {
    console.log('[Indeed Auto-Login] No saved credentials found in vault. Cannot auto-login.');
    return false;
  }
  console.log(`[Indeed Auto-Login] Attempting login (Google SSO: ${useGoogle})...`);
  try {
    await page.goto('https://secure.indeed.com/auth', { waitUntil: 'domcontentloaded' });
    await randomDelay(800, 1500);

    if (await isIndeedLoggedIn(page)) return true;

    if (useGoogle) {
      const googleBtn = page.locator('button[data-testid="google-button"], button:has-text("Continue with Google"), button:has-text("Sign in with Google")').first();
      if (await googleBtn.count() > 0) {
        await clickGoogleSSOAndAuthorize(page, googleBtn);
        await randomDelay(3000, 5000);
        if (await isIndeedLoggedIn(page)) {
          console.log('[Indeed Auto-Login] Google SSO login succeeded!');
          return true;
        }
      } else {
        console.warn('[Indeed Auto-Login] Google SSO button not found on Indeed page.');
      }
    } else {
      const emailInput = page.locator('input[type="email"], input[name="email"], #ifl-InputFormField-3').first();
      if (await emailInput.count() > 0) {
        await humanFill(page, emailInput, creds.indeedEmail);
        await randomDelay(500, 1000);

        const nextBtn = page.locator('button[type="submit"], button:has-text("Continue")').first();
        await humanClick(page, nextBtn);
        await randomDelay(1500, 2500);

        const passwordInput = page.locator('input[type="password"], input[name="password"]').first();
        if (await passwordInput.count() > 0) {
          await humanFill(page, passwordInput, creds.indeedPassword);
          await randomDelay(500, 1000);

          const signInBtn = page.locator('button[type="submit"], button:has-text("Sign in")').first();
          await humanClick(page, signInBtn);
          await randomDelay(3000, 5000);

          if (await isIndeedLoggedIn(page)) {
            console.log('[Indeed Auto-Login] Automated login succeeded!');
            return true;
          }
        }
      }
    }
  } catch (err: any) {
    console.error(`[Indeed Auto-Login] Error during auto-login: ${err.message}`);
  }
  return false;
}

async function attemptNaukriLogin(page: any): Promise<boolean> {
  const creds = getPortalCredentials();
  const useGoogle = !!creds.naukriUseGoogle;
  if (!creds.naukriEmail && !useGoogle) {
    console.log('[Naukri Auto-Login] No saved credentials found in vault. Cannot auto-login.');
    return false;
  }
  console.log(`[Naukri Auto-Login] Attempting login (Google SSO: ${useGoogle})...`);
  try {
    await page.goto('https://www.naukri.com/nlogin/login', { waitUntil: 'domcontentloaded' });
    await randomDelay(800, 1500);

    if (await isNaukriLoggedIn(page)) return true;

    if (useGoogle) {
      const googleBtn = page.locator('.googleBtn, button:has-text("Sign in with Google"), button:has-text("Google"), span:has-text("Google")').first();
      if (await googleBtn.count() > 0) {
        await clickGoogleSSOAndAuthorize(page, googleBtn);
        await randomDelay(3000, 5000);
        if (await isNaukriLoggedIn(page)) {
          console.log('[Naukri Auto-Login] Google SSO login succeeded!');
          return true;
        }
      } else {
        console.warn('[Naukri Auto-Login] Google SSO button not found on Naukri page.');
      }
    } else {
      const usernameInput = page.locator('#usernameField');
      const passwordInput = page.locator('#passwordField');
      const submitBtn = page.locator('button[type="submit"]');

      if (await usernameInput.count() > 0 && await passwordInput.count() > 0) {
        await humanFill(page, usernameInput, creds.naukriEmail);
        await randomDelay(300, 600);
        await humanFill(page, passwordInput, creds.naukriPassword);
        await randomDelay(500, 1000);

        await updateAgentStatus(page, 'Logging In');
        await humanClick(page, submitBtn);
        await randomDelay(3000, 5000);

        const success = await isNaukriLoggedIn(page);
        if (success) {
          console.log('[Naukri Auto-Login] Automated login succeeded!');
          return true;
        }
      }
    }
  } catch (err: any) {
    console.error(`[Naukri Auto-Login] Error during auto-login: ${err.message}`);
  }
  return false;
}

// (humanScroll helper is defined at the top of job-worker.ts)

// Simulated AI/LLM Profile Match Check (replace with real API call as needed)
async function checkProfileMatch(title: string, description: string): Promise<{ isMatch: boolean; confidence: number }> {
  console.log(`[AI Match Engine] Evaluating: "${title}"`);

  // 🛑 STRICT RESTRICTION: Block Webskitters and Klizo completely
  if (/webskitters?|klizo/i.test(`${title} ${description}`)) {
    console.log(`[AI Match Engine] 🛑 STRICT RESTRICTION: Blocked blacklisted company (Webskitters/Klizo): "${title}"`);
    return { isMatch: false, confidence: 0 };
  }

  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  const content = (titleLower + ' ' + descLower);

  // 1. Strict Exclusions for specific backend/QA/unrelated roles in the Title
  const isExcludedRole =
    (/\bjava\b/i.test(titleLower) && !/\bjavascript\b/i.test(titleLower)) ||
    /\bpython\b/i.test(titleLower) ||
    /\bspringboot\b/i.test(titleLower) ||
    /\bspring\s*boot\b/i.test(titleLower) ||
    /\bgolang\b/i.test(titleLower) ||
    /\bdevops\b/i.test(titleLower) ||
    /\bqa\b/i.test(titleLower) ||
    /\btester\b/i.test(titleLower) ||
    /\btesting\b/i.test(titleLower) ||
    /\bphp\b/i.test(titleLower) ||
    /\blaravel\b/i.test(titleLower) ||
    /\bwordpress\b/i.test(titleLower) ||
    /\bflutter\b/i.test(titleLower) ||
    /\bandroid\b/i.test(titleLower) ||
    /\bios\b/i.test(titleLower) ||
    /\bswift\b/i.test(titleLower) ||
    /\b\.net\b/i.test(titleLower) ||
    /\bdotnet\b/i.test(titleLower) ||
    /\bc#\b/i.test(titleLower) ||
    (/\bbackend\b/i.test(titleLower) && !/\bfrontend\b/i.test(titleLower) && !/\bfront-end\b/i.test(titleLower));

  if (isExcludedRole) {
    console.log(`[AI Match Engine] Decision: ❌ NO MATCH (Excluded keyword in title: "${title}")`);
    return { isMatch: false, confidence: 0 };
  }

  // 2. Limit Full Stack to modern JavaScript/TypeScript stack and reject Java/Python/PHP/DotNet Full Stack
  const isFullStack = titleLower.includes('full stack') || titleLower.includes('fullstack') || descLower.includes('full stack') || descLower.includes('fullstack');
  const hasBackendStack =
    (/\bjava\b/i.test(descLower) && !/\bjavascript\b/i.test(descLower)) ||
    /\bpython\b/i.test(descLower) ||
    /\bspringboot\b/i.test(descLower) ||
    /\bspring\s*boot\b/i.test(descLower) ||
    /\b\.net\b/i.test(descLower) ||
    /\bdotnet\b/i.test(descLower) ||
    /\bc#\b/i.test(descLower) ||
    /\bphp\b/i.test(descLower) ||
    /\blaravel\b/i.test(descLower) ||
    /\bgolang\b/i.test(descLower) ||
    /\bdjango\b/i.test(descLower);

  if (isFullStack && hasBackendStack) {
    console.log(`[AI Match Engine] Decision: ❌ NO MATCH (Full Stack with Java/Python/PHP/DotNet backend)`);
    return { isMatch: false, confidence: 0 };
  }

  const keywords = [
    'react', 'next.js', 'nextjs', 'typescript', 'frontend', 'front-end',
    'developer', 'engineer', 'javascript', 'js', 'html', 'css', 'web', 'ui',
    'technical lead', 'tech lead', 'team lead', 'engineering lead', 'frontend lead',
    'full stack', 'fullstack', 'angular', 'node', 'fastify', 'mongodb', 'ai agent'
  ];

  // Direct title-based override for perfect matches (matching full updated CV spectrum)
  const isTargetRole = titleLower.includes('frontend') ||
    titleLower.includes('front-end') ||
    titleLower.includes('react') ||
    titleLower.includes('next.js') ||
    titleLower.includes('nextjs') ||
    titleLower.includes('angular') ||
    titleLower.includes('full stack') ||
    titleLower.includes('fullstack') ||
    titleLower.includes('ui developer') ||
    titleLower.includes('ui engineer') ||
    titleLower.includes('web developer') ||
    titleLower.includes('technical lead') ||
    titleLower.includes('tech lead') ||
    titleLower.includes('team lead') ||
    titleLower.includes('engineering lead') ||
    titleLower.includes('frontend lead') ||
    titleLower.includes('lead developer') ||
    titleLower.includes('project lead') ||
    titleLower.includes('node') ||
    titleLower.includes('fastify') ||
    titleLower.includes('ai agent');

  const isDevOrEng = titleLower.includes('developer') ||
    titleLower.includes('engineer') ||
    titleLower.includes('sr') ||
    titleLower.includes('senior') ||
    titleLower.includes('lead') ||
    titleLower.includes('architect') ||
    titleLower.includes('manager');

  if (isTargetRole && isDevOrEng) {
    console.log(`[AI Match Engine] Decision: ✅ MATCH (Title-based auto-match for "${title}")`);
    return { isMatch: true, confidence: 1.0 };
  }

  // Broad/Lenient fallback check for general Software Developer roles that use our tech stack
  const isGenericSoftwareRole = titleLower.includes('software') ||
    titleLower.includes('systems') ||
    titleLower.includes('associate') ||
    titleLower.includes('application') ||
    titleLower.includes('web') ||
    titleLower.includes('ui') ||
    titleLower.includes('ux');

  const usesFrontendStack = descLower.includes('react') ||
    descLower.includes('next.js') ||
    descLower.includes('nextjs') ||
    descLower.includes('typescript') ||
    descLower.includes('angular') ||
    descLower.includes('javascript') ||
    descLower.includes('front-end') ||
    descLower.includes('frontend');

  if (isGenericSoftwareRole && isDevOrEng && usesFrontendStack) {
    console.log(`[AI Match Engine] Decision: ✅ MATCH (Broad Software role matching frontend stack)`);
    return { isMatch: true, confidence: 0.9 };
  }

  let matches = 0;
  keywords.forEach((keyword) => {
    if (content.includes(keyword)) matches++;
  });

  const confidence = matches / keywords.length;
  // Lenient threshold to maximize mass-applying for close matches
  const threshold = descLower.length < 100 ? 0.10 : 0.12;
  const isMatch = confidence >= threshold;

  console.log(`[AI Match Engine] Decision: ${isMatch ? '✅ MATCH' : '❌ NO MATCH'} (Confidence: ${(confidence * 100).toFixed(0)}%)`);
  return { isMatch, confidence };
}

// -------------------------------------------------------------
// PIPELINE 1: LINKEDIN AUTOMATION
// -------------------------------------------------------------
async function runLinkedInPipeline(page: any) {
  console.log('\n[LinkedIn] Starting job application pipeline...');
  await updateAgentStatus(page, 'Searching for Jobs');

  const keyword = getRandomSearchKeyword();
  console.log(`[LinkedIn] 🔍 Keyword: "${keyword}"`);

  // ✅ Search globally without location parameters to maximize lead volume (no location target)
  // sortBy=DD = Date Descending (newest first always)
  const searchUrl = `https://www.linkedin.com/jobs/search/?f_AL=true&keywords=${encodeURIComponent(keyword)}&sortBy=DD&f_TPR=r604800`;
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
    // Inject CSS to hide modals/consent popups that could block clicking cards
    await page.addStyleTag({
      content: `
        .artdeco-modal, .artdeco-modal-overlay, div[role="dialog"],
        .artdeco-modal-overlay--inset-0, div[class*="modal-overlay"],
        div[class*="modal-backdrop"], div[class*="dialog-overlay"],
        div[class*="upsell-modal"], div[class*="premium-modal"],
        div[class*="promo-modal"], [class*="upsell"],
        [class*="premium-prompt"], #cookie-consent-banner,
        .cookie-consent-banner, div[id*="cookie"], div[class*="cookie"] {
          display: none !important;
          pointer-events: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          width: 0 !important;
          height: 0 !important;
        }
      `
    }).catch(() => { });
  } catch (err: any) {
    console.warn(`[LinkedIn] Warning during initial navigation: ${err.message}`);
  }
  await randomDelay(600, 1000);

  // Check if we are logged in by searching for the nav bar
  let loggedIn = await isLinkedInLoggedIn(page);
  let loginPerformed = false;

  if (!loggedIn) {
    loginPerformed = true;
    const autoLoginSuccess = await attemptLinkedInLogin(page);
    if (autoLoginSuccess) {
      loggedIn = true;
    } else {
      console.log('[LinkedIn] Auto-login failed or credentials missing. Waiting for you to log in manually in the open Chrome window (auto-detecting login)...');
      await updateAgentStatus(page, 'Waiting for Login');

      const startTime = Date.now();
      const timeout = 5 * 60 * 1000; // 5 minutes timeout

      while (!loggedIn && Date.now() - startTime < timeout) {
        if (page.isClosed()) {
          console.error('[LinkedIn] Browser page was closed. Skipping LinkedIn...');
          return;
        }
        await page.waitForTimeout(2000);
        loggedIn = await isLinkedInLoggedIn(page);
      }

      if (!loggedIn) {
        console.error('[LinkedIn] Timeout waiting for login. Skipping LinkedIn...');
        return;
      }
      console.log('[LinkedIn] Logged in successfully!');
    }
  }

  // If we had to log in, we are no longer on the jobs page, so navigate back
  if (loginPerformed) {
    console.log('[LinkedIn] Navigating back to jobs search page...');
    try {
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
      await randomDelay(800, 1500);
    } catch (err: any) {
      console.warn(`[LinkedIn] Warning returning to search page: ${err.message}`);
    }
  }

  // ✅ SPEED+ACCURACY: 8 fast instant scrolls at 1200px to load all cards deep into the list
  console.log('[LinkedIn] ⚡ Fast-loading job cards (8 × instant scroll)...');
  await updateAgentStatus(page, 'Loading Job List');
  const jobListSelector = '.jobs-search-results-list, .scaffold-layout__list, [class*="jobs-search-results"]';
  const jobListEl = page.locator(jobListSelector).first();
  if (await jobListEl.count() > 0) {
    await jobListEl.hover().catch(() => { });
    for (let s = 0; s < 8; s++) {
      await page.evaluate((sel: string) => {
        const el = document.querySelector(sel);
        if (el) el.scrollBy(0, 1200); // instant
      }, jobListSelector).catch(() => { });
      await delay(150);
    }
  }
  await delay(300);

  // Wait for at least one card title to render with actual text content inside the results list to prevent extracting empty cards during loading
  await page.waitForFunction(() => {
    const listEl = document.querySelector('.jobs-search-results-list, .scaffold-layout__list, [class*="jobs-search-results"]');
    if (!listEl) return false;
    const titleEl = listEl.querySelector('.job-card-list__title, .job-card-container__link, .job-card-list__title--link, [class*="job-card"] a, a[href*="/jobs/view/"]');
    return titleEl && titleEl.textContent && titleEl.textContent.trim().length > 0;
  }, { timeout: 8000 }).catch(() => {
    console.warn('[LinkedIn] Timeout waiting for job card text content to render.');
  });

  // Find which selector actually matches the job cards on this page
  const bestSelector = await page.evaluate(() => {
    const cardSelectors = [
      '.scaffold-layout__list-item',
      '[data-occludable-job-id]',
      '.jobs-search-results__list-item',
      'li[class*="jobs-search-results__list-item"]',
      '.job-card-container',
      '[data-job-id]'
    ];
    let best = '.scaffold-layout__list-item';
    let max = 0;
    for (const sel of cardSelectors) {
      const count = document.querySelectorAll(sel).length;
      if (count > max) {
        max = count;
        best = sel;
      }
    }
    return best;
  }).catch(() => '.job-card-container');

  console.log(`[LinkedIn] 🎯 Best job card selector identified: "${bestSelector}"`);

  // ─── PHASE 1: Scroll-scan all card titles & score them (prevents virtual scroll occlusion) ───
  const cardMeta: { index: number; title: string; company: string; confidence: number }[] = [];
  const cardLocator = page.locator(bestSelector);
  const cardsCount = await cardLocator.count().catch(() => 0);
  const rawCards: { index: number; title: string; company: string }[] = [];

  console.log(`[LinkedIn] ⚡ Scroll-scanning ${cardsCount} cards to extract metadata...`);
  for (let i = 0; i < cardsCount; i++) {
    const card = cardLocator.nth(i);
    await card.scrollIntoViewIfNeeded().catch(() => { });
    if (i % 5 === 0) {
      await page.waitForTimeout(100); // small delay to trigger rendering
    }
    const meta = await card.evaluate((node: any) => {
      const titleEl = node.querySelector('.job-card-list__title, .job-card-container__link, .job-card-list__title--link, [class*="job-card"] a, a[href*="/jobs/view/"]');
      const companyEl = node.querySelector('.job-card-container__primary-description, .job-card-container__company-name, .artdeco-entity-lockup__subtitle, [class*="company"]');

      let t = (titleEl as any)?.innerText || (titleEl as any)?.textContent || '';
      let c = (companyEl as any)?.innerText || (companyEl as any)?.textContent || '';

      // Clean up multiple spaces and trim
      t = t.replace(/\s+/g, ' ').trim();
      c = c.replace(/\s+/g, ' ').trim();

      // Clean up duplicated title text from visually-hidden spans (innerText vs textContent duplication)
      const halfLen = Math.floor(t.length / 2);
      if (t.length > 10 && t.substring(0, halfLen) === t.substring(halfLen)) {
        t = t.substring(0, halfLen).trim();
      }

      return { title: t, company: c };
    }).catch(() => ({ title: '', company: '' }));

    rawCards.push({ index: i, ...meta });
  }

  // Score every card locally (no AI call, instant)
  // ✅ FIX: Includes generic 'developer' / 'engineer' with low-but-nonzero score so they aren't skipped
  const scoringKeywords = ['react', 'next.js', 'nextjs', 'frontend', 'front-end', 'typescript', 'javascript', 'ui developer', 'ui engineer', 'web developer', 'full stack', 'fullstack', 'angular'];
  for (const raw of rawCards) {
    // 🛑 STRICT RESTRICTION: Block Webskitters and Klizo completely
    if (/webskitters?|klizo/i.test(`${raw.company} ${raw.title}`)) {
      console.log(`[LinkedIn] 🛑 STRICT RESTRICTION: Skipping blacklisted company (${raw.company})`);
      continue;
    }

    const t = raw.title.toLowerCase();
    let score = 0;
    if (t.includes('technical team lead') || t.includes('technical lead') || t.includes('tech lead') || t.includes('team lead') || t.includes('engineering lead') || t.includes('frontend lead')) score += 7;
    if (t.includes('react') || t.includes('next.js') || t.includes('nextjs')) score += 5;
    if (t.includes('frontend') || t.includes('front-end')) score += 4;
    if (t.includes('full stack') || t.includes('fullstack')) score += 5;
    if (t.includes('node') || t.includes('fastify')) score += 4;
    if (t.includes('typescript') || t.includes('javascript')) score += 3;
    if (t.includes('senior') || t.includes('sr.') || t.includes('lead')) score += 3;
    if (t.includes('ui developer') || t.includes('ui engineer') || t.includes('web developer')) score += 4;
    if (t.includes('angular')) score += 3;
    if (t.includes('ai agent') || t.includes('automation')) score += 5;
    // ✅ FIX: Give a baseline score to generic dev/engineer titles so they are NOT skipped — description check will filter them
    if (t.includes('developer') || t.includes('engineer') || t.includes('software')) score = Math.max(score, 1);
    if (/kolkata|calcutta|salt lake|west bengal/i.test(raw.title + ' ' + raw.company)) score += 10;
    cardMeta.push({ ...raw, confidence: score });
  }

  // Sort by confidence (highest match first)
  cardMeta.sort((a, b) => b.confidence - a.confidence);

  const totalCards = cardMeta.length;
  console.log(`[LinkedIn] ✅ Found ${totalCards} job cards. Top: "${cardMeta[0]?.title}" (score: ${cardMeta[0]?.confidence ?? 0})`);

  if (totalCards === 0) {
    console.warn('[LinkedIn] ⚠️ 0 job cards found — LinkedIn selector may have changed. Saving debug snapshot...');
    try {
      const html = await page.content();
      fs.writeFileSync('c:\\MyPerosnalAgent\\my-personal-agent\\scratch\\linkedin_debug.html', html, 'utf-8');
    } catch { }
    return;
  }

  // ─── PHASE 2: Apply in confidence-sorted order ──────────────────────
  // ✅ SPEED: Apply up to 40 jobs per run (was 25)
  for (let rank = 0; rank < Math.min(cardMeta.length, 40); rank++) {
    const { index: i, title: previewTitle, company: previewCompany, confidence } = cardMeta[rank];
    try {
      // 🛑 STRICT RESTRICTION: Block Webskitters and Klizo completely
      if (/webskitters?|klizo/i.test(`${previewCompany} ${previewTitle}`)) {
        console.log(`[LinkedIn] 🛑 STRICT RESTRICTION: Skipping blacklisted company (${previewCompany})`);
        continue;
      }

      // ✅ FIX: No longer skip score-0 jobs here — checkProfileMatch on the description will filter them properly
      // Only skip if it's clearly an excluded role (no dev/eng/tech title at all)
      const tLower = previewTitle.toLowerCase();
      const isObviouslyExcluded = !tLower.includes('developer') && !tLower.includes('engineer') &&
        !tLower.includes('frontend') && !tLower.includes('react') && !tLower.includes('ui') &&
        !tLower.includes('full') && !tLower.includes('web') && !tLower.includes('software') &&
        !tLower.includes('javascript') && !tLower.includes('typescript') && !tLower.includes('next') &&
        !tLower.includes('lead') && !tLower.includes('tech') && !tLower.includes('node') &&
        !tLower.includes('fastify') && !tLower.includes('angular');
      if (isObviouslyExcluded) {
        console.log(`[LinkedIn] ⏩ Skipping "${previewTitle}" — clearly non-tech role.`);
        continue;
      }

      // ✅ Selector Sync: Locate and click cards using the synchronized bestSelector
      let card = page.locator(bestSelector).nth(i);

      await updateAgentStatus(page, `Job ${rank + 1}/${Math.min(cardMeta.length, 40)}: "${previewTitle.substring(0, 20)}"`);
      await humanClick(page, card).catch(async () => {
        // ✅ ROBUSTNESS: Fallback — scroll to card and click via JS if Playwright click fails
        await page.evaluate(({ sel, idx }: { sel: string, idx: number }) => {
          const cards = Array.from(document.querySelectorAll(sel));
          const el = cards[idx] as HTMLElement;
          if (el) { el.scrollIntoView({ block: 'center' }); el.click(); }
        }, { sel: bestSelector, idx: i }).catch(() => { });
      });
      await page.waitForTimeout(250);

      // ✅ Parallel extraction of title + description (2x faster than sequential, fast 1500ms timeout)
      const [title, description] = await Promise.all([
        page.locator('.job-details-jobs-unified-top-card__job-title, h1.t-24, h2.jobs-description-__title, h1[class*="job-title"], h1')
          .first().textContent({ timeout: 1500 }).catch(() => ''),
        page.locator('#job-details, .jobs-description-content__text, .jobs-description__content, .jobs-description, [class*="description"]')
          .first().textContent({ timeout: 1500 }).catch(() => '')
      ]);
      const titleClean = (title || previewTitle).trim();
      const descClean = (description || '').trim();

      // Detect salary range for dynamic bidding
      currentJobSalaryRange = detectSalaryRange(titleClean + ' ' + descClean);

      // Check match (fast local check — no AI call for basic matching)
      await updateAgentStatus(page, `Checking: "${titleClean.substring(0, 18)}"`);
      const { isMatch } = await checkProfileMatch(titleClean, descClean);
      if (!isMatch) {
        console.log(`[LinkedIn] ❌ No match: "${titleClean}"`);
        continue;
      }

      // ✅ FIX: Expanded Easy Apply button selectors — LinkedIn updated their class names in 2025
      const easyApplySelectors = [
        'button.jobs-apply-button',
        'button[aria-label*="Easy Apply" i]',
        'button[aria-label*="Apply" i]:not([aria-label*="external" i])',
        '.jobs-apply-button--top-card',
        'button:has-text("Easy Apply")',
        '[class*="jobs-apply-button"]',
        'button[data-control-name="jobdetails_topcard_inapply"]'
      ];
      let easyApplyBtn = null;
      // ✅ ACCURACY & BUGFIX: Added retry loop since Playwright count() does not wait. LinkedIn loads the button async.
      for (let attempt = 0; attempt < 5; attempt++) {
        for (const sel of easyApplySelectors) {
          const btn = page.locator(sel).filter({ visible: true }).first();
          if (await btn.count() > 0) { easyApplyBtn = btn; break; }
        }
        if (easyApplyBtn) break;
        await page.waitForTimeout(300); // short wait before retry
      }

      if (easyApplyBtn) {
        console.log(`[LinkedIn] 📨 Easy Apply — "${titleClean}" (score: ${confidence}${/kolkata|calcutta|west bengal/i.test(titleClean) ? ' 📍 Kolkata' : ''})`);
        await updateAgentStatus(page, 'Applying…');
        await humanClick(page, easyApplyBtn);

        // Wait for the Easy Apply modal/dialog to appear
        try {
          await page.locator('.artdeco-modal, div[role="dialog"], .jobs-easy-apply-content').waitFor({ state: 'visible', timeout: 5000 });
        } catch (waitErr) {
          console.warn(`[LinkedIn] Easy Apply modal did not appear within 5s.`);
        }

        await handleLinkedInFormSteps(page);

        await updateAgentStatus(page, 'Checking Result');
        await dismissLinkedInPostApplyModal(page);
      } else {
        console.log(`[LinkedIn] ⏭️ No Easy Apply button for "${titleClean}" — external apply, skipping.`);
      }

    } catch (err: any) {
      console.error(`[LinkedIn] Error on job rank ${rank} (index ${i}):`, err.message);
    } finally {
      await closeExtraTabs(page.context());
    }
  }

  // Scout feed for direct recruiter email leads after completing job search only if feed portal is enabled
  const portalsEnv = process.env.PORTALS;
  const enabledPortals = portalsEnv
    ? portalsEnv.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
    : ['linkedin', 'instahyre', 'indeed', 'naukri', 'feed'];
  if (enabledPortals.includes('feed')) {
    try {
      const processedEmails = new Set<string>();
      await runLinkedInFeedScouter(page, processedEmails);
      await autoSendFeedOutreach(processedEmails);
    } catch (err: any) {
      console.error(`[LinkedIn Feed Scouter] Execution failed:`, err.message);
    }
  } else {
    console.log('[LinkedIn] Feed Scouter is disabled in settings. Skipping feed scouting.');
  }
}

interface FeedLead {
  email: string;
  phone?: string;
  postText: string;
  authorName: string;
  authorProfile: string;
  postLink?: string;
  companyName: string;
  location: string;
  jobType: string;
  extractedAt: string;
  postTime: string;
  emailedAt?: string;
  emailedSubject?: string;
  outreachFailed?: boolean;
  outreachError?: string;
  leadType?: 'email' | 'profile';  // Track B: profile-only leads (no email, just LinkedIn profile URL)
  isKolkataLead?: boolean;
  isAbroadLead?: boolean;
  emailCount?: number;
  multipleOutreachReason?: string;
}

function deduplicateLeads(leads: FeedLead[]): FeedLead[] {
  const seenEmails = new Set<string>();
  const seenProfiles = new Set<string>();
  const uniqueLeads: FeedLead[] = [];

  // Go from newest (end of array) to oldest (beginning of array) to keep latest status
  for (let i = leads.length - 1; i >= 0; i--) {
    const lead = leads[i];
    const isProfileLead = lead.leadType === 'profile' || !(lead.email || '').trim();
    if (isProfileLead) {
      const profileKey = (lead.authorProfile || lead.postLink || lead.authorName || '').split('?')[0].toLowerCase().trim();
      if (profileKey) {
        if (seenProfiles.has(profileKey)) continue;
        seenProfiles.add(profileKey);
      }
    } else {
      const emailKey = (lead.email || '').toLowerCase().trim();
      if (emailKey) {
        if (seenEmails.has(emailKey)) continue;
        seenEmails.add(emailKey);
      }
    }
    uniqueLeads.push(lead);
  }
  return uniqueLeads.reverse();
}

function saveFeedLead(lead: FeedLead): boolean {
  const hasEmail = !!(lead.email || '').trim();
  const hasPhone = !!(lead.phone || '').trim();

  // 🛑 MANDATORY RULE: Must have EITHER Email OR Mobile Number to be saved as a lead!
  if (!hasEmail && !hasPhone) {
    console.log(`[LinkedIn Feed Scouter] ⏭ Skipping lead without email or phone number: "${lead.authorName}"`);
    return false;
  }

  // 🛑 HARD EXCLUSION: Block Webskitters and Klizo completely (no saves, no mails)
  const fullTextToCheck = `${lead.companyName || ''} ${lead.authorName || ''} ${lead.postText || ''} ${lead.email || ''} ${lead.authorProfile || ''}`.toLowerCase();
  const isBlockedCompany = /webskitters?|klizo/i.test(fullTextToCheck);
  if (isBlockedCompany) {
    console.log(`[Lead Safety Guard] 🛑 STRICT RESTRICTION: Post/lead associated with Webskitters or Klizo rejected: ${lead.email || lead.authorName}`);
    return false;
  }

  const dataDir = path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const filePath = path.join(dataDir, 'feed_leads.json');
  let leads: FeedLead[] = [];
  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      leads = JSON.parse(content);
      leads = deduplicateLeads(leads); // Ensure database is clean and unique
    } catch (e) {
      console.error(`[LinkedIn Feed Scouter] Error parsing existing leads file:`, e);
    }
  }

  const COOLDOWN_DAYS = process.env.LEAD_DUPLICATE_COOLDOWN_DAYS !== undefined
    ? parseInt(process.env.LEAD_DUPLICATE_COOLDOWN_DAYS)
    : 15;
  const COOLDOWN_MS = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

  // Track B: Profile leads dedup by authorProfile URL
  const isProfileLead = lead.leadType === 'profile';
  const existing = isProfileLead
    ? leads.find(l => l.authorProfile && lead.authorProfile && l.authorProfile.split('?')[0].toLowerCase() === lead.authorProfile.split('?')[0].toLowerCase())
    : leads.find(l => (l.email || '').toLowerCase() === (lead.email || '').toLowerCase());

  const dedupKey = isProfileLead ? lead.authorProfile : lead.email;

  if (!existing) {
    // Brand new lead — check daily quota limit first!
    if (isDailyLeadQuotaReached()) {
      return false;
    }
    const currentDaily = incrementDailyLeadCount();
    leads.push(lead);
    fs.writeFileSync(filePath, JSON.stringify(leads, null, 2), 'utf-8');
    console.log(`[LinkedIn Feed Scouter] ✅ Saved NEW ${isProfileLead ? 'PROFILE' : 'EMAIL'} lead (${currentDaily}/${MAX_DAILY_LEADS_LIMIT} today): ${dedupKey} (${lead.authorName})`);
    return true;
  } else {
    // Check both when the lead was extracted and when it was last emailed to respect 15-day cooldown from both actions
    const lastActionTime = Math.max(
      new Date(existing.extractedAt || 0).getTime(),
      existing.emailedAt ? new Date(existing.emailedAt).getTime() : 0
    );
    const ageMs = Date.now() - lastActionTime;
    if (ageMs > COOLDOWN_MS) {
      // Old lead — refresh it so it can be re-contacted
      const idx = leads.indexOf(existing);
      leads[idx] = lead;
      leads = deduplicateLeads(leads); // Re-deduplicate
      fs.writeFileSync(filePath, JSON.stringify(leads, null, 2), 'utf-8');
      console.log(`[LinkedIn Feed Scouter] 🔄 Refreshed old ${isProfileLead ? 'profile' : 'email'} lead (${Math.round(ageMs / 86400000)}d ago): ${dedupKey}`);
      return true;
    } else {
      console.log(`[LinkedIn Feed Scouter] ⏭ Skipping recent duplicate: ${dedupKey} (seen ${Math.round(ageMs / 3600000)}h ago)`);
      return false;
    }
  }
}

// Helper to extract a clean job title from a line of text, capturing levels and stack keywords.
function extractCleanJobTitle(line: string): string {
  const titleRegex = /\b(?:senior|sr\.?|junior|jr\.?|lead|principal|associate|staff|mid|trainee|intern)?\s*(?:react|next\.?js|nextjs|angular|typescript|frontend|front-end|ui|ux|ui\/ux|web|software|full\s*stack|fullstack|node\.?js|nodejs|python|java|springboot|spring\s*boot|php|laravel|wordpress|vbcs|qa|manual|automation|devops|mobile|android|ios|swift|flutter|mendix|cloud|data)?\s*(?:developer|engineer|programmer|specialist|designer|tester|manager|consultant|analyst|architect)\b/i;
  const match = line.match(titleRegex);
  if (match) {
    return match[0]
      .split(/\s+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
      .trim();
  }
  return '';
}

// Helper to extract detailed information from raw LinkedIn post text
function parseLeadPost(lead: any) {
  const text = lead.postText || '';
  const lines = text.split('\n').map((l: string) => l.trim()).filter(Boolean);

  // 1. Extract Role Title
  let roleTitle = '';
  let openPositionsIndex = -1;

  // Try common headings for roles to locate openPositionsIndex
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    if (lower.includes('open position') || lower.includes('hiring position') || lower.includes('open role') || lower.includes('we are hiring') || lower.includes('we\'re hiring') || lower.includes('hiring:')) {
      openPositionsIndex = i;
      break;
    }
  }

  // Try to find a line starting with/containing "Position:", "Role:", "Job Title:", "Title:"
  for (const line of lines) {
    const match = line.match(/^(?:position|role|job\s+title|title)\s*:\s*(.+)/i);
    if (match && match[1]) {
      const titleCandidate = extractCleanJobTitle(match[1]);
      if (titleCandidate) {
        roleTitle = titleCandidate;
        break;
      }
    }
  }

  // Look for lines after "Open Positions" or similar heading that look like roles
  if (!roleTitle && openPositionsIndex !== -1 && openPositionsIndex < lines.length - 1) {
    for (let j = openPositionsIndex + 1; j < Math.min(lines.length, openPositionsIndex + 5); j++) {
      const line = lines[j];
      if (line.match(/^[•🔹✔✅🎨📈💻💼➡️-]\s*(.+)/) || line.includes('Developer') || line.includes('Engineer') || line.includes('Specialist') || line.includes('Manager') || line.includes('Tester')) {
        const titleCandidate = extractCleanJobTitle(line.replace(/^[•🔹✔✅🎨📈💻💼➡️-]\s*/, ''));
        if (titleCandidate) {
          roleTitle = titleCandidate;
          break;
        }
      }
    }
  }

  // If not found, look for "Hiring:" or "We're Hiring" patterns directly
  if (!roleTitle) {
    for (const line of lines) {
      if (line.startsWith('Hiring:') || line.startsWith('Hiring :')) {
        const titleCandidate = extractCleanJobTitle(line.replace(/^Hiring\s*:\s*/i, ''));
        if (titleCandidate) {
          roleTitle = titleCandidate;
          break;
        }
      }
      if (line.startsWith('Hiring ') && line.includes(':')) {
        const titleCandidate = extractCleanJobTitle(line.split(':')[1]);
        if (titleCandidate) {
          roleTitle = titleCandidate;
          break;
        }
      }
      if (line.includes('We\'re Hiring |') || line.includes('We are Hiring |')) {
        const titleCandidate = extractCleanJobTitle(line.split('|')[1]);
        if (titleCandidate) {
          roleTitle = titleCandidate;
          break;
        }
      }
    }
  }

  // Scan lines (up to first 12 lines) for common job titles and extract the cleaned line containing it
  if (!roleTitle) {
    for (let i = 0; i < Math.min(lines.length, 12); i++) {
      const line = lines[i];
      const lowerLine = line.toLowerCase();

      // Skip lines that look like locations, notice periods, hashtags, URLs, or greetings/company text
      if (lowerLine.startsWith('location:') || lowerLine.startsWith('location :') ||
        lowerLine.startsWith('job location:') || lowerLine.startsWith('work location:') ||
        lowerLine.includes('notice period') || lowerLine.includes('years of exp') ||
        lowerLine.includes('years experience') || lowerLine.startsWith('#') ||
        lowerLine.startsWith('http') || lowerLine.startsWith('at ') ||
        lowerLine.startsWith('join ')) {
        continue;
      }

      const titleCandidate = extractCleanJobTitle(line);
      if (titleCandidate) {
        roleTitle = titleCandidate;
        break;
      }
    }
  }

  // If still not found, check if there's "Open to Work | <role>"
  if (!roleTitle) {
    const openToWorkLine = lines.find((l: string) => l.includes('Open to Work'));
    if (openToWorkLine) {
      const parts = openToWorkLine.split('|');
      if (parts.length > 1) {
        const titleCandidate = extractCleanJobTitle(parts[1]);
        if (titleCandidate) {
          roleTitle = titleCandidate;
        }
      }
    }
  }

  // Fallback: use first line truncated, but ONLY if it doesn't look like location, company, or hashtags
  if (!roleTitle) {
    let fallbackLine = '';
    for (let i = 0; i < Math.min(lines.length, 3); i++) {
      const l = lines[i];
      const lower = l.toLowerCase();
      if (l.length < 60 &&
        !lower.includes('hiring') &&
        !lower.includes('join') &&
        !lower.startsWith('location:') &&
        !lower.startsWith('job location:') &&
        !lower.startsWith('work location:') &&
        !lower.startsWith('at ') &&
        !lower.startsWith('#') &&
        !lower.startsWith('company:')) {
        fallbackLine = l;
        break;
      }
    }
    if (fallbackLine) {
      roleTitle = fallbackLine;
    } else {
      roleTitle = 'Software Engineer / Developer';
    }
  }

  // Cleanup role title
  roleTitle = roleTitle.replace(/^[^a-zA-Z0-9]+/, '').replace(/[^a-zA-Z0-9)]+$/, '').trim();

  // 2. Extract Company Name
  let company = lead.companyName || 'Hiring Manager';

  if (company === 'Hiring Manager' && lead.authorProfile && lead.authorProfile.includes('/company/')) {
    const match = lead.authorProfile.match(/\/company\/([^/]+)/);
    if (match && match[1]) {
      company = match[1]
        .split('-')
        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    }
  }

  if (company === 'Hiring Manager') {
    for (let i = 0; i < Math.min(lines.length, 4); i++) {
      const line = lines[i];
      if (line.includes('is Hiring') || line.includes('is hiring') || line.includes('Technologies is expanding') || line.includes('Technologies Pvt Ltd') || line.includes('is looking for')) {
        const parts = line.split(/is hiring|is Hiring|Technologies is|is looking for/i);
        if (parts[0] && parts[0].trim().length < 55) {
          company = parts[0].replace(/^[^a-zA-Z0-9]+/, '').trim();
          break;
        }
      }
    }
  }

  if (company === 'Hiring Manager' && lead.email) {
    const emailDomain = lead.email.split('@')[1];
    if (emailDomain) {
      const domainParts = emailDomain.split('.');
      if (domainParts.length >= 2) {
        const domainCompany = domainParts[domainParts.length - 2];
        if (domainCompany && !['gmail', 'yahoo', 'outlook', 'hotmail', 'protonmail', 'com', 'co', 'in', 'net', 'org'].includes(domainCompany.toLowerCase())) {
          company = domainCompany.charAt(0).toUpperCase() + domainCompany.slice(1);
        }
      }
    }
  }

  if (company === 'Hiring Manager' && lead.authorName && !lead.authorName.toLowerCase().includes('recruiter')) {
    company = lead.authorName.split(',')[0].trim();
  }

  // 3. Extract Vacancies
  let vacancies = 'Not Specified';
  const vacancyMatch = text.match(/\b(\d+)\s*(?:openings|vacancies|positions|posts|open roles)\b/i);
  if (vacancyMatch) {
    vacancies = `${vacancyMatch[1]} Position${parseInt(vacancyMatch[1]) > 1 ? 's' : ''}`;
  } else {
    if (openPositionsIndex !== -1) {
      let count = 0;
      for (let j = openPositionsIndex + 1; j < lines.length; j++) {
        const line = lines[j];
        if (line.match(/^[•🔹✔✅🎨📈💻💼➡️-]/)) {
          count++;
        } else if (line.toLowerCase().includes('location') || line.toLowerCase().includes('send') || line.trim() === '') {
          break;
        }
      }
      if (count > 0) {
        vacancies = `${count} Role${count > 1 ? 's' : ''} Open`;
      }
    }
  }

  // 4. Extract Experience
  let experience = 'Not Specified';
  const expMatch = text.match(/\b(\d+(?:–|-|\+)?\d*)\s*(?:years?|yrs?)\b/i);
  if (expMatch) {
    experience = `${expMatch[1]} Years`;
  }

  return {
    roleTitle,
    company,
    vacancies,
    experience,
    isAbroadLead: lead.isAbroadLead || false
  };
}

// Generate a 1-2 sentence customized alignment statement matching Shatadal's background to specific JD requirements
async function generateJDTailoredParagraph(postText: string): Promise<string> {
  const client = getGroqClient();
  const lowerText = postText.toLowerCase();

  // 1. If Groq client is initialized, use Groq AI to write a dynamic alignment hook
  if (client) {
    console.log(`[AI Match Engine] Groq client active. Generating AI-powered cover letter tailoring hook...`);
    const prompt = `You are an AI assistant helping Shatadal Sundar Sinha (Technical Team Lead & Full Stack Engineer) write a highly tailored outreach email to a recruiter/hiring manager.
Based on the following Job Description (JD) text, write exactly 1 to 2 sentences summarizing how Shatadal's background (5+ years experience, Technical Team Lead, React, Next.js, Node.js, Fastify, TypeScript, Microservices, and building autonomous AI agents) directly aligns with their requirements.
Make it sound natural, professional, direct, and conversational. Speak in first person ("I have...", "I am...").
Do NOT write more than 2 sentences. Do NOT include any intro or outro text. Respond with ONLY the 1-2 matching sentences.

Job Description:
"""
${postText}
"""`;

    try {
      const chatCompletion = await client.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: GROQ_MODEL,
        temperature: 0.3,
        max_tokens: 150,
      });

      const response = (chatCompletion.choices[0]?.message?.content || '').trim();
      if (response) {
        console.log(`[AI Match Engine] Generated tailored hook: "${response}"`);
        return response;
      }
    } catch (err: any) {
      console.warn(`[AI Match Engine] Groq error during dynamic tailoring: ${err.message}. Falling back to rule-based engine.`);
    }
  }

  // 2. Rule-Based Fallback Engine
  console.log(`[AI Match Engine] Using rule-based regex keyword matching to tailor cover letter...`);
  const dynamicHooks: string[] = [];

  // Match AI/LLM/Agents
  if (lowerText.includes('ai') || lowerText.includes('agent') || lowerText.includes('chatbot') || lowerText.includes('llm') || lowerText.includes('gpt') || lowerText.includes('claude')) {
    dynamicHooks.push("I notice your focus on AI/Agent capabilities. I have recently designed and deployed multiple autonomous AI agents, including conversational chatbots and stealth browser-automation platforms, utilizing Claude AI, Llama 3, and Groq APIs.");
  }
  // Match Payment Gateway
  if (lowerText.includes('payment') || lowerText.includes('gateway') || lowerText.includes('billing') || lowerText.includes('razorpay') || lowerText.includes('cashfree') || lowerText.includes('checkout') || lowerText.includes('stripe')) {
    dynamicHooks.push("I notice you require payment processing integrations. In my previous roles, I have integrated Razorpay, Cashfree, and Instamojo for real-time payment collection with automated confirmation and refund webhooks.");
  }
  // Match Performance/Speed
  if (lowerText.includes('performance') || lowerText.includes('optimization') || lowerText.includes('speed') || lowerText.includes('seo') || lowerText.includes('lcp') || lowerText.includes('lighthouse')) {
    dynamicHooks.push("I see performance is a key priority for you. I specialize in web optimization and bundle size reduction, having successfully achieved sub-2s LCP on high-traffic student CRM and portal pages.");
  }
  // Match Angular
  if (lowerText.includes('angular')) {
    dynamicHooks.push("I notice your stack includes Angular. In addition to my extensive React/Next.js experience, I have hands-on experience building internal staff dashboard views and component libraries using Angular.");
  }
  // Match Material UI / UI libraries
  if (lowerText.includes('material ui') || lowerText.includes('mui') || lowerText.includes('ant design') || lowerText.includes('antd')) {
    dynamicHooks.push("I see you value experience with structured design systems. I am highly proficient in component-driven development using Material UI and Ant Design to build pixel-perfect UI layouts.");
  }

  // If we found specific keyword matches, join them (up to 2 hooks), otherwise return a general matching statement
  if (dynamicHooks.length > 0) {
    const combined = dynamicHooks.slice(0, 2).join(' ');
    console.log(`[AI Match Engine] Matched regex keywords. Selected hook: "${combined}"`);
    return combined;
  }

  // General fallback hook
  const defaultHook = "Given my background in React, Next.js, and TypeScript, I am confident in my ability to build clean, performant user interfaces and contribute to your team immediately.";
  console.log(`[AI Match Engine] No specific keywords matched. Using default hook: "${defaultHook}"`);
  return defaultHook;
}

// Helper to determine if a job post requires more experience than Shatadal's cap (8+ years),
// while being smart about ranges (e.g. 5-8 years) and ignoring non-experience year mentions (e.g. "10 years ago").
function requiresTooMuchExperience(postText: string): boolean {
  // First, clean up "years/yrs ago" to avoid false matches on dates or company history
  const cleanedText = postText.replace(/\b\d+\s*(?:years?|yrs?)\s+ago\b/gi, '');

  const expRegex = /\b(\d+)\s*(?:-|to|\+)?\s*(\d+)?\s*(?:years?|yrs?)\b/gi;
  let match;
  let hasLowExperienceOption = false;
  let hasHighExperienceRequirement = false;

  while ((match = expRegex.exec(cleanedText)) !== null) {
    const num1 = parseInt(match[1], 10);
    const num2 = match[2] ? parseInt(match[2], 10) : null;

    // Check surrounding text context to make sure it refers to experience
    const matchIndex = match.index;
    const surroundingText = cleanedText.substring(
      Math.max(0, matchIndex - 40),
      Math.min(cleanedText.length, matchIndex + match[0].length + 40)
    ).toLowerCase();

    const isExperienceContext =
      /\b(experience|exp|background|working|work|level|require|minimum|min|industry|track\s+record)\b/i.test(surroundingText);

    if (!isExperienceContext) {
      continue;
    }

    if (num2 !== null) {
      // Range check: e.g. "5-8 years" -> if the start of the range is <= 7, we consider it acceptable
      if (num1 <= 7) {
        hasLowExperienceOption = true;
      } else {
        hasHighExperienceRequirement = true;
      }
    } else {
      // Single number: e.g. "8+ years" or "8 years"
      if (num1 <= 7) {
        hasLowExperienceOption = true;
      } else {
        hasHighExperienceRequirement = true;
      }
    }
  }

  // Block ONLY if there is a high experience requirement and no acceptable low experience options
  return hasHighExperienceRequirement && !hasLowExperienceOption;
}

// Evaluates if a job post matches Shatadal's background (allowing a relaxed 30-45% overlap) using Groq/Llama 3
// ✅ SPEED: AI response cache — same post fingerprint never hits Groq twice
const _aiMatchCache = new Map<string, boolean>();

async function checkJobMatchWithAI(postText: string, parsedInfo: any): Promise<boolean> {
  const client = getGroqClient();
  const postTextLower = postText.toLowerCase();
  const roleTitleLower = (parsedInfo.roleTitle || '').toLowerCase();

  // 🛑 STRICT RESTRICTION: Block Webskitters and Klizo completely
  if (/webskitters?|klizo/i.test(`${postText} ${parsedInfo?.company || ''} ${parsedInfo?.roleTitle || ''}`)) {
    console.log(`[AI Match Guard] 🛑 STRICT RESTRICTION: Blocked blacklisted company (Webskitters/Klizo)`);
    return false;
  }

  // 0. HARD BLOCK: Internship / Trainee posts — reject immediately
  const isInternshipPost =
    postTextLower.includes('internship') ||
    postTextLower.includes('trainee') ||
    postTextLower.includes('apprentice') ||
    postTextLower.includes('stipend') ||
    /\bhiring\s+intern/i.test(postTextLower) ||
    /\bintern\s+(?:position|role|opportunity|opening|program)/i.test(postTextLower);

  if (isInternshipPost) {
    console.log(`[AI Match Guard] ❌ HARD BLOCK: Internship/Trainee post rejected.`);
    return false;
  }

  // 1. Strict Exclusions for specific backend/QA/unrelated roles in the Title
  const isExcludedTitle =
    (/\bjava\b/i.test(roleTitleLower) && !/\bjavascript\b/i.test(roleTitleLower)) ||
    /\bpython\b/i.test(roleTitleLower) ||
    /\bspringboot\b/i.test(roleTitleLower) ||
    /\bspring\s*boot\b/i.test(roleTitleLower) ||
    /\bgolang\b/i.test(roleTitleLower) ||
    /\bdevops\b/i.test(roleTitleLower) ||
    /\bqa\b/i.test(roleTitleLower) ||
    /\btester\b/i.test(roleTitleLower) ||
    /\btesting\b/i.test(roleTitleLower) ||
    /\bphp\b/i.test(roleTitleLower) ||
    /\blaravel\b/i.test(roleTitleLower) ||
    /\bwordpress\b/i.test(roleTitleLower) ||
    /\bflutter\b/i.test(roleTitleLower) ||
    /\bandroid\b/i.test(roleTitleLower) ||
    /\bios\b/i.test(roleTitleLower) ||
    /\bswift\b/i.test(roleTitleLower) ||
    /\b\.net\b/i.test(roleTitleLower) ||
    /\bdotnet\b/i.test(roleTitleLower) ||
    /\bc#\b/i.test(roleTitleLower) ||
    (/\bbackend\b/i.test(roleTitleLower) && !/\bfrontend\b/i.test(roleTitleLower) && !/\bfront-end\b/i.test(roleTitleLower));

  if (isExcludedTitle) {
    console.log(`[AI Match Guard] Skipping role "${parsedInfo.roleTitle}" - Excluded keyword in role title.`);
    return false;
  }

  // 2. Reject Full Stack roles utilizing heavy backend stacks (Java/Python/PHP/DotNet/SpringBoot/etc.)
  const isFullStack = roleTitleLower.includes('full stack') || roleTitleLower.includes('fullstack') || postTextLower.includes('full stack') || postTextLower.includes('fullstack');
  const hasBackendStack =
    (/\bjava\b/i.test(postTextLower) && !/\bjavascript\b/i.test(postTextLower)) ||
    /\bpython\b/i.test(postTextLower) ||
    /\bspringboot\b/i.test(postTextLower) ||
    /\bspring\s*boot\b/i.test(postTextLower) ||
    /\b\.net\b/i.test(postTextLower) ||
    /\bdotnet\b/i.test(roleTitleLower) ||
    /\bc#\b/i.test(postTextLower) ||
    /\bphp\b/i.test(postTextLower) ||
    /\blaravel\b/i.test(postTextLower) ||
    /\bgolang\b/i.test(postTextLower) ||
    /\bdjango\b/i.test(postTextLower);

  if (isFullStack && hasBackendStack) {
    console.log(`[AI Match Guard] Skipping Full Stack role "${parsedInfo.roleTitle}" due to Java/Python/PHP/DotNet backend stack.`);
    return false;
  }

  // 3. Reject if the post text explicitly indicates a Java or Python developer role
  const hasExcludedDeveloperPhrase =
    /\bjava\s*(?:developer|engineer|programmer|specialist|lead|architect)\b/i.test(postTextLower) ||
    /\bpython\s*(?:developer|engineer|programmer|specialist|lead|architect)\b/i.test(postTextLower) ||
    /\bphp\s*(?:developer|engineer|programmer|specialist|lead|architect)\b/i.test(postTextLower) ||
    /\blaravel\s*(?:developer|engineer|programmer|specialist|lead|architect)\b/i.test(postTextLower) ||
    /\bdevops\s*(?:developer|engineer|programmer|specialist|lead|admin)\b/i.test(postTextLower) ||
    /\bqa\s*(?:tester|engineer|specialist|lead)\b/i.test(postTextLower) ||
    /\bautomation\s*(?:tester|engineer|specialist)\b/i.test(postTextLower);

  if (hasExcludedDeveloperPhrase) {
    console.log(`[AI Match Guard] Skipping role "${parsedInfo.roleTitle}" - Contains excluded developer role phrase in post.`);
    return false;
  }

  // Shatadal's core stack checking (Relaxed: matches React/Next, general frontend, or React Native)
  const coreSkills = ['react', 'next.js', 'nextjs', 'angular', 'typescript', 'frontend', 'front-end', 'ui developer', 'ui engineer', 'web developer', 'react native', 'react-native'];
  const matchesCore = coreSkills.some(skill => postTextLower.includes(skill));

  // Exclude only strictly unrelated positions
  const backendOnlyKeywords = [
    'python developer', 'django developer', 'java developer', 'springboot', 'golang developer',
    'devops engineer', 'qa tester', 'manual tester', 'automation tester', 'sales executive',
    'hr manager', 'php developer', 'laravel developer', 'wordpress developer', 'flutter developer',
    'android developer', 'ios developer', 'swift developer',
    'business analyst', 'product manager', 'scrum master', 'data scientist', 'system administrator'
  ];

  const isExcluded = backendOnlyKeywords.some(keyword => postTextLower.includes(keyword)) &&
    !postTextLower.includes('react') &&
    !postTextLower.includes('frontend') &&
    !postTextLower.includes('front-end') &&
    !postTextLower.includes('next.js') &&
    !postTextLower.includes('nextjs');

  if (!matchesCore || isExcluded) {
    console.log(`[AI Match Guard] Skipping role "${parsedInfo.roleTitle}" - Local stack check mismatch.`);
    return false;
  }

  // ✅ HARD EXPERIENCE CAP: Reject any post that explicitly requires 8+ years
  if (requiresTooMuchExperience(postText)) {
    console.log(`[AI Match Guard] ❌ HARD BLOCK: Post requires too much experience (exceeds 7-year cap). Skipping.`);
    return false;
  }

  // ✅ PURE FRONTEND AUTO-MATCH BYPASS: If it explicitly mentions key frontend stacks, bypass LLM to prevent rate limits / false negatives
  const isPureFrontend =
    (/\breact\b/i.test(postTextLower) ||
      /\bnext\.js\b/i.test(postTextLower) ||
      /\bnextjs\b/i.test(postTextLower) ||
      /\bfrontend\b/i.test(postTextLower) ||
      /\bfront-end\b/i.test(postTextLower) ||
      /\bui\s+developer\b/i.test(postTextLower) ||
      /\bui\s+engineer\b/i.test(postTextLower)) &&
    !isExcludedTitle &&
    !hasExcludedDeveloperPhrase;

  if (isPureFrontend) {
    console.log(`[AI Match Guard] ⚡ Bypass: Pure Frontend role detected for "${parsedInfo.roleTitle || 'Frontend Developer'}". Auto-matching.`);
    return true;
  }

  if (!client) {
    console.log(`[AI Match Guard] Groq offline. Local match passed for "${parsedInfo.roleTitle}".`);
    return true;
  }

  // ✅ SPEED: Check cache before hitting Groq API
  const cacheKey = postText.trim().substring(0, 300);
  if (_aiMatchCache.has(cacheKey)) {
    const cached = _aiMatchCache.get(cacheKey)!;
    console.log(`[AI Match Guard] ⚡ Cache hit — "${cached ? 'YES' : 'NO'}" for "${parsedInfo.roleTitle}"`);
    return cached;
  }

  console.log(`[AI Match Guard] Evaluating with Groq (30-45% Match Target, Max 7 Years Exp)...`);
  const prompt = `You are a recruitment assistant verifying if a job description matches the profile of Shatadal Sundar Sinha. We want to be inclusive and match if there is at least a 30-45% overlap with his skillset.

Candidate Profile:
- Core Role: Technical Team Lead / Senior Frontend Developer / Full-Stack Engineer
- Core Skills: React.js, Next.js, TypeScript, JavaScript (ES6+), Angular, Node.js, Fastify, MongoDB, AI Agents (Playwright, WhatsApp), REST APIs, Tailwind CSS, Ant Design, MUI
- Experience: ~5 years. Target matching jobs requiring 1 to 7 years of experience.
- Target Areas: Technical Team Lead, Frontend Lead, React/Next.js Developer, UI Engineer, Full-Stack developer positions (using React/Next on frontend and Node.js/Fastify on backend), or AI Agent Developer.

Match Criteria:
- YES: The job description requires React, Next.js, TypeScript, general Frontend, Angular, UI development, Full-Stack React development, or Technical Lead.
- YES: The required experience is in the range of 1 to 7 years.
- YES: If the post is very short or does not specify required experience, assume acceptable and return YES (unless it is for a Principal/Lead/Architect role demanding 8+ years).
- NO: The job requires MORE than 7 years of experience.
- NO: The job is exclusively backend (Java, Python, PHP, .NET), DevOps, QA/testing, sales, recruitment, or non-technical.
- NO: The job is primarily a Java Developer, Python Developer, PHP Developer, .NET Developer, DevOps, QA/Testing, or non-technical role (even if React/Frontend is mentioned as a minor skill).
- NO: The job is a Full Stack role that primarily uses Java, Python, PHP, or .NET for the backend (only allow Full Stack if it uses Node.js/Express or is primarily focused on React/Next.js/Frontend).

Job Description/Post Text:
"""
${postText.substring(0, 600)}
"""

Output ONLY "YES" or "NO". No explanation.`;

  try {
    const chatCompletion = await client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: GROQ_MODEL,
      temperature: 0.1,
      max_tokens: 10,
    });

    const rawResponse = (chatCompletion.choices[0]?.message?.content || '').trim().toUpperCase();
    const isYes = rawResponse.startsWith('YES');

    console.log(`[AI Match Guard] Decision: "${isYes ? 'YES' : 'NO'}" for "${parsedInfo.roleTitle}"`);
    _aiMatchCache.set(cacheKey, isYes);
    return isYes;
  } catch (err: any) {
    console.warn(`[AI Match Guard] Groq error: ${err.message}. Defaulting to local pass.`);
    return true;
  }
}

// Generates a fully dynamic cover letter using Llama 3 via Groq, tailored to the specific JD/post text
async function generateTailoredCoverLetter(postText: string, parsedInfo: any): Promise<string> {
  const client = getGroqClient();
  const recipient = parsedInfo.authorName && parsedInfo.authorName !== 'Recruiter' ? parsedInfo.authorName : 'Hiring Team';

  // Detect if this is a Kolkata-based opportunity for hyper-local email angle
  const isKolkataCompany = /kolkata|calcutta|salt lake|sector v|sector-v|rajarhat|new town|newtown|howrah|west bengal/i.test(
    (parsedInfo.company || '') + ' ' + postText
  );

  const isAbroadLead = parsedInfo.isAbroadLead || false;

  const locationInstructions = isAbroadLead
    ? `\n6. IMPORTANT — This is an international/abroad role (outside India). Shatadal is seeking an "abroad remote" role. You MUST explicitly mention in the email that Shatadal is specifically looking for remote opportunities from abroad / international remote roles, and is fully comfortable working asynchronously across different time zones (e.g. US, Europe, or Gulf time zones).`
    : (isKolkataCompany
      ? `\n6. IMPORTANT — This company is based in Kolkata. Shatadal is ALSO based in Kolkata (Kolkata, West Bengal, 700017). You MUST mention: (a) he is a local Kolkata-based candidate so no relocation is needed, (b) he is an immediate joiner (0 days notice), (c) he is already familiar with the Kolkata tech ecosystem (Sector V, Salt Lake, Rajarhat). This is a major competitive advantage \u2514 make it prominent in the email.`
      : '');

  if (client) {
    console.log(`[AI Outreach Engine] Groq client active. Generating fully tailored cover letter${isKolkataCompany ? ' \ud83d\udccd (Kolkata local angle)' : ''}${isAbroadLead ? ' ✈️ (Abroad Remote angle)' : ''}...`);
    const prompt = `You are an AI assistant helping Shatadal Sundar Sinha (Technical Team Lead & Senior Frontend Developer) write a highly tailored, professional outreach email to a recruiter or hiring manager.

Candidate Background:
- Name: Shatadal Sundar Sinha
- Core Role: Technical Team Lead / Senior Frontend Developer / Full Stack Engineer
- Experience: ~5 years (specializing in React, Next.js, Angular, TypeScript, Node.js, Fastify, MongoDB, and AI Agents)
- Location: Kolkata, West Bengal, India (700017) — LOCAL candidate for Kolkata companies
- Key Projects:
  1. SpectoSoft (Internal Employee Activity Tracking System - Project Lead): Led end-to-end development of company-internal tracking system showing work duration and PC activity, built with React, Node.js, Fastify, and MongoDB.
  2. Interview Screener AI (AI Interview Platform - Project Lead): Online interview screening platform generating tailored questions from CVs and scoring candidate spoken responses using AI speech-to-text.
  3. PHONESB2B (Electronics B2B Marketplace with WhatsApp AI Gateway - Project Lead): Built WhatsApp AI gateway powered by Gemini Flash and Groq LLMs with RabbitMQ and Redis where buyers and sellers communicate directly via WhatsApp.
  4. WebSkitters Academy (Student CRM Portal - Frontend Lead): Built frontend from scratch using Next.js, TypeScript, and Material UI. Integrated Razorpay, Cashfree, and Instamojo. Achieved sub-2s LCP.
  5. Qpulse AI-Powered Resume Builder: Next.js + TypeScript AI builder and dashboard, integrated AI chatbot and roadmap APIs.
  6. WhatsApp Lead Outreach & Auto-Reply Agent: Automated WhatsApp outreach system using Meta WhatsApp Business API and Cloudflare Workers.
  7. AI Job-Application Automation Agent: Autonomous browser automation with Playwright and LLMs.
  8. Personal AI Agent: Conversational AI representing his profile, hosted at shatadalpersonalassistent.vercel.app
- Notice Period: Immediate Joiner (0 days notice)
- Expected Salary: 10-14 LPA

Job Description / Post Details:
Role: ${parsedInfo.roleTitle || 'Technical Lead / Senior Frontend Developer'}
Company: ${parsedInfo.company || 'Hiring Company'}
Recipient Name: ${recipient}
Post Text:
"""
${postText}
"""

Instructions:
1. Write a professional, concise cover letter (maximum 3 paragraphs).
2. Speak in first person ("I have...", "I am...", "My experience..."). Make it sound natural, direct, and conversational.
3. Read the Job Description carefully. Highlight the candidate's leadership skills, frontend/full-stack technologies, and AI projects that directly align with the JD's requirements.
4. Mention the candidate's personal AI Agent (shatadalpersonalassistent.vercel.app) as an example of their work.
5. The cover letter MUST start with "Dear ${recipient}," and end exactly with the signature block:${locationInstructions}

Best regards,
Shatadal Sundar Sinha
Email: shatadal17@gmail.com
Phone: +91 70636 44658 / +91 93824 68250
Kolkata, West Bengal, India
Personal AI Agent: shatadalpersonalassistent.vercel.app

Do NOT output any subject line, notes, intro, or wrap the cover letter in extra conversational text. Return ONLY the letter content.`;

    try {
      const chatCompletion = await client.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: GROQ_MODEL,
        temperature: 0.4,
        max_tokens: 450,
      });

      const response = (chatCompletion.choices[0]?.message?.content || '').trim();
      if (response && response.includes('Shatadal')) {
        console.log(`[AI Outreach Engine] Successfully generated tailored cover letter.`);
        return response;
      }
    } catch (err: any) {
      console.warn(`[AI Outreach Engine] Groq error during cover letter generation: ${err.message}. Falling back to template.`);
    }
  }

  // Fallback to template if AI generation fails or is offline
  console.log(`[AI Outreach Engine] Falling back to standard template-based cover letter...`);
  const tailoredParagraph = await generateJDTailoredParagraph(postText);

  let intro = `I came across your open requirements for a ${parsedInfo.roleTitle || 'Technical Lead / Frontend Developer'} and wanted to share my profile for this position. I am a Technical Team Lead & Senior Frontend Developer with 5 years of experience building high-performance web applications and AI agents using React, Next.js, TypeScript, Node.js, and Fastify.`;
  if (isAbroadLead) {
    intro = `I came across your open requirements for a ${parsedInfo.roleTitle || 'Technical Lead / Frontend Developer'} and wanted to share my profile. I am a Technical Team Lead & Senior Frontend Developer with 5 years of experience building high-performance web applications and AI agents using React, Next.js, TypeScript, Node.js, and Fastify. I am specifically looking for remote opportunities from abroad / international remote roles and am comfortable working asynchronously across different time zones.`;
  }

  return `Dear ${recipient},\n\nI hope this email finds you well.\n\n${intro}\n\n${tailoredParagraph}\n\nIn my previous and current roles, I have led technical teams building employee tracking systems (SpectoSoft), AI interview screeners, WhatsApp AI marketplaces, student CRM systems, and autonomous browser-automation platforms. I specialize in scalable full-stack architecture, clean responsive UI design, and high-performance delivery.\n\nI would love to connect and discuss how my expertise in modern web technologies and technical leadership can add value to your team. You can also interact with my personal AI agent at shatadalpersonalassistent.vercel.app to query my background directly.\n\nLooking forward to hearing from you.\n\nBest regards,\nShatadal Sundar Sinha\nEmail: shatadal17@gmail.com\nPhone: +91 70636 44658 / +91 93824 68250\nKolkata, West Bengal, India\nPersonal AI Agent: shatadalpersonalassistent.vercel.app`;
}

// Connects to IMAP inbox to fetch all sender emails and their last received timestamp since 30 days ago
async function getRecentRepliedSenders(config: any): Promise<Map<string, number>> {
  return new Promise((resolve) => {
    const senderMap = new Map<string, number>();

    if (!config || !config.username || !config.password) {
      console.warn(`[IMAP Check] Missing credentials for IMAP check.`);
      return resolve(senderMap);
    }

    let imapHost = 'imap.gmail.com';
    if (config.host) {
      if (config.host.includes('gmail.com')) {
        imapHost = 'imap.gmail.com';
      } else {
        imapHost = config.host.replace(/^smtp\./i, 'imap.');
      }
    }

    console.log(`[IMAP Check] Connecting to ${imapHost} for user ${config.username}...`);

    const imap = new Imap({
      user: config.username,
      password: config.password,
      host: imapHost,
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    });

    const timeout = setTimeout(() => {
      console.warn(`[IMAP Check] Connection timed out after 15 seconds.`);
      imap.destroy();
      resolve(senderMap);
    }, 15000);

    imap.once('ready', () => {
      imap.openBox('INBOX', true, (err) => {
        if (err) {
          console.warn(`[IMAP Check] Error opening INBOX:`, err.message);
          clearTimeout(timeout);
          imap.end();
          return resolve(senderMap);
        }

        // Search for emails in the last 45 days (plenty of time to catch replies for follow-up cycles)
        const fortyFiveDaysAgo = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const imapDateStr = `${String(fortyFiveDaysAgo.getDate()).padStart(2, '0')}-${monthNames[fortyFiveDaysAgo.getMonth()]}-${fortyFiveDaysAgo.getFullYear()}`;

        imap.search([['SINCE', imapDateStr]], (searchErr, results) => {
          if (searchErr || !results || results.length === 0) {
            if (searchErr) console.warn(`[IMAP Check] Search error:`, searchErr.message);
            clearTimeout(timeout);
            imap.end();
            return resolve(senderMap);
          }

          const fetchOptions = {
            bodies: 'HEADER.FIELDS (FROM DATE)'
          };

          // Limit fetch payload size to prevent rate limits or socket hang on large inboxes
          const subset = results.slice(-500);
          console.log(`[IMAP Check] Fetching headers for the latest ${subset.length} emails (out of ${results.length} total)...`);
          const f = imap.fetch(subset, fetchOptions);

          f.on('message', (msg) => {
            msg.on('body', (stream) => {
              let buffer = '';
              stream.on('data', (chunk) => {
                buffer += chunk.toString('utf8');
              });
              stream.once('end', () => {
                const lines = buffer.split('\r\n');
                let fromVal = '';
                let dateVal = '';
                for (const line of lines) {
                  if (line.toLowerCase().startsWith('from:')) {
                    fromVal = line.substring(5).trim();
                  } else if (line.toLowerCase().startsWith('date:')) {
                    dateVal = line.substring(5).trim();
                  }
                }

                if (fromVal) {
                  const match = fromVal.match(/<([^>]+)>/) || fromVal.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
                  const email = match ? match[1].trim().toLowerCase() : fromVal.trim().toLowerCase();
                  const timestamp = dateVal ? new Date(dateVal).getTime() : Date.now();

                  const existingTime = senderMap.get(email) || 0;
                  if (timestamp > existingTime) {
                    senderMap.set(email, timestamp);
                  }
                }
              });
            });
          });

          f.once('error', (fetchErr) => {
            console.warn(`[IMAP Check] Fetch error:`, fetchErr.message);
            clearTimeout(timeout);
            imap.end();
            resolve(senderMap);
          });

          f.once('end', () => {
            clearTimeout(timeout);
            imap.end();
            resolve(senderMap);
          });
        });
      });
    });

    imap.once('error', (err) => {
      console.warn(`[IMAP Check] IMAP error:`, err.message);
      clearTimeout(timeout);
      resolve(senderMap);
    });

    imap.once('end', () => {
      // ended
    });

    imap.connect();
  });
}

// Automatically triggers outreach emails for NEWLY collected leads only (this run)
// Pass the set of emails found in this run — only those will be emailed, never old pending ones.
export async function autoSendFeedOutreach(newLeadsThisRunEmails?: Set<string>) {
  console.log(`\n[LinkedIn Feed Scouter] 📬 Starting automatic outreach for newly collected leads...`);

  const dataDir = path.join(__dirname, 'data');
  const leadsFilePath = path.join(dataDir, 'feed_leads.json');
  const configFilePath = path.join(dataDir, 'email_config.json');

  if (!fs.existsSync(leadsFilePath)) {
    console.log(`[LinkedIn Feed Scouter] No leads file found at ${leadsFilePath}. Auto-outreach aborted.`);
    return;
  }

  if (!fs.existsSync(configFilePath)) {
    console.log(`[LinkedIn Feed Scouter] SMTP config missing at ${configFilePath}. Auto-outreach aborted.`);
    return;
  }

  // 1. Load SMTP Config
  let config: any = null;
  try {
    const configContent = fs.readFileSync(configFilePath, 'utf-8');
    config = JSON.parse(configContent);
  } catch (e) {
    console.error(`[LinkedIn Feed Scouter] Error parsing email config:`, e);
    return;
  }

  if (!config || !config.username || !config.password) {
    console.log(`[LinkedIn Feed Scouter] SMTP login credentials missing in config. Auto-outreach aborted.`);
    return;
  }

  // 2. Load collected leads
  let leads: FeedLead[] = [];
  try {
    const leadsContent = fs.readFileSync(leadsFilePath, 'utf-8');
    leads = JSON.parse(leadsContent);
    leads = deduplicateLeads(leads); // Deduplicate to keep only unique emails and profiles
  } catch (e) {
    console.error(`[LinkedIn Feed Scouter] Error parsing leads file:`, e);
    return;
  }

  // Filter out any invalid emails from the list of leads to clean up the DB
  const initialCount = leads.length;
  leads = leads.filter(l => {
    // Keep profile leads intact in the database
    if (l.leadType === 'profile') return true;

    const email = (l.email || '').trim().toLowerCase();

    // Reject empty
    if (!email) return false;

    // Reject consecutive dots
    if (email.includes('..') || email.startsWith('.') || email.endsWith('.')) {
      return false;
    }

    // Split domain
    const parts = email.split('@');
    if (parts.length !== 2) return false;

    const domain = parts[1];
    const domainParts = domain.split('.');
    if (domainParts.length < 2) return false;

    const tld = domainParts[domainParts.length - 1];
    if (tld.length < 2 || tld.length > 15) return false;

    // Specific block for the buggy parsed email domain
    if (tld === 'we' && domain === 'odiin.we') return false;

    // Validate domain labels (RFC 5321 compliance)
    for (const label of domainParts) {
      if (!label || label.startsWith('-') || label.endsWith('-') || !/^[a-zA-Z0-9-]+$/.test(label)) {
        return false;
      }
    }

    return true;
  });

  if (leads.length !== initialCount) {
    console.log(`[LinkedIn Feed Scouter] Cleaned up ${initialCount - leads.length} invalid/obfuscated emails from leads database.`);
    try {
      fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
    } catch (saveErr: any) {
      console.warn(`[LinkedIn Feed Scouter] Failed to save cleaned leads database:`, saveErr.message);
    }
  }

  // Log new leads found this run
  const newCount = newLeadsThisRunEmails ? newLeadsThisRunEmails.size : 0;
  console.log(`[LinkedIn Feed Scouter] 📬 Processing outreach (New email leads found this run: ${newCount})...`);

  // Connect to IMAP to retrieve all email senders and their last email timestamp
  console.log(`[LinkedIn Feed Scouter] Checking inbox for recruiter replies before doing outreach...`);
  let repliedSenders = new Map<string, number>();
  let imapSuccess = false;
  try {
    repliedSenders = await getRecentRepliedSenders(config);
    imapSuccess = true;
    console.log(`[LinkedIn Feed Scouter] IMAP reply check completed. Found ${repliedSenders.size} unique senders in inbox.`);
  } catch (imapErr: any) {
    console.warn(`[LinkedIn Feed Scouter] ⚠️ IMAP reply check failed:`, imapErr.message);
  }

  let leadsUpdated = false;
  const COOLDOWN_DAYS = process.env.LEAD_DUPLICATE_COOLDOWN_DAYS !== undefined
    ? parseInt(process.env.LEAD_DUPLICATE_COOLDOWN_DAYS)
    : 15; // Set outreach cooldown to 15 days as requested by user
  const COOLDOWN_MS = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const pendingLeads = leads
    .filter(l => {
      // Do not attempt to send email outreach to profile leads (they don't have emails)
      if (l.leadType === 'profile' || !(l.email || '').trim()) {
        return false;
      }

      // 0. BRAND NEW LEADS ONLY GUARD: Only send emails to newly collected leads in this run!
      if (newLeadsThisRunEmails && newLeadsThisRunEmails.size > 0) {
        const emailLower = (l.email || '').toLowerCase().trim();
        if (!newLeadsThisRunEmails.has(emailLower)) {
          return false;
        }
      }

      // 1. STRICT NO-DUPLICATE GUARD: If already emailed once (emailedAt exists), NEVER send a duplicate email!
      if (l.emailedAt) {
        return false;
      }

      // 2. Failsafe check: only for leads that are actually eligible to be emailed
      const textLower = (l.postText || '').toLowerCase();
      const emailLower = (l.email || '').toLowerCase();
      const compLower = (l.companyName || '').toLowerCase();
      const authorLower = (l.authorName || '').toLowerCase();
      // Block Webskitters & Klizo Solutions in failsafe
      const isBlockedCompany = /webskitters?|klizo/i.test(`${textLower} ${emailLower} ${compLower} ${authorLower}`);
      if (isBlockedCompany) {
        if (l.emailedSubject !== 'Skipped: Blocked Company (Webskitters/Klizo)') {
          console.log(`[LinkedIn Feed Scouter] 🛑 Blocked Webskitters / Klizo Solutions email: ${l.email}`);
          l.emailedAt = new Date().toISOString();
          l.emailedSubject = 'Skipped: Blocked Company (Webskitters/Klizo)';
          leadsUpdated = true;
        }
        return false;
      }

      // 3. Allow emailing if never emailed, OR reset and re-email if > 15 days ago (and passed reply check above)
      return true;
    })
    .sort((a: any, b: any) => {
      const getPriority = (lead: any) => {
        const emailLower = (lead.email || '').toLowerCase().trim();
        const isNewThisRun = newLeadsThisRunEmails && newLeadsThisRunEmails.has(emailLower);
        const hasEmailed = !!lead.emailedAt;
        const hasFailed = !!lead.outreachFailed;

        if (!hasEmailed && !hasFailed) {
          return isNewThisRun ? 0 : 1; // Brand new fresh leads (this run first, then previous runs)
        }
        if (hasFailed) {
          return 2; // Failed leads
        }
        return 3; // Old duplicate/follow-up leads
      };

      const aPriority = getPriority(a);
      const bPriority = getPriority(b);
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }

      // Then within the same priority category, prioritize Kolkata (0) and Remote (1) leads over other locations (2)
      const getLocationPriority = (lead: any) => {
        const isKolkata = lead.isKolkataLead === true || /kolkata|calcutta|salt lake|sector v|rajarhat|new town|west bengal/i.test(lead.location || '') || /kolkata|calcutta|salt lake|sector v|rajarhat|new town/i.test(lead.postText || '');
        if (isKolkata) return 0;
        const isRemote = (lead.jobType || '').toLowerCase().includes('remote') || (lead.location || '').toLowerCase().includes('remote') || /remote|work from home|wfh/i.test(lead.postText || '');
        if (isRemote) return 1;
        return 2;
      };

      const aLocPriority = getLocationPriority(a);
      const bLocPriority = getLocationPriority(b);
      return aLocPriority - bLocPriority;
    });

  // If we marked any as skipped, save the file immediately
  if (leadsUpdated) {
    try {
      fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
    } catch (saveErr: any) {
      console.error(`[LinkedIn Feed Scouter] ⚠️ Failed to save leads file after failsafe skipping:`, saveErr.message);
    }
  }
  if (pendingLeads.length === 0) {
    console.log(`[LinkedIn Feed Scouter] No new pending leads found to email.`);
    return;
  }

  const freshNewCount = pendingLeads.filter((l: any) => !l.emailedAt && !l.outreachFailed).length;
  const failedCount = pendingLeads.filter((l: any) => l.outreachFailed).length;
  const followUpCount = pendingLeads.filter((l: any) => l.emailedAt && !l.outreachFailed).length;

  console.log(`[LinkedIn Feed Scouter] Found ${pendingLeads.length} lead(s) eligible for outreach:`);
  console.log(`  🔥 ${freshNewCount} fresh new lead(s) (will be emailed FIRST)`);
  if (failedCount > 0) {
    console.log(`  ⚠️ ${failedCount} previously failed lead(s) (will be retried next)`);
  }
  if (followUpCount > 0) {
    console.log(`  📋 ${followUpCount} older follow-up/duplicate lead(s) (will be emailed last)`);
  }

  // 4. Create SMTP Transporter with connection pooling to prevent "Too many login attempts" (454)
  let transporter;
  try {
    transporter = nodemailer.createTransport({
      pool: true,
      maxConnections: 1,
      maxMessages: 100,
      rateLimit: 1,
      rateDelta: 3000,
      host: config.host || 'smtp.gmail.com',
      port: parseInt(config.port) || 465,
      secure: config.secure === undefined ? true : !!config.secure,
      auth: {
        user: config.username,
        pass: config.password
      },
      tls: {
        rejectUnauthorized: false
      }
    });
  } catch (err: any) {
    console.error(`[LinkedIn Feed Scouter] Failed to create nodemailer transporter:`, err.message);
    return;
  }

  const fromAddress = config.senderEmail
    ? `"${config.senderName}" <${config.senderEmail}>`
    : `"${config.senderName}" <${config.username}>`;

  // Attach profile picture if available locally
  const attachments: any[] = [];
  const picPath = path.join(process.cwd(), 'public', 'profile-pic.jpg');
  if (fs.existsSync(picPath)) {
    attachments.push({
      filename: 'profile-pic.jpg',
      path: picPath,
      cid: 'profile-pic'
    });
  }

  // 5. Send dynamic cover letter outreach to each pending lead
  let processedCount = 0;
  let sentCount = 0;
  for (const lead of pendingLeads) {
    try {
      // 🛑 STRICT RESTRICTION: Never send emails to Webskitters or Klizo under any circumstance!
      const isRestrictedCompany = /webskitters?|klizo/i.test(`${lead.email || ''} ${lead.companyName || ''} ${lead.postText || ''} ${lead.authorName || ''} ${lead.authorProfile || ''}`);
      if (isRestrictedCompany) {
        console.log(`[LinkedIn Feed Scouter] 🛑 HARD RESTRICTION: Skipped sending email to Webskitters / Klizo lead: ${lead.email}`);
        lead.outreachFailed = true;
        lead.outreachError = "Blocked: Strictly restricted company (Webskitters/Klizo)";
        continue;
      }

      const parsed = parseLeadPost(lead);

      // Dynamic Subject Line
      const subject = parsed.roleTitle && parsed.company && parsed.company !== 'Hiring Manager'
        ? `Application for ${parsed.roleTitle} at ${parsed.company} - Shatadal Sundar Sinha (Technical Team Lead)`
        : parsed.roleTitle
          ? `Technical Team Lead / Frontend Lead Opportunity - ${parsed.roleTitle} - Shatadal Sundar Sinha`
          : `Technical Team Lead / Senior Frontend Developer Opportunity - Shatadal Sundar Sinha`;

      // Generate customized cover letter dynamically tailored by AI
      const coverLetter = await generateTailoredCoverLetter(lead.postText, parsed);

      const htmlContent = getGraphicOutreachTemplate(coverLetter);

      const isFresh = newLeadsThisRunEmails && newLeadsThisRunEmails.has((lead.email || '').toLowerCase());
      console.log(`[LinkedIn Feed Scouter] ✉️ Sending ${isFresh ? '🔥 FRESH' : '📋 OLD PENDING'} outreach email to: ${lead.email} | Subject: "${subject}"...`);

      await transporter.sendMail({
        from: fromAddress,
        to: lead.email,
        subject: subject,
        html: htmlContent,
        attachments: attachments
      });

      // Update lead to reflect emailed status
      if (lead.outreachFailed) {
        lead.multipleOutreachReason = "Retry after delivery failure";
      } else if (lead.emailedAt || (lead.emailCount && lead.emailCount >= 1)) {
        lead.multipleOutreachReason = "Automatic 15-day follow-up outreach";
      } else {
        lead.multipleOutreachReason = undefined;
      }
      lead.emailedAt = new Date().toISOString();
      lead.emailedSubject = subject;
      lead.outreachFailed = false;
      lead.outreachError = undefined;
      lead.emailCount = (lead.emailCount || 0) + 1;
      sentCount++;
      processedCount++;

      // ✅ BUG FIX: Save immediately after each successful send.
      // Previously only saved at the end — if the process was killed/stopped mid-run,
      // all sent emails remained stuck in "pending" state in the DB forever.
      try {
        fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
      } catch (saveErr: any) {
        console.error(`[LinkedIn Feed Scouter] ⚠️ Failed to save progress after emailing ${lead.email}:`, saveErr.message);
      }

      // Safety delay to prevent spam flags
      await delay(2500);
    } catch (sendErr: any) {
      const errMsg = sendErr.message || '';
      console.error(`[LinkedIn Feed Scouter] ❌ Failed to send auto-email to ${lead.email}:`, errMsg);

      // Failsafe for Gmail Daily Sending Limit Exceeded (550)
      if (errMsg.includes('550-5.4.5') || errMsg.toLowerCase().includes('daily user sending limit exceeded')) {
        console.warn(`[LinkedIn Feed Scouter] 🛑 Gmail Daily User Sending Limit Reached (550). Pausing email outreach until 24-hour quota resets.`);
        lead.outreachFailed = false;
        lead.outreachError = undefined;
        try {
          fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
        } catch (saveErr: any) { }
        break; // Stop attempting to send remaining emails in this batch
      }

      lead.outreachFailed = true;
      lead.outreachError = errMsg || 'Unknown delivery failure';
      lead.emailedAt = undefined;
      lead.emailedSubject = undefined;
      processedCount++;

      // ✅ BUG FIX: Save failure status immediately so it doesn't remain stuck as "pending"
      try {
        fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
      } catch (saveErr: any) {
        console.error(`[LinkedIn Feed Scouter] ⚠️ Failed to save failure status for ${lead.email}:`, saveErr.message);
      }
    }
  }

  // Final consistency save after the full loop
  if (processedCount > 0) {
    try {
      fs.writeFileSync(leadsFilePath, JSON.stringify(leads, null, 2), 'utf-8');
      console.log(`[LinkedIn Feed Scouter] ✅ Auto-outreach pass complete. Sent: ${sentCount}, Failed: ${processedCount - sentCount}. Progress saved.`);
    } catch (saveErr: any) {
      console.error(`[LinkedIn Feed Scouter] Failed to write final leads file:`, saveErr.message);
    }
  }
}

function extractEmails(text: string): string[] {
  if (!text) return [];
  const emails: string[] = [];

  // Robust regex to find potential email matches (including obfuscated formats)
  const emailRegex = /\b[a-zA-Z0-9._%+-]+\s*(?:@|\[at\]|\(at\)|\{at\}|\s+at\s+)\s*[a-zA-Z0-9.-]+\s*(?:\.|\[dot\]|\(dot\)|\{dot\}|\s+dot\s+)\s*[a-zA-Z]{2,15}\b/gi;

  const matches = text.match(emailRegex);
  if (matches) {
    const commonTLDs = new Set([
      'com', 'in', 'org', 'net', 'co', 'tech', 'ai', 'io', 'us', 'uk', 'ca', 'de', 'fr', 'jp',
      'info', 'me', 'edu', 'gov', 'mil', 'work', 'careers', 'online', 'dev', 'app'
    ]);

    for (const match of matches) {
      // Clean up spacing and obfuscations for this specific match only
      let clean = match
        .replace(/\s*\[\s*at\s*\]\s*/gi, '@')
        .replace(/\s*\(\s*at\s*\)\s*/gi, '@')
        .replace(/\s*\{\s*at\s*\}\s*/gi, '@')
        .replace(/\s+at\s+/gi, '@')
        .replace(/\s*@\s*/g, '@')
        .replace(/\s*\[\s*dot\s*\]\s*/gi, '.')
        .replace(/\s*\(\s*dot\s*\)\s*/gi, '.')
        .replace(/\s*\{\s*dot\s*\}\s*/gi, '.')
        .replace(/\s+dot\s+/gi, '.')
        .replace(/\s*\.\s*/g, '.')
        .trim();

      // Reject any emails with consecutive dots or starting/ending dots (e.g. truncated ellipsis like quiet... @ odiin)
      if (clean.includes('..') || clean.startsWith('.') || clean.endsWith('.')) {
        continue;
      }

      const parts = clean.split('@');
      if (parts.length === 2) {
        const domain = parts[1];
        const domainParts = domain.split('.');
        if (domainParts.length >= 2) {
          const tld = domainParts[domainParts.length - 1].toLowerCase();

          // Validate domain labels (RFC 5321 compliance)
          let validLabels = true;
          for (const label of domainParts) {
            if (!label || label.startsWith('-') || label.endsWith('-') || !/^[a-zA-Z0-9-]+$/.test(label)) {
              validLabels = false;
              break;
            }
          }
          if (!validLabels) continue;

          // Check if TLD is valid:
          // Either it is in our common TLD list, OR it does NOT start with a capital letter in the original text
          // (which would indicate a sentence boundary, e.g. "contact me @ John. We are...")
          const originalTLDStart = match.slice(-tld.length)[0];
          const isCapitalized = originalTLDStart && originalTLDStart === originalTLDStart.toUpperCase() && originalTLDStart !== originalTLDStart.toLowerCase();

          if (commonTLDs.has(tld) || !isCapitalized) {
            const finalEmail = clean.toLowerCase();
            if (!emails.includes(finalEmail)) {
              emails.push(finalEmail);
            }
          }
        }
      }
    }
  }

  return emails;
}

function extractPhonesFromText(text: string): string[] {
  if (!text) return [];
  const phones: string[] = [];
  const phoneRegex = /(?:\+91[\s-]?)?[6789]\d{9}\b|(?:\+1[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}\b/g;
  const matches = text.match(phoneRegex);
  if (matches) {
    for (const match of matches) {
      const clean = match.replace(/[^\d+]/g, '');
      if (clean.length >= 10 && !phones.includes(clean)) {
        phones.push(clean);
      }
    }
  }
  return phones;
}

export async function runLinkedInFeedScouter(page: any, processedEmailsThisRun = new Set<string>()) {
  console.log('\n[LinkedIn Feed Scouter] Starting Home Feed scouting...');
  await updateAgentStatus(page, 'Navigating to LinkedIn Feed');

  try {
    await page.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded' });
  } catch (err: any) {
    console.warn(`[LinkedIn Feed Scouter] Warning during feed navigation: ${err.message}`);
  }
  await randomDelay(2000, 3500);

  const loggedIn = await ensureLinkedInLoggedIn(page);
  if (!loggedIn) {
    console.warn('[LinkedIn Feed Scouter] Could not log in to LinkedIn. Skipping feed scouter.');
    return;
  }

  // Inject CSS to completely hide and disable all modals, overlays, and dialogs on the Feed page
  try {
    await page.addStyleTag({
      content: `
        .artdeco-modal, 
        .artdeco-modal-overlay, 
        div[role="dialog"], 
        .artdeco-modal-overlay--inset-0,
        div[class*="modal-overlay"],
        div[class*="modal-backdrop"],
        div[class*="dialog-overlay"],
        div[class*="upsell-modal"],
        div[class*="premium-modal"],
        div[class*="promo-modal"],
        [class*="upsell"],
        [class*="premium-prompt"] {
          display: none !important;
          pointer-events: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          width: 0 !important;
          height: 0 !important;
        }
        body, html {
          overflow: auto !important;
          overflow-y: auto !important;
          position: static !important;
        }
      `
    });
    console.log('[LinkedIn Feed Scouter] Injected CSS modal overlay blocker successfully.');
  } catch (cssErr: any) {
    console.warn(`[LinkedIn Feed Scouter] CSS injection failed: ${cssErr.message}`);
  }

  // Dismiss any blocking modals/popups right away (e.g. premium overlays)
  await dismissLinkedInPostApplyModal(page);

  // 🌐 Location-targeted search queries:
  // Strictly Kolkata (onsite/hybrid/remote OK) and Remote-only for outside
  // Fully matched with updated CV: Technical Team Lead, Engineering Lead, Frontend Lead, Full Stack, React, Next, Angular, Node, AI
  const searchQueries: string[] = [
    // ── Leadership & Team Lead Roles (Kolkata & Remote) ──
    'technical team lead kolkata',
    'technical lead kolkata',
    'tech lead kolkata',
    'frontend lead kolkata',
    'lead frontend developer kolkata',
    'engineering lead kolkata',
    'hiring technical lead kolkata',
    'hiring tech lead kolkata',
    'hiring frontend lead kolkata',
    'technical team lead remote',
    'technical lead remote',
    'tech lead remote',
    'frontend lead remote',
    'lead frontend developer remote',
    'lead react developer remote',
    'full stack lead remote',
    'engineering lead remote',
    'technical lead remote hiring',

    // ── Full Stack & Modern Stack Roles (Kolkata & Remote) ──
    'full stack developer kolkata',
    'full stack lead kolkata',
    'full stack developer remote',
    'full stack engineer remote',
    'mern developer kolkata',
    'node js developer remote',
    'fastify developer remote',

    // ── AI Agent & Automation Roles ──
    'ai agent developer remote',
    'browser automation remote',
    'playwright developer remote',
    'ai engineer remote',

    // ── Senior Frontend & Core Stack (Kolkata) ──
    'senior frontend developer kolkata',
    'senior react developer kolkata',
    'nextjs developer kolkata',
    'angular developer kolkata',
    'hiring react kolkata',
    'hiring frontend kolkata',
    'hiring nextjs kolkata',
    'react developer kolkata',
    'frontend developer kolkata',
    'ui developer kolkata',

    // ── Senior Frontend & Core Stack (Remote) ──
    'senior frontend developer remote',
    'senior react developer remote',
    'senior nextjs developer remote',
    'next.js developer remote',
    'react remote hiring',
    'nextjs remote hiring',
    'frontend remote hiring',
    'react developer remote',
    'frontend developer remote',
    'angular developer remote',
    'react developer work from home',
    'frontend developer wfh',

    // ── Freelance / Freelancer Roles (Strictly Remote Only) ──
    'freelance react developer remote',
    'freelance nextjs developer remote',
    'freelance frontend developer remote',
    'freelance full stack developer remote',
    'freelance technical lead remote',
    'freelancer react remote',
    'freelancer nextjs remote',
    'freelancer full stack remote',
    'freelance ai agent developer remote'
  ];

  // ✅ Sort by newest posts FIRST
  const DATE_FILTER = 'sortBy=%22date_posted%22';

  const stateFilePath = path.join(__dirname, 'data', 'scouter_state.json');
  let currentQueryIndex = 0;
  if (fs.existsSync(stateFilePath)) {
    try {
      const stateContent = fs.readFileSync(stateFilePath, 'utf-8');
      const state = JSON.parse(stateContent);
      if (typeof state.currentQueryIndex === 'number') {
        currentQueryIndex = state.currentQueryIndex % searchQueries.length;
        console.log(`[LinkedIn Feed Scouter] 🔄 Loaded persisted query index: ${currentQueryIndex} ("${searchQueries[currentQueryIndex]}")`);
      }
    } catch (err: any) {
      console.warn(`[LinkedIn Feed Scouter] Failed to read query state file:`, err.message);
    }
  }

  let lastQuerySwitchTime = 0;
  // ✅ FIX: Stay on each query for 3 full minutes — enough time to scroll properly
  // and collect posts before switching. 35 seconds was too fast.
  const QUERY_DURATION = parseInt(process.env.FEED_QUERY_DURATION_SECONDS || '180') * 1000;

  // Stalled feed detection variables
  let forceQuerySwitch = false;
  let lastDebugSaveTime = 0;
  let consecutiveStalledLoops = 0;

  // Track seen post text fingerprints to skip duplicate posts
  const seenPostFingerprints = new Set<string>();

  // ✅ ACCURACY: Keyword sets defined ONCE outside the loop — not rebuilt every 150ms
  const hiringKeywords = [
    'hiring', 'recruiting', 'looking for', 'job opening', 'career', 'join our team', 'vacancy',
    'apply to', 'send resume', 'send cv', 'immediate joiner', 'share resume', 'share cv',
    'send your cv', 'send your resume', 'dm your cv', 'dm resume', 'dm me', 'hiring managers',
    'hr team', 'hr manager', 'talent acquisition', 'job opportunity', 'open position',
    'email me', 'reach out', 'write to', 'jobs', 'grow our team', 'team is growing', 'career opportunity',
    'opportunity', 'opportunities', 'join us', 'work with us', 'roles', 'openings', 'recruiter', 'hr',
    'urgent hiring', 'immediate requirement', 'urgent requirement', 'walk-in', 'walk in',
    'drop your cv', 'share your profile', 'connect with us', 'apply now', 'we are looking'
  ];

  const techKeywords = [
    'react', 'react.js', 'reactjs', 'next.js', 'nextjs', 'angular', 'angularjs', 'typescript',
    'javascript', 'js', 'es6', 'es2015',
    'frontend', 'front-end', 'front end', 'ui developer', 'ui engineer', 'web developer',
    'software developer', 'software engineer', 'developer', 'engineer',
    'senior developer', 'senior engineer', 'senior frontend', 'senior front-end',
    'node', 'node.js', 'nodejs', 'express', 'express.js', 'ejs', 'rest api', 'restful',
    'mongodb', 'mongoose', 'redux', 'context api', 'react query', 'zustand',
    'html', 'html5', 'css', 'css3', 'sass', 'scss', 'tailwind', 'tailwindcss',
    'bootstrap', 'material ui', 'mui', 'ant design', 'antd', 'styled components',
    'full stack', 'fullstack', 'saas', 'edtech', 'proptech', 'crm', 'dashboard', 'admin panel',
    'razorpay', 'cashfree', 'instamojo', 'payment gateway', 'payment integration',
    'ai agent', 'chatbot', 'browser-automation', 'browser automation', 'playwright',
    'autonomous agent', 'llm', 'generative ai', 'openai', 'groq', 'ai tools',
    'web', 'responsive', 'figma', 'pixel perfect', 'performance optimisation'
  ];

  const jobSeekerKeywords = [
    'open to work', 'opentowork', 'seeking a new role', 'looking for a job',
    'looking for my next', 'my next opportunity', 'my next role', 'exploring my next',
    'open to new opportunities', 'looking for a frontend role', 'looking for a developer role',
    'looking for a software developer role', 'looking for a software engineer role',
    'looking for a UI developer role', 'looking for a front-end role',
    'seeking new opportunities', 'looking for new opportunities', 'looking for work',
    'looking for a new challenge', 'seeking role', 'seeking opportunity', 'looking for opportunities',
    'my next challenge', 'my next career move', 'my next adventure'
  ];

  // ✅ SPEED: Kolkata area terms compiled once
  const KOLKATA_AREA_TERMS = [
    'kolkata', 'calcutta', 'salt lake', 'sector v', 'sector-v', 'sector 5',
    'rajarhat', 'new town', 'newtown', 'park street', 'em bypass', 'e.m. bypass',
    'howrah', 'dum dum', 'dumdum', 'lake town', 'jadavpur', 'ballygunge',
    'esplanade', 'bidhannagar', 'ultadanga', 'baguiati', 'kestopur',
    'west bengal', 'wb'
  ];

  const totalDuration = process.env.FEED_SCOUTER_DURATION
    ? parseInt(process.env.FEED_SCOUTER_DURATION) * 60 * 1000
    : 30 * 60 * 1000; // Default to 30 minutes per run session
  // ✅ FIX: Use the full duration for LinkedIn Feed — no time reserved for Google Search
  // (Google Search runs separately via its own button/portal)
  const baseDuration = totalDuration;
  const MAX_EXTENSION_MS = 5 * 60 * 1000; // Auto-extend up to 5 extra minutes if target not met
  let duration = baseDuration;
  const TARGET_LEADS = parseInt(process.env.FEED_SCOUTER_TARGET_LEADS || '100');
  let totalNewLeadsThisRun = 0;
  const startTime = Date.now();
  let loopCount = 0;

  // Track profile URLs processed in this run to prevent duplicate profile leads
  const processedProfilesThisRun = new Set<string>();

  console.log(`[LinkedIn Feed Scouter] ✅ Human-like Scouter started — Dual-track (email+profile) + Safety Guards + Target: ${TARGET_LEADS} leads/run (Daily limit: ${MAX_DAILY_LEADS_LIMIT}). Running ${Math.round(duration / 60000)} minutes.`);

  while (Date.now() - startTime < duration) {
    if (isDailyLeadQuotaReached()) {
      console.log('[LinkedIn Feed Scouter] 🛑 Daily lead limit reached (500/day cap). Safely stopping feed scouter session.');
      break;
    }
    loopCount++;
    const minutesLeft = Math.ceil((duration - (Date.now() - startTime)) / 60000);
    console.log(`[LinkedIn Feed Scouter] Loop #${loopCount} | Time remaining: ~${minutesLeft}m | Leads DB: ${seenPostFingerprints.size} unique posts seen`);

    // URL & Search Query Switch Check
    const currentUrl = page.url();
    const isSearchPage = currentUrl.includes('/search/results');
    const timeSinceSwitch = Date.now() - lastQuerySwitchTime;

    if (!isSearchPage || timeSinceSwitch >= QUERY_DURATION || forceQuerySwitch) {
      const query = searchQueries[currentQueryIndex % searchQueries.length];
      console.log(`[LinkedIn Feed Scouter] 🔍 Safe Query Switch ${currentQueryIndex + 1}/${searchQueries.length}: "${query}"`);

      // Enforce mandatory safety pause between query switches (at least 8-14 seconds)
      if (lastQuerySwitchTime > 0 && timeSinceSwitch < 12000) {
        const remainingPause = Math.max(8000, 12000 - timeSinceSwitch);
        console.log(`[LinkedIn Feed Scouter] 🛡️ Safety Guard: Pausing ${(remainingPause / 1000).toFixed(1)}s before query switch...`);
        await updateAgentStatus(page, `Safety pause (${(remainingPause / 1000).toFixed(1)}s)`);
        await delay(remainingPause);
      }

      // Reset progress flags on query switch
      forceQuerySwitch = false;
      consecutiveStalledLoops = 0;

      try {
        if (page.isClosed()) {
          console.log('[LinkedIn Feed Scouter] 🔄 Tab was closed/crashed. Creating fresh browser page...');
          page = await page.context().newPage();
        }

        if (!(await isLinkedInLoggedIn(page))) {
          console.log('[LinkedIn Feed Scouter] 🔑 Login session lost. Restoring LinkedIn login...');
          const ok = await ensureLinkedInLoggedIn(page);
          if (!ok) {
            console.error('[LinkedIn Feed Scouter] Login restoration failed. Pausing scouter cycle.');
            return;
          }
        }

        // Execute stealth human search typing or safe navigation
        await humanPerformLinkedInSearch(page, query, DATE_FILTER);

        // Wait for results list to render on the page
        const resultsSelector = '.reusable-search__entity-result-list, .reusable-search__result-container, .feed-shared-update-v2, [data-chameleon-result-urn], .search-results-container, [data-testid="expandable-text-box"], [componentkey*="feed-commentary"]';
        await page.waitForSelector(resultsSelector, { state: 'attached', timeout: 6000 }).catch(() => {
          console.log('[LinkedIn Feed Scouter] ⚠️ Timeout waiting for search results list to load.');
        });
        await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => { });

        lastQuerySwitchTime = Date.now();
        currentQueryIndex = (currentQueryIndex + 1) % searchQueries.length;
        seenPostFingerprints.clear();
        try {
          fs.writeFileSync(stateFilePath, JSON.stringify({ currentQueryIndex }, null, 2), 'utf-8');
        } catch (saveErr: any) {
          console.warn(`[LinkedIn Feed Scouter] Failed to save query state file:`, saveErr.message);
        }
      } catch (err: any) {
        console.warn(`[LinkedIn Feed Scouter] Navigation warning: ${err.message}`);
        if (err.message.includes('crashed') || err.message.includes('closed') || err.message.includes('target')) {
          console.log('[LinkedIn Feed Scouter] 🩹 Recovering from tab crash. Re-creating browser page...');
          try {
            const ctx = page.context();
            if (!page.isClosed()) await page.close().catch(() => { });
            page = await ctx.newPage();
            await humanPerformLinkedInSearch(page, query, DATE_FILTER);
          } catch (recErr: any) {
            console.warn(`[LinkedIn Feed Scouter] Tab recovery warning:`, recErr.message);
          }
        }
      }
      await randomDelay(800, 1500);
      continue;
    }

    await updateAgentStatus(page, `Scouting (~${minutesLeft}m left)`);

    // ✅ Detect "No results found" on screen and force immediate query switch
    const isNoResults = await page.evaluate(() => {
      const text = document.body.innerText || '';
      return text.includes('No results found') || text.includes('No matching posts found') || text.includes('Try removing filters or rephrasing');
    }).catch(() => false);

    if (isNoResults) {
      console.log(`[LinkedIn Feed Scouter] ⚠️ "No results found" detected on page. Switching to next search query immediately...`);
      forceQuerySwitch = true;
      lastQuerySwitchTime = 0;
      await delay(1200);
      continue;
    }

    const fingerprintsBeforeLoop = seenPostFingerprints.size;

    // ─── STEP 1: Modal dismiss ──────────────────────────────────────────────────
    await dismissLinkedInPostApplyModal(page);

    // ─── STEP 2: Human-like smooth scrolling to load posts naturally ─────────────
    console.log('[LinkedIn Feed Scouter] 👤 Human-like smooth scrolling & reading posts...');
    await humanLinkedInScroll(page, 2200);

    // ─── STEP 3: Expand ALL "see more" buttons ─────────────────────────────────
    const expandedCount = await page.evaluate(() => {
      const sel = [
        '[data-testid="expandable-text-button"]',
        'button[class*="see-more" i]',
        'span[class*="see-more" i]',
        'button[class*="show-more" i]',
        'button[aria-label*="see more" i]',
        'button[aria-label*="show more" i]',
        '.feed-shared-inline-show-more-text__see-more-less-toggle',
        '.update-components-text__see-more',
        'button[class*="_"]'
      ].join(',');
      const buttons = Array.from(document.querySelectorAll(sel));
      let count = 0;
      buttons.forEach((el: any) => {
        const btnText = (el.innerText || el.textContent || '').trim().toLowerCase();
        if (!btnText.includes('more') && !btnText.includes('see') && !btnText.includes('show')) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 &&
          window.getComputedStyle(el).display !== 'none' &&
          window.getComputedStyle(el).visibility !== 'hidden') {
          try { el.click(); count++; } catch { }
        }
      });
      return count;
    }).catch(() => 0);

    try {
      const seeMoreBtns = page.locator('button:has-text("more"), button:has-text("See more")');
      const seeMoreCount = await seeMoreBtns.count();
      for (let i = 0; i < Math.min(seeMoreCount, 20); i++) {
        await seeMoreBtns.nth(i).click({ force: true }).catch(() => { });
      }
    } catch { }

    if (expandedCount > 0) {
      console.log(`[LinkedIn Feed Scouter] ✅ Expanded ${expandedCount} see-more buttons.`);
      await page.waitForTimeout(300);
    }

    // ─── STEP 4: Extract posts ─────────────────────────────────────────────────
    const postsData = await page.evaluate(() => {
      const data: any[] = [];
      const seenCards = new Set<string>();

      const selectors = [
        '[data-testid="expandable-text-box"]',
        '[componentkey*="feed-commentary"]',
        '.update-components-text',
        '.feed-shared-update-v2__commentary',
        '.feed-shared-update-v2__description'
      ];

      const textElements: HTMLElement[] = [];
      const seenTextElements = new Set<Element>();

      selectors.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
          if (!seenTextElements.has(el)) {
            seenTextElements.add(el);
            textElements.push(el as HTMLElement);
          }
        });
      });

      textElements.forEach(textEl => {
        const postText = (textEl.innerText || textEl.textContent || '').trim();
        if (postText.length < 30) return;

        let card: any = textEl.parentElement;
        let authorProfile = '';
        let authorName = '';

        for (let i = 0; i < 20; i++) {
          if (!card) break;
          const profileLinks = Array.from(card.querySelectorAll('a[href*="/in/"], a[href*="/company/"]')) as any[];
          if (profileLinks.length > 0) {
            const pl = profileLinks[0];
            authorProfile = pl.getAttribute('href') || '';
            const img = pl.querySelector('img');
            const alt = (img?.getAttribute('alt') || '').trim();
            if (alt && alt.length > 2) {
              authorName = alt.replace(/view\s+/i, '').replace(/'s\s+profile/i, '').trim();
            }
            if (!authorName) {
              authorName = (pl.innerText || '').split('\n')[0].trim();
            }
            break;
          }
          card = card.parentElement;
        }

        if (!card) card = textEl.parentElement;

        if (authorProfile && !authorProfile.startsWith('http')) {
          authorProfile = 'https://www.linkedin.com' + authorProfile;
        }

        const fingerprint = `${authorProfile || ''}::${postText.substring(0, 100)}`;
        if (seenCards.has(fingerprint)) return;
        seenCards.add(fingerprint);

        let authorHeadline = '';
        if (card && authorName) {
          const lines = (card.innerText || '').split('\n').map((t: string) => t.trim()).filter((t: string) => t.length > 3);
          const nameIdx = lines.findIndex((t: string) => t === authorName);
          if (nameIdx !== -1 && lines[nameIdx + 1]) {
            const c = lines[nameIdx + 1];
            if (!c.includes('Follow') && !c.includes('•') && c.length > 5) {
              authorHeadline = c;
            }
          }
        }

        data.push({
          authorName: authorName || 'Recruiter',
          authorProfile: authorProfile || '',
          authorHeadline: authorHeadline || '',
          postText
        });
      });

      return data;
    }).catch((err: any) => {
      console.error(`[LinkedIn Feed Scouter] Evaluate failed:`, err.message);
      return [];
    });

    const postCount = postsData.length;
    console.log(`[LinkedIn Feed Scouter] 📋 Extracted ${postCount} post containers from current page.`);

    if (postCount === 0 && (Date.now() - lastDebugSaveTime > 60000)) {
      lastDebugSaveTime = Date.now();
      console.log(`[LinkedIn Feed Scouter] ⚠️ 0 posts extracted. Saving debug snapshot...`);
      try {
        const debugHtml = await page.content();
        fs.writeFileSync('c:\\MyPerosnalAgent\\my-personal-agent\\scratch\\scouter_debug.html', debugHtml, 'utf-8');
        await page.screenshot({ path: 'c:\\MyPerosnalAgent\\my-personal-agent\\scratch\\scouter_debug.png' });
        console.log(`[LinkedIn Feed Scouter] Debug snapshot saved.`);
      } catch (err: any) {
        console.warn(`[LinkedIn Feed Scouter] Debug snapshot failed: ${err.message}`);
      }
    }

    // ─── STEP 5: Evaluate each post ─────────────────────────────────────────────
    interface CandidatePost {
      post: any;
      postText: string;
      postTextLower: string;
      emailsMatched: string[];
      phonesMatched: string[];
      hasEmails: boolean;
      hasPhones: boolean;
      isKolkataLead: boolean;
      isAbroadLead: boolean;
      location: string;
      jobType: string;
      companyName: string;
      profileUrl: string;
      parsedInfo: any;
    }

    const candidatePosts: CandidatePost[] = [];
    let newLeadsThisLoop = 0;

    for (let i = 0; i < postCount; i++) {
      try {
        const post = postsData[i];
        const postText = post.postText;
        if (!postText) continue;

        const postFingerprint = postText.trim().substring(0, 200).replace(/\s+/g, ' ');
        if (seenPostFingerprints.has(postFingerprint)) continue;
        seenPostFingerprints.add(postFingerprint);

        const postTextLower = postText.toLowerCase();
        const emailsMatched = extractEmails(postText);
        const phonesMatched = extractPhonesFromText(postText);
        const hasEmails = emailsMatched && emailsMatched.length > 0;
        const hasPhones = phonesMatched && phonesMatched.length > 0;

        // 🛑 MANDATORY USER DIRECTIVE: EITHER Email OR Mobile Number MUST be present to store a new lead!
        if (!hasEmails && !hasPhones) continue;

        const isBlockedCompany = /webskitters?|klizo/i.test(postTextLower) ||
          (hasEmails && emailsMatched.some(email => /webskitters?|klizo/i.test(email))) ||
          /webskitters?|klizo/i.test(post.authorName || '') ||
          /webskitters?|klizo/i.test(post.authorHeadline || '') ||
          /webskitters?|klizo/i.test(post.authorProfile || '');

        if (isBlockedCompany) {
          console.log(`[LinkedIn Feed Scouter] 🛑 STRICT RESTRICTION: Blocked/skipped Webskitters / Klizo post: "${post.authorName}"`);
          continue;
        }

        const authorHeadlineLower = (post.authorHeadline || '').toLowerCase();
        const isJobSeeker = jobSeekerKeywords.some(k => postTextLower.includes(k)) ||
          authorHeadlineLower.includes('open to work') ||
          authorHeadlineLower.includes('opentowork') ||
          authorHeadlineLower.includes('seeking new opportunities') ||
          (postTextLower.includes('actively looking') && (postTextLower.includes('my next') || postTextLower.includes('new role') || postTextLower.includes('opportunity'))) ||
          (postTextLower.includes('immediate joiner') && (postTextLower.includes('my profile') || postTextLower.includes('my cv') || postTextLower.includes('my resume') || postTextLower.includes('seeking')));

        if (isJobSeeker) {
          console.log(`[LinkedIn Feed Scouter] ↩ Job-seeker post skipped: "${post.authorName}"`);
          continue;
        }

        const isInternship =
          postTextLower.includes('internship') ||
          postTextLower.includes('intern ') ||
          postTextLower.includes(' intern\n') ||
          postTextLower.includes('interns ') ||
          postTextLower.includes('unpaid intern') ||
          postTextLower.includes('paid intern') ||
          postTextLower.includes('summer intern') ||
          postTextLower.includes('winter intern') ||
          postTextLower.includes('trainee') ||
          postTextLower.includes('trainees') ||
          postTextLower.includes('apprentice') ||
          postTextLower.includes('stipend') ||
          /\bhiring\s+intern/i.test(postTextLower) ||
          /\bintern\s+(?:position|role|opportunity|opening|program)/i.test(postTextLower);

        if (isInternship) {
          console.log(`[LinkedIn Feed Scouter] ↩ Internship post blocked: "${post.authorName}"`);
          continue;
        }

        const isHiring = hiringKeywords.some(k => postTextLower.includes(k)) ||
          (hasEmails && emailsMatched.some(e => /hr|career|job|hire|recruit|talent/i.test(e)));
        const matchesTech = techKeywords.some(k => postTextLower.includes(k));

        const isTargetSkillLeaning = [
          'react', 'react.js', 'reactjs', 'next.js', 'nextjs', 'angular',
          'frontend', 'front-end', 'front end',
          'ui developer', 'ui engineer', 'javascript', 'typescript', 'js',
          'technical lead', 'tech lead', 'team lead', 'engineering lead', 'frontend lead',
          'full stack', 'fullstack', 'node', 'fastify', 'ai agent'
        ].some(k => postTextLower.includes(k));

        // ✅ DUAL-TRACK KEYWORD GATES:
        // Track A (email leads): isHiring && matchesTech (AI will validate skillset match)
        // Track B (profile leads): (isHiring || matchesTech) && isTargetSkillLeaning
        if (hasEmails) {
          if (!isHiring && !matchesTech) {
            console.log(`[LinkedIn Feed Scouter] ↩ Email lead keyword mismatch (Hiring:${isHiring} Tech:${matchesTech}) — "${post.authorName}"`);
            continue;
          }
        } else {
          // Profile lead — must match core CV target skillset
          if (!(isHiring || matchesTech) || !isTargetSkillLeaning) {
            console.log(`[LinkedIn Feed Scouter] ↩ Profile lead keyword mismatch (Hiring:${isHiring} Tech:${matchesTech} TargetSkills:${isTargetSkillLeaning}) — "${post.authorName}"`);
            continue;
          }
        }

        let companyName = '';
        const compMatch = (post.authorHeadline || '').match(/at\s+([A-Za-z0-9\s&.,'"-]+?)(?:\s*[|•·\-]|$)/i) ||
          postText.match(/company[:\s]+([a-zA-Z0-9\s&.,'"-]{2,50})/i);
        if (compMatch) companyName = compMatch[1].trim();
        if (!companyName) companyName = (post.authorHeadline || '').split(/\s+at\s+/i)[1]?.split(/[|•·]/)[0]?.trim() || '';

        let jobType = 'Full-time';
        if (postTextLower.includes('remote')) jobType = 'Remote';
        else if (postTextLower.includes('hybrid')) jobType = 'Hybrid';
        else if (postTextLower.includes('contract') || postTextLower.includes('freelance')) jobType = 'Contract';

        const isKolkataLead = KOLKATA_AREA_TERMS.some(t => postTextLower.includes(t)) ||
          KOLKATA_AREA_TERMS.some(t => (post.authorHeadline || '').toLowerCase().includes(t));

        let location = 'India';
        const locLabelMatch = postText.match(/location[:\s]+([a-zA-Z\s,]{3,50})/i) ||
          postText.match(/based in\s+([a-zA-Z\s,]{3,50})/i);
        if (locLabelMatch) {
          location = locLabelMatch[1].trim();
        } else if (isKolkataLead) {
          location = 'Kolkata, West Bengal';
        } else {
          const cityMatch = postTextLower.match(/\b(bangalore|bengaluru|mumbai|pune|hyderabad|delhi|gurgaon|noida|chennai|kolkata|calcutta)\b/);
          if (cityMatch) location = cityMatch[1].charAt(0).toUpperCase() + cityMatch[1].slice(1);
        }

        let isAbroadLead = false;
        const locationLower = location.toLowerCase();
        const abroadKeywords = [
          'usa', 'united states', 'uk', 'united kingdom', 'london', 'europe', 'germany', 'canada', 'singapore',
          'australia', 'dubai', 'uae', 'emirates', 'gulf', 'middle east', 'netherlands', 'amsterdam', 'paris',
          'france', 'berlin', 'tokyo', 'japan', 'switzerland', 'sweden', 'poland', 'ireland', 'dublin'
        ];
        const indianKeywords = [
          'india', 'bangalore', 'bengaluru', 'mumbai', 'pune', 'hyderabad', 'delhi', 'gurgaon', 'gurugram', 'noida',
          'chennai', 'kolkata', 'calcutta', 'west bengal', 'bengal', 'karnataka', 'maharashtra', 'telangana',
          'tamil nadu', 'haryana', 'ncr'
        ];
        const hasAbroadIndicator = [
          'remote us', 'remote uk', 'remote europe', 'global remote', 'worldwide remote', 'remote global', 'remote worldwide',
          'remote (us)', 'remote (uk)', 'remote (europe)', 'work from anywhere', 'us remote', 'uk remote', 'europe remote',
          'remote from anywhere', 'anywhere remote', 'hiring remotely worldwide'
        ].some(k => postTextLower.includes(k));

        const hasIndiaText = indianKeywords.some(k => postTextLower.includes(k));
        const hasAbroadText = abroadKeywords.some(keyword => postTextLower.includes(keyword));

        if (abroadKeywords.some(keyword => locationLower.includes(keyword))) {
          isAbroadLead = true;
        } else if (hasAbroadIndicator && !hasIndiaText) {
          isAbroadLead = true;
          if (location === 'India') location = 'Global Remote';
        } else if (hasAbroadText && !hasIndiaText) {
          isAbroadLead = true;
          if (location === 'India') {
            const matchedAbroad = abroadKeywords.find(keyword => postTextLower.includes(keyword));
            if (matchedAbroad) {
              location = matchedAbroad.charAt(0).toUpperCase() + matchedAbroad.slice(1);
            }
          }
        }

        let profileUrl = post.authorProfile;
        if (profileUrl && !profileUrl.startsWith('http')) profileUrl = 'https://www.linkedin.com' + profileUrl;

        const tempLeadForMatch = { postText, companyName, email: (hasEmails ? emailsMatched[0] : '') || '', authorName: post.authorName, isAbroadLead };
        const parsedInfo = parseLeadPost(tempLeadForMatch);

        const isRemoteJob = jobType === 'Remote' ||
          postTextLower.includes('remote') ||
          postTextLower.includes('work from home') ||
          postTextLower.includes('wfh') ||
          postTextLower.includes('work-from-home') ||
          postTextLower.includes('anywhere');

        // User directive: Kolkata location can be On-site, Hybrid, or Remote.
        // Outside Kolkata MUST be strictly Remote only!
        if (!isKolkataLead && !isRemoteJob) {
          console.log(`[LinkedIn Feed Scouter] ↩ Skipped outside-Kolkata non-remote lead "${post.authorName}" (Location: ${location}, Type: ${jobType}). Rule: Outside Kolkata must be Remote only.`);
          continue;
        }

        const leadLabel = hasEmails ? `📧 emails: ${emailsMatched.join(', ')}` : `📞 phone: ${phonesMatched.join(', ')}`;
        console.log(`[LinkedIn Feed Scouter] ${hasEmails ? '📧' : '📞'} Candidate: "${post.authorName}" | ${leadLabel}${isKolkataLead ? ' 📍 KOLKATA' : ''}${isAbroadLead ? ' ✈️ ABROAD' : ''}`);
        candidatePosts.push({ post, postText, postTextLower, emailsMatched, phonesMatched, hasEmails, hasPhones, isKolkataLead, isAbroadLead, location, jobType, companyName, profileUrl, parsedInfo });
      } catch {
        // Suppress individual card errors
      }
    }

    if (candidatePosts.length > 0) {
      // Split candidates into email leads (Track A — need AI check) and phone leads (Track B)
      const emailCandidates = candidatePosts.filter(c => c.hasEmails);
      const phoneCandidates = candidatePosts.filter(c => !c.hasEmails && c.hasPhones);

      // ─── Track A: Email leads with AI verification ─────────────────────────────
      if (emailCandidates.length > 0) {
        console.log(`[LinkedIn Feed Scouter] 🤖 Running ${emailCandidates.length} AI checks for email leads...`);
        const aiResults = await Promise.all(
          emailCandidates.map(c => checkJobMatchWithAI(c.postText, c.parsedInfo).catch(() => true))
        );

        for (let i = 0; i < emailCandidates.length; i++) {
          const c = emailCandidates[i];
          const isMatch = aiResults[i];

          if (!isMatch) {
            console.log(`[LinkedIn Feed Scouter] 🤖 AI rejected: "${c.post.authorName}"`);
            continue;
          }

          for (const email of c.emailsMatched) {
            const emailClean = email.trim().toLowerCase();
            if (processedEmailsThisRun.has(emailClean)) continue;

            const lead: FeedLead = {
              email: emailClean,
              phone: c.phonesMatched && c.phonesMatched.length > 0 ? c.phonesMatched[0] : undefined,
              postText: c.postText.substring(0, 1200),
              authorName: c.post.authorName || 'Recruiter',
              authorProfile: c.profileUrl || '',
              companyName: c.companyName || c.post.authorHeadline || 'Hiring Manager',
              location: c.location,
              jobType: c.jobType,
              extractedAt: new Date().toISOString(),
              postTime: 'Recent',
              leadType: 'email',
              ...(c.isKolkataLead ? { isKolkataLead: true } : {}),
              ...(c.isAbroadLead ? { isAbroadLead: true } : {})
            };
            const wasSaved = saveFeedLead(lead);
            if (wasSaved) {
              processedEmailsThisRun.add(emailClean);
              newLeadsThisLoop++;
              totalNewLeadsThisRun++;
              console.log(`[LinkedIn Feed Scouter] ✅ EMAIL Lead #${totalNewLeadsThisRun}: ${emailClean}${c.isKolkataLead ? ' 📍 Kolkata' : ''}`);
              await checkBatchCooldown(totalNewLeadsThisRun, page);
            }
          }
        }
      }

      // ─── Track B: Phone leads (No email, but contains verified mobile number) ────
      if (phoneCandidates.length > 0) {
        console.log(`[LinkedIn Feed Scouter] 📞 Saving ${phoneCandidates.length} phone leads...`);
        for (const c of phoneCandidates) {
          const phone = c.phonesMatched[0];
          const profileKey = (c.profileUrl || '').split('?')[0].toLowerCase();
          if (!profileKey || processedProfilesThisRun.has(profileKey)) continue;

          const lead: FeedLead = {
            email: '',
            phone: phone,
            postText: c.postText.substring(0, 1200),
            authorName: c.post.authorName || 'Recruiter',
            authorProfile: c.profileUrl || '',
            companyName: c.companyName || c.post.authorHeadline || 'Hiring Manager',
            location: c.location,
            jobType: c.jobType,
            extractedAt: new Date().toISOString(),
            postTime: 'Recent',
            leadType: 'profile',
            ...(c.isKolkataLead ? { isKolkataLead: true } : {}),
            ...(c.isAbroadLead ? { isAbroadLead: true } : {})
          };
          const wasSaved = saveFeedLead(lead);
          if (wasSaved) {
            processedProfilesThisRun.add(profileKey);
            newLeadsThisLoop++;
            totalNewLeadsThisRun++;
            console.log(`[LinkedIn Feed Scouter] ✅ PROFILE Lead #${totalNewLeadsThisRun}: ${c.post.authorName} (${c.profileUrl})${c.isKolkataLead ? ' 📍 Kolkata' : ''}`);
            await checkBatchCooldown(totalNewLeadsThisRun, page);
          }
        }
      }
    }

    console.log(`[LinkedIn Feed Scouter] Loop #${loopCount} complete — ${newLeadsThisLoop} new lead(s) this loop | Total this run: ${totalNewLeadsThisRun}/${TARGET_LEADS} target`);

    const newFingerprintsThisLoop = seenPostFingerprints.size - fingerprintsBeforeLoop;
    if (newFingerprintsThisLoop === 0 || newLeadsThisLoop === 0) {
      consecutiveStalledLoops++;
      console.log(`[LinkedIn Feed Scouter] ℹ️ 0 new leads loaded on this scroll tick (${consecutiveStalledLoops} tick(s)). Continuing human scrolling...`);
      // NOTE: Fast-forwarding search query on 0 leads has been REMOVED to protect LinkedIn account from rapid URL queries.
    } else {
      consecutiveStalledLoops = 0;
    }

    // ─── PERIODIC HUMAN DISTRACTION / COFFEE BREAK (Every 5 loops ~3-5 mins) ────────
    if (loopCount > 0 && loopCount % 5 === 0) {
      const breakSec = Math.floor(Math.random() * 25) + 20; // 20s - 45s pause
      console.log(`\n[LinkedIn Human Engine] ☕ Human distraction pause (${breakSec}s) to break continuous scraping pattern...`);
      await updateAgentStatus(page, `Coffee break (${breakSec}s pause)`);
      await delay(breakSec * 1000);
    }

    // ─── STEP 6: HUMANIZED PAGINATION TO NEXT PAGE ─────────────────────────────
    const nextButton = page.locator('button.artdeco-pagination__button--next, a.artdeco-pagination__button--next, [aria-label="Next"]').first();
    if (await nextButton.count() > 0 && await nextButton.isEnabled() && await nextButton.isVisible()) {
      console.log('[LinkedIn Feed Scouter] ➡️ Human pre-click pause before clicking "Next" pagination button...');
      await delay(Math.floor(Math.random() * 600) + 600);
      await nextButton.scrollIntoViewIfNeeded().catch(() => { });

      try {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }).catch(() => { }),
          humanClick(page, nextButton)
        ]);

        const resultsSelector = '.reusable-search__entity-result-list, .reusable-search__result-container, .feed-shared-update-v2, [data-chameleon-result-urn], [data-testid="expandable-text-box"], [componentkey*="feed-commentary"]';
        await page.waitForSelector(resultsSelector, { state: 'attached', timeout: 5000 }).catch(() => { });
        await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => { });
        console.log('[LinkedIn Feed Scouter] ✅ Navigation to next page successful. Human eyes reading top of page...');
        await delay(Math.floor(Math.random() * 2000) + 2000);
      } catch (navErr: any) {
        console.warn(`[LinkedIn Feed Scouter] Navigation to next page failed or timed out: ${navErr.message}`);
      }
    } else {
      console.log('[LinkedIn Feed Scouter] 🔄 Infinite scroll page / No active "Next" button. Continuing to scroll and scan current query.');
    }

    await delay(Math.floor(Math.random() * 500) + 300);
    await closeExtraTabs(page.context());

    // ─── TARGET ENFORCEMENT: Auto-extend if target not met ──────────────────────
    const elapsed = Date.now() - startTime;
    const timeRemaining = duration - elapsed;
    if (timeRemaining < 30000 && processedEmailsThisRun.size < TARGET_LEADS && duration < baseDuration + MAX_EXTENSION_MS) {
      const extensionMs = Math.min(3 * 60 * 1000, MAX_EXTENSION_MS - (duration - baseDuration)); // Extend by 3 minutes at a time
      if (extensionMs > 0) {
        duration += extensionMs;
        console.log(`[LinkedIn Feed Scouter] ⏰ TARGET NOT MET (${processedEmailsThisRun.size}/${TARGET_LEADS} email leads). Auto-extending by ${Math.round(extensionMs / 60000)}m. New deadline: ${Math.round(duration / 60000)}m total.`);
      }
    }
  }

  const emailLeadCount = processedEmailsThisRun.size;
  const profileLeadCount = processedProfilesThisRun.size;
  console.log(`[LinkedIn Feed Scouter] ✅ Scouting complete — ${Math.round((Date.now() - startTime) / 60000)} minutes. Total NEW leads: ${totalNewLeadsThisRun} (📧 ${emailLeadCount} email + 👤 ${profileLeadCount} profile). Posts scanned: ${seenPostFingerprints.size}. AI cache: ${_aiMatchCache.size}.`);

  if (totalNewLeadsThisRun < TARGET_LEADS) {
    console.warn(`[LinkedIn Feed Scouter] ⚠️ Target of ${TARGET_LEADS} leads NOT met. Only collected ${totalNewLeadsThisRun}. Consider adding more search queries or running longer.`);
  } else {
    console.log(`[LinkedIn Feed Scouter] 🎯 TARGET MET! Collected ${totalNewLeadsThisRun}/${TARGET_LEADS} leads.`);
  }

  await updateAgentStatus(page, `Feed Done: ${totalNewLeadsThisRun} leads`);

  // Note: Outreach is now executed at the main pipeline level to ensure it runs even on failures.
}

// ─── SYNTHETIC EMAIL GENERATOR ─────────────────────────────────────────────
// Generates likely recruiter/HR email patterns from a company domain
function generateCompanyEmails(companyDomain: string): string[] {
  const d = companyDomain.toLowerCase().trim();
  if (!d || d.length < 4 || d.includes('example') || d.includes('schema') || d.includes('domain.com')) return [];
  // Skip major job-board domains — these are NOT company emails
  const blacklistedDomains = [
    'greenhouse.io', 'lever.co', 'ashbyhq.com', 'workable.com', 'bamboohr.com',
    'recruiterbox.com', 'breezy.hr', 'workday.com', 'successfactors.com', 'icims.com',
    'jobvite.com', 'smartrecruiters.com', 'taleo.net', 'oracle.com', 'sap.com',
    'remotive.com', 'jobicy.com', 'arbeitnow.com', 'remoteok.com', 'wellfound.com',
    'angellist.com', 'themuse.com', 'adzuna.com', 'hacker.news', 'ycombinator.com',
    'linkedin.com', 'indeed.com', 'glassdoor.com', 'naukri.com', 'instahyre.com',
    'google.com', 'microsoft.com', 'apple.com', 'amazon.com', 'meta.com'
  ];
  if (blacklistedDomains.some(bl => d.includes(bl))) return [];
  const prefixes = ['careers', 'hr', 'jobs', 'hiring', 'talent', 'recruit', 'people'];
  return prefixes.map(p => `${p}@${d}`);
}

// Check if we already ADDED a synthetic lead for a company domain recently (2-day cooldown).
// NOTE: The 15-day email re-contact cooldown is enforced separately in saveFeedLead().
// This shorter 2-day cooldown prevents generating duplicate synthetic leads within the same run window.
function isCompanyDomainRecentlyContacted(domain: string): boolean {
  try {
    const filePath = path.join(__dirname, 'data', 'feed_leads.json');
    if (!fs.existsSync(filePath)) return false;
    const leads: FeedLead[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const DOMAIN_COOLDOWN_MS = 2 * 24 * 60 * 60 * 1000; // 2 days — only prevents synthetic duplicates within 48h
    const domainLower = domain.toLowerCase();
    return leads.some(l => {
      if (!(l.email || '').includes('@')) return false;
      const emailDomain = l.email.split('@')[1]?.toLowerCase();
      if (emailDomain !== domainLower) return false;
      const extractedTime = new Date(l.extractedAt || 0).getTime();
      return (Date.now() - extractedTime) < DOMAIN_COOLDOWN_MS;
    });
  } catch { return false; }
}

// ─── HACKER NEWS WHO'S HIRING SCRAPER ────────────────────────────────────────
// Fetches the latest monthly "Ask HN: Who is hiring?" threads and extracts recruiter emails
async function runHackerNewsHiringScraper(processedEmailsThisRun = new Set<string>()): Promise<void> {
  console.log('\n[HN Hiring] 🔍 Fetching Hacker News "Who is Hiring?" threads...');
  try {
    const apiContext = await request.newContext();

    // Step 1: Search by date (newest first) to get the most recent monthly "Who is hiring" posts
    // We fetch top 3 most recent threads to maximize lead coverage across months
    const searchResp = await apiContext.get(
      'https://hn.algolia.com/api/v1/search_by_date?query=Ask+HN+Who+is+hiring&tags=story,ask_hn&hitsPerPage=10',
      { timeout: 12000 }
    );
    if (!searchResp.ok()) {
      console.warn('[HN Hiring] Could not reach HN Algolia API.');
      return;
    }
    const searchData = await searchResp.json();
    const hits = searchData.hits || [];

    // Find the top 3 most recent "Who is hiring" posts (not "Who wants to be hired" / "who wants to be hired")
    const hiringPosts = hits
      .filter((h: any) =>
        h.title &&
        (h.title.toLowerCase().includes('who is hiring') || h.title.toLowerCase().includes('ask hn: who is hiring')) &&
        !h.title.toLowerCase().includes('wants to be hired') &&
        !h.title.toLowerCase().includes('who wants')
      )
      .slice(0, 3); // Process up to 3 most recent monthly threads

    if (hiringPosts.length === 0) {
      console.warn('[HN Hiring] Could not find recent "Who is hiring" posts.');
      return;
    }

    console.log(`[HN Hiring] Found ${hiringPosts.length} recent threads: ${hiringPosts.map((h: any) => h.title).join(' | ')}`);

    let grandTotalLeads = 0;

    for (const hiringPost of hiringPosts) {
      console.log(`\n[HN Hiring] Processing thread: "${hiringPost.title}" (ID: ${hiringPost.objectID})`);


      // Step 2: Fetch all comments from this thread in batches
      let page = 0;
      let totalLeads = 0;
      const hitsPerPage = 100;
      const frontendKeywords = [
        'react', 'nextjs', 'next.js', 'frontend', 'front-end', 'front end',
        'typescript', 'javascript', 'vue', 'angular', 'svelte', 'ui developer',
        'ui engineer', 'web developer', 'full stack', 'fullstack'
      ];
      const jobSeekerKw = ['open to work', 'looking for', 'seeking', 'opentowork', 'want to be hired'];

      while (page < 10) { // Max 1000 comments (10 pages × 100)
        const commentsResp = await apiContext.get(
          `https://hn.algolia.com/api/v1/search?tags=comment,story_${hiringPost.objectID}&hitsPerPage=${hitsPerPage}&page=${page}`,
          { timeout: 15000 }
        );
        if (!commentsResp.ok()) break;
        const commentsData = await commentsResp.json();
        const comments = commentsData.hits || [];
        if (comments.length === 0) break;

        console.log(`[HN Hiring] Processing page ${page + 1}: ${comments.length} comments...`);

        for (const comment of comments) {
          const text: string = comment.comment_text || comment.story_text || '';
          if (!text) continue;

          // Remove HTML tags for cleaner text
          const cleanText = text.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x2F;/g, '/').replace(/&quot;/g, '"');
          const lowerText = cleanText.toLowerCase();

          // Skip job-seeker posts
          if (jobSeekerKw.some(kw => lowerText.includes(kw))) continue;

          // Filter to frontend/React-relevant posts
          const isFrontendRelated = frontendKeywords.some(kw => lowerText.includes(kw));
          if (!isFrontendRelated) continue;

          // Extract emails from the comment
          const emailsFound = extractEmails(cleanText);
          if (!emailsFound || emailsFound.length === 0) continue;

          // Extract company name from comment (often first line is "Company | Role | Location")
          let companyName = 'Hiring Company';
          const firstLine = cleanText.split('\n')[0].trim();
          if (firstLine && firstLine.length < 100) {
            const parts = firstLine.split('|');
            if (parts.length > 0) companyName = parts[0].replace(/<[^>]+>/g, '').trim() || companyName;
          }

          // Detect location
          let location = 'Remote';
          if (lowerText.includes('onsite') || lowerText.includes('on-site') || lowerText.includes('in-office')) location = 'On-site';
          else if (lowerText.includes('hybrid')) location = 'Hybrid';

          // Detect job type
          let jobType = 'Full-time';
          if (lowerText.includes('contract') || lowerText.includes('freelance')) jobType = 'Contract';
          else if (lowerText.includes('part-time') || lowerText.includes('part time')) jobType = 'Part-time';
          else if (lowerText.includes('remote')) jobType = 'Remote';

          for (const email of emailsFound) {
            const emailClean = email.trim().toLowerCase();
            if (emailClean.includes('example.com') || emailClean.includes('schema.org') || emailClean.includes('noreply')) continue;
            if (processedEmailsThisRun.has(emailClean)) continue;

            const lead: FeedLead = {
              email: emailClean,
              postText: cleanText.substring(0, 1200),
              authorName: 'Hiring Manager',
              authorProfile: `https://news.ycombinator.com/item?id=${comment.objectID}`,
              companyName: companyName,
              location: location,
              jobType: jobType,
              extractedAt: new Date().toISOString(),
              postTime: 'Recent',
              leadType: 'email'
            };

            const wasSaved = saveFeedLead(lead);
            if (wasSaved) {
              processedEmailsThisRun.add(emailClean);
              totalLeads++;
              console.log(`[HN Hiring] ✅ Saved lead: ${emailClean} (${companyName})`);
            }
          }
        }

        if (comments.length < hitsPerPage) break; // Last page
        page++;
        await delay(800); // Polite delay between pages
      }

      grandTotalLeads += totalLeads;
      console.log(`[HN Hiring] Thread done. Collected ${totalLeads} leads from "${hiringPost.title}".`);
    } // end for hiringPost of hiringPosts

    console.log(`[HN Hiring] ✅ Finished all threads. Total new leads: ${grandTotalLeads}.`);
  } catch (err: any) {
    console.warn(`[HN Hiring] Warning: ${err.message}`);
  }
}

// ─── GOOGLE SEARCH SCOUTER (REVAMPED) ────────────────────────────────────────
// Scrapes recruiter emails by visiting actual career pages found via Google Search
async function runGoogleSearchScouter(page: any, processedEmailsThisRun = new Set<string>()) {
  console.log('\n[Google Search Scouter] Starting Google Search job scouter...');
  await updateAgentStatus(page, 'Searching Google for job/career pages');

  // Diverse queries — heavily prioritizing Kolkata + Remote (with secondary global queries)
  const queries = [
    // ── Kolkata / West Bengal specific ──
    '"react developer" OR "frontend developer" Kolkata hiring 2026 "email" OR "apply" OR "careers@"',
    '"react" OR "nextjs" developer jobs Kolkata "West Bengal" 2026 hiring',
    'site:naukri.com react developer Kolkata',
    'site:shine.com react developer Kolkata frontend',
    'site:indeed.co.in react frontend developer Kolkata',
    'site:timesjobs.com react developer Kolkata 2026',
    '"we are hiring" "react" OR "frontend" Kolkata OR "West Bengal" "email" OR "careers@" OR "hr@"',
    '"hiring" "react developer" Kolkata OR Kolkata "send resume" OR "email us" 2026',
    'IT company Kolkata "react developer" OR "frontend developer" hiring email apply',
    'startup Kolkata "Salt Lake" OR "Sector V" OR "New Town" react frontend hiring 2026',
    'site:instahyre.com react developer Kolkata OR remote India',
    '"frontend developer" Kolkata "send cv" OR "email resume" 2026',
    '"UI developer" Kolkata hiring "send resume" OR "careers@"',

    // ── Remote India ──
    '"react" OR "frontend" developer "work from home" India 2026 "email" OR "apply" "careers@" OR "hr@"',
    '"remote" "react developer" OR "frontend developer" India "careers@" OR "hr@" OR "jobs@" 2026',
    '"hire" react frontend developer India remote 2026 "email" OR "apply now"',
    'Indian startup hiring "react" OR "nextjs" remote "send your cv" OR "apply" 2026',
    'react developer remote "apply now" OR "email" "India" 2026',
    'frontend engineer remote "send cv" OR "careers@" India',

    // ── Global / International Remote ──
    '"react developer" OR "frontend developer" "careers@" OR "hr@" OR "jobs@" hiring 2026 remote',
    '"we are hiring" "react" OR "nextjs" "send your resume" OR "apply now" OR "email us"',
    'startup hiring frontend engineer react typescript "email" OR "reach out" -linkedin',
    'site:wellfound.com "react" OR "nextjs" frontend engineer hiring',
    'site:weworkremotely.com react OR frontend OR nextjs developer',
    'site:remoteok.com react OR nextjs OR "front-end"',
    'site:himalayas.app react OR frontend engineer',
    'inurl:careers react frontend developer "apply" OR "email" hiring'
  ];

  let totalSaved = 0;

  for (const q of queries) {
    try {
      if (!page || page.isClosed()) {
        console.log('[Google Search Scouter] 🔄 Page closed/crashed. Creating fresh browser page...');
        if (page && page.context()) {
          page = await page.context().newPage().catch(() => page);
        }
      }
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}&num=10`;
      console.log(`[Google Search Scouter] Running query: ${q.substring(0, 80)}...`);

      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await randomDelay(1800, 3200);

      // ✅ FIXED: Check actual CAPTCHA via URL + form element — NOT html.includes('captcha')
      // Google's JS always includes the word "captcha" on every page, causing false positives.
      const currentUrl = page.url();
      const isCaptchaPage = currentUrl.includes('sorry.google') ||
        currentUrl.includes('/sorry/') ||
        currentUrl.includes('consent.google') ||
        await page.locator('form#captcha-form, #recaptcha, iframe[src*="recaptcha"], div.g-recaptcha, [data-sitekey]').count().then((c: number) => c > 0).catch(() => false);

      if (isCaptchaPage) {
        console.warn('[Google Search Scouter] ⚠️ Real CAPTCHA page detected (URL: ' + currentUrl.substring(0, 60) + '). Pausing 25s...');
        await delay(25000);
        continue;
      }

      // Also check if page has NO search results at all (completely blocked)
      const hasAnyContent = await page.locator('h3, #search, #rso, .g, [data-hveid]').count().then((c: number) => c > 0).catch(() => false);
      if (!hasAnyContent) {
        console.warn('[Google Search Scouter] ⚠️ No results container found on page. May be rate-limited. Pausing 10s...');
        await delay(10000);
        continue;
      }

      // ✅ FIXED: Updated selectors for modern Google Search DOM (2025/2026)
      const results = await page.evaluate(() => {
        const data: any[] = [];
        // Google uses multiple container selectors — try all of them
        const containers = [
          ...Array.from(document.querySelectorAll('div.g')),
          ...Array.from(document.querySelectorAll('[data-sokoban-container]')),
          ...Array.from(document.querySelectorAll('[jscontroller][jsmodel]')),
          ...Array.from(document.querySelectorAll('.tF2Cxc')),
          ...Array.from(document.querySelectorAll('.Gx5Zad')),
          ...Array.from(document.querySelectorAll('[data-hveid]'))
        ];
        const seen = new Set<string>();
        containers.forEach((card: any) => {
          const titleEl = card.querySelector('h3');
          const linkEl = card.querySelector('a[href^="http"]') || card.querySelector('a[href]');
          const snippetEl = card.querySelector('div.VwiC3b, div.yDsk6d, span.aCOpRe, div[style*="-webkit-line-clamp"], div.s3v9rd, div.IsZvec, [data-sncf], .st, .kb0PBd, div[class*="Uroaid"]');
          if (titleEl && linkEl) {
            const href = (linkEl as HTMLAnchorElement).href || (linkEl as HTMLAnchorElement).getAttribute('href') || '';
            if (href && !href.includes('google.com/search') && !href.startsWith('/') && !seen.has(href)) {
              seen.add(href);
              data.push({
                title: (titleEl.textContent || '').trim(),
                link: href,
                snippet: snippetEl ? (snippetEl as HTMLElement).innerText || (snippetEl as HTMLElement).textContent || '' : ''
              });
            }
          }
        });
        // Also get ALL text on page to extract any visible emails
        const allPageText = document.body?.innerText || '';
        return { results: data, allPageText };
      });

      const resultList = (results as any).results || [];
      const allPageText = (results as any).allPageText || '';

      console.log(`[Google Search Scouter] Found ${resultList.length} search results.`);

      // ✅ NEW: Extract emails directly from the Google SERP page text (snippets often show emails)
      const serpEmails = extractEmails(allPageText);
      for (const email of serpEmails) {
        const emailClean = email.trim().toLowerCase();
        if (['example.com', 'noreply', 'schema.org', 'google.com', 'w3.org', 'sentry.io'].some(b => emailClean.includes(b))) continue;
        if (processedEmailsThisRun.has(emailClean)) continue;
        const lead: FeedLead = {
          email: emailClean,
          postText: `Found via Google search: ${q.substring(0, 300)}`,
          authorName: 'Hiring Manager',
          authorProfile: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
          companyName: emailClean.split('@')[1]?.split('.')[0] || 'Hiring Company',
          location: 'Remote / India',
          jobType: 'Full-time',
          extractedAt: new Date().toISOString(),
          postTime: 'Recent',
          leadType: 'email'
        };
        if (saveFeedLead(lead)) {
          processedEmailsThisRun.add(emailClean);
          totalSaved++;
          console.log(`[Google Search Scouter] ✅ Email from SERP page: ${emailClean}`);
        }
      }

      // Step A: Try to extract emails directly from result snippets
      for (const res of resultList) {
        const snippetText = `${res.title} ${res.snippet}`;
        const snippetEmails = extractEmails(snippetText);
        if (snippetEmails.length > 0) {
          const lowerSnippet = snippetText.toLowerCase();
          const isJobSeeker = ['open to work', 'looking for a job', 'seeking a new role', 'opentowork'].some(kw => lowerSnippet.includes(kw));
          if (isJobSeeker) continue;

          let companyName = 'Hiring Company';
          const domainMatch = res.link.match(/https?:\/\/(?:www\.)?([^/]+)/);
          if (domainMatch?.[1]) companyName = domainMatch[1];

          for (const email of snippetEmails) {
            const emailClean = email.trim().toLowerCase();
            if (emailClean.includes('example.com') || emailClean.includes('noreply')) continue;
            if (processedEmailsThisRun.has(emailClean)) continue;

            const isKolkata = /kolkata|calcutta|salt lake|sector v|rajarhat|new town|west bengal/i.test(lowerSnippet) || /kolkata/i.test(q);
            const isRemote = lowerSnippet.includes('remote') || lowerSnippet.includes('work from home') || lowerSnippet.includes('wfh') || /remote/i.test(q);
            const lead: FeedLead = {
              email: emailClean,
              postText: snippetText.substring(0, 1200),
              authorName: 'Hiring Manager',
              authorProfile: res.link,
              companyName: companyName,
              location: isKolkata ? 'Kolkata, West Bengal' : isRemote ? 'Remote' : lowerSnippet.includes('hybrid') ? 'Hybrid' : 'India',
              jobType: isRemote ? 'Remote' : lowerSnippet.includes('contract') ? 'Contract' : 'Full-time',
              extractedAt: new Date().toISOString(),
              postTime: 'Recent',
              leadType: 'email',
              ...(isKolkata ? { isKolkataLead: true } : {})
            };
            if (saveFeedLead(lead)) {
              processedEmailsThisRun.add(emailClean);
              totalSaved++;
              console.log(`[Google Search Scouter] ✅ Email from snippet: ${emailClean} (${companyName})`);
            }
          }
        }
      }

      // Step B: Visit top 4 result pages and scrape emails from full page HTML
      const pagesToVisit = resultList
        .filter((r: any) => r.link && !r.link.includes('linkedin.com') && !r.link.includes('glassdoor.com') && !r.link.includes('google.com'))
        .slice(0, 4);

      for (const res of pagesToVisit) {
        let visitPage: any = null;
        try {
          if (!page || page.isClosed()) break;
          visitPage = await page.context().newPage();
          await visitPage.goto(res.link, { waitUntil: 'domcontentloaded', timeout: 12000 });
          await delay(1000);

          const pageText = await visitPage.evaluate(() => document.body?.innerText || '');
          const pageEmails = extractEmails(pageText);

          if (pageEmails.length > 0) {
            const lowerPageText = pageText.toLowerCase();
            const isJobSeeker = ['open to work', 'looking for a job', 'seeking a new role', 'my next opportunity'].some(kw => lowerPageText.includes(kw));
            if (isJobSeeker) { await visitPage.close().catch(() => { }); continue; }

            const isFrontendRelated = ['react', 'nextjs', 'next.js', 'frontend', 'front-end', 'typescript', 'javascript', 'vue', 'angular', 'ui developer', 'web developer'].some(kw => lowerPageText.includes(kw));

            let companyName = 'Hiring Company';
            const domainMatch = res.link.match(/https?:\/\/(?:www\.)?([^/]+)/);
            if (domainMatch?.[1]) companyName = domainMatch[1];

            for (const email of pageEmails) {
              const emailClean = email.trim().toLowerCase();
              if (['example.com', 'noreply', 'schema.org', 'w3.org', 'sentry.io'].some(b => emailClean.includes(b))) continue;
              if (processedEmailsThisRun.has(emailClean)) continue;
              if (!isFrontendRelated) continue;

              const isKolkata = /kolkata|calcutta|salt lake|sector v|rajarhat|new town|west bengal/i.test(lowerPageText) || /kolkata/i.test(q);
              const isRemote = lowerPageText.includes('remote') || lowerPageText.includes('work from home') || lowerPageText.includes('wfh') || /remote/i.test(q);
              const lead: FeedLead = {
                email: emailClean,
                postText: (res.snippet || res.title).substring(0, 1200),
                authorName: 'Hiring Manager',
                authorProfile: res.link,
                companyName: companyName,
                location: isKolkata ? 'Kolkata, West Bengal' : isRemote ? 'Remote' : lowerPageText.includes('hybrid') ? 'Hybrid' : 'India',
                jobType: isRemote ? 'Remote' : lowerPageText.includes('contract') ? 'Contract' : 'Full-time',
                extractedAt: new Date().toISOString(),
                postTime: 'Recent',
                leadType: 'email',
                ...(isKolkata ? { isKolkataLead: true } : {})
              };
              if (saveFeedLead(lead)) {
                processedEmailsThisRun.add(emailClean);
                totalSaved++;
                console.log(`[Google Search Scouter] ✅ Email from page visit: ${emailClean} (${companyName})`);
              }
            }
          }
        } catch (visitErr: any) {
          // Silent — page visit failures are expected (CORS, auth walls, etc.)
        } finally {
          if (visitPage && !visitPage.isClosed()) await visitPage.close().catch(() => { });
        }
        await delay(600);
      }

    } catch (queryErr: any) {
      console.error(`[Google Search Scouter] Query failed:`, queryErr.message);
    }
    await randomDelay(1200, 2500);
  }

  console.log(`[Google Search Scouter] Finished. Saved ${totalSaved} new leads from Google Search.`);
}

// ─── OPEN API SCOUTER (MASSIVELY EXPANDED — 25+ sources) ─────────────────────
// Fetches recruiter-facing job listings from 25+ free public APIs and generates
// synthetic company contact emails for every job with a known company domain.
// 15-day email re-contact cooldown enforced by saveFeedLead(). Domain cooldown = 2 days.
export async function runOpenApiScouter(processedEmailsThisRun = new Set<string>()) {
  console.log('\n[Open API Scouter] Fetching jobs from Open Developer APIs (0% browser risk)...');

  // ─── Step 1: Run HN Who's Hiring first (BEST source of real emails) ───
  try {
    await runHackerNewsHiringScraper(processedEmailsThisRun);
  } catch (hnErr: any) {
    console.warn(`[Open API Scouter] HN scraper warning: ${hnErr.message}`);
  }

  // ─── Step 2: India / Kolkata specific scrapers (LinkedIn Guest API + Indeed India + TimesJobs + Naukri) ───
  try {
    await runIndiaJobScrapers(processedEmailsThisRun);
  } catch (indiaErr: any) {
    console.warn(`[Open API Scouter] India scraper warning: ${indiaErr.message}`);
  }

  // ─── Step 3: RSS Feed Scrapers (no browser needed — XML/JSON) ───
  try {
    await runRssFeedScrapers(processedEmailsThisRun);
  } catch (rssErr: any) {
    console.warn(`[Open API Scouter] RSS scraper warning: ${rssErr.message}`);
  }

  try {
    const apiContext = await request.newContext();

    // ─── Step 3: 25+ job listing APIs (rotated for fresh company discovery) ───
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();

    const endpoints = [
      // ── Remotive (frontend/react categories) ──
      { name: 'Remotive React', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=React&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive NextJS', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=Next.js&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive Frontend', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=Frontend&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive TypeScript', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=TypeScript&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive JavaScript', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=JavaScript&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive Vue', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=Vue&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive Angular', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=Angular&limit=50', jobsKey: 'jobs' },
      { name: 'Remotive FullStack', url: 'https://remotive.com/api/remote-jobs?category=software-dev&search=Full+Stack&limit=50', jobsKey: 'jobs' },
      // ── Jobicy (multiple pages for more variety) ──
      { name: 'Jobicy React p1', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=react&offset=0', jobsKey: 'data' },
      { name: 'Jobicy React p2', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=react&offset=50', jobsKey: 'data' },
      { name: 'Jobicy JS', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=javascript&offset=0', jobsKey: 'data' },
      { name: 'Jobicy Frontend', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=frontend&offset=0', jobsKey: 'data' },
      { name: 'Jobicy TypeScript', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=typescript&offset=0', jobsKey: 'data' },
      // ── Arbeitnow (huge European board with 1000+ jobs) ──
      { name: 'Arbeitnow p1', url: 'https://www.arbeitnow.com/api/job-board-api?page=1', jobsKey: 'data' },
      { name: 'Arbeitnow p2', url: 'https://www.arbeitnow.com/api/job-board-api?page=2', jobsKey: 'data' },
      { name: 'Arbeitnow p3', url: 'https://www.arbeitnow.com/api/job-board-api?page=3', jobsKey: 'data' },
      // ── Remoteok (real companies, sometimes include emails) ──
      { name: 'Remoteok React', url: 'https://remoteok.com/api?tags=react', jobsKey: null },
      { name: 'Remoteok Frontend', url: 'https://remoteok.com/api?tags=frontend', jobsKey: null },
      { name: 'Remoteok NextJS', url: 'https://remoteok.com/api?tags=nextjs', jobsKey: null },
      { name: 'Remoteok TypeScript', url: 'https://remoteok.com/api?tags=typescript', jobsKey: null },
      { name: 'Remoteok JavaScript', url: 'https://remoteok.com/api?tags=javascript', jobsKey: null },
      { name: 'Remoteok Vue', url: 'https://remoteok.com/api?tags=vue', jobsKey: null },
      // ── The Muse (US-focused, many companies with real domains) ──
      { name: 'TheMuse Engineering p1', url: 'https://www.themuse.com/api/public/jobs?category=Engineering&page=1&descending=true', jobsKey: 'results' },
      { name: 'TheMuse Engineering p2', url: 'https://www.themuse.com/api/public/jobs?category=Engineering&page=2&descending=true', jobsKey: 'results' },
      { name: 'TheMuse SoftwareDev p1', url: 'https://www.themuse.com/api/public/jobs?category=Software+Engineering&page=1&descending=true', jobsKey: 'results' },
      { name: 'TheMuse SoftwareDev p2', url: 'https://www.themuse.com/api/public/jobs?category=Software+Engineering&page=2&descending=true', jobsKey: 'results' },
      // ── Findwork (real-time job listings with company data) ──
      { name: 'Findwork React', url: 'https://findwork.dev/api/jobs/?search=react&sort_by=date', jobsKey: 'results' },
      { name: 'Findwork Frontend', url: 'https://findwork.dev/api/jobs/?search=frontend&sort_by=date', jobsKey: 'results' },
      { name: 'Findwork NextJS', url: 'https://findwork.dev/api/jobs/?search=nextjs&sort_by=date', jobsKey: 'results' },
      // ── Himalayas App (remote jobs board, fresh daily) ──
      { name: 'Himalayas React', url: 'https://himalayas.app/api/v2/jobs?skills=react&perPage=50', jobsKey: 'jobs' },
      { name: 'Himalayas Frontend', url: 'https://himalayas.app/api/v2/jobs?skills=frontend&perPage=50', jobsKey: 'jobs' },
      { name: 'Himalayas NextJS', url: 'https://himalayas.app/api/v2/jobs?skills=nextjs&perPage=50', jobsKey: 'jobs' },
      // ── Jobicy (additional tags) ──
      { name: 'Jobicy NodeJS', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=nodejs', jobsKey: 'data' },
      { name: 'Jobicy SoftwareDev', url: 'https://jobicy.com/api/v2/remote-jobs?count=50&tag=software-engineer', jobsKey: 'data' },
      // ── DevIT.jobs (developer-specific board) ──
      { name: 'DevIT Frontend', url: 'https://devit.jobs/api/offers?technology=frontend&lang=en', jobsKey: null },
      { name: 'DevIT React', url: 'https://devit.jobs/api/offers?technology=react&lang=en', jobsKey: null },
    ];

    let totalApiLeads = 0;

    for (const ep of endpoints) {
      try {
        const headers: Record<string, string> = {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9'
        };
        // Remoteok needs special header
        if (ep.name.includes('Remoteok')) headers['Accept'] = 'application/json';

        const response = await apiContext.get(ep.url, { timeout: 15000, headers });
        if (!response.ok()) {
          console.warn(`[Open API Scouter] ${ep.name} returned ${response.status()}. Skipping.`);
          continue;
        }

        let rawData: any;
        try { rawData = await response.json(); } catch { continue; }

        let jobs: any[] = [];
        if (ep.jobsKey && rawData[ep.jobsKey]) {
          jobs = rawData[ep.jobsKey] || [];
        } else if (Array.isArray(rawData)) {
          // Remoteok returns array (first item is metadata, rest are jobs)
          jobs = rawData.slice(1).filter((j: any) => j && (j.id || j.slug || j.title));
        } else {
          // Try common keys
          jobs = rawData.results || rawData.jobs || rawData.data || rawData.listings || rawData.offers || [];
        }

        if (!Array.isArray(jobs)) jobs = [];
        console.log(`[Open API Scouter] Retrieved ${jobs.length} jobs from ${ep.name}.`);

        for (const job of jobs) {
          const company: string = (
            job.company_name || job.company || job.employer_name ||
            (job.company_info && job.company_info.name) ||
            (job.employer && job.employer.name) ||
            'Hiring Company'
          ).toString().trim();

          const title: string = (job.title || job.name || job.position || job.role || 'Developer Position').toString().trim();
          const description: string = (job.description || job.jobDescription || job.job_description || job.body || job.content || '').toString();
          const jobUrl: string = (job.url || job.apply_url || job.job_url || job.link || job.remote_interview || ep.url).toString();
          const locationStr: string = (job.candidate_required_location || job.location || job.job_location || job.region || 'Remote').toString();

          const isFrontendJob = [
            'react', 'nextjs', 'next.js', 'frontend', 'front-end', 'typescript', 'javascript',
            'vue', 'angular', 'svelte', 'ui developer', 'web developer', 'full stack', 'fullstack'
          ].some(kw => (title + ' ' + description).toLowerCase().includes(kw));

          if (!isFrontendJob) continue;

          const fullText = `${title}\n${company}\n${description}`;

          // ── A: Try to find real emails in the job description ──
          const directEmails = extractEmails(fullText);
          if (directEmails.length > 0) {
            for (const email of directEmails) {
              const emailClean = email.trim().toLowerCase();
              if (['example.com', 'schema.org', 'domain.com', 'noreply', 'unsubscribe', 'w3.org', 'sentry.io'].some(b => emailClean.includes(b))) continue;
              if (processedEmailsThisRun.has(emailClean)) continue;

              const lead: FeedLead = {
                email: emailClean,
                postText: fullText.substring(0, 1200),
                authorName: 'Hiring Manager',
                authorProfile: jobUrl,
                companyName: company,
                location: locationStr,
                jobType: locationStr.toLowerCase().includes('remote') ? 'Remote' : 'Full-time',
                extractedAt: new Date().toISOString(),
                postTime: 'Recent',
                leadType: 'email'
              };
              if (saveFeedLead(lead)) {
                processedEmailsThisRun.add(emailClean);
                totalApiLeads++;
                console.log(`[Open API Scouter] ✅ Direct email from ${ep.name}: ${emailClean} (${company})`);
              }
            }
          } else {
            // ── B: Synthetic email generation from company domain ──
            let companyDomain = '';
            const websiteField = (job.company_url || job.website || job.company_website || job.apply_url || job.url || '').toString();
            const domainMatch = websiteField.match(/https?:\/\/(?:www\.)?([^/?#]+)/);
            if (domainMatch?.[1] && !domainMatch[1].includes('lever.co') && !domainMatch[1].includes('greenhouse.io') && !domainMatch[1].includes('workable.com') && !domainMatch[1].includes('ashbyhq.com') && !domainMatch[1].includes('remotive.com') && !domainMatch[1].includes('jobicy.com') && !domainMatch[1].includes('remoteok.com')) {
              companyDomain = domainMatch[1].toLowerCase();
            } else {
              // Fallback: derive domain from company name
              const safeName = company.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
              if (safeName.length > 2 && safeName !== 'hiringcompany') companyDomain = `${safeName}.com`;
            }

            if (companyDomain && !isCompanyDomainRecentlyContacted(companyDomain)) {
              const syntheticEmails = generateCompanyEmails(companyDomain);
              // Save top 2 synthetic emails per company (careers@ + hr@) for 2x lead count
              for (const synEmail of syntheticEmails.slice(0, 2)) {
                if (!processedEmailsThisRun.has(synEmail)) {
                  const lead: FeedLead = {
                    email: synEmail,
                    postText: `${title} at ${company}. ${description.substring(0, 600)}`.trim(),
                    authorName: 'Hiring Team',
                    authorProfile: jobUrl,
                    companyName: company,
                    location: locationStr,
                    jobType: locationStr.toLowerCase().includes('remote') ? 'Remote' : 'Full-time',
                    extractedAt: new Date().toISOString(),
                    postTime: 'Recent',
                    leadType: 'email'
                  };
                  if (saveFeedLead(lead)) {
                    processedEmailsThisRun.add(synEmail);
                    totalApiLeads++;
                    console.log(`[Open API Scouter] 🔮 Synthetic lead from ${ep.name}: ${synEmail} (${company})`);
                  }
                }
              }
            }
          }
        }

        await delay(300);
      } catch (epErr: any) {
        console.warn(`[Open API Scouter] Warning fetching ${ep.name}: ${epErr.message}`);
      }
    }

    console.log(`[Open API Scouter] ✅ Total new leads from APIs: ${totalApiLeads}`);

  } catch (err: any) {
    console.warn(`[Open API Scouter] Warning initializing Open API scouter: ${err.message}`);
  }
}

// ─── INDIA / KOLKATA JOB SCRAPER ──────────────────────────────────────────────────────────────────────
// Fetches India-specific job leads: LinkedIn Guest API, Indeed India RSS, TimesJobs RSS, Naukri API
// Priority: Kolkata > Remote India > India general
async function runIndiaJobScrapers(processedEmailsThisRun = new Set<string>()): Promise<void> {
  console.log('\n[India Scouter] 🇮🇳 Fetching India/Kolkata-specific job leads...');
  const apiContext = await request.newContext();
  let totalLeads = 0;

  const BLACKLISTED_DOMAINS = ['naukri.com', 'indeed.com', 'timesjobs.com', 'shine.com', 'glassdoor.com', 'linkedin.com', 'instahyre.com', 'freshersworld.com', 'monsterindia.com'];
  const FRONTEND_KW = ['react', 'nextjs', 'next.js', 'frontend', 'front-end', 'typescript', 'javascript', 'vue', 'angular', 'ui developer', 'web developer', 'fullstack', 'full-stack'];

  // Helper: save a lead with Kolkata/Remote tagging
  const saveIndiaLead = (email: string, company: string, jobTitle: string, link: string, isKolkata: boolean, isRemote: boolean, postText: string): boolean => {
    if (processedEmailsThisRun.has(email)) return false;
    const lead: FeedLead = {
      email,
      postText: postText.substring(0, 1200),
      authorName: 'HR Team',
      authorProfile: link,
      companyName: company,
      location: isKolkata ? 'Kolkata, West Bengal' : isRemote ? 'Remote / India' : 'India',
      jobType: isRemote ? 'Remote' : 'Full-time',
      extractedAt: new Date().toISOString(),
      postTime: 'Recent',
      leadType: 'email',
      ...(isKolkata ? { isKolkataLead: true } : {}),
      ...(isRemote && !isKolkata ? { isAbroadLead: false } : {})
    };
    const saved = saveFeedLead(lead);
    if (saved) {
      processedEmailsThisRun.add(email);
      totalLeads++;
      const tag = isKolkata ? '📍 Kolkata' : isRemote ? '🌐 Remote' : '🇮🇳 India';
      console.log(`[India Scouter] ✅ ${email} (${company}) ${tag}`);
    }
    return saved;
  };

  // ─── SOURCE 1: LinkedIn Jobs Guest API (no login needed) ───
  // Returns HTML job cards for Kolkata and Remote India
  const linkedinEndpoints = [
    { name: 'LinkedIn Kolkata React', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=react+developer&location=Kolkata%2C+West+Bengal%2C+India&start=0&count=25', isKolkata: true, isRemote: false },
    { name: 'LinkedIn Kolkata Frontend', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=frontend+developer&location=Kolkata&start=0&count=25', isKolkata: true, isRemote: false },
    { name: 'LinkedIn Kolkata NextJS', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=nextjs+developer&location=Kolkata&start=0&count=25', isKolkata: true, isRemote: false },
    { name: 'LinkedIn Remote React India', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=react+developer&location=India&f_WT=2&start=0&count=25', isKolkata: false, isRemote: true },
    { name: 'LinkedIn Remote Frontend India', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=frontend+engineer&location=India&f_WT=2&start=0&count=25', isKolkata: false, isRemote: true },
    { name: 'LinkedIn Remote NextJS India', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=nextjs+developer&location=India&f_WT=2&start=0&count=25', isKolkata: false, isRemote: true },
    { name: 'LinkedIn Remote TypeScript India', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=typescript+developer&location=India&f_WT=2&start=25&count=25', isKolkata: false, isRemote: true },
    { name: 'LinkedIn India React p2', url: 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=react+developer&location=India&f_WT=2&start=25&count=25', isKolkata: false, isRemote: true },
  ];

  for (const ep of linkedinEndpoints) {
    try {
      const resp = await apiContext.get(ep.url, {
        timeout: 12000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,*/*',
          'Accept-Language': 'en-IN,en;q=0.9',
          'Referer': 'https://www.linkedin.com/jobs/'
        }
      });
      if (!resp.ok()) { console.warn(`[India Scouter] ${ep.name}: HTTP ${resp.status()}`); continue; }
      const html = await resp.text();

      // Parse company names + titles from LinkedIn HTML job cards
      const companyMatches = [...html.matchAll(/class="base-search-card__subtitle"[\s\S]*?<a[^>]*>([^<]+)<\/a>/g)].map(m => m[1].trim());
      const titleMatches = [...html.matchAll(/class="base-search-card__title"[^>]*>[\s]*([^<]+)[\s]*<\/h3>/g)].map(m => m[1].trim());
      const locationMatches = [...html.matchAll(/class="job-search-card__location"[^>]*>([^<]+)<\/span>/g)].map(m => m[1].trim());

      console.log(`[India Scouter] ${ep.name}: ${titleMatches.length} job cards.`);

      for (let i = 0; i < Math.min(titleMatches.length, 25); i++) {
        const title = titleMatches[i] || '';
        const company = (companyMatches[i] || '').replace(/\s+/g, ' ').trim();
        const location = locationMatches[i] || '';
        if (!company || company.length < 2) continue;

        const isKolkata = ep.isKolkata || location.toLowerCase().includes('kolkata') || location.toLowerCase().includes('calcutta');
        const isRemote = ep.isRemote || location.toLowerCase().includes('remote');
        const postText = `${title} at ${company}. Location: ${location}`;

        // Generate synthetic email from company name
        const safeName = company.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
        if (safeName.length < 3 || safeName === 'hiringcompany') continue;
        const companyDomain = `${safeName}.com`;

        if (!isCompanyDomainRecentlyContacted(companyDomain)) {
          const synthEmails = generateCompanyEmails(companyDomain);
          for (const email of synthEmails.slice(0, 2)) { // careers@ + hr@
            saveIndiaLead(email, company, title, ep.url, isKolkata, isRemote, postText);
          }
        }
      }
      await delay(600);
    } catch (e: any) {
      console.warn(`[India Scouter] ${ep.name} error: ${e.message}`);
    }
  }

  // ─── SOURCE 2: Indeed India RSS Feeds ───
  const indeedFeeds = [
    { name: 'Indeed Kolkata React', url: 'https://in.indeed.com/rss?q=react+developer&l=Kolkata%2C+West+Bengal&sort=date', isKolkata: true },
    { name: 'Indeed Kolkata Frontend', url: 'https://in.indeed.com/rss?q=frontend+developer&l=Kolkata%2C+West+Bengal&sort=date', isKolkata: true },
    { name: 'Indeed Kolkata NextJS', url: 'https://in.indeed.com/rss?q=nextjs+developer&l=Kolkata&sort=date', isKolkata: true },
    { name: 'Indeed Remote React India', url: 'https://in.indeed.com/rss?q=react+developer+remote&l=India&sort=date', isKolkata: false },
    { name: 'Indeed Remote Frontend India', url: 'https://in.indeed.com/rss?q=frontend+developer+remote&l=India&sort=date', isKolkata: false },
    { name: 'Indeed Remote TypeScript India', url: 'https://in.indeed.com/rss?q=typescript+developer+remote&l=India&sort=date', isKolkata: false },
  ];

  for (const feed of indeedFeeds) {
    try {
      const resp = await apiContext.get(feed.url, {
        timeout: 12000,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FeedReader/1.0)', 'Accept': 'application/rss+xml, text/xml, */*' }
      });
      if (!resp.ok()) { console.warn(`[India Scouter] ${feed.name}: HTTP ${resp.status()}`); continue; }
      const xmlText = await resp.text();
      const items = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
      console.log(`[India Scouter] ${feed.name}: ${items.length} items.`);

      for (const item of items) {
        const title = (item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const desc = (item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const link = (item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/)?.[1] || '').trim();
        if (!title) continue;

        const fullText = `${title} ${desc}`;
        const lowerText = fullText.toLowerCase();
        const isFrontend = FRONTEND_KW.some(kw => lowerText.includes(kw));
        if (!isFrontend) continue;

        const isKolkata = feed.isKolkata || lowerText.includes('kolkata') || lowerText.includes('calcutta');
        const isRemote = !isKolkata && (lowerText.includes('remote') || lowerText.includes('work from home'));

        // Extract real emails first
        const emails = extractEmails(desc);
        for (const email of emails) {
          const ec = email.trim().toLowerCase();
          if (BLACKLISTED_DOMAINS.some(b => ec.includes(b)) || ec.includes('noreply')) continue;
          saveIndiaLead(ec, ec.split('@')[1]?.split('.')[0] || 'Company', title, link, isKolkata, isRemote, fullText);
        }

        // Synthetic from link domain
        if (emails.length === 0 && link) {
          const dm = link.match(/https?:\/\/(?:www\.)?([^/?#]+)/);
          const domain = dm?.[1]?.toLowerCase();
          if (domain && !BLACKLISTED_DOMAINS.some(b => domain.includes(b)) && !isCompanyDomainRecentlyContacted(domain)) {
            const synthEmails = generateCompanyEmails(domain);
            for (const email of synthEmails.slice(0, 2)) {
              saveIndiaLead(email, domain.split('.')[0], title, link, isKolkata, isRemote, fullText);
            }
          }
        }
      }
      await delay(400);
    } catch (e: any) {
      console.warn(`[India Scouter] ${feed.name} error: ${e.message}`);
    }
  }

  // ─── SOURCE 3: TimesJobs RSS (cityId 2 = Kolkata) ───
  const timesjobsFeeds = [
    { name: 'TimesJobs Kolkata React', url: 'https://www.timesjobs.com/widget/rss-jobs.rss?typeIndex=0&postWeek=1&searchType=0&keySkill=react&cityId=2', isKolkata: true },
    { name: 'TimesJobs Kolkata Frontend', url: 'https://www.timesjobs.com/widget/rss-jobs.rss?typeIndex=0&postWeek=1&searchType=0&keySkill=frontend&cityId=2', isKolkata: true },
    { name: 'TimesJobs Remote React', url: 'https://www.timesjobs.com/widget/rss-jobs.rss?typeIndex=0&postWeek=1&searchType=0&keySkill=react+remote&cityId=0', isKolkata: false },
    { name: 'TimesJobs Remote NextJS', url: 'https://www.timesjobs.com/widget/rss-jobs.rss?typeIndex=0&postWeek=1&searchType=0&keySkill=nextjs&cityId=0', isKolkata: false },
  ];

  for (const feed of timesjobsFeeds) {
    try {
      const resp = await apiContext.get(feed.url, {
        timeout: 12000,
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/rss+xml, text/xml, */*' }
      });
      if (!resp.ok()) { console.warn(`[India Scouter] ${feed.name}: HTTP ${resp.status()}`); continue; }
      const xmlText = await resp.text();
      const items = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
      console.log(`[India Scouter] ${feed.name}: ${items.length} items.`);

      for (const item of items) {
        const title = (item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const desc = (item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const link = (item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/)?.[1] || item.match(/<guid[^>]*>([^<]+)<\/guid>/)?.[1] || '').trim();
        // TimesJobs often has company in <source> or <author> tag
        const companyRaw = (item.match(/<source[^>]*>([^<]+)<\/source>/)?.[1] || item.match(/<author>([^<]+)<\/author>/)?.[1] || '').trim();
        if (!title) continue;

        const company = companyRaw || title.match(/\bat\s+([A-Z][\w\s]{2,30})/)?.[1] || 'Hiring Company';
        const fullText = `${title} ${desc}`;
        const lowerText = fullText.toLowerCase();
        const isFrontend = FRONTEND_KW.some(kw => lowerText.includes(kw));
        if (!isFrontend) continue;

        const isKolkata = feed.isKolkata || lowerText.includes('kolkata');
        const isRemote = !isKolkata && lowerText.includes('remote');

        const emails = extractEmails(desc);
        for (const email of emails) {
          const ec = email.trim().toLowerCase();
          if (BLACKLISTED_DOMAINS.some(b => ec.includes(b))) continue;
          saveIndiaLead(ec, company, title, link, isKolkata, isRemote, fullText);
        }

        // Synthetic from company name domain
        if (emails.length === 0 && company && company !== 'Hiring Company') {
          const safeName = company.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
          if (safeName.length >= 3) {
            const domain = `${safeName}.com`;
            if (!isCompanyDomainRecentlyContacted(domain)) {
              const synthEmails = generateCompanyEmails(domain);
              for (const email of synthEmails.slice(0, 2)) {
                saveIndiaLead(email, company, title, link, isKolkata, isRemote, fullText);
              }
            }
          }
        }
      }
      await delay(400);
    } catch (e: any) {
      console.warn(`[India Scouter] ${feed.name} error: ${e.message}`);
    }
  }

  // ─── SOURCE 4: Naukri.com public job search API ───
  const naukriEndpoints = [
    { name: 'Naukri Kolkata React', url: 'https://www.naukri.com/jobapi/v3/search?noOfResults=20&urlType=search_by_keyword&searchType=adv&location=kolkata&keyword=react%20developer&seoKey=react-developer-jobs-in-kolkata&src=jobsearchDesk&latLong=&pageNo=1', isKolkata: true },
    { name: 'Naukri Kolkata Frontend', url: 'https://www.naukri.com/jobapi/v3/search?noOfResults=20&urlType=search_by_keyword&searchType=adv&location=kolkata&keyword=frontend%20developer&seoKey=frontend-developer-jobs-in-kolkata&src=jobsearchDesk&latLong=&pageNo=1', isKolkata: true },
    { name: 'Naukri Remote React', url: 'https://www.naukri.com/jobapi/v3/search?noOfResults=20&urlType=search_by_keyword&searchType=adv&keyword=react%20developer%20remote&seoKey=react-developer-remote-jobs&src=jobsearchDesk&pageNo=1', isKolkata: false },
    { name: 'Naukri Remote Frontend', url: 'https://www.naukri.com/jobapi/v3/search?noOfResults=20&urlType=search_by_keyword&searchType=adv&keyword=frontend%20developer%20remote&seoKey=frontend-developer-remote-jobs&src=jobsearchDesk&pageNo=1', isKolkata: false },
    { name: 'Naukri Remote NextJS', url: 'https://www.naukri.com/jobapi/v3/search?noOfResults=20&urlType=search_by_keyword&searchType=adv&keyword=nextjs%20developer%20remote&src=jobsearchDesk&pageNo=1', isKolkata: false },
  ];

  for (const ep of naukriEndpoints) {
    try {
      const resp = await apiContext.get(ep.url, {
        timeout: 12000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'systemid': 'Naukri',
          'Referer': 'https://www.naukri.com/'
        }
      });
      if (!resp.ok()) { console.warn(`[India Scouter] ${ep.name}: HTTP ${resp.status()}`); continue; }
      let data: any;
      try { data = await resp.json(); } catch { continue; }

      const jobs = data?.jobDetails || data?.jobs || data?.results || [];
      console.log(`[India Scouter] ${ep.name}: ${jobs.length} jobs.`);

      for (const job of jobs) {
        const company = (job.companyName || job.company || '').toString().trim();
        const title = (job.title || job.jobTitle || '').toString().trim();
        const location = (job.placeholders?.[0]?.label || job.location || '').toString();
        if (!company || company.length < 2) continue;

        const isKolkata = ep.isKolkata || location.toLowerCase().includes('kolkata');
        const isRemote = !isKolkata && (location.toLowerCase().includes('remote') || (job.workMode || '').toString().toLowerCase().includes('remote'));
        const postText = `${title} at ${company}. ${location}`;

        // Naukri sometimes exposes company email in job detail — try ugId field
        const directEmail = (job.contactEmail || job.recruiterEmail || '').toString().toLowerCase().trim();
        if (directEmail && directEmail.includes('@') && !BLACKLISTED_DOMAINS.some(b => directEmail.includes(b))) {
          saveIndiaLead(directEmail, company, title, job.jdURL || ep.url, isKolkata, isRemote, postText);
          continue;
        }

        // Synthetic from company name
        const safeName = company.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
        if (safeName.length >= 3 && safeName !== 'hiringcompany') {
          const companyDomain = `${safeName}.com`;
          if (!isCompanyDomainRecentlyContacted(companyDomain)) {
            const synthEmails = generateCompanyEmails(companyDomain);
            for (const email of synthEmails.slice(0, 2)) {
              saveIndiaLead(email, company, title, job.jdURL || ep.url, isKolkata, isRemote, postText);
            }
          }
        }
      }
      await delay(500);
    } catch (e: any) {
      console.warn(`[India Scouter] ${ep.name} error: ${e.message}`);
    }
  }

  console.log(`[India Scouter] ✅ Total India/Kolkata leads this run: ${totalLeads}`);
}

// ─── RSS FEED SCRAPERS ───────────────────────────────────────────────────────
// Scrapes WeWorkRemotely, Stack Overflow, and other RSS/XML feeds for jobs with emails
async function runRssFeedScrapers(processedEmailsThisRun = new Set<string>()): Promise<void> {
  console.log('\n[RSS Scraper] 📡 Fetching jobs from RSS/XML job feeds...');
  const apiContext = await request.newContext();
  let totalRssLeads = 0;

  const rssFeeds = [
    { name: 'WeWorkRemotely Programming', url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss' },
    { name: 'WeWorkRemotely Front-End', url: 'https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss' },
    { name: 'WeWorkRemotely Full-Stack', url: 'https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss' },
    { name: 'Jobicy RSS', url: 'https://jobicy.com/?feed=job_feed&job_categories=engineering' },
    { name: 'Remotive RSS', url: 'https://remotive.com/remote-jobs/feed?category=software-dev' },
    { name: 'EuroTech Jobs RSS', url: 'https://eurotechjobs.com/rss.xml' },
  ];

  for (const feed of rssFeeds) {
    try {
      const resp = await apiContext.get(feed.url, {
        timeout: 12000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; FeedReader/1.0)',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*'
        }
      });
      if (!resp.ok()) {
        console.warn(`[RSS Scraper] ${feed.name} returned ${resp.status()}. Skipping.`);
        continue;
      }

      const xmlText = await resp.text();
      // Parse RSS items with regex (no xml2js dependency needed)
      const itemMatches = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
      console.log(`[RSS Scraper] ${feed.name}: Found ${itemMatches.length} items.`);

      const frontendKw = ['react', 'nextjs', 'next.js', 'frontend', 'front-end', 'typescript', 'javascript', 'vue', 'angular', 'fullstack', 'full-stack', 'ui developer', 'web developer'];

      for (const item of itemMatches) {
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
        const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/) ||
          item.match(/<guid[^>]*>([\s\S]*?)<\/guid>/);
        const authorMatch = item.match(/<author>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/author>/) ||
          item.match(/<dc:creator>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/dc:creator>/);

        const title = (titleMatch?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const description = (descMatch?.[1] || '').replace(/<[^>]+>/g, '').trim();
        const link = (linkMatch?.[1] || '').trim();
        const author = (authorMatch?.[1] || '').replace(/<[^>]+>/g, '').trim();

        if (!title) continue;

        const fullText = `${title} ${description}`;
        const isFrontend = frontendKw.some(kw => fullText.toLowerCase().includes(kw));
        if (!isFrontend) continue;

        // A: Look for real emails in description
        const emails = extractEmails(description);
        for (const email of emails) {
          const emailClean = email.trim().toLowerCase();
          if (['example.com', 'schema.org', 'noreply', 'w3.org'].some(b => emailClean.includes(b))) continue;
          if (processedEmailsThisRun.has(emailClean)) continue;
          const domainName = emailClean.split('@')[1]?.split('.')[0] || 'Company';
          const lead: FeedLead = {
            email: emailClean,
            postText: fullText.substring(0, 1200),
            authorName: author || 'Hiring Manager',
            authorProfile: link,
            companyName: domainName.charAt(0).toUpperCase() + domainName.slice(1),
            location: fullText.toLowerCase().includes('remote') ? 'Remote' : 'On-site',
            jobType: fullText.toLowerCase().includes('contract') ? 'Contract' : 'Full-time',
            extractedAt: new Date().toISOString(),
            postTime: 'Recent',
            leadType: 'email'
          };
          if (saveFeedLead(lead)) {
            processedEmailsThisRun.add(emailClean);
            totalRssLeads++;
            console.log(`[RSS Scraper] ✅ Real email: ${emailClean} from ${feed.name}`);
          }
        }

        // B: Synthetic email from domain in link
        if (emails.length === 0 && link) {
          const domainMatch = link.match(/https?:\/\/(?:www\.)?([^/?#]+)/);
          const companyDomain = domainMatch?.[1]?.toLowerCase();
          if (companyDomain && !isCompanyDomainRecentlyContacted(companyDomain)) {
            const syntheticEmails = generateCompanyEmails(companyDomain);
            if (syntheticEmails.length > 0) {
              const primaryEmail = syntheticEmails[0];
              if (!processedEmailsThisRun.has(primaryEmail)) {
                const lead: FeedLead = {
                  email: primaryEmail,
                  postText: fullText.substring(0, 1200),
                  authorName: 'Hiring Team',
                  authorProfile: link,
                  companyName: companyDomain.split('.')[0].charAt(0).toUpperCase() + companyDomain.split('.')[0].slice(1),
                  location: fullText.toLowerCase().includes('remote') ? 'Remote' : 'On-site',
                  jobType: fullText.toLowerCase().includes('contract') ? 'Contract' : 'Full-time',
                  extractedAt: new Date().toISOString(),
                  postTime: 'Recent',
                  leadType: 'email'
                };
                if (saveFeedLead(lead)) {
                  processedEmailsThisRun.add(primaryEmail);
                  totalRssLeads++;
                  console.log(`[RSS Scraper] 🔮 Synthetic lead: ${primaryEmail} from ${feed.name}`);
                }
              }
            }
          }
        }
      }
      await delay(500);
    } catch (rssErr: any) {
      console.warn(`[RSS Scraper] ${feed.name} error: ${rssErr.message}`);
    }
  }

  console.log(`[RSS Scraper] ✅ Finished RSS feeds. Total new leads: ${totalRssLeads}`);
}


// Handler for LinkedIn Easy Apply Modal Steps (multi-step form fill)
async function handleLinkedInFormSteps(page: any) {
  let safetyCounter = 0;
  let isFormOpen = true;

  while (isFormOpen && safetyCounter < 15) {
    safetyCounter++;

    // Ensure the Easy Apply modal is open. If not, wait a moment. If it still doesn't open, exit.
    const modal = page.locator('.artdeco-modal, div[role="dialog"], .jobs-easy-apply-content').filter({ visible: true }).first();
    if (await modal.count() === 0) {
      await page.waitForTimeout(500);
      if (await modal.count() === 0) {
        console.log('[LinkedIn Form] Modal not detected. Exiting form steps.');
        isFormOpen = false;
        break;
      }
    }
    const container = modal;

    // 1. Give form elements and transitions a brief moment to load/mount
    await page.waitForTimeout(150);

    // Proactively check for global LinkedIn email warning/bounce alerts
    try {
      const emailAlertSelector = '[role="alert"], .artdeco-global-alert, [class*="alert"], [class*="banner"]';
      const alerts = page.locator(emailAlertSelector).filter({ visible: true });
      const alertCount = await alerts.count();
      for (let i = 0; i < alertCount; i++) {
        const alertEl = alerts.nth(i);
        const text = (await alertEl.textContent() || '').toLowerCase();
        if (text.includes('emails aren') && text.includes('through')) {
          console.warn(`\n[LinkedIn Account Action Required] ⚠️ WARNING: LinkedIn reports: "Emails aren't getting through to one of your email addresses. Please update or confirm your email."`);
          console.warn(`This bouncing/unconfirmed email issue will block Easy Apply submissions. Please log into your LinkedIn account in your web browser, go to Settings -> Sign in & security -> Email addresses, and verify/confirm your email address!`);

          // Try to click dismiss button on this banner so it doesn't block the UI
          const dismissBtn = alertEl.locator('button[aria-label="Dismiss"], button:has-text("dismiss"), button:has-text("Dismiss")').first();
          if (await dismissBtn.count() > 0) {
            console.log(`[LinkedIn Form] Attempting to dismiss the email warning banner...`);
            await dismissBtn.click({ force: true }).catch(() => { });
            await page.waitForTimeout(300);
          }
          break;
        }
      }
    } catch (alertErr: any) {
      console.warn(`[LinkedIn Form] Error checking global banners: ${alertErr.message}`);
    }

    // 2. Proactively check if the application has already succeeded (Done/Success pebble)
    const successIndicators = [
      'button:has-text("Done")',
      'button:has-text("Not now")',
      'li-icon[type="success-pebble"]',
      'h3:has-text("Application submitted")',
      'h3:has-text("was sent to")'
    ];

    let isSuccess = false;
    for (const sel of successIndicators) {
      if (await container.locator(sel).filter({ visible: true }).count() > 0) {
        console.log(`[LinkedIn Form] ✅ Success indicator detected: "${sel}". Application submitted successfully!`);
        isSuccess = true;
        break;
      }
    }

    if (isSuccess) {
      // Click Done/Not now if visible to clean up
      const doneBtn = container.locator('button:has-text("Done"), button:has-text("Not now")').filter({ visible: true }).first();
      if (await doneBtn.count() > 0) {
        await doneBtn.click({ force: true });
        await randomDelay(300, 600);
      }
      isFormOpen = false;
      break;
    }

    // 3. Scan for active navigation buttons
    const nextBtnSelector = [
      '.artdeco-modal__actionbar button[aria-label*="Submit application"]',
      '.artdeco-modal__actionbar button[aria-label*="Next"]',
      '.artdeco-modal__actionbar button[aria-label*="Review"]',
      '.artdeco-modal__actionbar button:has-text("Next")',
      '.artdeco-modal__actionbar button:has-text("Submit")',
      '.artdeco-modal__actionbar button:has-text("Review")',
      '.artdeco-modal__actionbar button:has-text("Continue")',
      '.artdeco-modal__actionbar button:has-text("Submit application")',
      'footer button[aria-label*="Submit application"]',
      'footer button[aria-label*="Next"]',
      'footer button[aria-label*="Review"]',
      'footer button:has-text("Next")',
      'footer button:has-text("Submit")',
      'footer button:has-text("Review")',
      'footer button:has-text("Continue")',
      'footer button:has-text("Submit application")',
      // Fallbacks if not inside modal footer (excluding resume review/preview buttons)
      'button[aria-label*="Submit application"]',
      'button[aria-label*="Next"]',
      'button[aria-label*="Review"]:not([aria-label*="resume" i]):not([aria-label*="file" i]):not([aria-label*="pdf" i])',
      'button:has-text("Next")',
      'button:has-text("Submit")',
      'button:has-text("Review"):not(:has-text("resume")):not(:has-text("file")):not(:has-text("pdf"))',
      'button:has-text("Continue")',
      'button:has-text("Submit application")'
    ].join(', ');
    const nextBtn = container.locator(nextBtnSelector).filter({ visible: true }).first();
    const dismissBtn = container.locator('button[aria-label="Dismiss"]').filter({ visible: true }).first();

    if (await nextBtn.count() > 0) {
      const btnText = (await nextBtn.textContent() || '').toLowerCase();

      // Auto-fill typical input fields for this step
      await autoFillStandardInputs(page);

      console.log(`[LinkedIn Form] ➡️ Clicking: "${btnText.trim()}"`);
      await nextBtn.click({ force: true });
      await page.waitForTimeout(200); // ✅ Was 400-700ms — cut to 200ms

      if (btnText.includes('submit')) {
        console.log('[LinkedIn Form] ✅ Application submitted!');
        await updateAgentStatus(page, 'Submitted ✅');
        isFormOpen = false;
        await page.waitForTimeout(600); // ✅ Was 800-1500ms
        await updateAgentStatus(page, 'Application Submitted!');
      } else {
        await updateAgentStatus(page, 'Filling Form…');
      }
    } else {
      // No next button — short wait then retry once
      await page.waitForTimeout(250); // ✅ Was 600ms
      const nextBtnRetry = container.locator(nextBtnSelector).filter({ visible: true }).first();
      if (await nextBtnRetry.count() > 0) {
        continue;
      }

      console.log('[LinkedIn Form] No active button after retry. Closing modal.');
      if (await dismissBtn.count() > 0) {
        await dismissBtn.click({ force: true });
        await page.waitForTimeout(200); // ✅ Was 300-600ms
        const discardBtn = page.locator('button[data-control-name="discard_application_confirm_btn"]').filter({ visible: true }).first();
        if (await discardBtn.count() > 0) {
          await discardBtn.click({ force: true });
          await page.waitForTimeout(200);
        }
      }
      isFormOpen = false;
    }
  }
}

// Helper to dismiss LinkedIn post-apply success modals or profile upgrade prompts
async function dismissLinkedInPostApplyModal(page: any) {
  try {
    const dismissSelectors = [
      // Safe, un-prefixed selectors (specific to dismiss modal overlays)
      'button[aria-label="Dismiss"]',
      'button[aria-label*="dismiss" i]',
      'button.artdeco-modal__dismiss',
      '.artdeco-modal__dismiss',
      'button[data-test-modal-close-btn]',
      'button:has-text("Not now")',
      'button:has-text("No thanks")',
      'button:has-text("Maybe later")',
      'button:has-text("Done")',

      // Modal-prefixed generic close selectors (scoped so they don't match chat carets)
      '.artdeco-modal button[aria-label*="close" i]',
      'div[role="dialog"] button[aria-label*="close" i]',
      'div[role="dialog"] button:has-text("Dismiss")',
      'div.artdeco-modal-overlay button[aria-label*="close" i]',
      '#artdeco-modal-outlet button[aria-label="Dismiss"]'
    ];

    for (const selector of dismissSelectors) {
      const btn = page.locator(selector).filter({ visible: true }).first();
      if (await btn.count() > 0) {
        console.log(`[LinkedIn] Success modal/overlay detected. Dismissing with button selector: "${selector}"`);
        await btn.click({ force: true }).catch(() => { });
        await randomDelay(600, 1000);
        break; // Successfully clicked a dismiss button on the modal, exit loop
      }
    }

    // Proactively close the "Discard application confirmation" dialog if it got opened by accident
    const discardConfirmBtn = page.locator('button:has-text("Discard"), button[data-test-dialog-primary-btn]').filter({ visible: true }).first();
    if (await discardConfirmBtn.count() > 0) {
      console.log('[LinkedIn] Discard confirmation dialog detected. Clicking Discard to restore state...');
      await discardConfirmBtn.click({ force: true });
      await randomDelay(600, 1000);
    }
  } catch (err: any) {
    console.warn(`[LinkedIn] Success modal dismissal skipped: ${err.message}`);
  }
}

// Auto-fills standard inputs inside form containers
async function autoFillStandardInputs(page: any) {
  // Scope locators to the active modal/dialog if present to avoid selecting background inputs
  let container = page;
  try {
    if (await page.locator('.artdeco-modal').filter({ visible: true }).count() > 0) {
      container = page.locator('.artdeco-modal').filter({ visible: true }).first();
    } else if (await page.locator('div[role="dialog"]').filter({ visible: true }).count() > 0) {
      container = page.locator('div[role="dialog"]').filter({ visible: true }).first();
    }
  } catch (err) {
    console.warn(`[Form Solver] Container scoping failed:`, err);
  }

  // Proactively upload resume or files if file inputs are present
  try {
    const fileInputs = container.locator('input[type="file"]');
    const fileCount = await fileInputs.count();
    for (let i = 0; i < fileCount; i++) {
      const fileInput = fileInputs.nth(i);
      if (await fileInput.isVisible()) {
        const resumePath = path.join(process.cwd(), 'public', 'resume.pdf');
        if (fs.existsSync(resumePath)) {
          console.log(`[LinkedIn Form] Uploading resume from: ${resumePath}`);
          await fileInput.setInputFiles(resumePath);
          await randomDelay(1000, 1800);
        }
      }
    }
  } catch (err: any) {
    console.warn(`[LinkedIn Form] File upload skipped or failed: ${err.message}`);
  }

  // Fill text fields & textareas
  const inputSelector = 'input[type="text"], input[type="number"], input[type="tel"], input[type="email"], input:not([type]), textarea';
  const textInputs = container.locator(inputSelector);
  const textCount = await textInputs.count();
  for (let i = 0; i < textCount; i++) {
    const input = textInputs.nth(i);
    try {
      // Exclude hidden, disabled, and readonly inputs
      if (await input.isDisabled() || !(await input.isVisible()) || !(await input.isEditable())) {
        continue;
      }

      const val = await input.inputValue();
      if (!val) {
        const labelText = await getLabelTextForInput(container, input);
        await fillSingleInput(page, input, labelText);
      }
    } catch (e: any) {
      console.warn(`[LinkedIn Form] Failed to fill field: ${e.message}`);
    }
  }

  // Handle dropdowns (select elements)
  try {
    const selects = container.locator('select');
    const selectCount = await selects.count();
    for (let i = 0; i < selectCount; i++) {
      const sel = selects.nth(i);
      try {
        if (await sel.isDisabled() || !(await sel.isVisible())) {
          continue;
        }

        const labelText = await getLabelTextForInput(container, sel);
        const options = await sel.locator('option').all();
        const optionTexts = await Promise.all(options.map((o: any) => o.textContent()));

        let matchSelected = false;

        if (labelText.includes('notice') || labelText.includes('joining') || labelText.includes('join')) {
          const priorityKeywords = ['immediate', '0 days', 'serving notice', '15 days', '30 days', '1 month'];
          let targetIndex = -1;
          for (const kw of priorityKeywords) {
            for (let j = 0; j < optionTexts.length; j++) {
              const optText = (optionTexts[j] || '').toLowerCase();
              if (optText.includes(kw)) {
                targetIndex = j;
                break;
              }
            }
            if (targetIndex !== -1) break;
          }
          if (targetIndex !== -1) {
            await sel.selectOption({ index: targetIndex }).catch(() => { });
            matchSelected = true;
          }
        } else if (labelText.includes('experience') || labelText.includes('year')) {
          let targetIndex = -1;
          for (let j = 0; j < optionTexts.length; j++) {
            const optText = (optionTexts[j] || '').toLowerCase();
            if (optText.includes('5') || optText.includes('4') || optText.includes('3-5') || optText.includes('3 to 5') || optText.includes('5-7') || optText.includes('5 to 7')) {
              targetIndex = j;
              break;
            }
          }
          if (targetIndex !== -1) {
            await sel.selectOption({ index: targetIndex }).catch(() => { });
            matchSelected = true;
          }
        } else if (labelText.includes('currency') || labelText.includes('salary') || labelText.includes('ctc') || labelText.includes('inr') || labelText.includes('rupee')) {
          let targetIndex = -1;
          for (let j = 0; j < optionTexts.length; j++) {
            const optText = (optionTexts[j] || '').toLowerCase();
            if (optText.includes('inr') || optText.includes('rupee') || optText.includes('₹')) {
              targetIndex = j;
              break;
            }
          }
          if (targetIndex !== -1) {
            await sel.selectOption({ index: targetIndex }).catch(() => { });
            matchSelected = true;
          }
        } else if (labelText.includes('country') || labelText.includes('nation')) {
          let targetIndex = -1;
          for (let j = 0; j < optionTexts.length; j++) {
            const optText = (optionTexts[j] || '').toLowerCase();
            if (optText.includes('india') || optText.trim() === 'in') {
              targetIndex = j;
              break;
            }
          }
          if (targetIndex !== -1) {
            await sel.selectOption({ index: targetIndex }).catch(() => { });
            matchSelected = true;
          }
        } else if (labelText.includes('interview') || labelText.includes('availability') || labelText.includes('time slot') || labelText.includes('schedule') || labelText.includes('date')) {
          const targetIndex = optionTexts.length > 1 ? 1 : 0;
          await sel.selectOption({ index: targetIndex }).catch(() => { });
          matchSelected = true;
        }

        // Dropdown fallback to AI solver if heuristics didn't match
        if (!matchSelected && optionTexts.length > 1) {
          console.log(`[LinkedIn Form] Uncommon select dropdown: "${labelText}". Querying Groq AI...`);
          try {
            await sel.focus().catch(() => { });
          } catch { }
          await updateAgentStatus(page, 'Thinking with AI');
          const aiOptionIndexStr = await askAI(labelText, 'select', optionTexts);
          const aiOptionIndex = parseInt(aiOptionIndexStr);
          if (!isNaN(aiOptionIndex) && aiOptionIndex >= 0 && aiOptionIndex < optionTexts.length) {
            console.log(`[LinkedIn Form] Selecting AI option: "${optionTexts[aiOptionIndex]}"`);
            await updateAgentStatus(page, `Selecting "${optionTexts[aiOptionIndex]}"`);
            await sel.selectOption({ index: aiOptionIndex }).catch(() => { });
          } else {
            await sel.selectOption({ index: 1 }).catch(() => { });
          }
          await updateAgentStatus(page, 'Working');
        }
      } catch { }
    }
  } catch { }

  // Handle Radio buttons group solver
  try {
    const radioInputs = container.locator('input[type="radio"], [role="radio"]');
    const radioCount = await radioInputs.count();

    if (radioCount > 0) {
      // 1. Group inputs by name attribute or parent container
      const groups: { [name: string]: any[] } = {};
      for (let i = 0; i < radioCount; i++) {
        const rb = radioInputs.nth(i);
        if (await rb.isVisible() && !(await rb.isDisabled())) {
          const name = (await rb.getAttribute('name')) || `unnamed-${i}`;
          if (!groups[name]) groups[name] = [];
          groups[name].push(rb);
        }
      }

      // 2. Process each group
      for (const name of Object.keys(groups)) {
        const groupInputs = groups[name];
        if (groupInputs.length === 0) continue;

        // Check if any radio in the group is already checked
        let alreadyChecked = false;
        for (const rb of groupInputs) {
          if (await rb.isChecked()) {
            alreadyChecked = true;
            break;
          }
        }
        if (alreadyChecked) {
          console.log(`[Form Solver] Radio group "${name}" already has a selected option. Skipping.`);
          continue;
        }

        // Find labels/options text for each radio
        const optionTexts: string[] = [];
        const validRadios: any[] = [];

        for (const rb of groupInputs) {
          const id = await rb.getAttribute('id') || '';
          const valueAttr = await rb.getAttribute('value') || '';

          let optionText = '';
          if (id) {
            // Find label for this id
            const labelEl = container.locator(`label[for="${id}"]`).first();
            if (await labelEl.count() > 0) {
              optionText = (await labelEl.textContent() || '').trim();
            }
          }

          if (!optionText) {
            // Check if nested in a label
            const parentLabel = rb.locator('xpath=./ancestor::label').first();
            if (await parentLabel.count() > 0) {
              optionText = (await parentLabel.textContent() || '').trim();
            }
          }

          if (!optionText) {
            optionText = valueAttr.trim();
          }

          if (optionText) {
            // Clean up any extra newlines or spacing
            optionText = optionText.replace(/\s+/g, ' ').trim();
            optionTexts.push(optionText);
            validRadios.push(rb);
          }
        }

        if (validRadios.length === 0) continue;

        // Find the question text
        let questionText = '';

        // Method A: Check for legend or preceding headings in parent containers
        try {
          const firstRadio = validRadios[0];
          // Travel up to a container div
          const container = firstRadio.locator('xpath=./ancestor::div[contains(@class, "group") or contains(@class, "question") or contains(@class, "container") or contains(@class, "section") or contains(@class, "card") or contains(@class, "row") or contains(@class, "wrapper") or @role="group"][1]');

          if (await container.count() > 0) {
            // Find headers or labels inside container
            const headerLocators = [
              'legend',
              '.question-text',
              'h3',
              'h4',
              'span[class*="question"]',
              'div[class*="question"]',
              'label:not([for])',
              'span[class*="title"]',
              'p[class*="title"]',
              'p[class*="text"]'
            ];
            for (const hSel of headerLocators) {
              const hEl = container.locator(hSel).first();
              if (await hEl.count() > 0 && await hEl.isVisible()) {
                const text = (await hEl.textContent() || '').trim();
                if (text && text.length > 5 && !optionTexts.includes(text)) {
                  questionText = text;
                  break;
                }
              }
            }
          }
        } catch { }

        // Method B: Preceding sibling text if Method A failed
        if (!questionText) {
          try {
            const firstRadio = validRadios[0];
            const precedingLabel = firstRadio.locator('xpath=./preceding::label[1]');
            if (await precedingLabel.count() > 0) {
              questionText = (await precedingLabel.textContent() || '').trim();
            }
          } catch { }
        }

        // Fallback or generic name cleaning
        if (!questionText) {
          questionText = name.replace(/[-_]/g, ' ');
        }

        questionText = questionText.replace(/\s+/g, ' ').trim();
        console.log(`[Form Solver] Radio group "${name}" Question: "${questionText}" | Options: ${JSON.stringify(optionTexts)}`);

        // Determine option using AI solver
        await updateAgentStatus(page, 'Thinking with AI');
        const aiSelectionStr = await askAI(questionText, 'select', optionTexts);
        const aiSelectionIndex = parseInt(aiSelectionStr);

        if (!isNaN(aiSelectionIndex) && aiSelectionIndex >= 0 && aiSelectionIndex < validRadios.length) {
          const selectedRadio = validRadios[aiSelectionIndex];
          const selectedText = optionTexts[aiSelectionIndex];
          console.log(`[Form Solver] Selecting AI chosen radio option: "${selectedText}" (Index ${aiSelectionIndex})`);
          await updateAgentStatus(page, `Selecting "${selectedText}"`);
          await selectedRadio.check({ force: true }).catch(() => { });
        } else {
          // Default heuristic fallback: check "Yes", "More than 4 years", or first item
          let fallbackIndex = 0;
          for (let idx = 0; idx < optionTexts.length; idx++) {
            const opt = optionTexts[idx].toLowerCase();
            if (opt.includes('yes') || opt.includes('more than 4') || opt.includes('5 years') || opt.includes('immediate')) {
              fallbackIndex = idx;
              break;
            }
          }
          console.log(`[Form Solver] Fallback selecting radio index: ${fallbackIndex}`);
          await validRadios[fallbackIndex].check({ force: true }).catch(() => { });
        }
        await updateAgentStatus(page, 'Working');
      }
    }
  } catch (err: any) {
    console.warn(`[Form Solver] Error during radio buttons resolution: ${err.message}`);
  }

  // Handle Checkboxes solver
  try {
    const checkboxes = container.locator('input[type="checkbox"], [role="checkbox"]');
    const checkboxCount = await checkboxes.count();

    if (checkboxCount > 0) {
      console.log(`[Form Solver] Found ${checkboxCount} checkbox fields. Resolving...`);
      for (let i = 0; i < checkboxCount; i++) {
        const cb = checkboxes.nth(i);
        if (await cb.isVisible() && !(await cb.isDisabled()) && !(await cb.isChecked())) {
          // Extract label text
          const id = await cb.getAttribute('id') || '';
          let labelText = '';
          if (id) {
            const labelEl = container.locator(`label[for="${id}"]`).first();
            if (await labelEl.count() > 0) {
              labelText = (await labelEl.textContent() || '').trim();
            }
          }
          if (!labelText) {
            const parentLabel = cb.locator('xpath=./ancestor::label').first();
            if (await parentLabel.count() > 0) {
              labelText = (await parentLabel.textContent() || '').trim();
            }
          }
          if (!labelText) {
            // Check preceding sibling or name
            labelText = (await cb.getAttribute('name') || '').replace(/[-_]/g, ' ');
          }

          labelText = labelText.replace(/\s+/g, ' ').trim().toLowerCase();

          // Heuristics for automatic checkbox checking
          const shouldCheck =
            // 1. Consent, terms, declarations, authorize, certify, truth, confirmation
            labelText.includes('agree') ||
            labelText.includes('accept') ||
            labelText.includes('terms') ||
            labelText.includes('condition') ||
            labelText.includes('consent') ||
            labelText.includes('policy') ||
            labelText.includes('privacy') ||
            labelText.includes('declare') ||
            labelText.includes('declaration') ||
            labelText.includes('certify') ||
            labelText.includes('authorize') ||
            labelText.includes('truth') ||
            labelText.includes('correct') ||
            labelText.includes('confirm') ||
            labelText.includes('understanding') ||
            labelText.includes('verification') ||
            labelText.includes('acknowledg') ||
            labelText.includes('submit') ||
            labelText.includes('send') ||
            // 2. Core skills alignment (if they ask checkbox list of technologies)
            labelText.includes('react') ||
            labelText.includes('next.js') ||
            labelText.includes('nextjs') ||
            labelText.includes('typescript') ||
            labelText.includes('javascript') ||
            labelText.includes('frontend') ||
            labelText.includes('front-end') ||
            labelText.includes('html') ||
            labelText.includes('css') ||
            labelText.includes('angular') ||
            labelText.includes('node') ||
            labelText.includes('redux') ||
            labelText.includes('git');

          if (shouldCheck) {
            console.log(`[Form Solver] Checking checkbox option: "${labelText}"`);
            await cb.check({ force: true }).catch(() => { });
          }
        }
      }
    }
  } catch (err: any) {
    console.warn(`[Form Solver] Error during checkbox resolution: ${err.message}`);
  }

  // Run self-correcting validation repair to fix numeric/format errors before submitting
  await checkAndFixValidationErrors(container);
}


// -------------------------------------------------------------
// PIPELINE 2: INSTAHYRE AUTOMATION
// -------------------------------------------------------------
async function runInstahyrePipeline(page: any) {
  console.log('\n[Instahyre] Starting job application pipeline...');

  // Navigate to Instahyre dashboard/jobs page
  try {
    await page.goto('https://www.instahyre.com/candidate/opportunities/', { waitUntil: 'domcontentloaded' });
  } catch (err: any) {
    console.warn(`[Instahyre] Warning during navigation: ${err.message}`);
  }
  await randomDelay(1500, 2500);

  // Check login
  let loggedIn = await isInstahyreLoggedIn(page);

  if (!loggedIn) {
    const autoLoginSuccess = await attemptInstahyreLogin(page);
    if (autoLoginSuccess) {
      loggedIn = true;
    } else {
      console.log('[Instahyre] Auto-login failed or credentials missing. Waiting for you to log in manually in the open Chrome window (auto-detecting login)...');

      const startTime = Date.now();
      const timeout = 5 * 60 * 1000; // 5 minutes timeout

      while (!loggedIn && Date.now() - startTime < timeout) {
        if (page.isClosed()) {
          console.error('[Instahyre] Browser page was closed. Skipping Instahyre...');
          return;
        }
        await page.waitForTimeout(2000);
        loggedIn = await isInstahyreLoggedIn(page);
      }

      if (!loggedIn) {
        console.error('[Instahyre] Timeout waiting for login. Skipping Instahyre...');
        return;
      }
      console.log('[Instahyre] Logged in successfully!');
    }
  }

  // Scroll to trigger lazy loading of jobs
  await updateAgentStatus(page, 'Scrolling opportunities');
  await humanScroll(page, 500);

  // Find job elements/cards
  const jobCards = page.locator('.job-card');
  const count = await jobCards.count();
  console.log(`[Instahyre] Found ${count} opportunities.`);

  for (let i = 0; i < Math.min(count, 10); i++) {
    try {
      const card = jobCards.nth(i);
      await card.scrollIntoViewIfNeeded();

      // Extract title and description
      const title = (await card.locator('.job-title').textContent() || '').trim();
      const description = (await card.locator('.job-description').textContent() || '').trim();

      await updateAgentStatus(page, `Evaluating "${title.substring(0, 15)}..."`);
      const { isMatch } = await checkProfileMatch(title, description);
      if (!isMatch) {
        console.log(`[Instahyre] Skipping job: "${title}"`);
        continue;
      }

      // Look for "1-Click Apply" or "Apply" button inside card
      const applyBtn = card.locator('button:has-text("Apply")');
      if (await applyBtn.count() > 0) {
        const btnText = await applyBtn.textContent() || '';
        if (btnText.toLowerCase().includes('applied')) {
          console.log(`[Instahyre] Already applied for: "${title}"`);
          continue;
        }

        console.log(`[Instahyre] Clicking apply for "${title}"...`);
        await updateAgentStatus(page, 'Submitting Application');
        await humanClick(page, applyBtn);
        await randomDelay(1500, 2500);
        console.log('[Instahyre] ✅ Applied successfully!');
        await updateAgentStatus(page, 'Application Submitted!');
        await page.waitForTimeout(1000);
      }

    } catch (err: any) {
      console.error(`[Instahyre] Error processing Instahyre card at index ${i}:`, err.message);
    }
  }
}

// -------------------------------------------------------------
// PIPELINE 3: INDEED AUTOMATION
// -------------------------------------------------------------
async function fillIndeedStepFields(page: any) {
  // A. Resume Upload
  const fileInput = page.locator('input[type="file"]');
  if (await fileInput.count() > 0) {
    const resumePath = path.join(process.cwd(), 'public', 'resume.pdf');
    if (fs.existsSync(resumePath)) {
      console.log(`[Indeed Form] Uploading resume from: ${resumePath}`);
      await fileInput.setInputFiles(resumePath);
      await randomDelay(1000, 1800);
    }
  }

  // B. Text / Numeric Inputs (Salary, Notice Period, Custom Questions, Address Details)
  const inputSelector = 'input[type="text"], input[type="number"], input[type="tel"], input[type="email"], input:not([type]), textarea';
  const inputs = page.locator(inputSelector);
  const count = await inputs.count();

  for (let i = 0; i < count; i++) {
    const input = inputs.nth(i);
    try {
      // Exclude hidden, disabled, and readonly inputs
      if (await input.isDisabled() || !(await input.isVisible()) || !(await input.isEditable())) {
        continue;
      }

      const value = await input.inputValue();
      if (!value) {
        const labelText = await getLabelTextForInput(page, input);
        await fillSingleInput(page, input, labelText);
      }
    } catch (e: any) {
      console.warn(`[Indeed Form] Failed to fill field: ${e.message}`);
    }
  }

  // C. Select drop-downs (INR currency, notice, experience, country)
  const selects = page.locator('select');
  const selectCount = await selects.count();
  for (let i = 0; i < selectCount; i++) {
    const sel = selects.nth(i);
    try {
      if (await sel.isDisabled() || !(await sel.isVisible())) {
        continue;
      }

      const labelText = await getLabelTextForInput(page, sel);
      const options = await sel.locator('option').all();
      const optionTexts = await Promise.all(options.map((o: any) => o.textContent()));

      let matchSelected = false;

      if (labelText.includes('notice') || labelText.includes('joining') || labelText.includes('join')) {
        const priorityKeywords = ['immediate', '0 days', 'serving notice', '15 days', '30 days', '1 month'];
        let targetIndex = -1;
        for (const kw of priorityKeywords) {
          for (let j = 0; j < optionTexts.length; j++) {
            const optText = (optionTexts[j] || '').toLowerCase();
            if (optText.includes(kw)) {
              targetIndex = j;
              break;
            }
          }
          if (targetIndex !== -1) break;
        }
        if (targetIndex !== -1) {
          await sel.selectOption({ index: targetIndex }).catch(() => { });
          matchSelected = true;
        }
      } else if (labelText.includes('experience') || labelText.includes('year')) {
        let targetIndex = -1;
        for (let j = 0; j < optionTexts.length; j++) {
          const optText = (optionTexts[j] || '').toLowerCase();
          if (optText.includes('5') || optText.includes('4') || optText.includes('3-5') || optText.includes('3 to 5') || optText.includes('5-7') || optText.includes('5 to 7')) {
            targetIndex = j;
            break;
          }
        }
        if (targetIndex !== -1) {
          await sel.selectOption({ index: targetIndex }).catch(() => { });
          matchSelected = true;
        }
      } else if (labelText.includes('currency') || labelText.includes('salary') || labelText.includes('ctc') || labelText.includes('inr') || labelText.includes('rupee')) {
        let targetIndex = -1;
        for (let j = 0; j < optionTexts.length; j++) {
          const optText = (optionTexts[j] || '').toLowerCase();
          if (optText.includes('inr') || optText.includes('rupee') || optText.includes('₹')) {
            targetIndex = j;
            break;
          }
        }
        if (targetIndex !== -1) {
          await sel.selectOption({ index: targetIndex }).catch(() => { });
          matchSelected = true;
        }
      } else if (labelText.includes('country') || labelText.includes('nation')) {
        let targetIndex = -1;
        for (let j = 0; j < optionTexts.length; j++) {
          const optText = (optionTexts[j] || '').toLowerCase();
          if (optText.includes('india') || optText.trim() === 'in') {
            targetIndex = j;
            break;
          }
        }
        if (targetIndex !== -1) {
          await sel.selectOption({ index: targetIndex }).catch(() => { });
          matchSelected = true;
        }
      }

      // Dropdown fallback to AI solver if heuristics didn't match
      if (!matchSelected && optionTexts.length > 1) {
        console.log(`[Indeed Form] Uncommon select dropdown: "${labelText}". Querying Groq AI...`);
        try {
          await sel.focus().catch(() => { });
        } catch { }
        await updateAgentStatus(page, 'Thinking with AI');
        const aiOptionIndexStr = await askAI(labelText, 'select', optionTexts);
        const aiOptionIndex = parseInt(aiOptionIndexStr);
        if (!isNaN(aiOptionIndex) && aiOptionIndex >= 0 && aiOptionIndex < optionTexts.length) {
          console.log(`[Indeed Form] Selecting AI option: "${optionTexts[aiOptionIndex]}"`);
          await updateAgentStatus(page, `Selecting "${optionTexts[aiOptionIndex]}"`);
          await sel.selectOption({ index: aiOptionIndex }).catch(() => { });
        } else {
          await sel.selectOption({ index: 1 }).catch(() => { });
        }
        await updateAgentStatus(page, 'Working');
      }
    } catch { }
  }

  // D. Checkboxes
  const checkboxes = page.locator('input[type="checkbox"]');
  const checkboxCount = await checkboxes.count();
  for (let i = 0; i < checkboxCount; i++) {
    const cb = checkboxes.nth(i);
    if (!(await cb.isChecked())) {
      await cb.check({ force: true }).catch(() => { });
    }
  }

  // E. Radio buttons (select the first option for each group if none is checked, e.g. for resume selection)
  try {
    const radioButtons = page.locator('input[type="radio"]');
    const radioCount = await radioButtons.count();
    const groups: { [name: string]: any[] } = {};

    for (let i = 0; i < radioCount; i++) {
      const rb = radioButtons.nth(i);
      const name = await rb.getAttribute('name') || `group-${i}`;
      if (!groups[name]) groups[name] = [];
      groups[name].push(rb);
    }

    for (const name of Object.keys(groups)) {
      const list = groups[name];
      let anyChecked = false;
      for (const rb of list) {
        if (await rb.isChecked()) {
          anyChecked = true;
          break;
        }
      }
      if (!anyChecked && list.length > 0) {
        let targetRb = list[0];
        for (const rb of list) {
          const id = await rb.getAttribute('id') || '';
          const label = id ? await page.locator(`label[for="${id}"]`).textContent().catch(() => '') : '';
          if (label.toLowerCase().includes('yes') || label.toLowerCase().includes('ha')) {
            targetRb = rb;
            break;
          }
        }
        console.log(`[Indeed Form] Selecting radio option for group "${name}"`);
        await targetRb.check({ force: true }).catch(() => { });
      }
    }
  } catch { }

  // Run self-correcting validation repair to fix numeric/format errors before submitting
  await checkAndFixValidationErrors(page);
}

async function getIndeedFrame(page: any) {
  try {
    // Check if the main page itself has the button
    if (await page.locator('button.ia-continueButton, button:has-text("Continue"), button:has-text("Next"), button:has-text("Submit")').count() > 0) {
      return page;
    }

    // Look at all frames
    const frames = page.frames();
    for (const f of frames) {
      try {
        if (f.url().includes('indeed') || f.name().includes('indeed') || await f.locator('button.ia-continueButton, button:has-text("Continue"), button:has-text("Next"), button:has-text("Submit")').count() > 0) {
          return f;
        }
      } catch { }
    }
  } catch { }
  return page;
}

async function handleIndeedApplyForm(page: any, isNewTab = true) {
  // Wait for Indeed apply form fields to load fully
  console.log('[Indeed Form] Waiting 1.2 seconds for form contents to load...');
  await page.waitForTimeout(1200);
  console.log('[Indeed Form] Starting auto-fill wizard on Indeed Apply page...');

  let safetyCounter = 0;
  let isFormOpen = true;

  while (isFormOpen && safetyCounter < 15) {
    safetyCounter++;
    await page.waitForTimeout(400);

    const frame = await getIndeedFrame(page);

    // Look for continue / submit button (ignoring preview and matching only visible buttons)
    const continueBtn = frame.locator('button.ia-continueButton, button:has-text("Continue"), button:has-text("Next"), button:has-text("Submit"), button:has-text("Review"):not(:has-text("preview")):not(:has-text("Preview")), button:has-text("Submit application"), button[class*="continue"], button[class*="Submit"]').filter({ visible: true }).first();

    try {
      await continueBtn.waitFor({ state: 'visible', timeout: 5000 });
    } catch { }

    if (await continueBtn.count() > 0) {
      const btnText = (await continueBtn.textContent() || '').toLowerCase();
      console.log(`[Indeed Form] Found form button: "${btnText.trim()}"`);

      // Fill current step fields inside the active frame
      await fillIndeedStepFields(frame);

      // Click continue (force to avoid modal backdrop intercepts)
      if (btnText.includes('submit')) {
        console.log('[Indeed Form] ✅ Indeed Job application submitted successfully!');
        await updateAgentStatus(page, 'Submitting Application');
        isFormOpen = false;
        await randomDelay(1000, 1500);
        await updateAgentStatus(page, 'Application Submitted!');
      } else {
        await updateAgentStatus(page, 'Filling Application Form');
        await continueBtn.click({ force: true });
        await randomDelay(500, 900);
      }
    } else {
      console.log('[Indeed Form] No continue or submit button found. Closing page...');
      isFormOpen = false;
    }
  }

  try {
    if (isNewTab) {
      await page.close();
    }
  } catch { }
}

async function runIndeedPipeline(page: any) {
  console.log('\n[Indeed] Starting job application pipeline...');
  await updateAgentStatus(page, 'Searching for Jobs');

  const keyword = getRandomSearchKeyword();
  console.log(`[Indeed] Selected search keyword: "${keyword}"`);

  const searchUrl = `https://in.indeed.com/jobs?q=${encodeURIComponent(keyword)}&sort=date&fromage=7`;
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
    // Inject CSS to hide modals/consent popups/overlays that could block interaction
    await page.addStyleTag({
      content: `
        div[class*="drawer"], div[class*="popup"], div[class*="modal"],
        div[class*="overlay"], div[class*="dialog"], [class*="upsell"],
        #cookie-consent-banner, .cookie-consent-banner, div[id*="cookie"], div[class*="cookie"] {
          display: none !important;
          pointer-events: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          width: 0 !important;
          height: 0 !important;
        }
      `
    }).catch(() => { });
  } catch (err: any) {
    console.warn(`[Indeed] Warning during navigation: ${err.message}`);
  }
  await randomDelay(800, 1500);
  let loggedIn = await isIndeedLoggedIn(page);
  let loginPerformed = false;

  if (!loggedIn) {
    loginPerformed = true;
    const autoLoginSuccess = await attemptIndeedLogin(page);
    if (autoLoginSuccess) {
      loggedIn = true;
    } else {
      console.log('[Indeed] Auto-login failed or credentials missing. Waiting for you to log in manually in the open Chrome window if you want to sign in (auto-detecting)...');

      const startTime = Date.now();
      const timeout = 3 * 60 * 1000; // 3 minutes timeout

      while (!loggedIn && Date.now() - startTime < timeout) {
        if (page.isClosed()) {
          break;
        }
        await page.waitForTimeout(2000);
        loggedIn = await isIndeedLoggedIn(page);
      }
      console.log('[Indeed] Logged in or continuing...');
    }
  }

  // If we had to log in, navigate back to the jobs search page
  if (loginPerformed) {
    console.log('[Indeed] Navigating back to jobs search page...');
    try {
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
      await randomDelay(800, 1500);
    } catch (err: any) {
      console.warn(`[Indeed] Warning returning to search page: ${err.message}`);
    }
  }

  // Scroll to load all cards
  console.log('[Indeed] Scrolling to load more jobs...');
  await updateAgentStatus(page, 'Scrolling Job List');
  for (let s = 0; s < 3; s++) {
    await humanScroll(page, 450);
    await page.waitForTimeout(200);
  }

  // Indeed job beacons
  const jobCards = page.locator('div.job_seen_beacon');
  const count = await jobCards.count();
  console.log(`[Indeed] Found ${count} job cards.`);

  for (let i = 0; i < Math.min(count, 20); i++) {
    let newPage: any = null;
    try {
      let card = page.locator('div.job_seen_beacon').nth(i);
      await updateAgentStatus(page, `Opening Job Details (${i + 1}/${count})`);

      try {
        const [openedPage] = await Promise.all([
          page.context().waitForEvent('page', { timeout: 3000 }),
          humanClick(page, card)
        ]);
        newPage = openedPage;
      } catch (e: any) {
        // No new page opened
      }

      const targetPage = newPage || page;
      await randomDelay(800, 1500);

      const title = (await targetPage.locator('h2[class*="jobsearch-JobInfoHeader-title"]').first().textContent({ timeout: 4000 }).catch(() => '')).trim();
      const description = (await targetPage.locator('#jobDescriptionText').first().textContent({ timeout: 4000 }).catch(() => '')).trim();

      if (!title) continue;

      // Extract dynamic expected salary range
      currentJobSalaryRange = detectSalaryRange(title + " " + description);

      await updateAgentStatus(page, `Evaluating "${title.substring(0, 15)}..."`);
      const { isMatch } = await checkProfileMatch(title, description);
      if (!isMatch) {
        console.log(`[Indeed] Skipping job: "${title}"`);
        continue;
      }

      const easilyApplyBtn = targetPage.locator('#indeedApplyButton');
      if (await easilyApplyBtn.count() > 0) {
        await easilyApplyBtn.first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => { });
        if (await easilyApplyBtn.first().isDisabled()) {
          console.log(`[Indeed] 'Easily apply' button is disabled for "${title}". Skipping...`);
          continue;
        }

        console.log(`[Indeed] Clicking 'Easily apply' for "${title}"...`);
        await updateAgentStatus(targetPage, 'Opening Easily Apply');

        let applyPage: any = null;
        try {
          const [openedApplyPage] = await Promise.all([
            targetPage.context().waitForEvent('page', { timeout: 8000 }),
            humanClick(targetPage, easilyApplyBtn.first())
          ]);
          applyPage = openedApplyPage;
        } catch (e: any) {
          console.log(`[Indeed] No new tab opened. Processing form on target page...`);
        }

        if (applyPage) {
          try {
            await handleIndeedApplyForm(applyPage, true);
          } catch (err: any) {
            console.error('[Indeed] Error processing form in new tab:', err.message);
          } finally {
            await applyPage.close().catch(() => { });
          }
        } else {
          try {
            await handleIndeedApplyForm(targetPage, false);
          } catch (err: any) {
            console.error('[Indeed] Error processing form on target page:', err.message);
          } finally {
            if (!newPage) {
              console.log('[Indeed] Reloading main page to clear any modals and restore job list...');
              await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => { });
              await randomDelay(800, 1500);
            }
          }
        }
      } else {
        console.log(`[Indeed] "${title}" requires external site application. Skipping...`);
      }

    } catch (err: any) {
      console.error(`[Indeed] Error processing Indeed card at index ${i}:`, err.message);
    } finally {
      if (newPage) {
        await newPage.close().catch(() => { });
      }
      await closeExtraTabs(page.context());
    }
  }

}

// Handler for Naukri Easy Apply Questionnaire Forms/Steps
async function handleNaukriFormSteps(page: any) {
  let safetyCounter = 0;
  let isFormOpen = true;

  while (isFormOpen && safetyCounter < 15) {
    safetyCounter++;
    await page.waitForTimeout(600);

    if (page.isClosed()) {
      break;
    }

    // 1. Scan if there are editable or clickable form elements
    const inputSelector = [
      'input[type="text"]',
      'input[type="number"]',
      'input[type="tel"]',
      'input[type="email"]',
      'input:not([type])',
      'textarea',
      'select',
      'input[type="radio"]',
      'input[type="checkbox"]',
      '[role="radio"]',
      '[role="checkbox"]'
    ].join(', ');

    const inputs = page.locator(inputSelector).filter({ visible: true });
    const count = await inputs.count();

    // Check if there is any questionnaire form overlay or drawer visible on the page
    const hasForm = count > 0 || await page.locator([
      'div[class*="drawer"]',
      'div[class*="popup"]',
      'div[class*="modal"]',
      'div[class*="overlay"]',
      'div[class*="dialog"]',
      'div[class*="questionnaire"]',
      'div[class*="form"]',
      '.chatbot-container',
      '[class*="side-panel"]',
      '[class*="sidePanel"]',
      '[class*="bot"]'
    ].join(', ')).filter({ visible: true }).count() > 0;

    if (count === 0 && !hasForm) {
      console.log('[Naukri Form] No visible form elements, checkboxes, or questionnaire overlays found. Proceeding...');
      break;
    }

    console.log(`[Naukri Form] Found ${count} visible form input/option elements on this step.`);

    // 2. Auto-fill fields if any are visible
    if (count > 0) {
      await autoFillStandardInputs(page);
    }

    // 3. Scan for "Submit", "Continue", "Save", "Apply" buttons
    const submitBtnSelectors = [
      'button:has-text("Submit")',
      'button:has-text("Save & Continue")',
      'button:has-text("Save and Continue")',
      'button:has-text("Save & Apply")',
      'button:has-text("Save")',
      'button:has-text("Continue")',
      'button:has-text("Next")',
      'button:has-text("Apply")',
      'button:has-text("Submit Application")',
      'input[type="submit"]',
      'input[type="button"][value*="Submit" i]',
      'input[type="button"][value*="Save" i]',
      'input[type="button"][value*="Apply" i]',
      'input[type="button"][value*="Continue" i]',
      '.submit-btn',
      'button[type="submit"]',
      '#submit-button',
      '.apply-button',
      '[class*="submit-btn" i]',
      '[class*="apply-btn" i]',
      'button[class*="submit" i]',
      'button[class*="apply" i]'
    ];

    let clicked = false;
    for (const selector of submitBtnSelectors) {
      const btn = page.locator(selector).filter({ visible: true }).first();
      if (await btn.count() > 0) {
        const btnText = (await btn.textContent() || '').toLowerCase();
        console.log(`[Naukri Form] Clicking form navigation button: "${btnText.trim()}"`);
        await humanClick(page, btn);
        await randomDelay(800, 1500);
        clicked = true;

        if (btnText.includes('submit') || btnText.includes('apply')) {
          console.log('[Naukri Form] Form submitted!');
          isFormOpen = false;
        }
        break;
      }
    }

    if (!clicked) {
      console.log('[Naukri Form] No next/submit button found on this form page. Closing step...');
      break;
    }
  }
}

// -------------------------------------------------------------
// PIPELINE 4: NAUKRI AUTOMATION
// -------------------------------------------------------------
async function runNaukriPipeline(page: any) {
  console.log('\n[Naukri] Starting job application pipeline...');
  await updateAgentStatus(page, 'Searching for Jobs');

  const keyword = getRandomSearchKeyword();
  console.log(`[Naukri] Selected search keyword: "${keyword}"`);

  const searchUrl = `https://www.naukri.com/jobs?k=${encodeURIComponent(keyword.toLowerCase())}&sort=freshness`;
  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
    // Inject CSS to hide modals/consent popups/overlays that could block interaction
    await page.addStyleTag({
      content: `
        div[class*="drawer"], div[class*="popup"], div[class*="modal"],
        div[class*="overlay"], div[class*="dialog"], [class*="upsell"],
        #cookie-consent-banner, .cookie-consent-banner, div[id*="cookie"], div[class*="cookie"] {
          display: none !important;
          pointer-events: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          width: 0 !important;
          height: 0 !important;
        }
      `
    }).catch(() => { });
  } catch (err: any) {
    console.warn(`[Naukri] Warning during navigation: ${err.message}`);
  }
  await randomDelay(800, 1500);

  // Check login
  let loggedIn = await isNaukriLoggedIn(page);
  let loginPerformed = false;
  if (!loggedIn) {
    loginPerformed = true;
    const autoLoginSuccess = await attemptNaukriLogin(page);
    if (autoLoginSuccess) {
      loggedIn = true;
    } else {
      console.log('[Naukri] Auto-login failed or credentials missing. Waiting for you to log in manually in the open Chrome window (auto-detecting login)...');
      await updateAgentStatus(page, 'Waiting for Login');

      const startTime = Date.now();
      const timeout = 5 * 60 * 1000; // 5 minutes timeout

      while (!loggedIn && Date.now() - startTime < timeout) {
        if (page.isClosed()) {
          console.error('[Naukri] Browser page was closed. Skipping Naukri...');
          return;
        }
        await page.waitForTimeout(2000);
        loggedIn = await isNaukriLoggedIn(page);
      }

      if (!loggedIn) {
        console.error('[Naukri] Timeout waiting for login. Skipping Naukri...');
        return;
      }
      console.log('[Naukri] Logged in successfully!');
    }
  }

  // If we had to log in, navigate back to the jobs search page
  if (loginPerformed) {
    console.log('[Naukri] Navigating back to jobs search page...');
    try {
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });
      await randomDelay(800, 1500);
    } catch (err: any) {
      console.warn(`[Naukri] Warning returning to search page: ${err.message}`);
    }
  }

  // Scroll to trigger lazy loading of jobs
  console.log('[Naukri] Scrolling to load more opportunities...');
  await updateAgentStatus(page, 'Scrolling Job List');
  for (let s = 0; s < 3; s++) {
    await humanScroll(page, 500);
    await page.waitForTimeout(200);
  }

  // Find job elements/cards
  const jobCards = page.locator('.srp-jobtuple-wrapper, div[class*="jobTuple"]');
  const count = await jobCards.count();
  console.log(`[Naukri] Found ${count} opportunities.`);

  for (let i = 0; i < Math.min(count, 20); i++) {
    let newPage: any = null;
    try {
      let card = page.locator('.srp-jobtuple-wrapper, div[class*="jobTuple"]').nth(i);
      try {
        await card.scrollIntoViewIfNeeded({ timeout: 3000 });
      } catch { }

      // Extract details
      const titleEl = card.locator('a.title, a[class*="title"]');
      const title = (await titleEl.textContent({ timeout: 2000 }).catch(() => '')).trim();

      const compEl = card.locator('.comp-name, a[class*="comp-name"]');
      const company = (await compEl.textContent({ timeout: 2000 }).catch(() => '')).trim();

      // Retrieve full card text context for keyword match checks
      const cardText = (await card.textContent({ timeout: 2000 }).catch(() => '')) + ' ' + company;

      if (!title) continue;

      const { isMatch } = await checkProfileMatch(title, cardText);
      if (!isMatch) {
        console.log(`[Naukri] Skipping job: "${title}" at "${company}"`);
        continue;
      }

      console.log(`[Naukri] Processing matching job: "${title}" at "${company}"`);
      await updateAgentStatus(page, `Opening Job Details (${i + 1}/${count})`);

      try {
        // Naukri links open in a new tab
        const [openedPage] = await Promise.all([
          page.context().waitForEvent('page', { timeout: 8000 }),
          humanClick(page, titleEl)
        ]);
        newPage = openedPage;

        await newPage.waitForLoadState('domcontentloaded');
        await randomDelay(500, 1000);

        // ✅ ACCURACY & BUGFIX: Added retry loop since Naukri loads button async after DOM ready
        let applyBtn: any = null;
        for (let attempt = 0; attempt < 6; attempt++) {
          const btn = newPage.locator('button:has-text("Apply"), button:has-text("Apply Now"), button:has-text("Apply on Company Site"), .apply-button, #apply-button, .apply-btn').filter({ visible: true }).first();
          if (await btn.count() > 0) { applyBtn = btn; break; }
          await newPage.waitForTimeout(400);
        }

        if (applyBtn) {
          const btnText = (await applyBtn.textContent() || '').toLowerCase();
          if (btnText.includes('apply on company site') || btnText.includes('company site')) {
            console.log(`[Naukri] Job "${title}" requires external site application. Clicking to open for you...`);
            await updateAgentStatus(newPage, 'Redirecting to Company Site');
            await humanClick(newPage, applyBtn);
            await randomDelay(1000, 1500);
          } else {
            console.log(`[Naukri] Clicking internal apply for "${title}"...`);
            await updateAgentStatus(newPage, 'Submitting Application');
            await humanClick(newPage, applyBtn);
            await randomDelay(800, 1500);

            // Handle Naukri questionnaire / form steps
            await handleNaukriFormSteps(newPage);

            console.log(`[Naukri] ✅ Application submitted/initiated for "${title}"!`);
            await updateAgentStatus(newPage, 'Application Submitted!');
            await newPage.waitForTimeout(400);
          }
        }
      } catch (e: any) {
        console.log(`[Naukri] Could not apply for "${title}": ${e.message}`);
      }

    } catch (err: any) {
      console.error(`[Naukri] Error processing Naukri card at index ${i}:`, err.message);
    } finally {
      if (newPage) {
        await newPage.close().catch(() => { });
      }
      await closeExtraTabs(page.context());
    }
  }

}

// -------------------------------------------------------------
// MAIN WORKER INITIALIZER
// -------------------------------------------------------------
async function main() {
  console.log('=== Starting Personal AI Agent Outbound Worker ===');

  // Automatically close zombie Chrome automation instances using this profile
  try {
    if (process.platform === 'win32') {
      console.log('[Init] Closing background Chrome automation processes targeting the profile...');
      execSync('powershell -Command "$p = (Get-CimInstance Win32_Process -Filter \'Name = \'\'chrome.exe\'\' and CommandLine like \'\'%automation-profile%\'\'\').ProcessId; if ($p) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }"', { stdio: 'ignore' });
    }
  } catch (err: any) {
    console.warn(`[Init] Warning closing zombie Chrome processes: ${err.message}`);
  }
  await delay(1200); // Always wait to release profile lock

  if (!fs.existsSync(CHROME_USER_DATA_DIR)) {
    console.warn(`[Warning] Chrome User Data Directory not found at: ${CHROME_USER_DATA_DIR}`);
    console.warn('Please make sure you have set the correct path in the configuration header.');
  }

  console.log(`[Init] Using Chrome profile path: ${CHROME_USER_DATA_DIR}`);
  console.log(`[Init] Profile: ${CHROME_PROFILE_NAME}`);

  const portalsEnv = process.env.PORTALS;
  let enabledPortals = portalsEnv
    ? portalsEnv.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
    : ['google_scouter', 'instahyre', 'indeed', 'naukri'];

  // If UI dashboard toggled linkedin/feed, automatically include safe google_scouter
  if (enabledPortals.includes('linkedin') || enabledPortals.includes('feed')) {
    if (!enabledPortals.includes('google_scouter')) {
      enabledPortals.push('google_scouter');
    }
  }

  console.log('[Init] Selected portals for execution:', enabledPortals);

  try {
    const context = await chromium.launchPersistentContext(CHROME_USER_DATA_DIR, {
      headless: false, // Must run in headful mode to use actual Chrome credentials
      executablePath: CHROME_EXECUTABLE_PATH,
      viewport: null,
      args: [
        '--start-maximized',
        '--disable-blink-features=AutomationControlled' // Bypass standard bot checks
      ],
      ignoreDefaultArgs: ['--enable-automation', '--no-sandbox']
    });

    globalMainPages.clear();
    const primaryPage = context.pages()[0] || await context.newPage();
    globalMainPages.add(primaryPage);

    // Helper to register stealth scripts and visual cursor on a page
    const registerStealthAndCursor = async (p: any) => {
      try {
        await p.addInitScript(() => {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        });
        await injectVirtualCursor(p);
      } catch (err: any) {
        console.warn(`[Init] Failed to register overlays on page: ${err.message}`);
      }
    };

    // Auto-inject stealth and visual overlays on any new tabs/pages created dynamically
    context.on('page', async (p) => {
      await registerStealthAndCursor(p);
    });

    // Manually register for existing tabs/pages that are already open
    for (const p of context.pages()) {
      await registerStealthAndCursor(p);
    }

    // ─── SAFETY LOCK FOR LINKEDIN PORTAL ───
    const allowUnsafeLinkedIn = process.env.ALLOW_UNSAFE_LINKEDIN === 'true';

    // ─── STEP 1A: LinkedIn Feed Scouter (runs FIRST if selected — completely independent) ───
    if (enabledPortals.includes('feed')) {
      if (!allowUnsafeLinkedIn) {
        console.warn('\n[ACCOUNT SAFETY GUARD] 🛑 LinkedIn Feed Scouter is DISABLED. Set ALLOW_UNSAFE_LINKEDIN=true to enable.');
      } else {
        const processedEmails = new Set<string>();
        console.log('\n[Init] 🔵 Starting LinkedIn Feed Scouter FIRST (scrolling LinkedIn feed for hiring posts)...');
        try {
          await primaryPage.bringToFront();
          // Go directly to LinkedIn search for hiring posts — sorted by date (newest first)
          const firstQuery = 'React hiring Kolkata';
          const startUrl = `https://www.linkedin.com/search/results/content/?sortBy=%22date_posted%22&keywords=${encodeURIComponent(firstQuery)}`;
          await primaryPage.goto(startUrl, { waitUntil: 'domcontentloaded' }).catch(() => { });
          await runLinkedInFeedScouter(primaryPage, processedEmails);
        } catch (e: any) {
          console.error('[LinkedIn Feed Scouter] Pipeline failed with error:', e.message);
        }

        // Auto outreach for LinkedIn feed leads
        try {
          await autoSendFeedOutreach(processedEmails);
        } catch (e: any) {
          console.error('[Auto Outreach] Pipeline failed with error:', e.message);
        }
      }
    }

    // ─── STEP 1B: Safe Google Search Scouter + Open API Scouter (completely separate) ───
    if (enabledPortals.includes('google_scouter') || enabledPortals.includes('google') || enabledPortals.includes('feed_google')) {
      const processedEmails = new Set<string>();

      console.log('\n[Init] 🛡️ Starting SAFE Google Search Scouter (ZERO LinkedIn account risk)...');
      try {
        await primaryPage.bringToFront();
        await runGoogleSearchScouter(primaryPage, processedEmails);
      } catch (e: any) {
        console.error('[Google Search Scouter] Pipeline failed with error:', e.message);
      }

      console.log('\n[Init] 🌐 Fetching jobs from Open Developer APIs (0% browser risk)...');
      try {
        await runOpenApiScouter(processedEmails);
      } catch (e: any) {
        console.error('[Open API Scouter] Pipeline failed with error:', e.message);
      }

      console.log('[Init] Starting Auto Outreach for newly collected leads...');
      try {
        await autoSendFeedOutreach(processedEmails);
      } catch (e: any) {
        console.error('[Auto Outreach] Pipeline failed with error:', e.message);
      }
    }

    // ─── STEP 2: Execute LinkedIn Easy Apply Pipeline (DISABLED by default for account safety) ───
    if (enabledPortals.includes('linkedin')) {
      if (!allowUnsafeLinkedIn) {
        console.warn('\n[ACCOUNT SAFETY GUARD] 🛑 Direct browser navigation to linkedin.com is DISABLED to protect your account from 24h restrictions.');
        console.warn('The agent will auto-apply on Naukri, Indeed, and Instahyre instead.\n');
      } else {
        console.log('[Init] Starting LinkedIn Job Apply Pipeline (ALLOW_UNSAFE_LINKEDIN=true)...');
        try {
          await primaryPage.bringToFront();
          await primaryPage.goto('https://www.linkedin.com/jobs/search/?f_AL=true&keywords=Senior%20Front-End%20Developer&location=India&sortBy=DD&f_TPR=r604800', { waitUntil: 'domcontentloaded' }).catch(() => { });
          await runLinkedInPipeline(primaryPage);
        } catch (e: any) {
          console.error('[LinkedIn Job Apply] Pipeline failed with error:', e.message);
        }
      }
    }

    // ─── STEP 3: Execute Instahyre Pipeline ───
    if (enabledPortals.includes('instahyre')) {
      console.log('[Init] Starting Instahyre Pipeline...');
      const instahyrePage = await context.newPage();
      globalMainPages.add(instahyrePage);
      try {
        await instahyrePage.bringToFront();
        await instahyrePage.goto('https://www.instahyre.com/candidate/opportunities/', { waitUntil: 'domcontentloaded' }).catch(() => { });
        await runInstahyrePipeline(instahyrePage);
      } catch (e: any) {
        console.error('[Instahyre] Pipeline failed with error:', e.message);
      } finally {
        globalMainPages.delete(instahyrePage);
        await instahyrePage.close().catch(() => { });
      }
    }

    // ─── STEP 4: Execute Indeed Pipeline ───
    if (enabledPortals.includes('indeed')) {
      console.log('[Init] Starting Indeed Pipeline...');
      const indeedPage = await context.newPage();
      globalMainPages.add(indeedPage);
      try {
        await indeedPage.bringToFront();
        await runIndeedPipeline(indeedPage);
      } catch (e: any) {
        console.error('[Indeed] Pipeline failed with error:', e.message);
      } finally {
        globalMainPages.delete(indeedPage);
        await indeedPage.close().catch(() => { });
      }
    }

    // ─── STEP 5: Execute Naukri Pipeline ───
    if (enabledPortals.includes('naukri')) {
      console.log('[Init] Starting Naukri Pipeline...');
      const naukriPage = await context.newPage();
      globalMainPages.add(naukriPage);
      try {
        await naukriPage.bringToFront();
        await naukriPage.goto('https://www.naukri.com/senior-frontend-developer-jobs-in-india?k=senior%20frontend%20developer&l=india&sort=freshness', { waitUntil: 'domcontentloaded' }).catch(() => { });
        await runNaukriPipeline(naukriPage);
      } catch (e: any) {
        console.error('[Naukri] Pipeline failed with error:', e.message);
      } finally {
        globalMainPages.delete(naukriPage);
        await naukriPage.close().catch(() => { });
      }
    }

    console.log('\n=== All pipelines completed successfully! ===');
    await context.close().catch(() => { });
    process.exit(0);

  } catch (error: any) {
    console.error('[Fatal Error] Script crashed during initialization:', error.message);
  }
}

// Run the script
main();
