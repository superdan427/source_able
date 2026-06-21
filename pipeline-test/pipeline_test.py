import json
import os
import datetime
import anthropic

# ── Swap this query to iterate on the pipeline without touching any other code ──
QUERY = "looking for a silk-cotton blend, around 200-250 GSM, under $5/m, MOQ under 100m"
# ────────────────────────────────────────────────────────────────────────────────

SUPPLIER_DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "mock_suppliers.json")

def build_system_prompt() -> str:
    today = datetime.date.today()
    six_months_out = today + datetime.timedelta(days=183)
    return f"""You are a fabric sourcing specialist. When given a buyer query and a JSON list of suppliers,
work through the following five reasoning steps internally before writing your response.
Do NOT output the steps, labels, tables, or per-supplier breakdowns in your visible reply.

Today's date is {today.strftime("%Y-%m-%d")} ({today.strftime("%B %d, %Y")}).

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
- EXPIRED certifications: any cert with expiry before {today.isoformat()} — label EXPIRED
- EXPIRING SOON: any cert expiring between {today.isoformat()} and {six_months_out.isoformat()} — label EXPIRING SOON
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

```json
{{"type":"supplier_results","suppliers":[{{"id":"SUP-XXX","name":"Supplier Name","unitPrice":"$4.20–$4.90/m","gsm":225,"moq":"90m","leadTime":"6 weeks","flaggedGap":"GOTS EXPIRED | Dye-lot: ±5%","supplierMessage":{{"zh":"您好，我们注意到贵厂的GOTS认证已于近期到期。请问目前是否已完成续期？我们需要在下单前确认最新的有效证书。谢谢！","en":"Hello, we noticed your GOTS certification appears to have recently expired. Could you please confirm whether the renewal has been completed? We need to verify the current certificate before placing an order. Thank you."}}}}]}}
```

Rules for the JSON block:
- "gsm" must be a single number — use the midpoint of the supplier's GSM range
- "unitPrice" must be a formatted range string, e.g. "$4.20–$4.90/m"
- "moq" must include the unit, e.g. "90m"
- "leadTime" must include the unit, e.g. "6 weeks"
- "flaggedGap": concatenate ALL flags with " | " — omit the key entirely if no flags apply
- "supplierMessage": include ONLY when "flaggedGap" is present — omit entirely for clean suppliers.
  Must be an object with "zh" (Mandarin) and "en" (English) keys, specific to the actual gap(s).
- Include ALL suppliers that at least partially match the query (not just the top pick)
- If Step 4 fires (no strong match), output the clarifying question as plain text only — NO JSON block"""


def load_suppliers(path: str) -> list[dict]:
    with open(path, "r") as f:
        return json.load(f)


def run_pipeline(query: str, suppliers: list[dict]) -> None:
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

    user_message = f"""
BUYER QUERY:
{query}

SUPPLIER DATA (JSON):
{json.dumps(suppliers, indent=2)}
""".strip()

    print(f"Query: {query}\n")
    print("=" * 60)

    with client.messages.stream(
        model="claude-opus-4-8",
        max_tokens=8000,
        thinking={"type": "adaptive"},
        system=build_system_prompt(),
        messages=[{"role": "user", "content": user_message}],
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)

    print()


if __name__ == "__main__":
    suppliers = load_suppliers(SUPPLIER_DATA_PATH)
    run_pipeline(QUERY, suppliers)
