import os
import re
from typing import List, Dict, Any
from google import genai

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "YOUR_GEMINI_API_KEY_HERE")


def parse_natural_expense(text: str, default_date: str = "Today - Dec 7, 2026") -> Dict[str, Any]:
    """Parses sentences like 'I spent ₹1200 on groceries today at BigBasket' into a structured log."""
    cleaned = text.strip()

    # Extract amount (supports ₹1200, Rs 1,200, 1200)
    amt_match = re.search(r"(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)", cleaned, re.IGNORECASE)
    amount = float(amt_match.group(1).replace(",", "")) if amt_match else 0.0

    # Guess category from keywords
    lower = cleaned.lower()
    if any(k in lower for k in ["bill", "electricity", "water", "internet", "wifi", "rent", "recharge"]):
        category = "bills"
    elif any(k in lower for k in ["uber", "ola", "auto", "travel", "grocer", "bigbasket", "food", "medicine", "milk"]):
        category = "needs"
    else:
        category = "wants"

    # Extract short title
    on_match = re.search(r"\bon\s+([a-zA-Z0-9\s&_-]{2,30}?)(?:\s+(?:today|yesterday|at|for)\b|$)", cleaned, re.IGNORECASE)
    title = on_match.group(1).strip().title() if on_match else (cleaned[:28] or "Expense")

    return {
        "date": default_date,
        "title": title,
        "amount": amount,
        "category": category,
        "note": cleaned,
    }


def generate_ai_advice(
    investable_surplus: float,
    investment_years: float,
    effective_risk: str,
    guardrail_message: str,
    allocations: List[Dict[str, Any]],
    live_quotes: List[Dict[str, Any]],
    logs: List[Dict[str, Any]] = None,
    mode: str = "copilot",
) -> str:
    logs_summary = "\n".join(
        f"- [{l.get('date', 'Recent')}] {l.get('title')} (₹{l.get('amount')}, {l.get('category')}): \"{l.get('note', '')}\""
        for l in (logs or [])
    )

    prompt = f"""
You are an educational AI Personal Wealth & Investment Copilot.
Mode: {mode}
Investable Surplus: ₹{investable_surplus}
Horizon: {investment_years} years | Risk Profile: {effective_risk}
Guardrail: {guardrail_message}

Daily Expense Logs & Notes:
{logs_summary or "None provided"}

Allocations:
{allocations}

Live Quotes:
{live_quotes}

Instructions:
- Reference specific user notes/reasons (such as weather/travel spikes or dining/wants habits) when helpful.
- Give clear, practical guidance on surplus, habits, and allocation in concise lines.
- End with a short 1-line disclaimer that this is for educational simulation purposes only.
"""

    if not GEMINI_API_KEY or "YOUR_GEMINI_API_KEY" in GEMINI_API_KEY:
        top_note = ""
        if logs:
            noted = [l for l in logs if l.get("note")]
            if noted:
                top_note = f" Noted log: \"{noted[0].get('note')}\" ({noted[0].get('title')}, ₹{noted[0].get('amount')})."
        return (
            f"Based on your current logs and ₹{investable_surplus:,.0f} investable surplus ({effective_risk} profile, "
            f"{investment_years} yr horizon), keep your emergency reserve intact and direct surplus steadily.{top_note} "
            "Disclaimer: For educational simulation purposes only."
        )

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        return response.text
    except Exception as exc:
        return (
            f"AI Copilot Summary (Fallback: {exc.__class__.__name__}): Your ₹{investable_surplus:,.0f} surplus aligns "
            f"with a {investment_years}-year {effective_risk} plan. {guardrail_message} "
            "Disclaimer: For educational simulation purposes only."
        )