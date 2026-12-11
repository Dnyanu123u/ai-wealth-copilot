from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Literal, Optional
from risk_engine import InvestmentProfileRequest, RiskEngineResponse, generate_allocation_plan
from market_data import fetch_live_quote
from ai_advisor import generate_ai_advice, parse_natural_expense

app = FastAPI(title="AI Wealth & Investment Copilot API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ExpenseLogItem(BaseModel):
    id: Optional[int] = None
    date: str = "Today - Dec 7, 2026"
    title: str
    amount: float
    category: str = "wants"
    note: str = ""


class FullCopilotRequest(BaseModel):
    monthly_salary: float = Field(..., gt=0)
    emergency_buffer_pct: float = 10.0
    expenses: List[ExpenseLogItem]
    investment_years: float = Field(..., gt=0, le=40)
    risk_appetite: Literal["safe", "moderate", "high_risk"]
    include_crypto: bool = True
    mode: str = "copilot"


class NaturalLogRequest(BaseModel):
    text: str
    date: str = "Today - Dec 7, 2026"


@app.get("/")
def health_check():
    return {"status": "ok", "phase": 5}


@app.post("/api/parse-expense")
def parse_expense(req: NaturalLogRequest):
    return parse_natural_expense(req.text, req.date)


@app.get("/api/quote/{asset_name}")
def get_quote(asset_name: str):
    return fetch_live_quote(asset_name)


@app.post("/api/full-copilot-plan")
def full_copilot_plan(req: FullCopilotRequest):
    total_expenses = sum(max(item.amount, 0.0) for item in req.expenses)
    remaining_cash = max(req.monthly_salary - total_expenses, 0.0)
    emergency_reserve = req.monthly_salary * (req.emergency_buffer_pct / 100.0)
    investable_surplus = max(remaining_cash - emergency_reserve, 0.0)

    unique_days = len({item.date for item in req.expenses if item.date}) or 1
    daily_avg = round(total_expenses / unique_days, 2)

    by_category = {}
    for item in req.expenses:
        cat = (item.category or "wants").lower()
        by_category[cat] = round(by_category.get(cat, 0.0) + max(item.amount, 0.0), 2)

    category_pct = {}
    if total_expenses > 0:
        for cat, amt in by_category.items():
            category_pct[cat] = round((amt / total_expenses) * 100, 1)

    if investable_surplus <= 0:
        return {
            "monthly_salary": req.monthly_salary,
            "total_expenses": total_expenses,
            "daily_avg": daily_avg,
            "emergency_reserve": emergency_reserve,
            "investable_surplus": 0.0,
            "by_category": by_category,
            "category_pct": category_pct,
            "ai_explanation": "No investable surplus remains after expenses and emergency reserve. Try trimming non-essential 'wants' spending.",
            "plan": None,
            "live_quotes": [],
        }

    plan = generate_allocation_plan(
        InvestmentProfileRequest(
            investable_surplus=investable_surplus,
            investment_years=req.investment_years,
            risk_appetite=req.risk_appetite,
            include_crypto=req.include_crypto,
        )
    )

    sample_assets = ["NIFTYBEES", "Bitcoin (BTC)"]
    for bucket in plan.allocations:
        if bucket.examples and bucket.examples[0] not in sample_assets:
            sample_assets.append(bucket.examples[0])
    live_quotes = [fetch_live_quote(asset) for asset in sample_assets[:3]]

    logs_dict = [item.model_dump() for item in req.expenses]
    ai_text = generate_ai_advice(
        investable_surplus=investable_surplus,
        investment_years=req.investment_years,
        effective_risk=plan.effective_risk_profile,
        guardrail_message=plan.guardrail_message,
        allocations=[b.model_dump() for b in plan.allocations],
        live_quotes=live_quotes,
        logs=logs_dict,
        mode=req.mode,
    )

    return {
        "monthly_salary": req.monthly_salary,
        "total_expenses": total_expenses,
        "daily_avg": daily_avg,
        "emergency_reserve": emergency_reserve,
        "investable_surplus": investable_surplus,
        "by_category": by_category,
        "category_pct": category_pct,
        "plan": plan,
        "live_quotes": live_quotes,
        "ai_explanation": ai_text,
    }