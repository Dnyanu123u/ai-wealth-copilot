import urllib.request
import json
from typing import Dict, Any

# Maps common Indian/global tickers & crypto names to Yahoo Finance symbols
TICKER_MAP = {
    "NIFTYBEES": "NIFTYBEES.NS",
    "GOLDBEES": "GOLDBEES.NS",
    "RELIANCE": "RELIANCE.NS",
    "TCS": "TCS.NS",
    "INFY": "INFY.NS",
    "HDFCBANK": "HDFCBANK.NS",
    "ICICIBANK": "ICICIBANK.NS",
    "TRENT": "TRENT.NS",
    "Bitcoin (BTC)": "BTC-USD",
    "Ethereum (ETH)": "ETH-USD",
    "Solana (SOL)": "SOL-USD",
}

def fetch_live_quote(asset_name: str) -> Dict[str, Any]:
    symbol = TICKER_MAP.get(asset_name, asset_name)
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=1mo&interval=1d"
    headers = {"User-Agent": "Mozilla/5.0"}

    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=6) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        result = data["chart"]["result"][0]
        meta = result["meta"]
        price = meta.get("regularMarketPrice")
        prev_close = meta.get("chartPreviousClose") or price

        change_pct = 0.0
        if price and prev_close:
            change_pct = round(((price - prev_close) / prev_close) * 100, 2)

        return {
            "asset": asset_name,
            "symbol": symbol,
            "price": round(float(price), 2) if price is not None else None,
            "currency": meta.get("currency", "INR"),
            "change_1mo_pct": change_pct,
            "source": "Yahoo Finance",
        }
    except Exception as exc:
        return {
            "asset": asset_name,
            "symbol": symbol,
            "price": None,
            "currency": "N/A",
            "change_1mo_pct": None,
            "source": f"Fallback ({exc.__class__.__name__})",
        }