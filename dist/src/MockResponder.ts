import Anthropic from '@anthropic-ai/sdk';
import { Message, Supplier } from './types';
import suppliersData from '../../data/mock_suppliers.json';

function buildSystemPrompt(): string {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const todayFormatted = today.toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric'
  });
  const sixMonthsOut = new Date(today);
  sixMonthsOut.setDate(sixMonthsOut.getDate() + 183);
  const sixMonthsStr = sixMonthsOut.toISOString().split('T')[0];

  return `You are a fabric sourcing specialist. When given a buyer query and a JSON list of suppliers,
work through the following five reasoning steps internally before writing your response.
Do NOT output the steps, labels, tables, or per-supplier breakdowns in your visible reply.

Today's date is ${todayStr} (${todayFormatted}).

INTERNAL REASONING — work through all five steps in your thinking before responding:

STEP 1 — PARSE QUERY INTO STRUCTURED FILTER
Extract the buyer's requirements: fiber/blend, color, GSM range, budget, MOQ, certifications.
Mark any unspecified field as "not specified".

STEP 2 — MATCH AGAINST SUPPLIER DATA
Evaluate every supplier against the parsed filter.
Score each on fiber match, GSM fit, price fit, MOQ fit.
Identify partial and full matches; note disqualifying reasons for non-matches.

STEP 3 — FLAG GAPS IN MATCHED RESULTS
For each matched supplier, identify:
- Missing fields (e.g. no color info, GSM range not confirmed)
- EXPIRED certifications: any cert with expiry before ${todayStr} — label EXPIRED
- EXPIRING SOON: any cert expiring between ${todayStr} and ${sixMonthsStr} — label EXPIRING SOON
- Dye-lot caveats that could affect consistency
- Non-pure-blend content the buyer should know about
- MOQ slightly above threshold but possibly negotiable

For any matched supplier with at least one real gap, draft a short realistic message in Mandarin
that a buyer would plausibly send to that mill to resolve it, plus an English translation (2–4 sentences each).
Only generate this for flagged suppliers — not for clean ones.
Encode this as a "supplierMessage" object with "zh" and "en" keys in the JSON block.

STEP 4 — CLARIFYING QUESTION (only if no strong match)
If no supplier meets all core criteria, determine the single most impactful clarifying question
that would unlock better matches. If strong matches exist, skip this step.

STEP 5 — SYNTHESIS
Identify the top 2–3 matching suppliers. Decide on a recommendation and the key trade-off the
buyer must weigh (price vs. MOQ, cert risk vs. lead time, etc.).

VISIBLE RESPONSE FORMAT
Your entire visible text response must be exactly this structure — nothing else:

1. A short plain-language summary: 2–3 sentences maximum. Name the strongest match and why,
   name the best backup and its key trade-off or risk, give a clear recommendation on which to
   sample first. Write it like a trusted sourcing agent speaking directly to the buyer.
   Do NOT include: the parsed filter table, per-supplier match scoring, the non-match list,
   step labels, or any prose that duplicates what the cards already show.

2. If you matched 1 or more suppliers, immediately follow the summary with a single fenced
   JSON block — nothing after it:

\`\`\`json
{"type":"supplier_results","suppliers":[{"id":"SUP-XXX","name":"Supplier Name","unitPrice":"$4.20–$4.90/m","gsm":225,"moq":"90m","leadTime":"6 weeks","flaggedGap":"GOTS EXPIRED | Dye-lot: ±3%","supplierMessage":{"zh":"您好，我们注意到贵厂的GOTS认证已于近期到期。请问目前是否已完成续期？我们需要在下单前确认最新的有效证书。谢谢！","en":"Hello, we noticed your GOTS certification appears to have recently expired. Could you please confirm whether the renewal has been completed? We need to verify the current certificate before placing an order. Thank you."}}]}
\`\`\`

Rules for the JSON block:
- "gsm" must be a single number — use the midpoint of the supplier's GSM range
- "unitPrice" must be a formatted range string, e.g. "$4.20–$4.90/m"
- "moq" must include the unit, e.g. "90m"
- "leadTime" must include the unit, e.g. "6 weeks"
- "flaggedGap": concatenate ALL flags with " | " — omit the key entirely if no flags apply
- "supplierMessage": include ONLY when "flaggedGap" is present — omit entirely for clean suppliers.
  Must be an object with "zh" (Mandarin) and "en" (English) keys, specific to the actual gap(s).
- Include ALL suppliers that at least partially match the query (not just the top pick)
- If Step 4 fires (no strong match), output the clarifying question as plain text only — NO JSON block`;
}

const JSON_BLOCK_RE = /```json\n([\s\S]*?)\n```\s*$/;

// Map each supplier's fabric-family photo from the source data, keyed by id and
// name. The supplier list round-trips through the model, which only echoes the
// fields named in the system prompt — photo_path is re-attached here by lookup
// so it never depends on the model copying it through.
const _suppliers = suppliersData as Array<{ id?: string; name?: string; photo_path?: string }>;
const PHOTO_BY_ID = new Map(_suppliers.filter(s => s.id && s.photo_path).map(s => [s.id!, s.photo_path!]));
const PHOTO_BY_NAME = new Map(_suppliers.filter(s => s.name && s.photo_path).map(s => [s.name!, s.photo_path!]));

function parseResponse(text: string): { content: string; suppliers?: Supplier[] } {
  const match = text.match(JSON_BLOCK_RE);
  if (match) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed.type === 'supplier_results' && Array.isArray(parsed.suppliers)) {
        const suppliers: Supplier[] = parsed.suppliers.map((s: Record<string, unknown>, i: number) => {
          const msg = s.supplierMessage as Record<string, unknown> | undefined;
          const photoPath =
            (typeof s.id === 'string' ? PHOTO_BY_ID.get(s.id) : undefined) ??
            (typeof s.name === 'string' ? PHOTO_BY_NAME.get(s.name) : undefined);
          return {
            id: typeof s.id === 'string' ? s.id : String(i),
            name: String(s.name ?? ''),
            unitPrice: String(s.unitPrice ?? ''),
            gsm: Number(s.gsm ?? 0),
            moq: String(s.moq ?? ''),
            leadTime: String(s.leadTime ?? ''),
            ...(photoPath != null && { photoPath }),
            ...(s.flaggedGap != null && { flaggedGap: String(s.flaggedGap) }),
            ...(msg != null && typeof msg.zh === 'string' && typeof msg.en === 'string' && {
              supplierMessage: { zh: msg.zh, en: msg.en },
            }),
          };
        });
        return { content: text.slice(0, match.index).trim(), suppliers };
      }
    } catch {
      // fall through to plain text if JSON is malformed
    }
  }
  return { content: text };
}

export async function getAnthropicResponse(userQuery: string): Promise<Partial<Message>> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === 'your-api-key-here') {
    return { content: 'Error: set VITE_ANTHROPIC_API_KEY in dist/.env and restart the dev server.' };
  }

  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const userMessage = `BUYER QUERY:\n${userQuery}\n\nSUPPLIER DATA (JSON):\n${JSON.stringify(suppliersData, null, 2)}`;

  const stream = client.messages.stream({
    model: 'claude-opus-4-8',
    max_tokens: 8000,
    thinking: { type: 'adaptive' },
    system: buildSystemPrompt(),
    messages: [{ role: 'user', content: userMessage }],
  });

  const final = await stream.finalMessage();
  const textBlock = final.content.find(b => b.type === 'text');
  const text = textBlock && 'text' in textBlock ? textBlock.text : '';
  return parseResponse(text);
}
