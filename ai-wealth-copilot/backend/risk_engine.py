from pydantic import BaseModel, Field
from typing import Literal, List, Dict

RiskLevel = Literal["safe", "moderate", "high_risk"]

class InvestmentProfileRequest(BaseModel):
    investable_surplus: float = Field(..., gt=0, description="Amount left to invest after expenses & buffer")
    investment_years: float = Field(..., gt=0, le=40, description="Investment duration in years (e.g. 0.5, 1, 3, 5)")
    risk_appetite: RiskLevel
    include_crypto: bool = True

class AllocationBucket(BaseModel):
    asset_class: str
    percentage: float
    allocated_amount: float
    examples: List[str]

class RiskEngineResponse(BaseModel):
    effective_risk_profile: str
    guardrail_triggered: bool
    guardrail_message: str
    allocations: List[AllocationBucket]

def generate_allocation_plan(req: InvestmentProfileRequest) -> RiskEngineResponse:
    guardrail_triggered = False
    guardrail_message = "Your selected risk level aligns well with your investment time horizon."
    effective_risk = req.risk_appetite

    # Behavioral Guardrail 1: Short horizon (< 1 year) cannot safely handle high risk
    if req.investment_years < 1.0 and req.risk_appetite in ("high_risk", "moderate"):
        guardrail_triggered = True
        effective_risk = "safe"
        guardrail_message = (
            f"Guardrail Alert: Because your time horizon is {req.investment_years} year(s) (< 1 year), "
            "high-volatility stocks or crypto carry severe drawdown risk. Auto-adjusted to a Safe capital-preservation split."
        )
    # Behavioral Guardrail 2: Medium horizon (1 to 3 years) caps extreme high-risk exposure
    elif 1.0 <= req.investment_years < 3.0 and req.risk_appetite == "high_risk":
        guardrail_triggered = True
        effective_risk = "moderate"
        guardrail_message = (
            f"Guardrail Alert: For a {req.investment_years}-year horizon, 100% aggressive exposure is risky. "
            "Balanced your portfolio into a Moderate growth + stability split."
        )

    # Base allocation templates (percentages sum to 100)
    if effective_risk == "safe":
        weights = {
            "Liquid / Debt Funds & Fixed Income": (60.0, ["Liquid Mutual Funds", "Short-Term Govt Bonds"]),
            "Gold ETFs (Inflation Hedge)": (20.0, ["GOLDBEES", "Sovereign Gold Bonds"]),
            "Large-Cap Blue-Chip Stocks / Index": (20.0, ["NIFTYBEES", "HDFCBANK", "TCS"]),
            "Cryptocurrency (Large-Cap)": (0.0, []),
        }
    elif effective_risk == "moderate":
        weights = {
            "Index Funds & Large-Cap Stocks": (50.0, ["NIFTYBEES", "RELIANCE", "INFY"]),
            "Debt / Liquid Stability Buffer": (25.0, ["Short-Duration Debt Fund", "Corporate Bonds"]),
            "Gold ETFs": (15.0, ["GOLDBEES"]),
            "Cryptocurrency (Blue-Chip Only)": (10.0, ["Bitcoin (BTC)", "Ethereum (ETH)"]),
        }
    else:  # high_risk (only unlocked when investment_years >= 3.0)
        weights = {
            "High-Growth Mid/Small-Cap Stocks": (45.0, ["Midcap 150 ETF", "TATAELXSI", "TRENT"]),
            "Large-Cap Core Anchors": (25.0, ["NIFTYBEES", "ICICIBANK"]),
            "Debt / Gold Hedge": (10.0, ["GOLDBEES"]),
            "Cryptocurrency (High-Beta + Core)": (20.0, ["Bitcoin (BTC)", "Ethereum (ETH)", "Solana (SOL)"]),
        }

    # Redistribute crypto weight into equities/debt if user opts out of crypto
    if not req.include_crypto and weights["Cryptocurrency (Large-Cap)" if effective_risk == "safe" else ("Cryptocurrency (Blue-Chip Only)" if effective_risk == "moderate" else "Cryptocurrency (High-Beta + Core)")][0] > 0:
        crypto_key = [k for k in weights if k.startswith("Cryptocurrency")][0]
        crypto_pct = weights[crypto_key][0]
        weights[crypto_key] = (0.0, [])
        first_key = list(weights.keys())[0]
        old_pct, old_ex = weights[first_key]
        weights[first_key] = (old_pct + crypto_pct, old_ex)

    allocations = []
    for asset_class, (pct, examples) in weights.items():
        if pct > 0:
            allocations.append(
                AllocationBucket(
                    asset_class=asset_class,
                    percentage=pct,
                    allocated_amount=round(req.investable_surplus * (pct / 100.0), 2),
                    examples=examples,
                )
            )

    return RiskEngineResponse(
        effective_risk_profile=effective_risk,
        guardrail_triggered=guardrail_triggered,
        guardrail_message=guardrail_message,
        allocations=allocations,
    )
